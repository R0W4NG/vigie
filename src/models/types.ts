// Tous les types de données de l'application.
// TypeScript vérifie qu'on ne mélange pas, par exemple, une quantité et un prix.

/** Devises dans lesquelles l'utilisateur peut afficher son portefeuille */
export type BaseCurrency = 'CHF' | 'EUR' | 'USD';
/** Devises dans lesquelles les actions sont cotées */
export type Currency = BaseCurrency | 'GBP' | 'JPY';

/** Places boursières gérées par l'application */
export type MarketId = 'SIX' | 'EURONEXT' | 'XETRA' | 'LSE' | 'NYSE' | 'TSE';

export interface Stock {
  symbol: string;
  name: string;
  market: MarketId;
  currency: Currency;
  sector: string; // clé de traduction : sectors.tech, sectors.health…
  country: string; // code ISO : CH, US, FR…
  description?: string;
}

export interface Quote {
  symbol: string;
  price: number;
  previousClose: number;
  change: number; // variation depuis la veille, dans la devise de l'action
  changePct: number; // variation en %
  high?: number;
  low?: number;
  time: number; // timestamp (ms)
  isDemo: boolean; // true = cours fictif
}

/** Un point d'un graphique : t = timestamp (ms), v = valeur */
export interface PricePoint {
  t: number;
  v: number;
}

export type Period = '1D' | '1W' | '1M' | '1Y' | 'ALL';

export type TransactionType = 'BUY' | 'SELL' | 'DIVIDEND';

export interface Transaction {
  id: string;
  symbol: string;
  type: TransactionType;
  quantity: number; // nombre d'actions (pour un dividende : nombre d'actions détenues)
  price: number; // prix par action (pour un dividende : montant par action)
  fees: number; // frais de courtage (ou impôt retenu sur le dividende)
  date: string; // AAAA-MM-JJ
  note?: string;
  createdAt: number;
}

export interface Position {
  symbol: string;
  currency: Currency;
  quantity: number;
  avgCost: number; // PRU : prix de revient unitaire, frais d'achat inclus
  invested: number; // quantity × avgCost
  price: number; // prix actuel (ou PRU si le cours est indisponible)
  priceAvailable: boolean;
  marketValue: number;
  unrealized: number; // gain / perte latent(e)
  unrealizedPct: number;
  realized: number; // gains / pertes réalisés sur les ventes
  dividends: number; // dividendes nets reçus
  dayChange: number; // variation du jour de la position (valeur)
  dayChangePct: number;
}

/** Totaux du portefeuille, dans la devise de l'utilisateur */
export interface PortfolioSummary {
  value: number;
  invested: number;
  unrealized: number;
  unrealizedPct: number;
  realized: number;
  dividends: number;
  totalGain: number; // latent + réalisé + dividendes
  dayChange: number;
  dayChangePct: number;
}

export type AlertKind =
  | 'PRICE_ABOVE' // le prix dépasse un objectif
  | 'PRICE_BELOW' // le prix passe sous un seuil
  | 'DAY_UP' // hausse du jour supérieure à X %
  | 'DAY_DOWN' // baisse du jour supérieure à X %
  | 'POSITION_GAIN' // la position gagne plus de X % (par rapport au PRU)
  | 'POSITION_LOSS'; // la position perd plus de X % (risque de perte important)

export type AlertFrequency = 'ONCE' | 'DAILY' | 'HOURLY';

export interface PriceAlert {
  id: string;
  symbol: string;
  kind: AlertKind;
  threshold: number; // prix ou pourcentage selon le type
  frequency: AlertFrequency;
  active: boolean;
  createdAt: number;
  lastTriggered?: number;
}

export type NewsCategory =
  'general' | 'portfolio' | 'opportunities' | 'dividends' | 'economy' | 'education' | 'partners' | 'brokers';

export interface NewsItem {
  id: string;
  category: NewsCategory;
  symbols: string[];
  datetime: number;
  source: string;
  url?: string;
  /** Texte réel (API) */
  title?: string;
  summary?: string;
  /** Texte de démonstration traduit : clé i18n + paramètres */
  i18nKey?: string;
  params?: Record<string, string>;
  sponsored: boolean;
  isDemo: boolean;
}

export type CalendarEventType = 'DIVIDEND' | 'EARNINGS' | 'ECONOMIC' | 'IPO';

export interface CalendarEvent {
  id: string;
  date: string; // AAAA-MM-JJ
  type: CalendarEventType;
  symbol?: string;
  i18nKey?: string;
  params?: Record<string, string>;
  title?: string;
  isDemo: boolean;
}

export type WidgetId = 'chart' | 'allocation' | 'movers' | 'markets' | 'recent' | 'goal' | 'diversification';

export type ThemeMode = 'system' | 'light' | 'dark';
export type Language = 'fr' | 'en';
export type DataMode = 'demo' | 'live';

export interface NotificationSettings {
  enabled: boolean;
  marketOpen: boolean;
  priceUp: boolean;
  priceDown: boolean;
  dividends: boolean;
  news: boolean;
  weeklyRecap: boolean;
}

export interface Settings {
  currency: BaseCurrency;
  language: Language;
  theme: ThemeMode;
  timezone: string;
  discreet: boolean; // masque les montants
  showPercentages: boolean;
  widgets: Record<WidgetId, boolean>;
  notifications: NotificationSettings;
  markets: MarketId[]; // marchés suivis pour les notifications d'ouverture
  adsEnabled: boolean;
  sponsored: boolean;
  newsCategories: Record<NewsCategory, boolean>;
  goal: number | null; // objectif de valeur du portefeuille
  dataMode: DataMode;
}

export interface User {
  username: string; // identifiant unique (en minuscules)
  displayName: string;
  email: string;
  investorProfile: 'beginner' | 'intermediate' | 'expert';
  salt: string;
  passwordHash: string;
  createdAt: number;
}

/** Utilisateur sans les données sensibles, partagé dans toute l'application */
export type PublicUser = Omit<User, 'salt' | 'passwordHash'>;

/** Toutes les données personnelles d'un utilisateur (sauvegardées ensemble) */
export interface UserData {
  version: 1;
  transactions: Transaction[];
  watchlist: string[];
  alerts: PriceAlert[];
  settings: Settings;
  /** Valeur du portefeuille enregistrée une fois par jour (historique réel en mode live) */
  snapshots: { date: string; value: number; invested: number }[];
}
