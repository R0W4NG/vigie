import { EXCEPTIONAL_CLOSURES, getMarket, MARKETS } from '../data/markets';
import type { MarketDefinition } from '../data/markets';
import type { MarketId } from '../models/types';

// ============================================================================
// Horaires des marchés : jours fériés, fuseaux horaires, ouverture / fermeture.
// Aucune bibliothèque externe : on utilise Intl (intégré au navigateur et à Android).
// ============================================================================

const pad = (n: number) => String(n).padStart(2, '0');

/** Date "civile" au format AAAA-MM-JJ */
export const dateKey = (y: number, m: number, d: number) => `${y}-${pad(m)}-${pad(d)}`;

const parseKey = (key: string) => {
  const [y, m, d] = key.split('-').map(Number);
  return { y, m, d };
};

/** Jour de la semaine (0 = dimanche … 6 = samedi) d'une date civile */
export const weekdayOf = (key: string) => {
  const { y, m, d } = parseKey(key);
  return new Date(Date.UTC(y, m - 1, d)).getUTCDay();
};

export const addDays = (key: string, n: number) => {
  const { y, m, d } = parseKey(key);
  const date = new Date(Date.UTC(y, m - 1, d + n));
  return dateKey(date.getUTCFullYear(), date.getUTCMonth() + 1, date.getUTCDate());
};

const isWeekend = (key: string) => {
  const wd = weekdayOf(key);
  return wd === 0 || wd === 6;
};

/** Dimanche de Pâques (algorithme grégorien "anonyme" de Meeus/Jones/Butcher) */
export const easterSunday = (y: number): string => {
  const a = y % 19;
  const b = Math.floor(y / 100);
  const c = y % 100;
  const d = Math.floor(b / 4);
  const e = b % 4;
  const f = Math.floor((b + 8) / 25);
  const g = Math.floor((b - f + 1) / 3);
  const h = (19 * a + b - d - g + 15) % 30;
  const i = Math.floor(c / 4);
  const k = c % 4;
  const l = (32 + 2 * e + 2 * i - h - k) % 7;
  const m = Math.floor((a + 11 * h + 22 * l) / 451);
  const month = Math.floor((h + l - 7 * m + 114) / 31);
  const day = ((h + l - 7 * m + 114) % 31) + 1;
  return dateKey(y, month, day);
};

/** n-ième jour de la semaine d'un mois (n = -1 : le dernier). Ex. 3e lundi de janvier */
export const nthWeekday = (y: number, month: number, weekday: number, n: number): string => {
  if (n > 0) {
    const first = weekdayOf(dateKey(y, month, 1));
    const day = 1 + ((weekday - first + 7) % 7) + (n - 1) * 7;
    return dateKey(y, month, day);
  }
  const lastDay = new Date(Date.UTC(y, month, 0)).getUTCDate();
  const last = weekdayOf(dateKey(y, month, lastDay));
  return dateKey(y, month, lastDay - ((last - weekday + 7) % 7));
};

