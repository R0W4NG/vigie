import { useEffect, useMemo, useState } from 'react';

import { useApp } from '../context/AppContext';
import type { Period, PricePoint } from '../models/types';
import { portfolioSeries } from '../services/portfolio';
import type { PortfolioPoint } from '../services/portfolio';

const PERIOD_DAYS: Record<Period, number> = { '1D': 1, '1W': 7, '1M': 31, '1Y': 366, ALL: Infinity };

/** Historique du cours d'une action. `unavailable` = le fournisseur ne le propose pas. */
export const useHistory = (symbol: string | undefined, period: Period) => {
  const { provider, quotesUpdatedAt } = useApp();
  const [state, setState] = useState<{ points: PricePoint[]; loading: boolean; unavailable: boolean; error: boolean }>({
    points: [],
    loading: true,
    unavailable: false,
    error: false,
  });

  useEffect(() => {
    if (!symbol) return;
    let cancelled = false;
    provider
      .getHistory(symbol, period)
      .then((points) => {
        if (!cancelled) setState({ points: points ?? [], loading: false, unavailable: points === null, error: false });
      })
      .catch(() => !cancelled && setState({ points: [], loading: false, unavailable: false, error: true }));
    return () => {
      cancelled = true;
    };
    // quotesUpdatedAt : on recharge quand les cours sont rafraîchis
  }, [symbol, period, provider, quotesUpdatedAt]);

  return state;
};

/**
 * Évolution de la valeur du portefeuille sur une période.
 * Si le fournisseur n'a pas d'historique (mode réel, plan gratuit), on utilise les
 * "photos" journalières enregistrées par l'application depuis son installation.
 */
export const usePortfolioHistory = (period: Period) => {
  const { provider, data, currencyOf, convert, quotesUpdatedAt } = useApp();
  const transactions = data?.transactions;
  const snapshots = data?.snapshots;
  const [histories, setHistories] = useState<{
    map: Record<string, PricePoint[]>;
    missing: boolean;
    at: number;
  } | null>(null);

  const symbols = useMemo(() => [...new Set((transactions ?? []).map((tx) => tx.symbol))].sort(), [transactions]);
  const symbolsKey = symbols.join(',');

  useEffect(() => {
    let cancelled = false;
    Promise.all(symbols.map((s) => provider.getHistory(s, period).catch(() => null))).then((results) => {
      if (cancelled) return;
      const map: Record<string, PricePoint[]> = {};
      let missing = false;
      results.forEach((points, i) => {
        if (points) map[symbols[i]] = points;
        else missing = true;
      });
      setHistories({ map, missing, at: Date.now() });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbolsKey, period, provider, quotesUpdatedAt]);

  return useMemo(() => {
    if (!transactions || transactions.length === 0)
      return { points: [] as PortfolioPoint[], loading: false, source: 'none' as const };
    if (!histories) return { points: [] as PortfolioPoint[], loading: true, source: 'prices' as const };

    const minT = histories.at - PERIOD_DAYS[period] * 86400000;

    if (histories.missing) {
      const points = (snapshots ?? [])
        .map((s) => ({ t: Date.parse(`${s.date}T18:00:00Z`), value: s.value, invested: s.invested }))
        .filter((p) => p.t >= minT);
      return { points, loading: false, source: 'snapshots' as const };
    }

    // Grille de temps : tous les instants présents dans les historiques
    const firstTx = Math.min(...transactions.map((tx) => Date.parse(`${tx.date}T00:00:00Z`)));
    const times = new Set<number>();
    Object.values(histories.map).forEach((points) =>
      points.forEach((p) => p.t >= minT && p.t >= firstTx - 86400000 && times.add(p.t)),
    );
    let grid = [...times].sort((a, b) => a - b);
    if (grid.length > 300) {
      const step = grid.length / 300;
      grid = Array.from({ length: 300 }, (_, i) => grid[Math.floor(i * step)]).concat(grid[grid.length - 1]);
    }
    return {
      points: portfolioSeries(transactions, histories.map, grid, currencyOf, convert),
      loading: false,
      source: 'prices' as const,
    };
  }, [transactions, histories, snapshots, period, currencyOf, convert]);
};
