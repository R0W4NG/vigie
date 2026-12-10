import type { Currency, PortfolioSummary, Position, PricePoint, Quote, Transaction } from '../models/types';

// ============================================================================
// Calculs financiers du portefeuille. Fonctions "pures" (sans effet de bord) :
// mêmes données en entrée = même résultat, ce qui permet de les tester facilement.
//
// Méthode utilisée : le PRU (prix de revient unitaire moyen pondéré).
//  - Achat : le PRU est recalculé en incluant les frais.
//  - Vente : le gain réalisé = (prix de vente − PRU) × quantité − frais. Le PRU ne change pas.
// ============================================================================

/** Tolérance pour les comparaisons de quantités fractionnées (ex. 0.1 + 0.2) */
const EPSILON = 1e-9;

export const round2 = (n: number) => Math.round((n + Number.EPSILON) * 100) / 100;

/** Trie les opérations par date, puis par ordre de saisie */
export const sortTransactions = (txs: Transaction[]) =>
  [...txs].sort((a, b) => (a.date === b.date ? a.createdAt - b.createdAt : a.date < b.date ? -1 : 1));

interface HoldingState {
  quantity: number;
  avgCost: number;
  realized: number;
  dividends: number;
}

const emptyState = (): HoldingState => ({ quantity: 0, avgCost: 0, realized: 0, dividends: 0 });

/** Applique une opération à l'état d'une ligne. Retourne le gain réalisé par cette opération. */
const applyTransaction = (state: HoldingState, tx: Transaction): number => {
  if (tx.type === 'BUY') {
    const newQty = state.quantity + tx.quantity;
    state.avgCost = (state.avgCost * state.quantity + tx.quantity * tx.price + tx.fees) / newQty;
    state.quantity = newQty;
    return 0;
  }
  if (tx.type === 'SELL') {
    const gain = tx.quantity * (tx.price - state.avgCost) - tx.fees;
    state.realized += gain;
    state.quantity -= tx.quantity;
    if (state.quantity < EPSILON) {
      state.quantity = 0;
      state.avgCost = 0;
    }
    return gain;
  }
  // Dividende : montant net = actions × montant par action − impôt retenu
  const net = tx.quantity * tx.price - tx.fees;
  state.dividends += net;
  return net;
};

/** Calcule toutes les positions (y compris les positions soldées, quantité 0) */
export const computePositions = (
  transactions: Transaction[],
  quotes: Record<string, Quote | undefined>,
  currencyOf: (symbol: string) => Currency,
): Position[] => {
  const states = new Map<string, HoldingState>();
  for (const tx of sortTransactions(transactions)) {
    if (!states.has(tx.symbol)) states.set(tx.symbol, emptyState());
    applyTransaction(states.get(tx.symbol)!, tx);
  }

  return [...states.entries()].map(([symbol, s]) => {
    const quote = quotes[symbol];
    const price = quote?.price ?? s.avgCost;
    const invested = s.quantity * s.avgCost;
    const marketValue = s.quantity * price;
    const unrealized = marketValue - invested;
    return {
      symbol,
      currency: currencyOf(symbol),
      quantity: s.quantity,
      avgCost: s.avgCost,
      invested,
      price,
      priceAvailable: !!quote,
      marketValue,
      unrealized,
      unrealizedPct: invested > 0 ? (unrealized / invested) * 100 : 0,
      realized: s.realized,
      dividends: s.dividends,
      dayChange: quote ? s.quantity * quote.change : 0,
      dayChangePct: quote?.changePct ?? 0,
    };
  });
};

/** Gain réalisé (vente) ou montant net (dividende) de chaque opération, par id */
export const transactionResults = (transactions: Transaction[]): Record<string, number> => {
  const states = new Map<string, HoldingState>();
  const results: Record<string, number> = {};
  for (const tx of sortTransactions(transactions)) {
    if (!states.has(tx.symbol)) states.set(tx.symbol, emptyState());
    results[tx.id] = applyTransaction(states.get(tx.symbol)!, tx);
  }
  return results;
};

