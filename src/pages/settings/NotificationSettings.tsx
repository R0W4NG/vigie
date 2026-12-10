import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonCheckbox,
  IonContent,
  IonHeader,
  IonItem,
  IonLabel,
  IonList,
  IonListHeader,
  IonPage,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import MarketStatusList from '../../components/MarketStatusList';
import { Banner } from '../../components/common/Feedback';
import { useApp } from '../../context/AppContext';
import { MARKETS } from '../../data/markets';
import type { MarketId, NotificationSettings as NotifSettings } from '../../models/types';
import {
  ensurePermission,
  exactAlarmsAllowed,
  requestExactAlarms,
  sendTestNotification,
  syncScheduledNotifications,
} from '../../services/notifications';
import type { PermissionResult } from '../../services/notifications';
import { localeOf } from '../../utils/format';
import './Settings.css';

/** Interrupteur avec libellé et texte d'aide */
const Toggle: React.FC<{
  checked: boolean;
  disabled?: boolean;
  onChange: (on: boolean) => void;
  label: string;
  help?: string;
}> = ({ checked, disabled, onChange, label, help }) => (
  <IonItem>
    <IonToggle checked={checked} disabled={disabled} onIonChange={(e) => onChange(e.detail.checked)}>
      <IonLabel>
        {label}
        {help && (
          <p className="muted" style={{ whiteSpace: 'normal' }}>
            {help}
          </p>
        )}
      </IonLabel>
    </IonToggle>
  </IonItem>
);

const NotificationSettings: React.FC = () => {
  const { t } = useTranslation();
  const { settings, updateSettings, showToast } = useApp();
  const n = settings.notifications;
  const [permission, setPermission] = useState<PermissionResult | null>(null);
  const [exact, setExact] = useState(true);

  // Android : l'utilisateur accorde l'heure exacte, puis on reprogramme les notifications
  const allowExact = async () => {
    const ok = await requestExactAlarms();
    setExact(ok);
    if (ok) await syncScheduledNotifications(settings, t, localeOf(settings.language));
  };

  useEffect(() => {
    if (n.enabled) ensurePermission().then(setPermission);
    exactAlarmsAllowed().then(setExact);
  }, [n.enabled]);

  const set = (changes: Partial<NotifSettings>) => updateSettings({ notifications: { ...n, ...changes } });
  const bind = (field: keyof NotifSettings) => ({
    checked: n[field],
    disabled: !n.enabled && field !== 'enabled',
    onChange: (on: boolean) => set({ [field]: on }),
  });
  const toggleMarket = (id: MarketId) =>
    updateSettings({
      markets: settings.markets.includes(id) ? settings.markets.filter((m) => m !== id) : [...settings.markets, id],
    });

  const test = async () => {
    const ok = await sendTestNotification(t('notif.testTitle'), t('notif.testBody'));
    showToast(ok ? t('notif.testSent') : t('notif.denied'), ok ? 'success' : 'warning');
  };

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text={t('settings.title')} />
          </IonButtons>
          <IonTitle>{t('settings.notifications')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width" style={{ paddingTop: 8 }}>
          {permission === 'denied' && <Banner kind="warning">{t('notif.deniedHelp')}</Banner>}
          {permission === 'unsupported' && <Banner kind="info">{t('notif.unsupported')}</Banner>}
          {permission === 'granted' && !exact && (
            <Banner kind="info">
              {t('notif.exactHelp')}
              <div>
                <IonButton size="small" fill="outline" onClick={allowExact} style={{ marginTop: 8 }}>
                  {t('notif.exactAllow')}
                </IonButton>
              </div>
            </Banner>
          )}

          <IonList inset className="settings-list">
            <Toggle {...bind('enabled')} label={t('notif.enabled')} />
          </IonList>

          <IonList inset className="settings-list">
            <IonListHeader>{t('notif.groupMarkets')}</IonListHeader>
            <Toggle {...bind('marketOpen')} label={t('notif.marketOpen')} help={t('notif.marketOpenHelp')} />
            {MARKETS.map((m) => (
              <IonItem key={m.id}>
                <IonCheckbox
                  checked={settings.markets.includes(m.id)}
                  disabled={!n.enabled || !n.marketOpen}
                  onIonChange={() => toggleMarket(m.id)}
                  justify="space-between"
                >
                  <IonLabel>
                    {m.flag} {m.name}
                    <p className="muted">
                      {m.city} · {m.open}–{m.close} ({t('notif.localTime')})
                    </p>
                  </IonLabel>
                </IonCheckbox>
              </IonItem>
            ))}
          </IonList>
          <p className="settings-hint">{t('notif.holidaysNote')}</p>

          <IonList inset className="settings-list">
            <IonListHeader>{t('notif.groupAlerts')}</IonListHeader>
            <Toggle {...bind('priceUp')} label={t('notif.priceUp')} />
            <Toggle {...bind('priceDown')} label={t('notif.priceDown')} />
            <IonItem routerLink="/settings/alerts" detail>
              <IonLabel>{t('notif.manageAlerts')}</IonLabel>
            </IonItem>
          </IonList>
          <p className="settings-hint">{t('notif.alertsNote')}</p>

          <IonList inset className="settings-list">
            <IonListHeader>{t('notif.groupOther')}</IonListHeader>
            <Toggle {...bind('weeklyRecap')} label={t('notif.weeklyRecap')} help={t('notif.weeklyRecapHelp')} />
          </IonList>

          {settings.markets.length > 0 && (
            <div className="v-card">
              <div className="v-card-header">
                <h2 className="v-card-title">{t('notif.nextOpenings')}</h2>
              </div>
              <MarketStatusList markets={settings.markets} />
            </div>
          )}

          <div className="ion-padding-horizontal">
            <IonButton expand="block" shape="round" fill="outline" disabled={!n.enabled} onClick={test}>
              {t('notif.test')}
            </IonButton>
          </div>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default NotificationSettings;
