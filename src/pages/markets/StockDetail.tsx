import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { star, starOutline } from 'ionicons/icons';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import MarketStatusList from '../../components/MarketStatusList';
import ValueChart from '../../components/charts/ValueChart';
import Change from '../../components/common/Change';
import { Banner, DemoBadge, Disclaimer } from '../../components/common/Feedback';
import PeriodSelector from '../../components/common/PeriodSelector';
import StockAvatar from '../../components/common/StockAvatar';
import { useApp } from '../../context/AppContext';
import { useFormat } from '../../hooks/useFormat';
import { useHistory } from '../../hooks/useHistory';
import type { CalendarEvent, Period } from '../../models/types';
import { addDays } from '../../services/marketHours';
import { todayKey } from '../../utils/format';

const StockDetail: React.FC = () => {
  const { t } = useTranslation();
  const { symbol = '' } = useParams<{ symbol: string }>();
  const { data, stockOf, quotes, positionMap, provider, toggleWatch, ensureStocks, refreshQuotes, convert } = useApp();
  const f = useFormat();
  const [period, setPeriod] = useState<Period>('1M');
  const [events, setEvents] = useState<CalendarEvent[]>([]);

  const stock = stockOf(symbol);
  const quote = quotes[symbol];
  const position = positionMap[symbol];
  const watched = data?.watchlist.includes(symbol) ?? false;
  const history = useHistory(symbol, period);
  const enc = encodeURIComponent(symbol);

  // Infos de l'entreprise, cours et prochains événements (dividende, résultats)
  useEffect(() => {
    let cancelled = false;
    ensureStocks([symbol]);
    if (!quotes[symbol]) refreshQuotes([symbol]);
    const from = todayKey();
    provider
      .getCalendar([symbol], from, addDays(from, 120))
      .then((list) => !cancelled && setEvents(list.filter((e) => e.symbol === symbol).slice(0, 4)))
      .catch(() => !cancelled && setEvents([]));
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [symbol, provider]);

  const points = useMemo(() => history.points.map((p) => ({ t: p.t, value: p.v })), [history.points]);
  const periodChange =
    points.length > 1 ? ((points[points.length - 1].value - points[0].value) / points[0].value) * 100 : null;
  const range = useMemo(() => {
    if (points.length === 0) return null;
    const values = points.map((p) => p.value);
    return { min: Math.min(...values), max: Math.max(...values) };
  }, [points]);

  const currency = stock?.currency ?? 'USD';
  const timeFormat = (ts: number) => (period === '1D' ? f.time(ts) : period === '1W' ? f.dateTime(ts) : f.date(ts));

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/markets" text={t('common.back')} />
          </IonButtons>
          <IonTitle>{symbol}</IonTitle>
          <IonButtons slot="end">
            <IonButton onClick={() => toggleWatch(symbol)} aria-label={t(watched ? 'stock.unwatch' : 'stock.watch')}>
              <IonIcon slot="icon-only" icon={watched ? star : starOutline} color={watched ? 'warning' : undefined} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width">
          <div className="v-card">
            <div style={{ display: 'flex', gap: 12, alignItems: 'center', marginBottom: 10 }}>
              <StockAvatar symbol={symbol} size={46} />
              <div style={{ flex: 1, minWidth: 0 }}>
                <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 750 }}>{stock?.name ?? symbol}</h2>
                <div className="muted" style={{ fontSize: '0.8rem' }}>
                  {symbol}
                  {stock && ` · ${t(`markets.names.${stock.market}`)} · ${currency}`}
                </div>
              </div>
              {quote?.isDemo && <DemoBadge />}
            </div>
            {quote ? (
              <>
                <div className="num" style={{ fontSize: '2rem', fontWeight: 800, letterSpacing: '-0.02em' }}>
                  {f.price(quote.price, currency)}
                </div>
                <div style={{ display: 'flex', gap: 8, alignItems: 'center', flexWrap: 'wrap' }}>
                  <Change pct={quote.changePct} amount={f.price(quote.change, currency, { sign: true })} />
                  <span className="muted" style={{ fontSize: '0.78rem' }}>
                    {t('stock.today')} · {f.dateTime(quote.time)}
                  </span>
                </div>
              </>
            ) : (
              <IonSpinner name="dots" />
            )}
          </div>

          {/* ----- Graphique ----- */}
          <div className="v-card">
            <PeriodSelector value={period} onChange={setPeriod} />
            {history.loading && points.length === 0 ? (
              <div className="v-chart ion-text-center">
                <IonSpinner />
              </div>
            ) : history.unavailable ? (
              <Banner kind="info">{t('stock.historyUnavailable')}</Banner>
            ) : history.error ? (
              <Banner kind="warning">{t('errors.historyFailed')}</Banner>
            ) : (
              <ValueChart
                data={points}
                positive={(periodChange ?? 0) >= 0}
                formatValue={(v) => f.price(v, currency)}
                formatTime={timeFormat}
              />
            )}
            {periodChange !== null && (
              <div className="v-kv" style={{ marginTop: 6 }}>
                <span>{t('stock.periodChange', { period: t(`periods.${period}`) })}</span>
                <Change pct={periodChange} plain />
              </div>
            )}
          </div>

          {/* ----- Actions rapides ----- */}
          <div
            className="ion-padding-horizontal"
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 14 }}
          >
            <IonButton shape="round" expand="block" routerLink={`/portfolio/transaction/new?symbol=${enc}&type=BUY`}>
              {t('stock.add')}
            </IonButton>
            <IonButton shape="round" expand="block" fill="outline" routerLink={`/settings/alerts/new?symbol=${enc}`}>
              {t('stock.alert')}
            </IonButton>
            <IonButton shape="round" expand="block" fill="outline" routerLink={`/markets/compare?symbols=${enc}`}>
              {t('stock.compare')}
            </IonButton>
          </div>

          {/* ----- Ma position ----- */}
          {position && position.quantity > 0 && (
            <div className="v-card">
              <div className="v-card-header">
                <h2 className="v-card-title">{t('stock.myPosition')}</h2>
                <IonButton fill="clear" size="small" routerLink={`/portfolio/position/${enc}`}>
                  {t('common.details')}
                </IonButton>
              </div>
              <div className="v-kv">
                <span>{t('position.quantity')}</span>
                <span>{f.qty(position.quantity)}</span>
              </div>
              <div className="v-kv">
                <span>{t('position.avgCost')}</span>
                <span>{f.price(position.avgCost, currency)}</span>
              </div>
              <div className="v-kv">
                <span>{t('position.value')}</span>
                <span>{f.money(convert(position.marketValue, position.currency))}</span>
              </div>
              <div className="v-kv">
                <span>{t('dashboard.unrealized')}</span>
                <Change
                  pct={position.unrealizedPct}
                  amount={f.privateAmount(position.unrealized, currency, { sign: true })}
                />
              </div>
            </div>
          )}

          {/* ----- Informations ----- */}
          <div className="v-card">
            <div className="v-card-header">
              <h2 className="v-card-title">{t('stock.info')}</h2>
            </div>
            {stock?.description && (
              <p style={{ marginTop: 0, fontSize: '0.88rem', lineHeight: 1.45 }}>{stock.description}</p>
            )}
            {stock && (
              <>
                <div className="v-kv">
                  <span>{t('stock.sector')}</span>
                  <span>{t(`sectors.${stock.sector}`)}</span>
                </div>
                <div className="v-kv">
                  <span>{t('stock.country')}</span>
                  <span>{t(`countries.${stock.country}`, { defaultValue: stock.country })}</span>
                </div>
                <div className="v-kv">
                  <span>{t('stock.currency')}</span>
                  <span>{currency}</span>
                </div>
              </>
            )}
            {quote && (
              <>
                <div className="v-kv">
                  <span>{t('stock.previousClose')}</span>
                  <span>{f.price(quote.previousClose, currency)}</span>
                </div>
                {quote.low !== undefined && quote.high !== undefined && (
                  <div className="v-kv">
                    <span>{t('stock.dayRange')}</span>
                    <span>
                      {f.price(quote.low, currency)} – {f.price(quote.high, currency)}
                    </span>
                  </div>
                )}
              </>
            )}
            {range && (
              <div className="v-kv">
                <span>{t('stock.periodRange', { period: t(`periods.${period}`) })}</span>
                <span>
                  {f.price(range.min, currency)} – {f.price(range.max, currency)}
                </span>
              </div>
            )}
          </div>

          {/* ----- Agenda ----- */}
          {events.length > 0 && (
            <div className="v-card">
              <div className="v-card-header">
                <h2 className="v-card-title">{t('stock.upcoming')}</h2>
              </div>
              {events.map((e) => (
                <div key={e.id} className="v-kv">
                  <span>
                    {t(`calendar.types.${e.type}`)}
                    {e.isDemo && ' · '}
                    {e.isDemo && <small className="muted">{t('common.demo')}</small>}
                  </span>
                  <span>{f.date(e.date)}</span>
                </div>
              ))}
            </div>
          )}

          {stock && (
            <div className="v-card">
              <div className="v-card-header">
                <h2 className="v-card-title">{t('stock.marketHours')}</h2>
              </div>
              <MarketStatusList markets={[stock.market]} />
            </div>
          )}
          <Disclaimer />
        </div>
      </IonContent>
    </IonPage>
  );
};

export default StockDetail;
