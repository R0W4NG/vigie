import { describe, expect, test } from 'vitest';

import type { Quote, Transaction } from '../models/types';

import {
  allocation,
  computePositions,
  concentrationWarnings,
  portfolioSeries,
  priceAt,
  summarize,
  transactionResults,
  validateHistory,
  validateTransactionFields,
} from './portfolio';

let n = 0;
const tx = (t: Partial<Transaction>): Transaction => ({
  id: String(++n),
  symbol: 'AAPL',
  type: 'BUY',
  quantity: 1,
  price: 1,
  fees: 0,
  date: '2026-01-01',
  createdAt: n,
  ...t,
});

const quote = (symbol: string, price: number, previousClose: number): Quote => ({
  symbol,
  price,
  previousClose,
  change: price - previousClose,
  changePct: ((price - previousClose) / previousClose) * 100,
  time: 0,
  isDemo: true,
});

const usd = () => 'USD' as const;
const identity = (amount: number) => amount;

describe('PRU, gains réalisés et dividendes', () => {
  const txs = [
    tx({ type: 'BUY', quantity: 10, price: 100, fees: 10, date: '2026-01-05' }),
    tx({ type: 'BUY', quantity: 10, price: 120, fees: 0, date: '2026-02-05' }),
    tx({ type: 'SELL', quantity: 5, price: 130, fees: 5, date: '2026-03-05' }),
    tx({ type: 'DIVIDEND', quantity: 15, price: 2, fees: 3, date: '2026-04-05' }),
  ];

  test('calcul de la position', () => {
    const [p] = computePositions(txs, { AAPL: quote('AAPL', 140, 135) }, usd);
    expect(p.quantity).toBe(15);
    expect(p.avgCost).toBeCloseTo(110.5); // (10×100 + 10 + 10×120) / 20
    expect(p.realized).toBeCloseTo(92.5); // 5 × (130 − 110.5) − 5
    expect(p.dividends).toBeCloseTo(27); // 15 × 2 − 3
    expect(p.marketValue).toBeCloseTo(2100);
    expect(p.unrealized).toBeCloseTo(2100 - 15 * 110.5);
    expect(p.dayChange).toBeCloseTo(75);
  });

  test('ordre de saisie différent de l’ordre chronologique', () => {
    const [p] = computePositions([...txs].reverse(), {}, usd);
    expect(p.avgCost).toBeCloseTo(110.5);
    expect(p.price).toBeCloseTo(110.5); // pas de cours → on affiche le PRU
    expect(p.priceAvailable).toBe(false);
  });

  test('résultat par opération', () => {
    const results = transactionResults(txs);
    expect(results[txs[2].id]).toBeCloseTo(92.5);
    expect(results[txs[3].id]).toBeCloseTo(27);
  });

  test('vente totale : la position est soldée', () => {
    const [p] = computePositions(
      [
        tx({ quantity: 0.1, price: 10 }),
        tx({ quantity: 0.2, price: 10 }),
        tx({ type: 'SELL', quantity: 0.3, price: 12 }),
      ],
      {},
      usd,
    );
    expect(p.quantity).toBe(0);
    expect(p.realized).toBeCloseTo(0.6);
  });
});

describe('validation', () => {
  test('champs', () => {
    const base = { symbol: 'AAPL', quantity: 1, price: 10, fees: 0, date: '2026-01-01' };
    expect(validateTransactionFields(base, '2026-12-08')).toBeNull();
    expect(validateTransactionFields({ ...base, quantity: 0 }, '2026-12-08')).toBe('errors.quantityPositive');
    expect(validateTransactionFields({ ...base, price: -1 }, '2026-12-08')).toBe('errors.pricePositive');
    expect(validateTransactionFields({ ...base, fees: NaN }, '2026-12-08')).toBe('errors.feesPositive');
    expect(validateTransactionFields({ ...base, date: '2027-01-01' }, '2026-12-08')).toBe('errors.dateFuture');
    expect(validateTransactionFields({ ...base, date: '01.01.2026' }, '2026-12-08')).toBe('errors.dateInvalid');
  });

  test('impossible de vendre plus que ce qu’on possède, même dans le passé', () => {
    const buy = tx({ quantity: 5, date: '2026-02-01' });
    expect(validateHistory([buy, tx({ type: 'SELL', quantity: 5, date: '2026-03-01' })])).toBe(true);
    expect(validateHistory([buy, tx({ type: 'SELL', quantity: 6, date: '2026-03-01' })])).toBe(false);
    // Vente datée AVANT l'achat
    expect(validateHistory([buy, tx({ type: 'SELL', quantity: 1, date: '2026-01-15' })])).toBe(false);
  });
});

describe('totaux, répartition, concentration', () => {
  const positions = computePositions(
    [tx({ symbol: 'AAPL', quantity: 10, price: 100 }), tx({ symbol: 'NESN.SW', quantity: 10, price: 50 })],
    { AAPL: quote('AAPL', 110, 100), 'NESN.SW': quote('NESN.SW', 50, 50) },
    (s) => (s === 'AAPL' ? 'USD' : 'CHF'),
  );
  // 1 USD = 0.8 CHF ; 1 CHF = 1 CHF
  const toChf = (amount: number, from: string) => (from === 'USD' ? amount * 0.8 : amount);

  test('conversion dans la devise de l’utilisateur', () => {
    const s = summarize(positions, toChf);
    expect(s.value).toBeCloseTo(880 + 500);
    expect(s.invested).toBeCloseTo(800 + 500);
    expect(s.unrealizedPct).toBeCloseTo((80 / 1300) * 100);
    expect(s.dayChange).toBeCloseTo(80);
  });

  test('répartition et alerte de concentration', () => {
    const byCompany = allocation(positions, (p) => p.symbol, toChf);
    expect(byCompany[0].key).toBe('AAPL');
    expect(byCompany[0].pct).toBeCloseTo((880 / 1380) * 100);
    const warnings = concentrationWarnings(byCompany, [], []);
    expect(warnings.map((w) => w.key)).toEqual(['AAPL', 'NESN.SW']); // 2 lignes > 25 %
  });
});

describe('historique', () => {
  test('dernier prix connu', () => {
    const h = [
      { t: 10, v: 1 },
      { t: 20, v: 2 },
      { t: 30, v: 3 },
    ];
    expect(priceAt(h, 5)).toBe(1);
    expect(priceAt(h, 25)).toBe(2);
    expect(priceAt(h, 99)).toBe(3);
  });

  test('valeur du portefeuille dans le temps', () => {
    const day = (d: string) => Date.parse(`${d}T12:00:00Z`);
    const series = portfolioSeries(
      [tx({ quantity: 2, price: 10, date: '2026-01-02' })],
      {
        AAPL: [
          { t: day('2026-01-01'), v: 9 },
          { t: day('2026-01-03'), v: 12 },
        ],
      },
      [day('2026-01-01'), day('2026-01-02'), day('2026-01-03')],
      usd,
      identity,
    );
    expect(series.map((p) => p.value)).toEqual([0, 18, 24]);
    expect(series.map((p) => p.invested)).toEqual([0, 20, 20]);
  });
});
