import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonInput,
  IonItem,
  IonLabel,
  IonModal,
  IonPage,
  IonSelect,
  IonSelectOption,
  IonText,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import StockPicker from '../../components/StockPicker';
import StockAvatar from '../../components/common/StockAvatar';
import { useApp } from '../../context/AppContext';
import { useFormat } from '../../hooks/useFormat';
import type { AlertFrequency, AlertKind } from '../../models/types';
import { DOWN_KINDS, isPriceKind, needsPosition, UP_KINDS } from '../../services/alerts';
import { parseDecimal } from '../../utils/format';
import './Settings.css';

const AlertForm: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const {
    data,
    saveAlert,
    deleteAlert,
    stockOf,
    quotes,
    currencyOf,
    positionMap,
    ensureStocks,
    refreshQuotes,
    showToast,
  } = useApp();
  const f = useFormat();

  const existing = id ? data?.alerts.find((a) => a.id === id) : undefined;
  const [symbol, setSymbol] = useState(existing?.symbol ?? params.get('symbol') ?? '');
  const [kind, setKind] = useState<AlertKind>(existing?.kind ?? 'PRICE_ABOVE');
  const [threshold, setThreshold] = useState(existing ? String(existing.threshold) : '');
  const [frequency, setFrequency] = useState<AlertFrequency>(existing?.frequency ?? 'ONCE');
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');

  const currency = symbol ? currencyOf(symbol) : 'USD';
  const quote = quotes[symbol];
  const position = positionMap[symbol];

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const v = parseDecimal(threshold);
    if (!symbol) return setError('errors.symbolRequired');
    if (!Number.isFinite(v) || v <= 0) return setError('alerts.errors.threshold');
    if (needsPosition(kind) && (!position || position.quantity <= 0)) return setError('alerts.errors.noPosition');
    saveAlert({
      id: existing?.id,
      symbol,
      kind,
      threshold: v,
      frequency,
      active: existing?.active ?? true,
      lastTriggered: existing?.lastTriggered,
    });
    showToast(t('alerts.saved'), 'success');
    navigate(-1);
  };

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/settings/alerts" text={t('common.cancel')} />
          </IonButtons>
          <IonTitle>{t(existing ? 'alerts.editTitle' : 'alerts.newTitle')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <form className="v-form v-page-width" onSubmit={save} noValidate style={{ paddingTop: 8 }}>
          <div className="v-card">
            <IonItem
              button
              detail
              onClick={() => setPicking(true)}
              lines="none"
              style={{ '--padding-start': '0', marginBottom: 12 }}
            >
              {symbol ? (
                <>
                  <div slot="start">
                    <StockAvatar symbol={symbol} />
                  </div>
                  <IonLabel>
                    <h3 style={{ fontWeight: 700 }}>{stockOf(symbol)?.name ?? symbol}</h3>
                    <p className="muted">
                      {symbol}
                      {quote ? ` · ${f.price(quote.price, currency)} (${f.pct(quote.changePct)})` : ''}
                    </p>
                  </IonLabel>
                </>
              ) : (
                <IonLabel color="medium">{t('tx.chooseStock')}</IonLabel>
              )}
            </IonItem>

            <IonSelect
              label={t('alerts.kind')}
              labelPlacement="floating"
              fill="outline"
              interface="action-sheet"
              value={kind}
              onIonChange={(e) => setKind(e.detail.value)}
            >
              {[...UP_KINDS, ...DOWN_KINDS].map((k) => (
                <IonSelectOption key={k} value={k}>
                  {t(`alerts.kindNames.${k}`)}
                </IonSelectOption>
              ))}
            </IonSelect>
            <IonInput
              label={isPriceKind(kind) ? t('alerts.thresholdPrice', { currency }) : t('alerts.thresholdPct')}
              labelPlacement="floating"
              fill="outline"
              inputmode="decimal"
              value={threshold}
              onIonInput={(e) => setThreshold(String(e.detail.value ?? ''))}
            />
            <IonSelect
              label={t('alerts.frequency')}
              labelPlacement="floating"
              fill="outline"
              interface="popover"
              value={frequency}
              onIonChange={(e) => setFrequency(e.detail.value)}
            >
              {(['ONCE', 'DAILY', 'HOURLY'] as const).map((fr) => (
                <IonSelectOption key={fr} value={fr}>
                  {t(`alerts.frequencies.${fr}`)}
                </IonSelectOption>
              ))}
            </IonSelect>
            <p className="muted" style={{ fontSize: '0.8rem', margin: 0 }}>
              {t(`alerts.help.${kind}`)}
              {needsPosition(kind) &&
                position &&
                position.quantity > 0 &&
                ` ${t('alerts.currentGain', { pct: f.pct(position.unrealizedPct) })}`}
            </p>
          </div>

          {error && (
            <IonText color="danger">
              <p className="error ion-padding-horizontal" role="alert">
                {t(error)}
              </p>
            </IonText>
          )}

          <div className="ion-padding-horizontal">
            <IonButton type="submit" expand="block" shape="round">
              {t('common.save')}
            </IonButton>
            {existing && (
              <IonButton
                expand="block"
                fill="clear"
                color="danger"
                onClick={() => {
                  deleteAlert(existing.id);
                  showToast(t('alerts.deleted'));
                  navigate(-1);
                }}
              >
                {t('alerts.delete')}
              </IonButton>
            )}
          </div>
          <p className="settings-hint" style={{ marginTop: 10 }}>
            {t('alerts.note')}
          </p>
        </form>

        <IonModal isOpen={picking} onDidDismiss={() => setPicking(false)}>
          <IonHeader>
            <IonToolbar>
              <IonTitle>{t('tx.chooseStock')}</IonTitle>
              <IonButtons slot="end">
                <IonButton onClick={() => setPicking(false)}>{t('common.close')}</IonButton>
              </IonButtons>
            </IonToolbar>
          </IonHeader>
          <IonContent>
            <StockPicker
              autoFocus
              onPick={async (s) => {
                setSymbol(s.symbol);
                setPicking(false);
                await ensureStocks([s.symbol]);
                refreshQuotes([s.symbol]);
              }}
            />
          </IonContent>
        </IonModal>
      </IonContent>
    </IonPage>
  );
};

export default AlertForm;
