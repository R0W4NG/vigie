import type { Language, NewsCategory, Settings, UserData, WidgetId } from '../models/types';

export const WIDGETS: WidgetId[] = ['chart', 'allocation', 'movers', 'markets', 'recent', 'goal', 'diversification'];

export const NEWS_CATEGORIES: NewsCategory[] = [
  'portfolio',
  'general',
  'dividends',
  'economy',
  'opportunities',
  'education',
  'partners',
  'brokers',
];

/** Fuseau horaire du téléphone (ex. "Europe/Zurich") */
export const deviceTimezone = () => Intl.DateTimeFormat().resolvedOptions().timeZone || 'Europe/Zurich';

export const TIMEZONES = ['Europe/Zurich', 'Europe/Paris', 'Europe/London', 'America/New_York', 'Asia/Tokyo', 'UTC'];

export const defaultSettings = (language: Language): Settings => ({
  currency: 'CHF',
  language,
  theme: 'system',
  timezone: deviceTimezone(),
  discreet: false,
  showPercentages: true,
  widgets: Object.fromEntries(WIDGETS.map((w) => [w, true])) as Settings['widgets'],
  notifications: {
    enabled: true,
    marketOpen: true,
    priceUp: true,
    priceDown: true,
    dividends: true,
    news: false,
    weeklyRecap: true,
  },
  markets: ['SIX', 'NYSE'],
  adsEnabled: true,
  sponsored: true,
  // Les contenus publicitaires sont désactivés par défaut : c'est l'utilisateur qui choisit
  newsCategories: {
    portfolio: true,
    general: true,
    dividends: true,
    economy: true,
    opportunities: true,
    education: true,
    partners: false,
    brokers: false,
  },
  goal: null,
  dataMode: 'demo',
});

export const emptyUserData = (language: Language): UserData => ({
  version: 1,
  transactions: [],
  watchlist: ['NESN.SW', 'AAPL', 'ASML.AS'],
  alerts: [],
  settings: defaultSettings(language),
  snapshots: [],
});

/**
 * Complète des données sauvegardées avec les valeurs par défaut.
 * Utile si une future version ajoute un réglage : les anciens comptes l'obtiennent automatiquement.
 */
export const migrateUserData = (raw: Partial<UserData> | null, language: Language): UserData => {
  const base = emptyUserData(language);
  if (!raw) return base;
  const s = raw.settings ?? base.settings;
  return {
    ...base,
    ...raw,
    version: 1,
    settings: {
      ...base.settings,
      ...s,
      widgets: { ...base.settings.widgets, ...s.widgets },
      notifications: { ...base.settings.notifications, ...s.notifications },
      newsCategories: { ...base.settings.newsCategories, ...s.newsCategories },
    },
  };
};
