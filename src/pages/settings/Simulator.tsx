import {
  IonBackButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonPage,
  IonRange,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';

import ValueChart from '../../components/charts/ValueChart';
import { useApp } from '../../context/AppContext';
import { useFormat } from '../../hooks/useFormat';
import { simulate } from '../../services/simulator';
import { parseDecimal } from '../../utils/format';
import './Settings.css';

/** Écran du simulateur (calcul dans services/simulator.ts) */
const Simulator: React.FC = () => {
  const { t } = useTranslation();
  const { summary, settings } = useApp();
  const f = useFormat();
  const [initial, setInitial] = useState(String(Math.round(summary.value) || 1000));
  const [monthly, setMonthly] = useState('200');
  const [rate, setRate] = useState(5);
  const [years, setYears] = useState(15);

  const i = parseDecimal(initial);
  const m = parseDecimal(monthly);
  const points = useMemo(
    () => simulate(Number.isFinite(i) && i >= 0 ? i : 0, Number.isFinite(m) && m >= 0 ? m : 0, rate, years),
    [i, m, rate, years],
  );
  const last = points[points.length - 1];
  const start = new Date().getFullYear();

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings" text={t('settings.title')} />
          </IonButtons>
          <IonTitle>{t('settings.simulator')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width" style={{ paddingTop: 8 }}>
          <div className="v-card v-form">
            <div className="v-grid-2">
              <IonInput
                label={t('sim.initial', { currency: settings.currency })}
                labelPlacement="floating"
                fill="outline"
                inputmode="decimal"
                value={initial}
                onIonInput={(e) => setInitial(String(e.detail.value ?? ''))}
              />
              <IonInput
                label={t('sim.monthly', { currency: settings.currency })}
                labelPlacement="floating"
                fill="outline"
                inputmode="decimal"
                value={monthly}
                onIonInput={(e) => setMonthly(String(e.detail.value ?? ''))}
              />
            </div>
            <IonRange
              label={t('sim.rate', { rate: f.number(rate, 1) })}
              labelPlacement="stacked"
              min={0}
              max={12}
              step={0.5}
              value={rate}
              onIonInput={(e) => setRate(Number(e.detail.value))}
            />
            <IonRange
              label={t('sim.years', { years })}
              labelPlacement="stacked"
              min={1}
              max={40}
              step={1}
              value={years}
              onIonInput={(e) => setYears(Number(e.detail.value))}
            />
          </div>

          <div className="v-card">
            <div className="v-grid-2" style={{ marginBottom: 8 }}>
              <div className="v-stat">
                <div className="v-stat-label">{t('sim.final')}</div>
                <div className="v-stat-value">{f.money(last.value, { always: true })}</div>
              </div>
              <div className="v-stat">
                <div className="v-stat-label">{t('sim.invested')}</div>
                <div className="v-stat-value">{f.money(last.invested, { always: true })}</div>
                <small className="gain">
                  {t('sim.interest')} {f.money(last.value - last.invested, { sign: true, always: true })}
                </small>
              </div>
            </div>
            <ValueChart
              data={points.map((p) => ({ t: p.year, value: p.value, invested: p.invested }))}
              positive
              showInvested
              investedLabel={t('sim.invested')}
              formatValue={(v) => f.money(v, { always: true })}
              formatTime={(y) => String(start + y)}
              small
            />
          </div>
          <p className="v-disclaimer">{t('sim.disclaimer')}</p>
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Simulator;
