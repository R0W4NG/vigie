import { Capacitor } from '@capacitor/core';
import { LocalNotifications } from '@capacitor/local-notifications';
import type { TFunction } from 'i18next';

import { getMarket } from '../data/markets';
import type { Settings } from '../models/types';

import { upcomingOpenings } from './marketHours';

// ============================================================================
// VRAIES notifications natives via @capacitor/local-notifications.
// Les ouvertures de marché sont calculées à l'avance (14 jours) et PROGRAMMÉES dans
// Android : elles arrivent même si l'application est fermée ou le téléphone redémarré.
// L'application reprogramme tout à chaque lancement et à chaque changement de réglage.
// ============================================================================

const MARKET_ID_START = 10_000;
const MARKET_ID_END = 19_999;
const RECAP_ID = 900;
let alertId = 20_000 + Math.floor(Math.random() * 1000);

const DAYS_AHEAD = 14;

/**
 * Android 12+ : les notifications à l'heure EXACTE demandent l'autorisation « Alarmes et rappels ».
 * Sans elle, on programme des alarmes « approximatives » (Android peut les décaler de quelques minutes)
 * au lieu d'ouvrir l'écran système sans prévenir. L'utilisateur peut l'accorder depuis les réglages.
 */
export const exactAlarmsAllowed = async () => {
  if (Capacitor.getPlatform() !== 'android') return true;
  try {
    return (await LocalNotifications.checkExactNotificationSetting()).exact_alarm === 'granted';
  } catch {
    return true;
  }
};

/** Ouvre l'écran Android « Alarmes et rappels » (bouton dans les réglages des notifications) */
export const requestExactAlarms = async () => {
  try {
    return (await LocalNotifications.changeExactNotificationSetting()).exact_alarm === 'granted';
  } catch {
    return false;
  }
};

export type PermissionResult = 'granted' | 'denied' | 'unsupported';

export const ensurePermission = async (): Promise<PermissionResult> => {
  try {
    const current = await LocalNotifications.checkPermissions();
    if (current.display === 'granted') return 'granted';
    if (current.display === 'denied') return 'denied';
    const asked = await LocalNotifications.requestPermissions();
    return asked.display === 'granted' ? 'granted' : 'denied';
  } catch {
    return 'unsupported'; // ex. navigateur sans API Notification
  }
};

/** Canaux Android : l'utilisateur peut régler chaque type séparément dans les réglages du téléphone */
const createChannels = async (t: TFunction) => {
  if (Capacitor.getPlatform() !== 'android') return;
  await LocalNotifications.createChannel({ id: 'markets', name: t('notif.channels.markets'), importance: 3 });
  await LocalNotifications.createChannel({ id: 'alerts', name: t('notif.channels.alerts'), importance: 4 });
  await LocalNotifications.createChannel({ id: 'recap', name: t('notif.channels.recap'), importance: 2 });
};

const formatTime = (date: Date, timezone: string, locale: string) =>
  new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone: timezone }).format(date);

/** (Re)programme les notifications d'ouverture des marchés et le récapitulatif hebdomadaire */
export const syncScheduledNotifications = async (settings: Settings, t: TFunction, locale: string) => {
  try {
    const pending = await LocalNotifications.getPending();
    const ours = pending.notifications.filter(
      (n) => (n.id >= MARKET_ID_START && n.id <= MARKET_ID_END) || n.id === RECAP_ID,
    );
    if (ours.length > 0) await LocalNotifications.cancel({ notifications: ours.map((n) => ({ id: n.id })) });

    if (!settings.notifications.enabled) return { scheduled: 0 };
    if ((await ensurePermission()) !== 'granted') return { scheduled: 0, denied: true };
    await createChannels(t);
    const exact = await exactAlarmsAllowed();

    const notifications = [];
    if (settings.notifications.marketOpen) {
      const now = new Date();
      settings.markets.forEach((marketId, marketIndex) => {
        const market = getMarket(marketId);
        upcomingOpenings(marketId, now, DAYS_AHEAD).forEach((at, i) => {
          notifications.push({
            id: MARKET_ID_START + marketIndex * 100 + i,
            title: t('notif.marketOpenTitle', { flag: market.flag, market: market.name }),
            body: t('notif.marketOpenBody', {
              city: market.city,
              local: market.open,
              time: formatTime(at, settings.timezone, locale),
            }),
            schedule: { at, allowWhileIdle: true },
            isExactNotification: exact,
            channelId: 'markets',
            extra: { route: '/dashboard' },
          });
        });
      });
    }
    if (settings.notifications.weeklyRecap) {
      notifications.push({
        id: RECAP_ID,
        title: t('notif.recapTitle'),
        body: t('notif.recapBody'),
        // Chaque vendredi à 18:00 (Capacitor : 1 = dimanche … 6 = vendredi)
        schedule: { on: { weekday: 6, hour: 18, minute: 0 }, allowWhileIdle: true },
        isExactNotification: exact,
        channelId: 'recap',
        extra: { route: '/portfolio' },
      });
    }
    if (notifications.length > 0) await LocalNotifications.schedule({ notifications });
    return { scheduled: notifications.length };
  } catch (e) {
    console.warn('[notifications] programmation impossible', e);
    return { scheduled: 0, error: true };
  }
};

/** Notification immédiate (alerte de prix déclenchée) */
export const notifyNow = async (title: string, body: string, route?: string) => {
  try {
    if ((await ensurePermission()) !== 'granted') return false;
    alertId = alertId >= 29_999 ? 20_000 : alertId + 1;
    await LocalNotifications.schedule({
      // Notification immédiate : aucune alarme exacte nécessaire
      notifications: [{ id: alertId, title, body, channelId: 'alerts', extra: { route }, isExactNotification: false }],
    });
    return true;
  } catch {
    return false;
  }
};

/** Notification de test depuis les réglages (affichée immédiatement) */
export const sendTestNotification = async (title: string, body: string) => {
  if ((await ensurePermission()) !== 'granted') return false;
  await LocalNotifications.schedule({
    notifications: [
      {
        id: 899,
        title,
        body,
        isExactNotification: false,
        channelId: 'alerts',
      },
    ],
  });
  return true;
};

/** Quand l'utilisateur touche une notification, on ouvre l'écran concerné */
export const onNotificationTap = (navigate: (route: string) => void) =>
  LocalNotifications.addListener('localNotificationActionPerformed', (event) => {
    const route = event.notification.extra?.route;
    if (typeof route === 'string') navigate(route);
  });
