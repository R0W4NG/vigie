import type { CalendarEvent, Currency, MarketId, NewsItem, Period, PricePoint, Quote, Stock } from '../../models/types';

/**
 * Contrat commun à toutes les sources de données boursières.
 * Les écrans ne savent pas si les données viennent du mode démo ou d'une vraie API :
 * on peut changer de fournisseur sans toucher à l'interface.
 */
export interface MarketDataProvider {
  readonly mode: 'demo' | 'live';
  /** Liste des actions proposées dans l'espace "Marchés" (classements, secteurs) */
  listStocks(): Promise<Stock[]>;
  search(query: string): Promise<Stock[]>;
  getStock(symbol: string): Promise<Stock | null>;
  getQuotes(symbols: string[]): Promise<Record<string, Quote>>;
  /** null = historique indisponible chez ce fournisseur */
  getHistory(symbol: string, period: Period): Promise<PricePoint[] | null>;
  getNews(symbols: string[]): Promise<NewsItem[]>;
  getCalendar(symbols: string[], from: string, to: string): Promise<CalendarEvent[]>;
}

export class ProviderError extends Error {
  constructor(
    public readonly code: 'network' | 'unauthorized' | 'rateLimit' | 'unknown',
    message?: string,
  ) {
    super(message ?? code);
  }
}

/** Devine la place boursière d'après le suffixe du symbole (convention Yahoo/Finnhub) */
export const guessListing = (symbol: string): { market: MarketId; currency: Currency; country: string } => {
  const s = symbol.toUpperCase();
  if (s.endsWith('.SW')) return { market: 'SIX', currency: 'CHF', country: 'CH' };
  if (s.endsWith('.PA')) return { market: 'EURONEXT', currency: 'EUR', country: 'FR' };
  if (s.endsWith('.AS')) return { market: 'EURONEXT', currency: 'EUR', country: 'NL' };
  if (s.endsWith('.DE')) return { market: 'XETRA', currency: 'EUR', country: 'DE' };
  if (s.endsWith('.L')) return { market: 'LSE', currency: 'GBP', country: 'GB' };
  if (s.endsWith('.T')) return { market: 'TSE', currency: 'JPY', country: 'JP' };
  return { market: 'NYSE', currency: 'USD', country: 'US' };
};

/** Recherche insensible à la casse et aux accents ("nestle" trouve "Nestlé") */
export const normalizeText = (s: string) =>
  s
    .normalize('NFD')
    .replace(/\p{Diacritic}/gu, '')
    .toLowerCase()
    .trim();

/** Petit générateur pseudo-aléatoire déterministe (même graine = même suite) */
export const hashString = (s: string) => {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) {
    h ^= s.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return h >>> 0;
};

export const seededRandom = (seed: number) => {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
};

/** Loi normale centrée réduite (Box-Muller) */
export const gaussian = (rand: () => number) => {
  const u = Math.max(rand(), 1e-12);
  const v = rand();
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v);
};
