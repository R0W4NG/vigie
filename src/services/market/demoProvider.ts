import { getMarket } from '../../data/markets';
import { findDemoStock, SECTORS, UNIVERSE } from '../../data/universe';
import type { DemoStock } from '../../data/universe';
import type { CalendarEvent, NewsItem, Period, PricePoint, Quote, Stock } from '../../models/types';
import {
  addDays,
  dateKey,
  isTradingDay,
  nthWeekday,
  previousTradingDay,
  sessionBounds,
  zonedParts,
} from '../marketHours';

import type { MarketDataProvider } from './provider';
import { gaussian, hashString, normalizeText, seededRandom } from './provider';

// ============================================================================
// FOURNISSEUR DE DÉMONSTRATION — TOUTES LES DONNÉES SONT FICTIVES.
// Les cours sont générés par une marche aléatoire DÉTERMINISTE : le cours d'une action
// à une date donnée est toujours le même (graphiques stables d'un lancement à l'autre).
// Les jours de bourse suivent le vrai calendrier des marchés (week-ends et fériés).
// ============================================================================

const EPOCH = '2023-01-02'; // début de l'historique de démo
const REFERENCE = '2026-12-01'; // date où le cours "tend" vers basePrice
const YEARLY_DRIFT = 0.06; // tendance de fond fictive : +6 % par an
const MEAN_REVERSION = 0.03; // rappel vers la tendance (évite des cours absurdes)

interface DailySeries {
  keys: string[];
  closes: number[];
  times: number[]; // heure de clôture (UTC) de chaque séance
}

const dailyCache = new Map<string, DailySeries>();

const yearsBetween = (a: string, b: string) => (Date.parse(b) - Date.parse(a)) / (365.25 * 86400000);

const marketToday = (stock: DemoStock, now: Date) => zonedParts(now, getMarket(stock.market).timezone).key;

/** Clôtures journalières de EPOCH jusqu'à aujourd'hui (inclus si jour de bourse) */
const dailySeries = (stock: DemoStock, now: Date): DailySeries => {
  const today = marketToday(stock, now);
  const cacheKey = `${stock.symbol}|${today}`;
  const cached = dailyCache.get(cacheKey);
  if (cached) return cached;

  const rand = seededRandom(hashString(stock.symbol));
  const series: DailySeries = { keys: [], closes: [], times: [] };
  let logPrice = Math.log(stock.basePrice * Math.exp(-YEARLY_DRIFT * yearsBetween(EPOCH, REFERENCE)));
  const close = getMarket(stock.market).close;
  const tz = getMarket(stock.market).timezone;

  for (let key = EPOCH; key <= today; key = addDays(key, 1)) {
    if (!isTradingDay(stock.market, key)) continue;
    const target = Math.log(stock.basePrice) + YEARLY_DRIFT * yearsBetween(REFERENCE, key);
    logPrice += stock.volatility * gaussian(rand) - MEAN_REVERSION * (logPrice - target);
    series.keys.push(key);
    series.closes.push(Math.exp(logPrice));
    // Heure de clôture approximative : on évite un calcul de fuseau par jour (performances)
    series.times.push(Date.parse(`${key}T${close}:00Z`) - tzOffsetHours(tz, key) * 3600000);
  }
  dailyCache.set(cacheKey, series);
  return series;
};

/** Décalage horaire approximatif (heure d'été comprise) pour dater les clôtures */
const tzOffsetHours = (tz: string, key: string) => {
  const noon = new Date(`${key}T12:00:00Z`);
  const p = zonedParts(noon, tz);
  return p.hh - 12 + (p.key > key ? 24 : p.key < key ? -24 : 0);
};