/** Jours fériés nationaux japonais (règles officielles, équinoxes par formule astronomique) */
export const japanHolidays = (y: number): Set<string> => {
  const vernal = Math.floor(20.8431 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  const autumnal = Math.floor(23.2488 + 0.242194 * (y - 1980) - Math.floor((y - 1980) / 4));
  const set = new Set<string>([
    dateKey(y, 1, 1),
    nthWeekday(y, 1, 1, 2), // Jour de la majorité
    dateKey(y, 2, 11),
    dateKey(y, 2, 23),
    dateKey(y, 3, vernal),
    dateKey(y, 4, 29),
    dateKey(y, 5, 3),
    dateKey(y, 5, 4),
    dateKey(y, 5, 5),
    nthWeekday(y, 7, 1, 3), // Jour de la mer
    dateKey(y, 8, 11),
    nthWeekday(y, 9, 1, 3), // Respect des personnes âgées
    dateKey(y, 9, autumnal),
    nthWeekday(y, 10, 1, 2), // Jour du sport
    dateKey(y, 11, 3),
    dateKey(y, 11, 23),
  ]);
  // "Jour férié des citoyens" : un jour pris en sandwich entre deux jours fériés devient férié
  for (const key of [...set]) {
    const between = addDays(key, 1);
    if (!set.has(between) && set.has(addDays(key, 2)) && weekdayOf(between) !== 0) set.add(between);
  }
  // Jour de remplacement : un férié tombant un dimanche est reporté au prochain jour non férié
  for (const key of [...set].sort()) {
    if (weekdayOf(key) === 0) {
      let next = addDays(key, 1);
      while (set.has(next)) next = addDays(next, 1);
      set.add(next);
    }
  }
  return set;
};

const holidayCache = new Map<string, Set<string>>();

/** Tous les jours de fermeture (hors week-ends) d'un marché pour une année */
export const holidaysFor = (marketId: MarketId, y: number): Set<string> => {
  const cacheKey = `${marketId}-${y}`;
  const cached = holidayCache.get(cacheKey);
  if (cached) return cached;

  const market = getMarket(marketId);
  const set = new Set<string>();
  const ukWeekend: string[] = []; // fériés anglais tombant un week-end, reportés ensuite

  for (const rule of market.holidays) {
    if (rule.type === 'fixed') {
      const key = dateKey(y, rule.month, rule.day);
      const wd = weekdayOf(key);
      if (rule.observed === 'us' && wd === 6) {
        // Samedi → vendredi, sauf le Nouvel An (le NYSE ne ferme pas le 31 décembre)
        if (!(rule.month === 1 && rule.day === 1)) set.add(addDays(key, -1));
      } else if (rule.observed === 'us' && wd === 0) {
        set.add(addDays(key, 1)); // dimanche → lundi
      } else if (rule.observed === 'uk' && (wd === 0 || wd === 6)) {
        ukWeekend.push(key);
      } else {
        set.add(key);
      }
    } else if (rule.type === 'easter') {
      set.add(addDays(easterSunday(y), rule.offset));
    } else if (rule.type === 'nthWeekday') {
      set.add(nthWeekday(y, rule.month, rule.weekday, rule.n));
    } else if (rule.type === 'japan') {
      japanHolidays(y).forEach((k) => set.add(k));
    }
  }
  // Règle anglaise : report au prochain jour ouvrable qui n'est pas déjà férié
  for (const key of ukWeekend.sort()) {
    let next = addDays(key, 1);
    while (isWeekend(next) || set.has(next)) next = addDays(next, 1);
    set.add(next);
  }
  EXCEPTIONAL_CLOSURES.filter((c) => c.market === marketId && c.date.startsWith(String(y))).forEach((c) =>
    set.add(c.date),
  );

  holidayCache.set(cacheKey, set);
  return set;
};

export const isHoliday = (marketId: MarketId, key: string) => holidaysFor(marketId, parseKey(key).y).has(key);

export const isTradingDay = (marketId: MarketId, key: string) => !isWeekend(key) && !isHoliday(marketId, key);

// ---------------------------------------------------------------------------
// Fuseaux horaires
// ---------------------------------------------------------------------------

const formatterCache = new Map<string, Intl.DateTimeFormat>();
const getFormatter = (tz: string) => {
  let f = formatterCache.get(tz);
  if (!f) {
    f = new Intl.DateTimeFormat('en-US', {
      timeZone: tz,
      hourCycle: 'h23',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
    });
    formatterCache.set(tz, f);
  }
  return f;
};

/** Date et heure "murales" d'un instant dans un fuseau horaire */
export const zonedParts = (instant: Date, tz: string) => {
  const parts = Object.fromEntries(
    getFormatter(tz)
      .formatToParts(instant)
      .map((p) => [p.type, p.value]),
  );
  return {
    y: Number(parts.year),
    m: Number(parts.month),
    d: Number(parts.day),
    hh: Number(parts.hour),
    mm: Number(parts.minute),
    ss: Number(parts.second),
    key: dateKey(Number(parts.year), Number(parts.month), Number(parts.day)),
  };
};

/** Décalage (ms) d'un fuseau par rapport à UTC à un instant donné (ex. +1 h à Zurich en hiver) */
const tzOffset = (ts: number, tz: string) => {
  const p = zonedParts(new Date(ts), tz);
  const asUtc = Date.UTC(p.y, p.m - 1, p.d, p.hh, p.mm, p.ss);
  return asUtc - Math.floor(ts / 1000) * 1000;
};

/** Convertit "2026-12-08 09:30 à New York" en instant UTC (gère l'heure d'été) */
export const zonedToUtc = (key: string, time: string, tz: string): Date => {
  const { y, m, d } = parseKey(key);
  const [hh, mm] = time.split(':').map(Number);
  const guess = Date.UTC(y, m - 1, d, hh, mm);
  const first = guess - tzOffset(guess, tz);
  return new Date(guess - tzOffset(first, tz));
};

// ---------------------------------------------------------------------------
// Statut d'un marché
// ---------------------------------------------------------------------------

export type MarketState = 'open' | 'closed' | 'lunch';

export interface MarketStatus {
  market: MarketDefinition;
  state: MarketState;
  /** Prochaine ouverture (ou reprise après la pause de midi) */
  nextOpen?: Date;
  /** Prochaine fermeture (ou début de la pause de midi) si le marché est ouvert */
  closesAt?: Date;
  /** Raison de la fermeture aujourd'hui */
  closedReason?: 'weekend' | 'holiday' | 'afterHours' | 'beforeOpen';
}

export const sessionBounds = (marketId: MarketId, key: string) => {
  const market = getMarket(marketId);
  return {
    open: zonedToUtc(key, market.open, market.timezone),
    close: zonedToUtc(key, market.close, market.timezone),
    lunchStart: market.lunch ? zonedToUtc(key, market.lunch.start, market.timezone) : undefined,
    lunchEnd: market.lunch ? zonedToUtc(key, market.lunch.end, market.timezone) : undefined,
  };
};

/** Prochain jour de bourse à partir de `key` (inclus) */
export const nextTradingDay = (marketId: MarketId, key: string): string => {
  let k = key;
  for (let i = 0; i < 30; i++) {
    if (isTradingDay(marketId, k)) return k;
    k = addDays(k, 1);
  }
  return k;
};

/** Dernier jour de bourse jusqu'à `key` (inclus) */
export const previousTradingDay = (marketId: MarketId, key: string): string => {
  let k = key;
  for (let i = 0; i < 30; i++) {
    if (isTradingDay(marketId, k)) return k;
    k = addDays(k, -1);
  }
  return k;
};

export const getMarketStatus = (marketId: MarketId, now: Date = new Date()): MarketStatus => {
  const market = getMarket(marketId);
  const today = zonedParts(now, market.timezone).key;
  const t = now.getTime();

  if (isTradingDay(marketId, today)) {
    const s = sessionBounds(marketId, today);
    if (t < s.open.getTime()) return { market, state: 'closed', nextOpen: s.open, closedReason: 'beforeOpen' };
    if (t < s.close.getTime()) {
      if (s.lunchStart && s.lunchEnd && t >= s.lunchStart.getTime() && t < s.lunchEnd.getTime()) {
        return { market, state: 'lunch', nextOpen: s.lunchEnd, closesAt: s.close };
      }
      const closesAt = s.lunchStart && t < s.lunchStart.getTime() ? s.lunchStart : s.close;
      return { market, state: 'open', closesAt };
    }
    const next = nextTradingDay(marketId, addDays(today, 1));
    return { market, state: 'closed', nextOpen: sessionBounds(marketId, next).open, closedReason: 'afterHours' };
  }

  const next = nextTradingDay(marketId, addDays(today, 1));
  return {
    market,
    state: 'closed',
    nextOpen: sessionBounds(marketId, next).open,
    closedReason: isWeekend(today) ? 'weekend' : 'holiday',
  };
};

/** Toutes les ouvertures d'un marché entre `from` et `from + days` (pour programmer les notifications) */
export const upcomingOpenings = (marketId: MarketId, from: Date, days: number): Date[] => {
  const market = getMarket(marketId);
  const start = zonedParts(from, market.timezone).key;
  const result: Date[] = [];
  for (let i = 0; i <= days; i++) {
    const key = addDays(start, i);
    if (!isTradingDay(marketId, key)) continue;
    const open = sessionBounds(marketId, key).open;
    if (open.getTime() > from.getTime()) result.push(open);
  }
  return result;
};

export const allMarketStatuses = (ids: MarketId[] = MARKETS.map((m) => m.id), now = new Date()) =>
  ids.map((id) => getMarketStatus(id, now));
