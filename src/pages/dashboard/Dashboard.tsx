import {
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonItem,
  IonLabel,
  IonList,
  IonModal,
  IonPage,
  IonProgressBar,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonTitle,
  IonToggle,
  IonToolbar,
} from '@ionic/react';
import {
  addCircleOutline,
  eyeOffOutline,
  eyeOutline,
  notificationsOutline,
  optionsOutline,
  walletOutline,
} from 'ionicons/icons';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import AllocationCard from '../../components/AllocationCard';
import MarketStatusList from '../../components/MarketStatusList';
import StockRow from '../../components/StockRow';
import TransactionRow from '../../components/TransactionRow';
import ValueChart from '../../components/charts/ValueChart';
import Change from '../../components/common/Change';
import { Banner, DemoBadge, Disclaimer, EmptyState } from '../../components/common/Feedback';
import PeriodSelector from '../../components/common/PeriodSelector';
import { useApp } from '../../context/AppContext';
import { WIDGETS } from '../../data/defaults';
import { MARKETS } from '../../data/markets';
import { useFormat } from '../../hooks/useFormat';
import { usePortfolioHistory } from '../../hooks/useHistory';
import type { Period } from '../../models/types';
import { allocation, concentrationWarnings, sortTransactions } from '../../services/portfolio';
import './Dashboard.css';