export type ValidationError =
  | 'errors.symbolRequired'
  | 'errors.quantityPositive'
  | 'errors.pricePositive'
  | 'errors.feesPositive'
  | 'errors.dateInvalid'
  | 'errors.dateFuture'
  | 'errors.sellTooMuch'
  | 'errors.deleteBreaksSells';

/** Vérifie les champs d'une opération saisie dans le formulaire */
export const validateTransactionFields = (
  tx: Pick<Transaction, 'symbol' | 'quantity' | 'price' | 'fees' | 'date'>,
  today: string,
): ValidationError | null => {
  if (!tx.symbol.trim()) return 'errors.symbolRequired';
  if (!Number.isFinite(tx.quantity) || tx.quantity <= 0) return 'errors.quantityPositive';
  if (!Number.isFinite(tx.price) || tx.price <= 0) return 'errors.pricePositive';
  if (!Number.isFinite(tx.fees) || tx.fees < 0) return 'errors.feesPositive';
  if (!/^\d{4}-\d{2}-\d{2}$/.test(tx.date) || Number.isNaN(Date.parse(tx.date)) || tx.date < '1970-01-01')
    return 'errors.dateInvalid';
  if (tx.date > today) return 'errors.dateFuture';
  return null;
};

/**
 * Vérifie que l'historique complet reste cohérent : à aucun moment on ne vend
 * plus d'actions qu'on n'en possède. Utilisé à l'ajout, à la modification et à la suppression.
 */
export const validateHistory = (transactions: Transaction[]): boolean => {
  const qty = new Map<string, number>();
  for (const tx of sortTransactions(transactions)) {
    const current = qty.get(tx.symbol) ?? 0;
    if (tx.type === 'BUY') qty.set(tx.symbol, current + tx.quantity);
    if (tx.type === 'SELL') {
      if (tx.quantity > current + EPSILON) return false;
      qty.set(tx.symbol, current - tx.quantity);
    }
  }
  return true;
};

/** Quantité détenue à une date (incluse) */
export const quantityAt = (transactions: Transaction[], symbol: string, date: string) =>
  sortTransactions(transactions)
    .filter((tx) => tx.symbol === symbol && tx.date <= date)
    .reduce((q, tx) => (tx.type === 'BUY' ? q + tx.quantity : tx.type === 'SELL' ? q - tx.quantity : q), 0);

export type Converter = (amount: number, from: Currency) => number;

/** Totaux du portefeuille convertis dans la devise de l'utilisateur */
export const summarize = (positions: Position[], convert: Converter): PortfolioSummary => {
  const sum = (fn: (p: Position) => number) => positions.reduce((acc, p) => acc + convert(fn(p), p.currency), 0);
  const value = sum((p) => p.marketValue);
  const invested = sum((p) => p.invested);
  const unrealized = value - invested;
  const realized = sum((p) => p.realized);
  const dividends = sum((p) => p.dividends);
  const dayChange = sum((p) => p.dayChange);
  const previousValue = value - dayChange;
  return {
    value,
    invested,
    unrealized,
    unrealizedPct: invested > 0 ? (unrealized / invested) * 100 : 0,
    realized,
    dividends,
    totalGain: unrealized + realized + dividends,
    dayChange,
    dayChangePct: previousValue > 0 ? (dayChange / previousValue) * 100 : 0,
  };
};

export interface AllocationSlice {
  key: string;
  value: number;
  pct: number;
}

/** Répartition des positions ouvertes selon un critère (entreprise, secteur, pays, devise) */
export const allocation = (
  positions: Position[],
  groupOf: (p: Position) => string,
  convert: Converter,
): AllocationSlice[] => {
  const groups = new Map<string, number>();
  for (const p of positions) {
    if (p.quantity <= 0) continue;
    const key = groupOf(p);
    groups.set(key, (groups.get(key) ?? 0) + convert(p.marketValue, p.currency));
  }
  const total = [...groups.values()].reduce((a, b) => a + b, 0);
  return [...groups.entries()]
    .map(([key, value]) => ({ key, value, pct: total > 0 ? (value / total) * 100 : 0 }))
    .sort((a, b) => b.value - a.value);
};

