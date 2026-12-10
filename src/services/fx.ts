import axios from 'axios';

import type { Currency } from '../models/types';

import { readJson, writeJson } from './storage';

// ============================================================================
// Taux de change RÉELS via Frankfurter (taux de référence de la Banque centrale européenne).
// Gratuit, sans clé, HTTPS. Les taux sont publiés une fois par jour ouvrable.
// Comme dans l'exercice 2 (météo), on garde le résultat en cache pour ne pas rappeler l'API.
// ============================================================================

const API_URL = 'https://api.frankfurter.dev/v1/latest';
const CACHE_KEY = 'fx';
const CACHE_DURATION = 6 * 60 * 60 * 1000; // 6 heures

/** Taux pour 1 EUR */
export type Rates = Record<Currency, number>;

export interface FxState {
  rates: Rates;
  date: string; // date de publication des taux
  source: 'ecb' | 'fallback';
}

/**
 * Taux de secours utilisés UNIQUEMENT si l'API est inaccessible et qu'aucun cache n'existe.
 * Ce sont des valeurs approximatives, signalées comme telles dans l'interface.
 */
export const FALLBACK_FX: FxState = {
  rates: { EUR: 1, CHF: 0.94, USD: 1.08, GBP: 0.85, JPY: 160 },
  date: '—',
  source: 'fallback',
};

export const loadRates = async (): Promise<FxState> => {
  const cached = await readJson<(FxState & { fetchedAt: number }) | null>(CACHE_KEY, null);
  if (cached && Date.now() - cached.fetchedAt < CACHE_DURATION) return cached;

  try {
    const { data } = await axios.get<{ date: string; rates: Partial<Rates> }>(API_URL, {
      params: { base: 'EUR', symbols: 'CHF,USD,GBP,JPY' },
      timeout: 8000,
    });
    const r = data.rates;
    // Validation de la réponse : chaque taux doit être un nombre positif
    if (!(['CHF', 'USD', 'GBP', 'JPY'] as const).every((c) => typeof r[c] === 'number' && r[c]! > 0)) {
      throw new Error('Invalid FX response');
    }
    const state: FxState = { rates: { ...(r as Rates), EUR: 1 }, date: data.date, source: 'ecb' };
    await writeJson(CACHE_KEY, { ...state, fetchedAt: Date.now() });
    return state;
  } catch {
    // Pas de réseau : ancien cache s'il existe, sinon taux de secours
    return cached ?? FALLBACK_FX;
  }
};

/** Convertit un montant d'une devise vers une autre en passant par l'euro */
export const convertAmount = (amount: number, from: Currency, to: Currency, rates: Rates) =>
  from === to ? amount : (amount / rates[from]) * rates[to];
