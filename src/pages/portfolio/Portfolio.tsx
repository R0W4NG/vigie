import {
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonFab,
  IonFabButton,
  IonHeader,
  IonIcon,
  IonLabel,
  IonList,
  IonPage,
  IonSegment,
  IonSegmentButton,
  IonSelect,
  IonSelectOption,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { add, briefcaseOutline, receiptOutline } from 'ionicons/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { Bar, BarChart, ResponsiveContainer, Tooltip, XAxis } from 'recharts';

import AllocationCard from '../../components/AllocationCard';
import StockRow from '../../components/StockRow';
import TransactionRow from '../../components/TransactionRow';
import ValueChart from '../../components/charts/ValueChart';
import Change from '../../components/common/Change';
import { Disclaimer, EmptyState } from '../../components/common/Feedback';
import { useApp } from '../../context/AppContext';
import { useChartColors } from '../../hooks/useChartColors';
import { useFormat } from '../../hooks/useFormat';
import { usePortfolioHistory } from '../../hooks/useHistory';
import type { TransactionType } from '../../models/types';
import { dividendsByMonth, sortTransactions, transactionResults } from '../../services/portfolio';

type Tab = 'positions' | 'history' | 'stats';
type Sort = 'value' | 'performance' | 'name' | 'day';

const Portfolio: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  // L'onglet interne est un état local : le modifier dans l'URL ferait empiler une nouvelle page Ionic.
  // Un lien "/portfolio?tab=history" (depuis l'accueil) ouvre quand même le bon onglet.
  const [params] = useSearchParams();
  const urlTab = params.get('tab') as Tab | null;
  const [tab, setTab] = useState<Tab>(urlTab ?? 'positions');
  const [seenUrlTab, setSeenUrlTab] = useState(urlTab);
  if (urlTab !== seenUrlTab) {
    setSeenUrlTab(urlTab);
    if (urlTab) setTab(urlTab);
  }

  const { data, openPositions, positions, summary, convert, currencyOf, stockOf, settings } = useApp();
  const f = useFormat();
  const colors = useChartColors();
  const [sort, setSort] = useState<Sort>('value');
  const [filter, setFilter] = useState<TransactionType | 'ALL'>('ALL');

  const transactions = useMemo(() => data?.transactions ?? [], [data?.transactions]);
  const results = useMemo(() => transactionResults(transactions), [transactions]);

  const sortedPositions = useMemo(() => {
    const list = [...openPositions];
    if (sort === 'value') list.sort((a, b) => convert(b.marketValue, b.currency) - convert(a.marketValue, a.currency));
    if (sort === 'performance') list.sort((a, b) => b.unrealizedPct - a.unrealizedPct);
    if (sort === 'day') list.sort((a, b) => b.dayChangePct - a.dayChangePct);
    if (sort === 'name')
      list.sort((a, b) => (stockOf(a.symbol)?.name ?? a.symbol).localeCompare(stockOf(b.symbol)?.name ?? b.symbol));
    return list;
  }, [openPositions, sort, convert, stockOf]);

  const history = useMemo(
    () =>
      sortTransactions(transactions)
        .reverse()
        .filter((tx) => filter === 'ALL' || tx.type === filter),
    [transactions, filter],
  );

  // ----- Statistiques -----
  const all = usePortfolioHistory('ALL');
  const dividends = useMemo(
    () => dividendsByMonth(transactions, currencyOf, convert).slice(-12),
    [transactions, currencyOf, convert],
  );
  const stats = useMemo(() => {
    const fees = transactions.reduce(
      (acc, tx) => acc + (tx.type === 'DIVIDEND' ? 0 : convert(tx.fees, currencyOf(tx.symbol))),
      0,
    );
    const realizedByYear = new Map<string, number>();
    transactions
      .filter((tx) => tx.type === 'SELL')
      .forEach((tx) => {
        const year = tx.date.slice(0, 4);
        realizedByYear.set(year, (realizedByYear.get(year) ?? 0) + convert(results[tx.id] ?? 0, currencyOf(tx.symbol)));
      });
    return {
      fees,
      buys: transactions.filter((tx) => tx.type === 'BUY').length,
      sells: transactions.filter((tx) => tx.type === 'SELL').length,
      dividendCount: transactions.filter((tx) => tx.type === 'DIVIDEND').length,
      realizedByYear: [...realizedByYear.entries()].sort(([a], [b]) => (a < b ? 1 : -1)),
    };
  }, [transactions, convert, currencyOf, results]);
  const closed = positions.filter((p) => p.quantity === 0);

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{t('portfolio.title')}</IonTitle>
          <IonButtons slot="end">
            <IonButton routerLink="/portfolio/transaction/new" aria-label={t('portfolio.addOperation')}>
              <IonIcon slot="icon-only" icon={add} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={tab} onIonChange={(e) => setTab(e.detail.value as Tab)}>
            <IonSegmentButton value="positions">
              <IonLabel>{t('portfolio.positions')}</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="history">
              <IonLabel>{t('portfolio.history')}</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="stats">
              <IonLabel>{t('portfolio.stats')}</IonLabel>
            </IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>

      <IonContent fullscreen>
        <div className="v-page-width" style={{ paddingTop: 12 }}>
          {/* =============== POSITIONS =============== */}
          {tab === 'positions' &&
            (openPositions.length === 0 ? (
              <EmptyState
                icon={briefcaseOutline}
                title={t('portfolio.emptyTitle')}
                text={t('portfolio.emptyText')}
                action={{ label: t('portfolio.addOperation'), onClick: () => navigate('/portfolio/transaction/new') }}
              />
            ) : (
              <>
                <div className="v-card">
                  <div className="v-grid-2">
                    <div className="v-stat">
                      <div className="v-stat-label">{t('dashboard.totalValue')}</div>
                      <div className="v-stat-value">{f.money(summary.value)}</div>
                    </div>
                    <div className="v-stat">
                      <div className="v-stat-label">{t('dashboard.unrealized')}</div>
                      <div className={`v-stat-value ${summary.unrealized >= 0 ? 'gain' : 'loss'}`}>
                        {f.money(summary.unrealized, { sign: true })}
                      </div>
                      <Change pct={summary.unrealizedPct} plain />
                    </div>
                  </div>
                </div>
                <div className="v-card flush">
                  <div className="v-card-header">
                    <h2 className="v-card-title">{t('portfolio.positionsCount', { count: openPositions.length })}</h2>
                    <IonSelect
                      aria-label={t('portfolio.sortBy')}
                      interface="popover"
                      value={sort}
                      onIonChange={(e) => setSort(e.detail.value)}
                      style={{ fontSize: '0.8rem', maxWidth: 150 }}
                    >
                      <IonSelectOption value="value">{t('portfolio.sort.value')}</IonSelectOption>
                      <IonSelectOption value="performance">{t('portfolio.sort.performance')}</IonSelectOption>
                      <IonSelectOption value="day">{t('portfolio.sort.day')}</IonSelectOption>
                      <IonSelectOption value="name">{t('portfolio.sort.name')}</IonSelectOption>
                    </IonSelect>
                  </div>
                  <IonList lines="none">
                    {sortedPositions.map((p) => (
                      <StockRow
                        key={p.symbol}
                        symbol={p.symbol}
                        routerLink={`/portfolio/position/${encodeURIComponent(p.symbol)}`}
                        subtitle={`${f.qty(p.quantity)} × ${f.price(p.price, p.currency)}${p.priceAvailable ? '' : ` · ${t('portfolio.noPrice')}`}`}
                        value={f.money(convert(p.marketValue, p.currency))}
                        changePct={sort === 'day' ? p.dayChangePct : p.unrealizedPct}
                      />
                    ))}
                  </IonList>
                </div>
                <p className="muted" style={{ fontSize: '0.75rem', padding: '0 20px' }}>
                  {sort === 'day' ? t('portfolio.changeDayNote') : t('portfolio.changeNote')}
                </p>
              </>
            ))}

          {/* =============== HISTORIQUE =============== */}
          {tab === 'history' && (
            <>
              <div className="v-chips">
                {(['ALL', 'BUY', 'SELL', 'DIVIDEND'] as const).map((type) => (
                  <IonChip
                    key={type}
                    outline={filter !== type}
                    color={filter === type ? 'primary' : undefined}
                    onClick={() => setFilter(type)}
                  >
                    {type === 'ALL' ? t('common.all') : t(`tx.typesPlural.${type}`)}
                  </IonChip>
                ))}
              </div>
              {history.length === 0 ? (
                <EmptyState icon={receiptOutline} title={t('portfolio.noOperations')} />
              ) : (
                <div className="v-card flush">
                  <IonList lines="none">
                    {history.map((tx) => (
                      <TransactionRow key={tx.id} tx={tx} result={results[tx.id]} />
                    ))}
                  </IonList>
                </div>
              )}
            </>
          )}

          {/* =============== STATISTIQUES =============== */}
          {tab === 'stats' && (
            <>
              <div className="v-card">
                <div className="v-grid-2">
                  <div className="v-stat">
                    <div className="v-stat-label">{t('stats.realized')}</div>
                    <div className={`v-stat-value ${summary.realized >= 0 ? 'gain' : 'loss'}`}>
                      {f.money(summary.realized, { sign: true })}
                    </div>
                  </div>
                  <div className="v-stat">
                    <div className="v-stat-label">{t('stats.dividends')}</div>
                    <div className="v-stat-value">{f.money(summary.dividends)}</div>
                  </div>
                  <div className="v-stat">
                    <div className="v-stat-label">{t('stats.fees')}</div>
                    <div className="v-stat-value">{f.money(stats.fees)}</div>
                  </div>
                  <div className="v-stat">
                    <div className="v-stat-label">{t('stats.operations')}</div>
                    <div className="v-stat-value">
                      {stats.buys} / {stats.sells} / {stats.dividendCount}
                    </div>
                    <small className="muted">{t('stats.operationsDetail')}</small>
                  </div>
                </div>
              </div>

              <div className="v-card">
                <div className="v-card-header">
                  <h2 className="v-card-title">{t('stats.capital')}</h2>
                </div>
                {all.points.length > 1 ? (
                  <ValueChart
                    data={all.points}
                    positive={summary.value >= summary.invested}
                    formatValue={(v) => f.money(v)}
                    formatTime={(ts) => f.date(ts)}
                    showInvested
                    investedLabel={t('dashboard.invested')}
                  />
                ) : (
                  <p className="muted">{all.loading ? t('common.loading') : t('dashboard.noHistory')}</p>
                )}
                <p className="muted" style={{ fontSize: '0.75rem', margin: 0 }}>
                  {t('stats.capitalNote')}
                </p>
              </div>

              <div className="v-card">
                <div className="v-card-header">
                  <h2 className="v-card-title">{t('stats.dividendsByMonth')}</h2>
                </div>
                {dividends.length === 0 ? (
                  <p className="muted">{t('stats.noDividends')}</p>
                ) : (
                  <div className="v-chart small">
                    <ResponsiveContainer width="100%" height="100%">
                      <BarChart data={dividends}>
                        <XAxis
                          dataKey="month"
                          tick={{ fill: colors.text, fontSize: 10 }}
                          axisLine={false}
                          tickLine={false}
                        />
                        <Tooltip
                          cursor={{ fill: 'transparent' }}
                          content={({ active, payload }) =>
                            active && payload?.length ? (
                              <div className="v-tooltip">
                                {String(payload[0].payload.month)} :{' '}
                                <strong>{f.money(Number(payload[0].value))}</strong>
                              </div>
                            ) : null
                          }
                        />
                        <Bar dataKey="value" fill={colors.gain} radius={[6, 6, 0, 0]} isAnimationActive={false} />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                )}
              </div>

              <div className="v-card">
                <div className="v-card-header">
                  <h2 className="v-card-title">{t('stats.realizedByYear')}</h2>
                </div>
                {stats.realizedByYear.length === 0 && <p className="muted">{t('stats.noSales')}</p>}
                {stats.realizedByYear.map(([year, value]) => (
                  <div key={year} className="v-kv">
                    <span>{year}</span>
                    <span className={value >= 0 ? 'gain' : 'loss'}>{f.money(value, { sign: true })}</span>
                  </div>
                ))}
              </div>

              {openPositions.length > 0 && <AllocationCard groups={['sector', 'country', 'currency']} />}

              {closed.length > 0 && (
                <div className="v-card flush">
                  <div className="v-card-header">
                    <h2 className="v-card-title">{t('stats.closedPositions')}</h2>
                  </div>
                  <IonList lines="none">
                    {closed.map((p) => (
                      <StockRow
                        key={p.symbol}
                        symbol={p.symbol}
                        routerLink={`/portfolio/position/${encodeURIComponent(p.symbol)}`}
                        subtitle={t('stats.realizedShort')}
                        value={f.privateAmount(p.realized + p.dividends, p.currency, { sign: true })}
                        changePct={0}
                      />
                    ))}
                  </IonList>
                </div>
              )}
              <p className="muted" style={{ fontSize: '0.75rem', padding: '0 20px' }}>
                {t('stats.currencyNote', { currency: settings.currency })}
              </p>
            </>
          )}
          <Disclaimer />
        </div>

        <IonFab slot="fixed" vertical="bottom" horizontal="end">
          <IonFabButton routerLink="/portfolio/transaction/new" aria-label={t('portfolio.addOperation')}>
            <IonIcon icon={add} />
          </IonFabButton>
        </IonFab>
      </IonContent>
    </IonPage>
  );
};

export default Portfolio;
