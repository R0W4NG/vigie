import { App as CapacitorApp } from '@capacitor/app';
import { createContext, useCallback, useContext, useEffect, useMemo, useReducer, useRef, useState } from 'react';
import type { ReactNode } from 'react';
import { useTranslation } from 'react-i18next';

import { migrateUserData } from '../data/defaults';
import { buildSamplePortfolio } from '../data/samplePortfolio';
import type {
  Currency,
  Language,
  PortfolioSummary,
  Position,
  PriceAlert,
  PublicUser,
  Quote,
  Settings,
  Stock,
  Transaction,
  User,
  UserData,
} from '../models/types';
import { evaluateAlerts, isPriceKind } from '../services/alerts';
import * as auth from '../services/auth';
import { convertAmount, FALLBACK_FX, loadRates } from '../services/fx';
import type { FxState } from '../services/fx';
import { getProvider, ProviderError } from '../services/market';
import type { MarketDataProvider } from '../services/market';
import { guessListing } from '../services/market/provider';
import { notifyNow, syncScheduledNotifications } from '../services/notifications';
import { computePositions, summarize, validateHistory, validateTransactionFields } from '../services/portfolio';
import type { ValidationError } from '../services/portfolio';
import { readJson, writeJson } from '../services/storage';
import { formatMoney, formatPct, localeOf, todayKey, uid } from '../utils/format';

// ============================================================================
// État global de l'application (React Context + useReducer).
// En cours (ex4), l'état était "remonté" dans App puis passé en props à chaque écran.
// Avec 20 écrans, cela devient ingérable : le Context rend ces données accessibles partout
// avec le hook useApp(), sans les faire passer de composant en composant.
// ============================================================================

const REFRESH_INTERVAL = 60_000; // rafraîchissement des cours : toutes les 60 secondes

// ----- Reducer : toutes les modifications des données de l'utilisateur passent par ici -----

type Action =
  | { type: 'load'; data: UserData }
  | { type: 'clear' }
  | { type: 'setTransactions'; transactions: Transaction[] }
  | { type: 'toggleWatch'; symbol: string }
  | { type: 'setAlerts'; alerts: PriceAlert[] }
  | { type: 'updateSettings'; changes: Partial<Settings> }
  | { type: 'addSnapshot'; snapshot: UserData['snapshots'][number] };

const reducer = (state: UserData | null, action: Action): UserData | null => {
  if (action.type === 'load') return action.data;
  if (action.type === 'clear' || !state) return null;
  switch (action.type) {
    case 'setTransactions':
      return { ...state, transactions: action.transactions };
    case 'toggleWatch':
      return {
        ...state,
        watchlist: state.watchlist.includes(action.symbol)
          ? state.watchlist.filter((s) => s !== action.symbol)
          : [...state.watchlist, action.symbol],
      };
    case 'setAlerts':
      return { ...state, alerts: action.alerts };
    case 'updateSettings':
      return { ...state, settings: { ...state.settings, ...action.changes } };
    case 'addSnapshot':
      return {
        ...state,
        snapshots: [...state.snapshots.filter((s) => s.date !== action.snapshot.date), action.snapshot].slice(-1500),
      };
  }
};

// ----- Ce que le contexte met à disposition des écrans -----

export interface RegisterInput {
  username: string;
  displayName: string;
  email: string;
  password: string;
  investorProfile: User['investorProfile'];
}

interface AppContextValue {
  booting: boolean;
  user: PublicUser | null;
  data: UserData | null;
  settings: Settings;
  provider: MarketDataProvider;
  fx: FxState;
  quotes: Record<string, Quote>;
  quotesUpdatedAt: number | null;
  quotesError: string | null;
  refreshing: boolean;
  stocks: Record<string, Stock>;
  positions: Position[];
  openPositions: Position[];
  positionMap: Record<string, Position>;
  summary: PortfolioSummary;
  toast: { message: string; color: string } | null;
  dismissToast: () => void;
  showToast: (message: string, color?: string) => void;
  convert: (amount: number, from: Currency) => number;
  currencyOf: (symbol: string) => Currency;
  stockOf: (symbol: string) => Stock | undefined;
  login: (username: string, password: string, remember: boolean) => Promise<void>;
  register: (input: RegisterInput, remember: boolean, withSample: boolean) => Promise<void>;
  logout: () => Promise<void>;
  updateProfile: (changes: Pick<User, 'displayName' | 'email' | 'investorProfile'>) => Promise<void>;
  changePassword: (current: string, next: string) => Promise<void>;
  deleteAccount: () => Promise<void>;
  addTransaction: (tx: Omit<Transaction, 'id' | 'createdAt'>) => ValidationError | null;
  updateTransaction: (tx: Transaction) => ValidationError | null;
  deleteTransaction: (id: string) => ValidationError | null;
  loadSamplePortfolio: () => Promise<void>;
  clearPortfolio: () => void;
  toggleWatch: (symbol: string) => void;
  saveAlert: (alert: Omit<PriceAlert, 'id' | 'createdAt'> & { id?: string }) => void;
  deleteAlert: (id: string) => void;
  updateSettings: (changes: Partial<Settings>) => void;
  refreshQuotes: (extra?: string[]) => Promise<void>;
  ensureStocks: (symbols: string[]) => Promise<void>;
}

