import type { Transaction } from '../models/types';
import { createDemoProvider } from '../services/market/demoProvider';
import { addDays } from '../services/marketHours';

// Portefeuille d'EXEMPLE proposé à l'inscription pour découvrir l'application.
// Les prix d'achat sont pris dans l'historique de DÉMONSTRATION (fictif) à la date de l'achat,
// pour que les gains / pertes affichés soient cohérents avec les graphiques.

const PLAN: { symbol: string; type: Transaction['type']; quantity: number; daysAgo: number; fees: number }[] = [
  { symbol: 'NESN.SW', type: 'BUY', quantity: 40, daysAgo: 700, fees: 9 },
  { symbol: 'AAPL', type: 'BUY', quantity: 15, daysAgo: 640, fees: 12 },
  { symbol: 'NOVN.SW', type: 'BUY', quantity: 25, daysAgo: 520, fees: 9 },
  { symbol: 'ASML.AS', type: 'BUY', quantity: 4, daysAgo: 430, fees: 10 },
  { symbol: 'MSFT', type: 'BUY', quantity: 8, daysAgo: 380, fees: 12 },
  { symbol: 'TTE.PA', type: 'BUY', quantity: 50, daysAgo: 300, fees: 8 },
  { symbol: 'AAPL', type: 'SELL', quantity: 5, daysAgo: 200, fees: 12 },
  { symbol: 'NESN.SW', type: 'DIVIDEND', quantity: 40, daysAgo: 230, fees: 0 },
  { symbol: 'NVDA', type: 'BUY', quantity: 20, daysAgo: 150, fees: 12 },
  { symbol: 'NOVN.SW', type: 'DIVIDEND', quantity: 25, daysAgo: 260, fees: 0 },
  { symbol: 'ROG.SW', type: 'BUY', quantity: 5, daysAgo: 60, fees: 9 },
  { symbol: 'MC.PA', type: 'BUY', quantity: 2, daysAgo: 20, fees: 8 },
];

const DIVIDENDS: Record<string, number> = { 'NESN.SW': 3.0, 'NOVN.SW': 3.3 };

export const buildSamplePortfolio = async (): Promise<Transaction[]> => {
  const provider = createDemoProvider();
  const today = new Date().toISOString().slice(0, 10);
  const result: Transaction[] = [];
  for (const [i, step] of PLAN.entries()) {
    const date = addDays(today, -step.daysAgo);
    const history = (await provider.getHistory(step.symbol, 'ALL')) ?? [];
    const target = Date.parse(`${date}T23:59:59Z`);
    const point = [...history].reverse().find((p) => p.t <= target) ?? history[0];
    const price = step.type === 'DIVIDEND' ? DIVIDENDS[step.symbol] : Math.round(point.v * 100) / 100;
    result.push({
      id: `sample-${i}`,
      symbol: step.symbol,
      type: step.type,
      quantity: step.quantity,
      price,
      fees: step.type === 'DIVIDEND' ? Math.round(step.quantity * price * 0.35 * 100) / 100 : step.fees, // impôt anticipé 35 %
      date,
      note: 'Exemple',
      createdAt: Date.now() + i,
    });
  }
  return result;
};
