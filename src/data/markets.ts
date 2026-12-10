import type { MarketId } from '../models/types';

// Définition des places boursières : horaires LOCAUX, fuseau horaire et jours fériés.
// Les jours fériés sont décrits par des RÈGLES (ex. "3e lundi de janvier", "Pâques - 2 jours")
// pour fonctionner chaque année sans mise à jour.
//
// Sources officielles (à consulter pour vérifier / mettre à jour) :
//  - SIX Swiss Exchange : https://www.six-group.com/fr/products-services/the-swiss-stock-exchange/market-data/news-tools/trading-currency-holiday-calendar.html
//  - Euronext           : https://www.euronext.com/fr/trade/trading-hours-holidays
//  - Xetra (Deutsche Börse) : https://www.xetra.com/xetra-en/newsroom/trading-calendar
//  - London Stock Exchange  : https://www.londonstockexchange.com/equities-trading/business-days
//  - NYSE               : https://www.nyse.com/markets/hours-calendars
//  - Japan Exchange Group   : https://www.jpx.co.jp/english/corporate/about-jpx/calendar/
//
// Limites connues (documentées dans le README) : les demi-journées (ex. veille de Noël à New York)
// ne sont pas gérées, et les fermetures exceptionnelles doivent être ajoutées dans EXCEPTIONAL_CLOSURES.

export type HolidayRule =
  | { type: 'fixed'; month: number; day: number; observed?: 'us' | 'uk' }
  | { type: 'easter'; offset: number } // jours après le dimanche de Pâques (-2 = Vendredi saint)
  | { type: 'nthWeekday'; month: number; weekday: number; n: number } // weekday : 0 = dimanche ; n = -1 → dernier
  | { type: 'japan' }; // jours fériés japonais (calcul complet dans marketHours.ts)

export interface MarketDefinition {
  id: MarketId;
  name: string;
  city: string;
  flag: string;
  region: 'CH' | 'EU' | 'US' | 'ASIA';
  timezone: string; // fuseau IANA
  open: string; // HH:MM (heure locale)
  close: string;
  lunch?: { start: string; end: string }; // pause de midi (Tokyo)
  holidays: HolidayRule[];
}

