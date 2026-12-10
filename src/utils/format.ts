import type { Language } from '../models/types';

// Mise en forme des nombres, montants et dates selon la langue choisie.
// Intl.NumberFormat gère automatiquement les séparateurs (48'215.40 / 48,215.40…).

export const localeOf = (language: Language) => (language === 'fr' ? 'fr-CH' : 'en-US');

export const MASK = '••••••';

const nf = new Map<string, Intl.NumberFormat>();
const numberFormat = (locale: string, options: Intl.NumberFormatOptions) => {
  const key = locale + JSON.stringify(options);
  let f = nf.get(key);
  if (!f) {
    f = new Intl.NumberFormat(locale, options);
    nf.set(key, f);
  }
  return f;
};

export const formatMoney = (
  value: number,
  currency: string,
  locale: string,
  opts: { sign?: boolean; compact?: boolean } = {},
) => {
  const decimals = currency === 'JPY' ? 0 : 2;
  return numberFormat(locale, {
    style: 'currency',
    currency,
    minimumFractionDigits: opts.compact ? 0 : decimals,
    maximumFractionDigits: opts.compact ? 1 : decimals,
    notation: opts.compact ? 'compact' : 'standard',
    signDisplay: opts.sign ? 'exceptZero' : 'auto',
  }).format(value);
};

export const formatPct = (value: number, locale: string, sign = true) =>
  numberFormat(locale, {
    style: 'percent',
    minimumFractionDigits: 2,
    maximumFractionDigits: 2,
    signDisplay: sign ? 'exceptZero' : 'auto',
  }).format(value / 100);

export const formatNumber = (value: number, locale: string, maxDecimals = 4) =>
  numberFormat(locale, { maximumFractionDigits: maxDecimals }).format(value);

export const formatDate = (date: string | number | Date, locale: string, timeZone?: string) =>
  new Intl.DateTimeFormat(locale, { day: '2-digit', month: 'short', year: 'numeric', timeZone }).format(
    typeof date === 'string' ? new Date(`${date}T12:00:00Z`) : date,
  );

export const formatShortDate = (date: string | number | Date, locale: string, timeZone?: string) =>
  new Intl.DateTimeFormat(locale, { day: 'numeric', month: 'short', timeZone }).format(
    typeof date === 'string' ? new Date(`${date}T12:00:00Z`) : date,
  );

export const formatTime = (date: number | Date, locale: string, timeZone?: string) =>
  new Intl.DateTimeFormat(locale, { hour: '2-digit', minute: '2-digit', timeZone }).format(date);

export const formatDateTime = (date: number | Date, locale: string, timeZone?: string) =>
  new Intl.DateTimeFormat(locale, {
    weekday: 'short',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
    timeZone,
  }).format(date);

/** "il y a 3 h", "in 2 days"… */
export const formatRelative = (t: number, locale: string, now = Date.now()) => {
  const rtf = new Intl.RelativeTimeFormat(locale, { numeric: 'auto' });
  const diff = (t - now) / 1000;
  const abs = Math.abs(diff);
  if (abs < 3600) return rtf.format(Math.round(diff / 60), 'minute');
  if (abs < 86400) return rtf.format(Math.round(diff / 3600), 'hour');
  return rtf.format(Math.round(diff / 86400), 'day');
};

/** Nombre saisi dans un champ : accepte "12,5" et "12.5" */
export const parseDecimal = (input: string | number | null | undefined) => {
  if (input === null || input === undefined) return NaN;
  const s = String(input).trim().replace(/\s|'/g, '').replace(',', '.');
  return s === '' ? NaN : Number(s);
};

export const todayKey = () => {
  const d = new Date();
  return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
};

export const uid = () =>
  typeof crypto !== 'undefined' && 'randomUUID' in crypto
    ? crypto.randomUUID()
    : `${Date.now().toString(36)}-${Math.random().toString(36).slice(2)}`;