/** Cours minute par minute d'une séance, qui relie la clôture de la veille à celle du jour */
const intraday = (stock: DemoStock, key: string, series: DailySeries): PricePoint[] => {
  const index = series.keys.indexOf(key);
  if (index < 1) return [];
  const prev = series.closes[index - 1];
  const closeValue = series.closes[index];
  const { open, close } = sessionBounds(stock.market, key);
  const minutes = Math.round((close.getTime() - open.getTime()) / 60000);
  const rand = seededRandom(hashString(stock.symbol + key));
  const sigma = stock.volatility / Math.sqrt(minutes);

  const walk = [0];
  for (let i = 1; i <= minutes; i++) walk.push(walk[i - 1] + sigma * gaussian(rand));
  const targetLog = Math.log(closeValue / prev);
  // "Pont brownien" : on corrige la marche pour qu'elle finisse exactement sur la clôture
  return walk.map((w, i) => ({
    t: open.getTime() + i * 60000,
    v: prev * Math.exp(w - (i / minutes) * (walk[minutes] - targetLog)),
  }));
};

const sample = <T>(arr: T[], max: number) => {
  if (arr.length <= max) return arr;
  const step = arr.length / max;
  const result = Array.from({ length: max }, (_, i) => arr[Math.floor(i * step)]);
  result[result.length - 1] = arr[arr.length - 1];
  return result;
};

const toStock = ({ basePrice: _b, volatility: _v, dividend: _d, earningsMonths: _e, ...stock }: DemoStock): Stock =>
  stock;