export const MARKETS: MarketDefinition[] = [
  {
    id: 'SIX',
    name: 'SIX Swiss Exchange',
    city: 'Zurich',
    flag: '🇨🇭',
    region: 'CH',
    timezone: 'Europe/Zurich',
    open: '09:00',
    close: '17:30',
    holidays: [
      { type: 'fixed', month: 1, day: 1 },
      { type: 'fixed', month: 1, day: 2 }, // Saint-Berchtold
      { type: 'easter', offset: -2 }, // Vendredi saint
      { type: 'easter', offset: 1 }, // Lundi de Pâques
      { type: 'fixed', month: 5, day: 1 },
      { type: 'easter', offset: 39 }, // Ascension
      { type: 'easter', offset: 50 }, // Lundi de Pentecôte
      { type: 'fixed', month: 8, day: 1 }, // Fête nationale
      { type: 'fixed', month: 12, day: 24 },
      { type: 'fixed', month: 12, day: 25 },
      { type: 'fixed', month: 12, day: 26 },
      { type: 'fixed', month: 12, day: 31 },
    ],
  },
  {
    id: 'EURONEXT',
    name: 'Euronext Paris',
    city: 'Paris',
    flag: '🇫🇷',
    region: 'EU',
    timezone: 'Europe/Paris',
    open: '09:00',
    close: '17:30',
    holidays: [
      { type: 'fixed', month: 1, day: 1 },
      { type: 'easter', offset: -2 },
      { type: 'easter', offset: 1 },
      { type: 'fixed', month: 5, day: 1 },
      { type: 'fixed', month: 12, day: 25 },
      { type: 'fixed', month: 12, day: 26 },
    ],
  },
  {
    id: 'XETRA',
    name: 'Xetra',
    city: 'Francfort',
    flag: '🇩🇪',
    region: 'EU',
    timezone: 'Europe/Berlin',
    open: '09:00',
    close: '17:30',
    holidays: [
      { type: 'fixed', month: 1, day: 1 },
      { type: 'easter', offset: -2 },
      { type: 'easter', offset: 1 },
      { type: 'fixed', month: 5, day: 1 },
      { type: 'fixed', month: 12, day: 24 },
      { type: 'fixed', month: 12, day: 25 },
      { type: 'fixed', month: 12, day: 26 },
      { type: 'fixed', month: 12, day: 31 },
    ],
  },
  {
    id: 'LSE',
    name: 'London Stock Exchange',
    city: 'Londres',
    flag: '🇬🇧',
    region: 'EU',
    timezone: 'Europe/London',
    open: '08:00',
    close: '16:30',
    holidays: [
      { type: 'fixed', month: 1, day: 1, observed: 'uk' },
      { type: 'easter', offset: -2 },
      { type: 'easter', offset: 1 },
      { type: 'nthWeekday', month: 5, weekday: 1, n: 1 }, // Early May bank holiday
      { type: 'nthWeekday', month: 5, weekday: 1, n: -1 }, // Spring bank holiday
      { type: 'nthWeekday', month: 8, weekday: 1, n: -1 }, // Summer bank holiday
      { type: 'fixed', month: 12, day: 25, observed: 'uk' },
      { type: 'fixed', month: 12, day: 26, observed: 'uk' },
    ],
  },
  {
    id: 'NYSE',
    name: 'NYSE / Nasdaq',
    city: 'New York',
    flag: '🇺🇸',
    region: 'US',
    timezone: 'America/New_York',
    open: '09:30',
    close: '16:00',
    holidays: [
      { type: 'fixed', month: 1, day: 1, observed: 'us' },
      { type: 'nthWeekday', month: 1, weekday: 1, n: 3 }, // Martin Luther King Jr. Day
      { type: 'nthWeekday', month: 2, weekday: 1, n: 3 }, // Presidents' Day
      { type: 'easter', offset: -2 }, // Good Friday
      { type: 'nthWeekday', month: 5, weekday: 1, n: -1 }, // Memorial Day
      { type: 'fixed', month: 6, day: 19, observed: 'us' }, // Juneteenth
      { type: 'fixed', month: 7, day: 4, observed: 'us' }, // Independence Day
      { type: 'nthWeekday', month: 9, weekday: 1, n: 1 }, // Labor Day
      { type: 'nthWeekday', month: 11, weekday: 4, n: 4 }, // Thanksgiving
      { type: 'fixed', month: 12, day: 25, observed: 'us' },
    ],
  },
  {
    id: 'TSE',
    name: 'Tokyo Stock Exchange',
    city: 'Tokyo',
    flag: '🇯🇵',
    region: 'ASIA',
    timezone: 'Asia/Tokyo',
    open: '09:00',
    close: '15:30',
    lunch: { start: '11:30', end: '12:30' },
    holidays: [
      { type: 'japan' },
      // La bourse de Tokyo ferme aussi du 31 décembre au 3 janvier
      { type: 'fixed', month: 12, day: 31 },
      { type: 'fixed', month: 1, day: 2 },
      { type: 'fixed', month: 1, day: 3 },
    ],
  },
];

/**
 * Fermetures exceptionnelles (événements imprévus, deuil national, panne…).
 * Format : { market, date: 'AAAA-MM-JJ', reason }.
 * À compléter manuellement, ou à remplacer par l'API "market-holiday" de Finnhub en mode réel.
 */
export const EXCEPTIONAL_CLOSURES: { market: MarketId; date: string; reason: string }[] = [];

export const getMarket = (id: MarketId): MarketDefinition => MARKETS.find((m) => m.id === id)!;
