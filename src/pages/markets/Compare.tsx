import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonModal,
  IonPage,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { add, closeCircle } from 'ionicons/icons';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useSearchParams } from 'react-router-dom';

import StockPicker from '../../components/StockPicker';
import CompareChart from '../../components/charts/CompareChart';
import Change from '../../components/common/Change';
import { Banner, Disclaimer } from '../../components/common/Feedback';
import PeriodSelector from '../../components/common/PeriodSelector';
import { useApp } from '../../context/AppContext';
import { useFormat } from '../../hooks/useFormat';
import type { Period, PricePoint } from '../../models/types';

const MAX = 4;

/** Comparaison de 2 à 4 actions : performance en % sur la même période */
const Compare: React.FC = () => {
  const { t } = useTranslation();
  const [params] = useSearchParams();
  const { provider, stockOf, ensureStocks } = useApp();
  const f = useFormat();
  const [period, setPeriod] = useState<Period>('1Y');
  const [picking, setPicking] = useState(false);
  const [result, setResult] = useState<{ request: string; series: Record<string, PricePoint[] | null> }>({
    request: '',
    series: {},
  });

  // Liste initiale reçue dans l'URL (depuis la fiche d'une action), puis gérée localement
  const [symbols, setSymbols] = useState(() => (params.get('symbols') ?? '').split(',').filter(Boolean).slice(0, MAX));
  const key = symbols.join(',');
  const request = `${key}|${period}|${provider.mode}`;
  const loading = symbols.length > 0 && result.request !== request;
  const series = result.series;

  useEffect(() => {
    let cancelled = false;
    const list = key.split(',').filter(Boolean);
    ensureStocks(list);
    Promise.all(list.map((s) => provider.getHistory(s, period).catch(() => null))).then((results) => {
      if (!cancelled) setResult({ request, series: Object.fromEntries(list.map((s, i) => [s, results[i]])) });
    });
    return () => {
      cancelled = true;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [request]);

  const available = symbols.filter((s) => series[s]?.length);
  const unavailable = symbols.filter((s) => series[s] === null);
  const perf = (points: PricePoint[]) =>
    points.length > 1 ? ((points[points.length - 1].v - points[0].v) / points[0].v) * 100 : 0;

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/markets" text={t('common.back')} />
          </IonButtons>
          <IonTitle>{t('compare.title')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width">
          <div className="v-chips">
            {symbols.map((s) => (
              <IonChip key={s} onClick={() => setSymbols(symbols.filter((x) => x !== s))}>
                <IonLabel>{stockOf(s)?.name ?? s}</IonLabel>
                <IonIcon icon={closeCircle} aria-label={t('common.remove')} />
              </IonChip>
            ))}
            {symbols.length < MAX && (
              <IonChip outline color="primary" onClick={() => setPicking(true)}>
                <IonIcon icon={add} />
                <IonLabel>{t('compare.add')}</IonLabel>
              </IonChip>
            )}
          </div>

          {symbols.length < 2 && <Banner kind="info">{t('compare.hint')}</Banner>}

          {symbols.length > 0 && (
            <div className="v-card">
              <PeriodSelector value={period} onChange={setPeriod} />
              {loading ? (
                <div className="v-chart ion-text-center">
                  <IonSpinner />
                </div>
              ) : (
                available.length > 0 && (
                  <CompareChart
                    series={available.map((s) => ({ symbol: s, label: stockOf(s)?.name ?? s, points: series[s]! }))}
                    formatTime={(ts) => (period === '1D' ? f.time(ts) : f.date(ts))}
                  />
                )
              )}
              {unavailable.length > 0 && (
                <Banner kind="info">{t('compare.unavailable', { symbols: unavailable.join(', ') })}</Banner>
              )}
            </div>
          )}

          {available.length > 0 && !loading && (
            <div className="v-card">
              <div className="v-card-header">
                <h2 className="v-card-title">{t('compare.performance', { period: t(`periods.${period}`) })}</h2>
              </div>
              {[...available]
                .sort((a, b) => perf(series[b]!) - perf(series[a]!))
                .map((s) => (
                  <div key={s} className="v-kv">
                    <span>{stockOf(s)?.name ?? s}</span>
                    <Change pct={perf(series[s]!)} plain />
                  </div>
                ))}
              <p className="muted" style={{ fontSize: '0.75rem', margin: '8px 0 0' }}>
                {t('compare.note')}
              </p>
            </div>
          )}
          <Disclaimer />
        </div>

        <IonModal isOpen={picking} onDidDismiss={() => setPicking(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>{t('compare.add')}</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setPicking(false)}>{t('common.close')}</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <StockPicker
              autoFocus
              onPick={(s) => {
                if (!symbols.includes(s.symbol)) setSymbols([...symbols, s.symbol]);
                setPicking(false);
              }}
            />
          </IonContent>
        </IonModal>
      </IonContent>
    </IonPage>
  );
};

export default Compare;