export const createDemoProvider = (now: () => Date = () => new Date()): MarketDataProvider => {
  /** Dernière séance commencée (aujourd'hui si la bourse a ouvert, sinon la précédente) */
  const currentSession = (stock: DemoStock) => {
    const n = now();
    const today = marketToday(stock, n);
    if (isTradingDay(stock.market, today) && n.getTime() >= sessionBounds(stock.market, today).open.getTime()) {
      return today;
    }
    return previousTradingDay(stock.market, addDays(today, -1));
  };

  const quoteOf = (stock: DemoStock): Quote => {
    const n = now();
    const series = dailySeries(stock, n);
    const session = currentSession(stock);
    const index = series.keys.indexOf(session);
    const previousClose = series.closes[index - 1];
    const points = intraday(stock, session, series);
    // Séance en cours : cours de la minute actuelle ; séance terminée : clôture
    const live = points.filter((p) => p.t <= n.getTime());
    const last = live.length > 0 ? live[live.length - 1] : points[points.length - 1];
    const price = last.v;
    const todays = live.length > 0 ? live : points;
    return {
      symbol: stock.symbol,
      price,
      previousClose,
      change: price - previousClose,
      changePct: ((price - previousClose) / previousClose) * 100,
      high: Math.max(...todays.map((p) => p.v)),
      low: Math.min(...todays.map((p) => p.v)),
      time: last.t,
      isDemo: true,
    };
  };

  const history = (stock: DemoStock, period: Period): PricePoint[] => {
    const n = now();
    const series = dailySeries(stock, n);
    const nowT = n.getTime();
    if (period === '1D' || period === '1W') {
      const sessions = period === '1D' ? 1 : 5;
      const keys: string[] = [];
      let key = currentSession(stock);
      while (keys.length < sessions) {
        keys.unshift(key);
        key = previousTradingDay(stock.market, addDays(key, -1));
      }
      const step = period === '1D' ? 5 : 30; // une valeur toutes les 5 ou 30 minutes
      return keys.flatMap((k) =>
        intraday(stock, k, series).filter((p, i, all) => p.t <= nowT && (i % step === 0 || i === all.length - 1)),
      );
    }
    const days = period === '1M' ? 31 : period === '1Y' ? 366 : Infinity;
    const points: PricePoint[] = [];
    for (let i = 0; i < series.keys.length; i++) {
      if (nowT - series.times[i] <= days * 86400000)
        points.push({ t: Math.min(series.times[i], nowT), v: series.closes[i] });
    }
    // Le dernier point = le cours actuel (séance en cours)
    const q = quoteOf(stock);
    if (points.length > 0 && points[points.length - 1].t < q.time) points.push({ t: q.time, v: q.price });
    return sample(points, 260);
  };

  // ---------------------------------------------------------------------------
  // Actualités et calendrier de démonstration (fictifs, traduits via i18n)
  // ---------------------------------------------------------------------------

  const nextDateInMonth = (
    from: string,
    months: number[],
    day: (m: number, y: number) => number,
    horizonDays: number,
  ) => {
    const results: string[] = [];
    const [fy, fm] = from.split('-').map(Number);
    for (let i = 0; i < Math.ceil(horizonDays / 28) + 1; i++) {
      const m = ((fm - 1 + i) % 12) + 1;
      const y = fy + Math.floor((fm - 1 + i) / 12);
      if (!months.includes(m)) continue;
      const key = dateKey(y, m, day(m, y));
      if (key >= from && key <= addDays(from, horizonDays)) results.push(key);
    }
    return results;
  };

  const calendarFor = (symbols: string[], from: string, to: string): CalendarEvent[] => {
    const horizon = Math.max(0, Math.round((Date.parse(to) - Date.parse(from)) / 86400000));
    const events: CalendarEvent[] = [];
    for (const symbol of symbols) {
      const stock = findDemoStock(symbol);
      if (!stock) continue;
      const h = hashString(symbol);
      if (stock.dividend) {
        const perPayment = stock.dividend.perShare / stock.dividend.months.length;
        nextDateInMonth(from, stock.dividend.months, () => 8 + (h % 15), horizon).forEach((date) =>
          events.push({
            id: `div-${symbol}-${date}`,
            date,
            type: 'DIVIDEND',
            symbol,
            i18nKey: 'calendar.events.dividend',
            params: { name: stock.name, amount: `${perPayment.toFixed(2)} ${stock.currency}` },
            isDemo: true,
          }),
        );
      }
      nextDateInMonth(from, stock.earningsMonths, () => 18 + (h % 9), horizon).forEach((date) =>
        events.push({
          id: `earn-${symbol}-${date}`,
          date,
          type: 'EARNINGS',
          symbol,
          i18nKey: 'calendar.events.earnings',
          params: { name: stock.name },
          isDemo: true,
        }),
      );
    }
    // Événements économiques génériques (dates fictives)
    const eco: { key: string; months: number[]; day: (m: number, y: number) => number }[] = [
      { key: 'snb', months: [3, 6, 9, 12], day: (m, y) => Number(nthWeekday(y, m, 4, 3).slice(8)) },
      { key: 'ecb', months: [1, 3, 4, 6, 7, 9, 10, 12], day: (m, y) => Number(nthWeekday(y, m, 4, 2).slice(8)) },
      { key: 'fed', months: [1, 3, 5, 6, 7, 9, 10, 12], day: (m, y) => Number(nthWeekday(y, m, 3, 3).slice(8)) },
      {
        key: 'cpi',
        months: [1, 2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 12],
        day: (m, y) => Number(nthWeekday(y, m, 2, 2).slice(8)),
      },
      { key: 'ipo', months: [2, 5, 9, 11], day: () => 25 },
    ];
    eco.forEach((e) =>
      nextDateInMonth(from, e.months, e.day, horizon).forEach((date) =>
        events.push({
          id: `eco-${e.key}-${date}`,
          date,
          type: e.key === 'ipo' ? 'IPO' : 'ECONOMIC',
          i18nKey: `calendar.events.${e.key}`,
          isDemo: true,
        }),
      ),
    );
    return events.sort((a, b) => (a.date < b.date ? -1 : 1));
  };

  const newsFor = (symbols: string[]): NewsItem[] => {
    const n = now();
    const today = n.toISOString().slice(0, 10);
    const items: NewsItem[] = [];
    const hoursAgo = (h: number) => n.getTime() - h * 3600000;
    const stocks = symbols
      .map(findDemoStock)
      .filter((s): s is DemoStock => !!s)
      .slice(0, 8);

    stocks.forEach((stock, i) => {
      const h = hashString(stock.symbol + today);
      const params = { name: stock.name, symbol: stock.symbol, sectorKey: stock.sector };
      items.push({
        id: `n-co-${stock.symbol}-${today}`,
        category: 'portfolio',
        symbols: [stock.symbol],
        datetime: hoursAgo(1 + i * 3 + (h % 3)),
        source: 'Vigie Démo',
        i18nKey: `demoNews.company${(h % 4) + 1}`,
        params,
        sponsored: false,
        isDemo: true,
      });
      const next = calendarFor([stock.symbol], today, addDays(today, 60));
      const div = next.find((e) => e.type === 'DIVIDEND');
      if (div) {
        items.push({
          id: `n-div-${stock.symbol}-${div.date}`,
          category: 'dividends',
          symbols: [stock.symbol],
          datetime: hoursAgo(5 + i * 4),
          source: 'Vigie Démo',
          i18nKey: 'demoNews.dividend',
          params: { ...params, date: div.date, amount: div.params!.amount },
          sponsored: false,
          isDemo: true,
        });
      }
      const earn = next.find((e) => e.type === 'EARNINGS');
      if (earn) {
        items.push({
          id: `n-earn-${stock.symbol}-${earn.date}`,
          category: 'portfolio',
          symbols: [stock.symbol],
          datetime: hoursAgo(8 + i * 5),
          source: 'Vigie Démo',
          i18nKey: 'demoNews.earnings',
          params: { ...params, date: earn.date },
          sponsored: false,
          isDemo: true,
        });
      }
    });

    // Secteurs absents du portefeuille → information de diversification (pas une recommandation)
    const owned = new Set(stocks.map((s) => s.sector));
    const missing = SECTORS.filter((s) => s !== 'other' && !owned.has(s));
    if (missing.length > 0 && stocks.length > 0) {
      items.push({
        id: `n-div-sector-${missing[0]}`,
        category: 'opportunities',
        symbols: [],
        datetime: hoursAgo(10),
        source: 'Vigie',
        i18nKey: 'demoNews.diversify',
        params: { sectorKey: missing[0] },
        sponsored: false,
        isDemo: true,
      });
    }

    const generic: [string, NewsItem['category'], number, boolean][] = [
      ['centralBank', 'economy', 2, false],
      ['inflation', 'economy', 6, false],
      ['markets', 'general', 3, false],
      ['sector', 'general', 12, false],
      ['ipo', 'opportunities', 20, false],
      ['education1', 'education', 26, false],
      ['education2', 'education', 50, false],
      ['partner', 'partners', 4, true],
      ['broker', 'brokers', 9, true],
    ];
    generic.forEach(([key, category, h, sponsored]) =>
      items.push({
        id: `n-${key}-${today}`,
        category,
        symbols: [],
        datetime: hoursAgo(h),
        source: sponsored ? 'Partenaire (exemple)' : 'Vigie Démo',
        i18nKey: `demoNews.${key}`,
        params: { sectorKey: SECTORS[hashString(today) % 6] },
        sponsored,
        isDemo: true,
      }),
    );
    return items.sort((a, b) => b.datetime - a.datetime);
  };

  return {
    mode: 'demo',
    listStocks: async () => UNIVERSE.map(toStock),
    search: async (query) => {
      const q = normalizeText(query);
      if (!q) return [];
      return UNIVERSE.filter((s) => normalizeText(s.symbol).includes(q) || normalizeText(s.name).includes(q))
        .slice(0, 15)
        .map(toStock);
    },
    getStock: async (symbol) => {
      const s = findDemoStock(symbol);
      return s ? toStock(s) : null;
    },
    getQuotes: async (symbols) => {
      const result: Record<string, Quote> = {};
      symbols.forEach((symbol) => {
        const s = findDemoStock(symbol);
        if (s) result[s.symbol] = quoteOf(s);
      });
      return result;
    },
    getHistory: async (symbol, period) => {
      const s = findDemoStock(symbol);
      return s ? history(s, period) : null;
    },
    getNews: async (symbols) => newsFor(symbols),
    getCalendar: async (symbols, from, to) => calendarFor(symbols, from, to),
  };
};