const Dashboard: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const app = useApp();
  const {
    user,
    data,
    settings,
    summary,
    openPositions,
    provider,
    refreshQuotes,
    updateSettings,
    convert,
    stockOf,
    quotesError,
  } = app;
  const f = useFormat();
  const [period, setPeriod] = useState<Period>('1M');
  const [moversMode, setMoversMode] = useState<'day' | 'total'>('day');
  const [customizing, setCustomizing] = useState(false);
  const history = usePortfolioHistory(period);

  const hasPortfolio = openPositions.length > 0;
  const w = settings.widgets;

  // Performance sur la période : variation de valeur MOINS l'argent ajouté / retiré
  const periodPerf = useMemo(() => {
    const pts = history.points;
    if (pts.length < 2) return null;
    const first = pts[0];
    const last = pts[pts.length - 1];
    const gain = last.value - first.value - (last.invested - first.invested);
    const base = first.value > 0 ? first.value : last.invested;
    return { gain, pct: base > 0 ? (gain / base) * 100 : 0 };
  }, [history.points]);

  const movers = useMemo(() => {
    const key = moversMode === 'day' ? 'dayChangePct' : 'unrealizedPct';
    const sorted = [...openPositions].filter((p) => p.priceAvailable).sort((a, b) => b[key] - a[key]);
    return {
      best: sorted.slice(0, 3).filter((p) => p[key] > 0),
      worst: sorted
        .reverse()
        .slice(0, 3)
        .filter((p) => p[key] < 0),
      key,
    };
  }, [openPositions, moversMode]);

  const warnings = useMemo(() => {
    const by = (fn: (s: string) => string) => allocation(openPositions, (p) => fn(p.symbol), convert);
    return concentrationWarnings(
      by((s) => s),
      by((s) => stockOf(s)?.sector ?? 'other'),
      by((s) => stockOf(s)?.country ?? '??'),
    );
  }, [openPositions, convert, stockOf]);

  const recent = useMemo(
    () =>
      sortTransactions(data?.transactions ?? [])
        .reverse()
        .slice(0, 4),
    [data?.transactions],
  );

  const greeting = (() => {
    const h = new Date().getHours();
    return t(h < 12 ? 'dashboard.morning' : h < 18 ? 'dashboard.afternoon' : 'dashboard.evening', {
      name: user?.displayName,
    });
  })();

  const labelForTime = (ts: number) => (period === '1D' || period === '1W' ? f.dateTime(ts) : f.date(ts));

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle className="dash-title">
            <span className="dash-greeting">{greeting}</span>
          </IonTitle>
          <IonButtons slot="end">
            <IonButton
              onClick={() => updateSettings({ discreet: !settings.discreet })}
              aria-label={t(settings.discreet ? 'dashboard.showAmounts' : 'dashboard.hideAmounts')}
            >
              <IonIcon slot="icon-only" icon={settings.discreet ? eyeOffOutline : eyeOutline} />
            </IonButton>
            <IonButton routerLink="/settings/alerts" aria-label={t('alerts.title')}>
              <IonIcon slot="icon-only" icon={notificationsOutline} />
            </IonButton>
            <IonButton onClick={() => setCustomizing(true)} aria-label={t('dashboard.customize')}>
              <IonIcon slot="icon-only" icon={optionsOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>

      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={(e) => refreshQuotes().finally(() => e.detail.complete())}>
          <IonRefresherContent />
        </IonRefresher>

        <div className="v-page-width">
          {/* ----- Valeur totale ----- */}
          <section className="dash-hero" aria-label={t('dashboard.totalValue')}>
            <div className="dash-hero-top">
              <span>{t('dashboard.totalValue')}</span>
              {provider.mode === 'demo' && <DemoBadge />}
            </div>
            <div className="dash-hero-value num">{f.money(summary.value)}</div>
            <div className="dash-hero-change">
              <Change pct={summary.dayChangePct} amount={f.money(summary.dayChange, { sign: true })} />
              <span className="dash-hero-muted">{t('dashboard.today')}</span>
            </div>
            <div className="dash-hero-stats">
              <div>
                <span>{t('dashboard.invested')}</span>
                <strong className="num">{f.money(summary.invested)}</strong>
              </div>
              <div>
                <span>{t('dashboard.unrealized')}</span>
                <strong className="num">
                  {f.money(summary.unrealized, { sign: true })}
                  {settings.showPercentages && <small> {f.pct(summary.unrealizedPct)}</small>}
                </strong>
              </div>
              <div>
                <span>{t('dashboard.totalGain')}</span>
                <strong className="num">{f.money(summary.totalGain, { sign: true })}</strong>
              </div>
            </div>
          </section>

          {quotesError && <Banner kind="danger">{t(quotesError)}</Banner>}

          {!hasPortfolio ? (
            <div className="v-card">
              <EmptyState
                icon={walletOutline}
                title={t('dashboard.emptyTitle')}
                text={t('dashboard.emptyText')}
                action={{ label: t('portfolio.addOperation'), onClick: () => navigate('/portfolio/transaction/new') }}
              />
              <IonButton expand="block" fill="clear" onClick={() => app.loadSamplePortfolio()}>
                {t('dashboard.loadSample')}
              </IonButton>
            </div>
          ) : (
            <>
              {/* ----- Évolution ----- */}
              {w.chart && (
                <div className="v-card">
                  <div className="v-card-header">
                    <h2 className="v-card-title">{t('dashboard.evolution')}</h2>
                    {periodPerf && <Change pct={periodPerf.pct} amount={f.money(periodPerf.gain, { sign: true })} />}
                  </div>
                  {history.points.length > 1 ? (
                    <ValueChart
                      data={history.points}
                      positive={(periodPerf?.gain ?? 0) >= 0}
                      formatValue={(v) => f.money(v)}
                      formatTime={labelForTime}
                      showInvested
                      investedLabel={t('dashboard.invested')}
                    />
                  ) : (
                    <p
                      className="muted"
                      style={{
                        height: 190,
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'center',
                        textAlign: 'center',
                      }}
                    >
                      {history.loading ? t('common.loading') : t('dashboard.noHistory')}
                    </p>
                  )}
                  <PeriodSelector value={period} onChange={setPeriod} />
                  {history.source === 'snapshots' && <p className="muted dash-note">{t('dashboard.snapshotsNote')}</p>}
                </div>
              )}

              {/* ----- Objectif ----- */}
              {w.goal && settings.goal && settings.goal > 0 && (
                <div className="v-card">
                  <div className="v-card-header">
                    <h2 className="v-card-title">{t('dashboard.goal')}</h2>
                    <span className="num muted">
                      {f.money(summary.value, { compact: true })} / {f.money(settings.goal, { compact: true })}
                    </span>
                  </div>
                  <IonProgressBar value={Math.min(1, summary.value / settings.goal)} />
                  <p className="muted dash-note">
                    {summary.value >= settings.goal
                      ? t('dashboard.goalReached')
                      : t('dashboard.goalRemaining', { amount: f.money(settings.goal - summary.value) })}
                  </p>
                </div>
              )}

              {/* ----- Diversification ----- */}
              {w.diversification && warnings.length > 0 && (
                <Banner kind="warning">
                  <strong>{t('diversification.title')}</strong>
                  {warnings.slice(0, 3).map((warning) => (
                    <div key={warning.kind + warning.key}>
                      {t(`diversification.${warning.kind}`, {
                        name:
                          warning.kind === 'company'
                            ? (stockOf(warning.key)?.name ?? warning.key)
                            : warning.kind === 'sector'
                              ? t(`sectors.${warning.key}`)
                              : t(`countries.${warning.key}`, { defaultValue: warning.key }),
                        pct: f.pct(warning.pct, false),
                        limit: warning.limit,
                      })}
                    </div>
                  ))}
                  <small className="muted">{t('diversification.note')}</small>
                </Banner>
              )}

              {/* ----- Meilleures / pires actions ----- */}
              {w.movers && (
                <div className="v-card flush">
                  <div className="v-card-header">
                    <h2 className="v-card-title">{t('dashboard.movers')}</h2>
                    <IonSegment
                      value={moversMode}
                      onIonChange={(e) => setMoversMode(e.detail.value as 'day' | 'total')}
                      style={{ width: 170 }}
                    >
                      <IonSegmentButton value="day">
                        <IonLabel>{t('dashboard.moversDay')}</IonLabel>
                      </IonSegmentButton>
                      <IonSegmentButton value="total">
                        <IonLabel>{t('dashboard.moversTotal')}</IonLabel>
                      </IonSegmentButton>
                    </IonSegment>
                  </div>
                  <p className="v-section-label" style={{ margin: '8px 16px 0' }}>
                    {t('dashboard.best')}
                  </p>
                  <IonList lines="none">
                    {movers.best.length === 0 && (
                      <p className="muted dash-note" style={{ padding: '0 16px' }}>
                        {t('dashboard.noneUp')}
                      </p>
                    )}
                    {movers.best.map((p) => (
                      <StockRow
                        key={p.symbol}
                        symbol={p.symbol}
                        routerLink={`/portfolio/position/${encodeURIComponent(p.symbol)}`}
                        value={f.money(convert(p.marketValue, p.currency))}
                        changePct={p[movers.key as 'dayChangePct']}
                        lines="none"
                      />
                    ))}
                  </IonList>
                  <p className="v-section-label" style={{ margin: '4px 16px 0' }}>
                    {t('dashboard.worst')}
                  </p>
                  <IonList lines="none">
                    {movers.worst.length === 0 && (
                      <p className="muted dash-note" style={{ padding: '0 16px' }}>
                        {t('dashboard.noneDown')}
                      </p>
                    )}
                    {movers.worst.map((p) => (
                      <StockRow
                        key={p.symbol}
                        symbol={p.symbol}
                        routerLink={`/portfolio/position/${encodeURIComponent(p.symbol)}`}
                        value={f.money(convert(p.marketValue, p.currency))}
                        changePct={p[movers.key as 'dayChangePct']}
                        lines="none"
                      />
                    ))}
                  </IonList>
                </div>
              )}

              {w.allocation && <AllocationCard />}
            </>
          )}

          {/* ----- Marchés ----- */}
          {w.markets && (
            <div className="v-card">
              <div className="v-card-header">
                <h2 className="v-card-title">{t('dashboard.markets')}</h2>
                <button type="button" className="v-card-link" onClick={() => navigate('/settings/notifications')}>
                  {t('common.edit')}
                </button>
              </div>
              <MarketStatusList markets={settings.markets.length > 0 ? settings.markets : MARKETS.map((m) => m.id)} />
            </div>
          )}

          {/* ----- Dernières opérations ----- */}
          {w.recent && recent.length > 0 && (
            <div className="v-card flush">
              <div className="v-card-header">
                <h2 className="v-card-title">{t('dashboard.recent')}</h2>
                <button type="button" className="v-card-link" onClick={() => navigate('/portfolio?tab=history')}>
                  {t('common.seeAll')}
                </button>
              </div>
              <IonList lines="none">
                {recent.map((tx) => (
                  <TransactionRow key={tx.id} tx={tx} />
                ))}
              </IonList>
            </div>
          )}

          {hasPortfolio && (
            <div className="ion-padding-horizontal">
              <IonButton expand="block" shape="round" fill="outline" routerLink="/portfolio/transaction/new">
                <IonIcon slot="start" icon={addCircleOutline} />
                {t('portfolio.addOperation')}
              </IonButton>
            </div>
          )}
          <Disclaimer />
        </div>

        {/* ----- Personnalisation du tableau de bord ----- */}
        <IonModal
          isOpen={customizing}
          onDidDismiss={() => setCustomizing(false)}
          initialBreakpoint={0.75}
          breakpoints={[0, 0.75, 1]}
        >
          <IonHeader>
            <IonToolbar>
              <IonTitle>{t('dashboard.customize')}</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setCustomizing(false)}>{t('common.done')}</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <p className="muted ion-padding-horizontal">{t('dashboard.customizeText')}</p>
            <IonList inset>
              {WIDGETS.map((id) => (
                <IonItem key={id}>
                  <IonToggle
                    checked={w[id]}
                    onIonChange={(e) => updateSettings({ widgets: { ...w, [id]: e.detail.checked } })}
                  >
                    {t(`widgets.${id}`)}
                  </IonToggle>
                </IonItem>
              ))}
              <IonItem>
                <IonToggle
                  checked={settings.showPercentages}
                  onIonChange={(e) => updateSettings({ showPercentages: e.detail.checked })}
                >
                  {t('preferences.showPercentages')}
                </IonToggle>
              </IonItem>
            </IonList>
          </IonContent>
        </IonModal>
      </IonContent>
    </IonPage>
  );
};

export default Dashboard;
