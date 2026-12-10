import { describe, expect, test } from 'vitest';

import type { PriceAlert, Quote } from '../models/types';

import { canTrigger, evaluateAlerts } from './alerts';
import { createDemoProvider } from './market/demoProvider';

const quote: Quote = {
  symbol: 'AAPL',
  price: 210,
  previousClose: 200,
  change: 10,
  changePct: 5,
  time: 0,
  isDemo: true,
};
const alert = (a: Partial<PriceAlert>): PriceAlert => ({
  id: 'a',
  symbol: 'AAPL',
  kind: 'PRICE_ABOVE',
  threshold: 205,
  frequency: 'ONCE',
  active: true,
  createdAt: 0,
  ...a,
});

describe('alertes', () => {
  const now = Date.parse('2026-12-08T15:00:00Z');

  test('prix cible atteint → déclenchée une seule fois', () => {
    const { triggered, next } = evaluateAlerts([alert({})], { AAPL: quote }, {}, now, { up: true, down: true });
    expect(triggered).toHaveLength(1);
    expect(next[0].active).toBe(false);
    expect(evaluateAlerts(next, { AAPL: quote }, {}, now + 1, { up: true, down: true }).triggered).toHaveLength(0);
  });

  test('variation du jour et préférence "alertes de hausse" désactivée', () => {
    const a = alert({ kind: 'DAY_UP', threshold: 4 });
    expect(evaluateAlerts([a], { AAPL: quote }, {}, now, { up: true, down: true }).triggered).toHaveLength(1);
    expect(evaluateAlerts([a], { AAPL: quote }, {}, now, { up: false, down: true }).triggered).toHaveLength(0);
  });

  test('fréquences', () => {
    const hourly = alert({ frequency: 'HOURLY', lastTriggered: now - 30 * 60000 });
    expect(canTrigger(hourly, now)).toBe(false);
    expect(canTrigger(hourly, now + 31 * 60000)).toBe(true);
    const daily = alert({ frequency: 'DAILY', lastTriggered: now });
    expect(canTrigger(daily, now + 3600000)).toBe(false);
    expect(canTrigger(daily, now + 86400000)).toBe(true);
  });
});

describe('fournisseur de démonstration', () => {
  test('cours déterministes et signalés comme fictifs', async () => {
    const at = new Date('2026-12-08T15:00:00Z');
    const a = await createDemoProvider(() => at).getQuotes(['AAPL', 'NESN.SW', 'INCONNU']);
    const b = await createDemoProvider(() => at).getQuotes(['AAPL']);
    expect(Object.keys(a)).toEqual(['AAPL', 'NESN.SW']);
    expect(a.AAPL.price).toBe(b.AAPL.price);
    expect(a.AAPL.isDemo).toBe(true);
    expect(a.AAPL.price).toBeGreaterThan(0);
  });

  test('le cours évolue pendant la séance et l’historique se termine sur le cours actuel', async () => {
    const p1 = createDemoProvider(() => new Date('2026-12-08T15:00:00Z'));
    const p2 = createDemoProvider(() => new Date('2026-12-08T16:00:00Z'));
    const q1 = (await p1.getQuotes(['AAPL'])).AAPL;
    const q2 = (await p2.getQuotes(['AAPL'])).AAPL;
    expect(q1.price).not.toBe(q2.price);
    const day = (await p2.getHistory('AAPL', '1D'))!;
    expect(day.length).toBeGreaterThan(10);
    expect(day[day.length - 1].v).toBeCloseTo(q2.price, 6);
    const year = (await p2.getHistory('AAPL', '1Y'))!;
    expect(year.length).toBeGreaterThan(200);
  });

  test('recherche sans accents', async () => {
    const results = await createDemoProvider().search('nestle');
    expect(results[0].symbol).toBe('NESN.SW');
  });
});