const AppContext = createContext<AppContextValue | null>(null);

// eslint-disable-next-line react-refresh/only-export-components
export const useApp = () => {
  const ctx = useContext(AppContext);
  if (!ctx) throw new Error('useApp doit être utilisé dans <AppProvider>');
  return ctx;
};

const dataKey = (username: string) => `data:${username}`;

export const AppProvider = ({ children }: { children: ReactNode }) => {
  const { t, i18n } = useTranslation();
  const [booting, setBooting] = useState(true);
  const [user, setUser] = useState<PublicUser | null>(null);
  const [data, dispatch] = useReducer(reducer, null);
  const [fx, setFx] = useState<FxState>(FALLBACK_FX);
  const [quotes, setQuotes] = useState<Record<string, Quote>>({});
  const [quotesUpdatedAt, setQuotesUpdatedAt] = useState<number | null>(null);
  const [quotesError, setQuotesError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);
  const [stocks, setStocks] = useState<Record<string, Stock>>({});
  const [toast, setToast] = useState<{ message: string; color: string } | null>(null);

  const language = (i18n.resolvedLanguage === 'en' ? 'en' : 'fr') as Language;
  const settings = useMemo(
    () => data?.settings ?? migrateUserData(null, language).settings,
    [data?.settings, language],
  );
  const provider = useMemo(() => getProvider(settings.dataMode), [settings.dataMode]);

  // Les "refs" gardent la dernière version des données pour les fonctions appelées
  // plus tard (minuteur de rafraîchissement), qui sinon verraient d'anciennes valeurs.
  const dataRef = useRef(data);
  const quotesRef = useRef(quotes);
  useEffect(() => {
    dataRef.current = data;
    quotesRef.current = quotes;
  }, [data, quotes]);

  const showToast = useCallback((message: string, color = 'dark') => setToast({ message, color }), []);

  // ----- Conversion de devises -----
  const convert = useCallback(
    (amount: number, from: Currency) => convertAmount(amount, from, settings.currency, fx.rates),
    [settings.currency, fx.rates],
  );
  const stockOf = useCallback((symbol: string) => stocks[symbol], [stocks]);
  const currencyOf = useCallback(
    (symbol: string) => stocks[symbol]?.currency ?? guessListing(symbol).currency,
    [stocks],
  );

  // ----- Positions et totaux (recalculés automatiquement quand les données changent) -----
  const positions = useMemo(
    () => computePositions(data?.transactions ?? [], quotes, currencyOf),
    [data?.transactions, quotes, currencyOf],
  );
  const openPositions = useMemo(() => positions.filter((p) => p.quantity > 0), [positions]);
  const positionMap = useMemo(() => Object.fromEntries(positions.map((p) => [p.symbol, p])), [positions]);
  const summary = useMemo(() => summarize(positions, convert), [positions, convert]);

  // ----- Démarrage : session enregistrée, taux de change, liste des actions -----
  useEffect(() => {
    (async () => {
      const [restored, rates] = await Promise.all([auth.restoreSession(), loadRates()]);
      setFx(rates);
      if (restored) {
        const saved = await readJson<Partial<UserData> | null>(dataKey(restored.username), null);
        dispatch({ type: 'load', data: migrateUserData(saved, language) });
        setUser(restored);
      }
      setBooting(false);
    })();
    // Uniquement au premier lancement
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    provider
      .listStocks()
      .then((list) => setStocks((prev) => ({ ...Object.fromEntries(list.map((s) => [s.symbol, s])), ...prev })))
      .catch(() => undefined);
  }, [provider]);

  // ----- Sauvegarde automatique à chaque modification -----
  useEffect(() => {
    if (user && data) writeJson(dataKey(user.username), data).catch(() => showToast(t('errors.saveFailed'), 'danger'));
  }, [user, data, showToast, t]);

  // ----- Langue et thème -----
  useEffect(() => {
    if (data && i18n.resolvedLanguage !== data.settings.language) i18n.changeLanguage(data.settings.language);
  }, [data, i18n]);

  useEffect(() => {
    const media = window.matchMedia('(prefers-color-scheme: dark)');
    const apply = () => {
      const dark = settings.theme === 'dark' || (settings.theme === 'system' && media.matches);
      document.documentElement.classList.toggle('ion-palette-dark', dark);
    };
    apply();
    media.addEventListener('change', apply);
    return () => media.removeEventListener('change', apply);
  }, [settings.theme]);

  // ----- Métadonnées des actions inconnues (ajoutées via la recherche en mode réel) -----
  const ensureStocks = useCallback(
    async (symbols: string[]) => {
      const missing = symbols.filter((s) => !stocks[s]);
      if (missing.length === 0) return;
      const found = await Promise.all(missing.map((s) => provider.getStock(s).catch(() => null)));
      setStocks((prev) => {
        const next = { ...prev };
        found.forEach((s) => s && (next[s.symbol] = s));
        return next;
      });
    },
    [provider, stocks],
  );

  // ----- Rafraîchissement des cours + évaluation des alertes -----
  const refreshQuotes = useCallback(
    async (extra: string[] = []) => {
      const current = dataRef.current;
      if (!current) return;
      const tracked = new Set<string>([
        ...current.transactions.map((tx) => tx.symbol),
        ...current.watchlist,
        ...current.alerts.map((a) => a.symbol),
        ...extra,
      ]);
      // En démo, les cours ne coûtent rien : on rafraîchit toute la liste (classements)
      if (provider.mode === 'demo') Object.keys(stocks).forEach((s) => tracked.add(s));
      if (tracked.size === 0) return;

      setRefreshing(true);
      try {
        const fresh = await provider.getQuotes([...tracked]);
        const merged = { ...quotesRef.current, ...fresh };
        setQuotes(merged);
        setQuotesUpdatedAt(Date.now());
        setQuotesError(null);

        // Alertes : on recalcule les positions avec les nouveaux cours
        const pos = computePositions(current.transactions, merged, currencyOf);
        const { triggered, next } = evaluateAlerts(
          current.alerts,
          merged,
          Object.fromEntries(pos.map((p) => [p.symbol, p])),
          Date.now(),
          {
            up: current.settings.notifications.enabled && current.settings.notifications.priceUp,
            down: current.settings.notifications.enabled && current.settings.notifications.priceDown,
          },
        );
        if (triggered.length > 0) {
          dispatch({ type: 'setAlerts', alerts: next });
          const locale = localeOf(current.settings.language);
          for (const { alert, value } of triggered) {
            const name = stocks[alert.symbol]?.name ?? alert.symbol;
            const cur = currencyOf(alert.symbol);
            const fmt = (v: number) => (isPriceKind(alert.kind) ? formatMoney(v, cur, locale) : formatPct(v, locale));
            const title = t('alerts.notifyTitle', { name });
            const body = t(`alerts.notify.${alert.kind}`, {
              name,
              value: fmt(value),
              threshold: isPriceKind(alert.kind) ? formatMoney(alert.threshold, cur, locale) : `${alert.threshold} %`,
            });
            showToast(`${title} — ${body}`, 'primary');
            notifyNow(title, body, `/markets/stock/${encodeURIComponent(alert.symbol)}`);
          }
        }

        // Une "photo" de la valeur du portefeuille par jour (historique réel en mode live)
        const total = summarize(pos, convert);
        const today = todayKey();
        if (pos.some((p) => p.quantity > 0) && current.snapshots[current.snapshots.length - 1]?.date !== today) {
          dispatch({ type: 'addSnapshot', snapshot: { date: today, value: total.value, invested: total.invested } });
        }
      } catch (e) {
        const code = e instanceof ProviderError ? e.code : 'unknown';
        setQuotesError(`errors.provider.${code}`);
      } finally {
        setRefreshing(false);
      }
    },
    [provider, stocks, currencyOf, convert, t, showToast],
  );

  // Rafraîchit au démarrage, toutes les 60 s, et quand on revient dans l'application
  const refreshRef = useRef(refreshQuotes);
  useEffect(() => {
    refreshRef.current = refreshQuotes;
  }, [refreshQuotes]);
  const hasData = !!data;
  const stockCount = Object.keys(stocks).length;
  useEffect(() => {
    if (!hasData) return;
    refreshRef.current();
    const timer = setInterval(() => refreshRef.current(), REFRESH_INTERVAL);
    const resume = CapacitorApp.addListener('resume', () => {
      refreshRef.current();
      loadRates().then(setFx);
    });
    return () => {
      clearInterval(timer);
      resume.then((h) => h.remove());
    };
  }, [hasData, provider, stockCount]);

  // ----- Notifications programmées : reprogrammées quand les réglages changent -----
  const notifKey = data
    ? JSON.stringify([
        data.settings.notifications,
        data.settings.markets,
        data.settings.timezone,
        data.settings.language,
      ])
    : '';
  useEffect(() => {
    if (!notifKey || !dataRef.current) return;
    const timer = setTimeout(() => {
      const s = dataRef.current!.settings;
      syncScheduledNotifications(s, t, localeOf(s.language));
    }, 800);
    return () => clearTimeout(timer);
  }, [notifKey, t]);

  // ----- Comptes -----
  const openSession = useCallback(
    async (u: PublicUser, remember: boolean, initial?: Partial<UserData>) => {
      const saved = await readJson<Partial<UserData> | null>(dataKey(u.username), null);
      const loaded = migrateUserData(saved ?? initial ?? null, language);
      if (remember) await auth.saveSession(u.username);
      else await auth.clearSession();
      setQuotes({});
      dispatch({ type: 'load', data: loaded });
      setUser(u);
    },
    [language],
  );

  const value: AppContextValue = {
    booting,
    user,
    data,
    settings,
    provider,
    fx,
    quotes,
    quotesUpdatedAt,
    quotesError,
    refreshing,
    stocks,
    positions,
    openPositions,
    positionMap,
    summary,
    toast,
    dismissToast: () => setToast(null),
    showToast,
    convert,
    currencyOf,
    stockOf,
    login: async (username, password, remember) => openSession(await auth.login(username, password), remember),
    register: async (input, remember, withSample) => {
      const u = await auth.register(input);
      const transactions = withSample ? await buildSamplePortfolio() : [];
      const initial = migrateUserData({ transactions }, language);
      initial.settings.language = language;
      if (input.investorProfile === 'beginner') initial.settings.newsCategories.education = true;
      await writeJson(dataKey(u.username), initial);
      await openSession(u, remember);
    },
    logout: async () => {
      await auth.clearSession();
      dispatch({ type: 'clear' });
      setUser(null);
      setQuotes({});
    },
    updateProfile: async (changes) => {
      if (!user) return;
      setUser(await auth.updateProfile(user.username, changes));
    },
    changePassword: async (current, next) => {
      if (user) await auth.changePassword(user.username, current, next);
    },
    deleteAccount: async () => {
      if (!user) return;
      await auth.deleteAccount(user.username);
      dispatch({ type: 'clear' });
      setUser(null);
    },
    addTransaction: (input) => {
      if (!data) return null;
      const error = validateTransactionFields(input, todayKey());
      if (error) return error;
      const tx: Transaction = { ...input, symbol: input.symbol.toUpperCase(), id: uid(), createdAt: Date.now() };
      const next = [...data.transactions, tx];
      if (!validateHistory(next)) return 'errors.sellTooMuch';
      dispatch({ type: 'setTransactions', transactions: next });
      return null;
    },
    updateTransaction: (tx) => {
      if (!data) return null;
      const error = validateTransactionFields(tx, todayKey());
      if (error) return error;
      const next = data.transactions.map((t2) => (t2.id === tx.id ? tx : t2));
      if (!validateHistory(next)) return 'errors.sellTooMuch';
      dispatch({ type: 'setTransactions', transactions: next });
      return null;
    },
    deleteTransaction: (id) => {
      if (!data) return null;
      const next = data.transactions.filter((tx) => tx.id !== id);
      if (!validateHistory(next)) return 'errors.deleteBreaksSells';
      dispatch({ type: 'setTransactions', transactions: next });
      return null;
    },
    loadSamplePortfolio: async () => {
      if (!data) return;
      dispatch({ type: 'setTransactions', transactions: [...data.transactions, ...(await buildSamplePortfolio())] });
    },
    clearPortfolio: () => dispatch({ type: 'setTransactions', transactions: [] }),
    toggleWatch: (symbol) => dispatch({ type: 'toggleWatch', symbol }),
    saveAlert: (alert) => {
      if (!data) return;
      const full: PriceAlert = {
        ...alert,
        id: alert.id ?? uid(),
        createdAt: data.alerts.find((a) => a.id === alert.id)?.createdAt ?? Date.now(),
        // Une alerte modifiée repart de zéro
        lastTriggered: undefined,
      };
      const exists = data.alerts.some((a) => a.id === full.id);
      dispatch({
        type: 'setAlerts',
        alerts: exists ? data.alerts.map((a) => (a.id === full.id ? full : a)) : [...data.alerts, full],
      });
    },
    deleteAlert: (id) => data && dispatch({ type: 'setAlerts', alerts: data.alerts.filter((a) => a.id !== id) }),
    updateSettings: (changes) => dispatch({ type: 'updateSettings', changes }),
    refreshQuotes,
    ensureStocks,
  };

  return <AppContext.Provider value={value}>{children}</AppContext.Provider>;
};