/** Seuils de concentration (diversification) */
export const CONCENTRATION_LIMITS = { company: 25, sector: 40, country: 60 };

export interface ConcentrationWarning {
  kind: 'company' | 'sector' | 'country';
  key: string;
  pct: number;
  limit: number;
}

export const concentrationWarnings = (
  byCompany: AllocationSlice[],
  bySector: AllocationSlice[],
  byCountry: AllocationSlice[],
) => {
  const warnings: ConcentrationWarning[] = [];
  const check = (slices: AllocationSlice[], kind: ConcentrationWarning['kind']) => {
    // Avec une seule ligne, l'avertissement n'a pas de sens (100 % par définition)
    if (slices.length < 2) return;
    slices
      .filter((s) => s.pct > CONCENTRATION_LIMITS[kind])
      .forEach((s) => warnings.push({ kind, key: s.key, pct: s.pct, limit: CONCENTRATION_LIMITS[kind] }));
  };
  check(byCompany, 'company');
  check(bySector, 'sector');
  check(byCountry, 'country');
  return warnings;
};

/** Dernier prix connu à un instant (recherche dichotomique dans un historique trié) */
export const priceAt = (history: PricePoint[], t: number): number | undefined => {
  if (history.length === 0) return undefined;
  if (t < history[0].t) return history[0].v;
  let lo = 0;
  let hi = history.length - 1;
  while (lo < hi) {
    const mid = Math.ceil((lo + hi) / 2);
    if (history[mid].t <= t) lo = mid;
    else hi = mid - 1;
  }
  return history[lo].v;
};

export interface PortfolioPoint {
  t: number;
  value: number;
  invested: number;
}

/** Début de journée (UTC) d'une date AAAA-MM-JJ, pour situer les opérations dans le temps */
const dayStart = (date: string) => Date.parse(`${date}T00:00:00Z`);

/**
 * Valeur du portefeuille et capital investi à chaque instant de `times`.
 * La conversion de devise utilise le taux actuel (simplification documentée).
 */
export const portfolioSeries = (
  transactions: Transaction[],
  histories: Record<string, PricePoint[]>,
  times: number[],
  currencyOf: (symbol: string) => Currency,
  convert: Converter,
): PortfolioPoint[] => {
  const sorted = sortTransactions(transactions);
  const states = new Map<string, HoldingState>();
  let index = 0;
  return [...times]
    .sort((a, b) => a - b)
    .map((t) => {
      while (index < sorted.length && dayStart(sorted[index].date) <= t) {
        const tx = sorted[index];
        if (!states.has(tx.symbol)) states.set(tx.symbol, emptyState());
        applyTransaction(states.get(tx.symbol)!, tx);
        index++;
      }
      let value = 0;
      let invested = 0;
      states.forEach((s, symbol) => {
        if (s.quantity <= 0) return;
        const price = priceAt(histories[symbol] ?? [], t) ?? s.avgCost;
        value += convert(s.quantity * price, currencyOf(symbol));
        invested += convert(s.quantity * s.avgCost, currencyOf(symbol));
      });
      return { t, value, invested };
    });
};

/** Dividendes nets reçus par mois (AAAA-MM), dans la devise de l'utilisateur */
export const dividendsByMonth = (
  transactions: Transaction[],
  currencyOf: (symbol: string) => Currency,
  convert: Converter,
) => {
  const map = new Map<string, number>();
  transactions
    .filter((tx) => tx.type === 'DIVIDEND')
    .forEach((tx) => {
      const month = tx.date.slice(0, 7);
      map.set(month, (map.get(month) ?? 0) + convert(tx.quantity * tx.price - tx.fees, currencyOf(tx.symbol)));
    });
  return [...map.entries()].sort(([a], [b]) => (a < b ? -1 : 1)).map(([month, value]) => ({ month, value }));
};
