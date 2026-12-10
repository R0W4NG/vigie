import { useMemo } from 'react';

import { useApp } from '../context/AppContext';
import {
  formatDate,
  formatDateTime,
  formatMoney,
  formatNumber,
  formatPct,
  formatRelative,
  formatShortDate,
  formatTime,
  localeOf,
  MASK,
} from '../utils/format';

/**
 * Fonctions de mise en forme liées aux réglages de l'utilisateur :
 * langue, devise, fuseau horaire et MODE DISCRET (montants masqués).
 */
export const useFormat = () => {
  const { settings } = useApp();
  return useMemo(() => {
    const locale = localeOf(settings.language);
    const tz = settings.timezone;
    const hide = settings.discreet;
    return {
      locale,
      /** Montant dans la devise de l'utilisateur */
      money: (v: number, opts?: { sign?: boolean; compact?: boolean; always?: boolean }) =>
        hide && !opts?.always ? MASK : formatMoney(v, settings.currency, locale, opts),
      /** Montant dans une devise précise (ex. cours d'une action en USD) */
      price: (v: number, currency: string, opts?: { sign?: boolean }) => formatMoney(v, currency, locale, opts),
      /** Montant personnel dans une devise précise (masqué en mode discret) */
      privateAmount: (v: number, currency: string, opts?: { sign?: boolean }) =>
        hide ? MASK : formatMoney(v, currency, locale, opts),
      pct: (v: number, sign = true) => formatPct(v, locale, sign),
      qty: (v: number) => (hide ? '•••' : formatNumber(v, locale)),
      number: (v: number, decimals = 2) => formatNumber(v, locale, decimals),
      date: (d: string | number | Date) => formatDate(d, locale, tz),
      shortDate: (d: string | number | Date) => formatShortDate(d, locale, tz),
      time: (d: number | Date) => formatTime(d, locale, tz),
      dateTime: (d: number | Date) => formatDateTime(d, locale, tz),
      relative: (t: number) => formatRelative(t, locale),
    };
  }, [settings.language, settings.timezone, settings.discreet, settings.currency]);
};
