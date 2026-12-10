import type { AxiosError } from 'axios';
import axios from 'axios';

import { findDemoStock, UNIVERSE } from '../../data/universe';
import type { CalendarEvent, NewsItem, Quote, Stock } from '../../models/types';

import type { MarketDataProvider } from './provider';
import { guessListing, ProviderError } from './provider';

// ============================================================================
// FOURNISSEUR RÉEL : Finnhub (https://finnhub.io) — données boursières réelles.
// Plan gratuit : 60 appels / minute, cours des actions américaines, recherche, profils,
// actualités, calendrier des résultats. L'historique des cours (candles) est PAYANT :
// getHistory renvoie donc null et l'interface affiche "historique indisponible".
//
// Sécurité : la clé est envoyée dans un en-tête HTTP (pas dans l'URL, pour qu'elle
// n'apparaisse pas dans les journaux). En production, il faut passer par un serveur
// proxy (VITE_FINNHUB_BASE_URL) pour que la clé ne soit jamais dans l'application.
// ============================================================================

interface FinnhubQuote {
  c: number; // cours actuel
  d: number | null; // variation
  dp: number | null; // variation en %
  h: number;
  l: number;
  o: number;
  pc: number; // clôture précédente
  t: number; // timestamp (secondes)
}

interface FinnhubNews {
  id: number;
  datetime: number;
  headline: string;
  summary: string;
  source: string;
  url: string;
  related: string;
  category: string;
}

const QUOTE_CACHE_MS = 60_000;

export const createFinnhubProvider = (apiKey: string, baseURL = 'https://finnhub.io/api/v1'): MarketDataProvider => {
  const http = axios.create({ baseURL, timeout: 10000, headers: { 'X-Finnhub-Token': apiKey } });
  const quoteCache = new Map<string, { at: number; quote: Quote | null }>();

  const get = async <T>(url: string, params?: Record<string, string>): Promise<T> => {
    try {
      const { data } = await http.get<T>(url, { params });
      return data;
    } catch (e) {
      const status = (e as AxiosError).response?.status;
      if (status === 401 || status === 403) throw new ProviderError('unauthorized');
      if (status === 429) throw new ProviderError('rateLimit');
      if (!(e as AxiosError).response) throw new ProviderError('network');
      throw new ProviderError('unknown', (e as Error).message);
    }
  };

  const fetchQuote = async (symbol: string): Promise<Quote | null> => {
    const cached = quoteCache.get(symbol);
    if (cached && Date.now() - cached.at < QUOTE_CACHE_MS) return cached.quote;
    const q = await get<FinnhubQuote>('/quote', { symbol });
    // Finnhub renvoie c = 0 pour un symbole inconnu ou non couvert par le plan gratuit
    const quote: Quote | null =
      q && q.c > 0
        ? {
            symbol,
            price: q.c,
            previousClose: q.pc,
            change: q.d ?? q.c - q.pc,
            changePct: q.dp ?? ((q.c - q.pc) / q.pc) * 100,
            high: q.h,
            low: q.l,
            time: q.t * 1000,
            isDemo: false,
          }
        : null;
    quoteCache.set(symbol, { at: Date.now(), quote });
    return quote;
  };

  const toStock = (symbol: string, name?: string, industry?: string, country?: string): Stock => {
    const known = findDemoStock(symbol);
    if (known) {
      const { basePrice: _b, volatility: _v, dividend: _d, earningsMonths: _e, ...stock } = known;
      return stock;
    }
    const listing = guessListing(symbol);
    return {
      symbol,
      name: name ?? symbol,
      market: listing.market,
      currency: listing.currency,
      country: country ?? listing.country,
      sector: mapIndustry(industry),
    };
  };

  const isoDate = (d: Date) => d.toISOString().slice(0, 10);

  return {
    mode: 'live',
    listStocks: async () => UNIVERSE.map((s) => toStock(s.symbol)),
    search: async (query) => {
      if (!query.trim()) return [];
      const data = await get<{ result: { symbol: string; description: string; type: string }[] }>('/search', {
        q: query.trim(),
      });
      return data.result
        .filter((r) => r.type === 'Common Stock' || r.type === '' || r.type === 'ETP')
        .slice(0, 15)
        .map((r) => toStock(r.symbol, r.description));
    },
    getStock: async (symbol) => {
      if (findDemoStock(symbol)) return toStock(symbol);
      const p = await get<{ name?: string; finnhubIndustry?: string; country?: string }>('/stock/profile2', { symbol });
      return p?.name ? toStock(symbol, p.name, p.finnhubIndustry, p.country) : null;
    },
    getQuotes: async (symbols) => {
      const result: Record<string, Quote> = {};
      // 5 requêtes à la fois maximum pour respecter la limite de l'API
      for (let i = 0; i < symbols.length; i += 5) {
        const batch = await Promise.all(symbols.slice(i, i + 5).map((s) => fetchQuote(s).catch(() => null)));
        batch.forEach((q) => q && (result[q.symbol] = q));
      }
      return result;
    },
    getHistory: async () => null,
    getNews: async (symbols) => {
      const to = new Date();
      const from = new Date(to.getTime() - 7 * 86400000);
      const company = await Promise.all(
        symbols.slice(0, 5).map((symbol) =>
          get<FinnhubNews[]>('/company-news', { symbol, from: isoDate(from), to: isoDate(to) })
            .then((list) => list.slice(0, 5).map((n) => mapNews(n, 'portfolio', [symbol])))
            .catch(() => [] as NewsItem[]),
        ),
      );
      const general = await get<FinnhubNews[]>('/news', { category: 'general' })
        .then((list) => list.slice(0, 15).map((n) => mapNews(n, 'general', [])))
        .catch(() => [] as NewsItem[]);
      return [...company.flat(), ...general].sort((a, b) => b.datetime - a.datetime);
    },
    getCalendar: async (symbols, from, to) => {
      const data = await get<{ earningsCalendar: { date: string; symbol: string }[] }>('/calendar/earnings', {
        from,
        to,
      }).catch(() => ({ earningsCalendar: [] }));
      const wanted = new Set(symbols);
      return data.earningsCalendar
        .filter((e) => wanted.has(e.symbol))
        .map((e): CalendarEvent => ({
          id: `earn-${e.symbol}-${e.date}`,
          date: e.date,
          type: 'EARNINGS',
          symbol: e.symbol,
          i18nKey: 'calendar.events.earnings',
          params: { name: e.symbol },
          isDemo: false,
        }));
    },
  };
};

const mapNews = (n: FinnhubNews, category: NewsItem['category'], symbols: string[]): NewsItem => ({
  id: `fh-${n.id}`,
  category,
  symbols,
  datetime: n.datetime * 1000,
  source: n.source,
  url: n.url,
  title: n.headline,
  summary: n.summary,
  sponsored: false,
  isDemo: false,
});

/** Convertit le secteur Finnhub ("Technology", "Banking"…) vers nos secteurs */
const mapIndustry = (industry?: string): string => {
  const i = (industry ?? '').toLowerCase();
  if (/tech|semiconductor|software|media|communication/.test(i)) return 'tech';
  if (/pharma|health|biotech|medical/.test(i)) return 'health';
  if (/bank|financ|insurance/.test(i)) return 'finance';
  if (/energy|oil|gas|utilities/.test(i)) return 'energy';
  if (/retail|consumer|food|beverage|auto|hotel|textile/.test(i)) return 'consumer';
  if (/industr|machinery|aerospace|construction|chemical/.test(i)) return 'industry';
  return 'other';
};
