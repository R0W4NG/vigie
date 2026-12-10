import type { DataMode } from '../../models/types';

import { createDemoProvider } from './demoProvider';
import { createFinnhubProvider } from './finnhubProvider';
import type { MarketDataProvider } from './provider';

// Choix du fournisseur de données. La clé vient du fichier .env (jamais écrite dans le code) :
//   VITE_FINNHUB_API_KEY=xxxxxxxx
//   VITE_FINNHUB_BASE_URL=https://mon-proxy.example.com/api/v1   (optionnel, recommandé en production)

const apiKey = import.meta.env.VITE_FINNHUB_API_KEY as string | undefined;
const baseUrl = import.meta.env.VITE_FINNHUB_BASE_URL as string | undefined;

/** Le mode réel n'est proposé que si une clé API est configurée */
export const liveModeAvailable = !!apiKey;

const demo = createDemoProvider();
const live = apiKey ? createFinnhubProvider(apiKey, baseUrl || undefined) : null;

export const getProvider = (mode: DataMode): MarketDataProvider => (mode === 'live' && live ? live : demo);

export type { MarketDataProvider } from './provider';
export { ProviderError } from './provider';
