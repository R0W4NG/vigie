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
  IonSegment,
  IonSegmentButton,
  IonText,
  IonTextarea,
  IonTitle,
  IonToolbar,
  useIonAlert,
} from '@ionic/react';
import { useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate, useParams, useSearchParams } from 'react-router-dom';

import StockPicker from '../../components/StockPicker';
import StockAvatar from '../../components/common/StockAvatar';
import { useApp } from '../../context/AppContext';
import { useFormat } from '../../hooks/useFormat';
import type { TransactionType } from '../../models/types';
import { quantityAt } from '../../services/portfolio';
import { parseDecimal, todayKey } from '../../utils/format';

/** Ajout ET modification d'une opération (achat, vente, dividende) */
const TransactionForm: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { id } = useParams<{ id: string }>();
  const [params] = useSearchParams();
  const [presentAlert] = useIonAlert();
  const {
    data,
    quotes,
    stockOf,
    currencyOf,
    positionMap,
    addTransaction,
    updateTransaction,
    deleteTransaction,
    ensureStocks,
    refreshQuotes,
    showToast,
  } = useApp();
  const f = useFormat();

  const existing = id ? data?.transactions.find((tx) => tx.id === id) : undefined;
  const isEdit = !!existing;

  const [type, setType] = useState<TransactionType>(
    existing?.type ?? ((params.get('type') as TransactionType) || 'BUY'),
  );
  const [symbol, setSymbol] = useState(existing?.symbol ?? params.get('symbol') ?? '');
  const [quantity, setQuantity] = useState(existing ? String(existing.quantity) : '');
  const [price, setPrice] = useState(existing ? String(existing.price) : '');
  const [fees, setFees] = useState(existing ? String(existing.fees) : '0');
  const [date, setDate] = useState(existing?.date ?? todayKey());
  const [note, setNote] = useState(existing?.note ?? '');
  const [picking, setPicking] = useState(false);
  const [error, setError] = useState('');

  const stock = symbol ? stockOf(symbol) : undefined;
  const currency = symbol ? currencyOf(symbol) : 'CHF';
  const quote = quotes[symbol];

  // Valeurs proposées (affichées en gris dans le champ) : cours actuel pour un achat / une vente,
  // quantité détenue pour un dividende. Si le champ reste vide, c'est cette valeur qui est utilisée.
  const suggestedPrice = !isEdit && type !== 'DIVIDEND' && quote ? quote.price.toFixed(currency === 'JPY' ? 0 : 2) : '';
  const suggestedQty =
    !isEdit && type === 'DIVIDEND' && positionMap[symbol] ? String(positionMap[symbol].quantity) : '';

  const q = parseDecimal(quantity || suggestedQty);
  const p = parseDecimal(price || suggestedPrice);
  const fe = parseDecimal(fees);
  const total = Number.isFinite(q) && Number.isFinite(p) ? q * p + (type === 'BUY' ? fe || 0 : -(fe || 0)) : null;

  // Pour une vente : combien d'actions sont détenues à cette date (hors opération modifiée)
  const held = useMemo(
    () =>
      symbol
        ? quantityAt(
            (data?.transactions ?? []).filter((tx) => tx.id !== id),
            symbol,
            date,
          )
        : 0,
    [data?.transactions, symbol, date, id],
  );

  const pick = async (s: { symbol: string }) => {
    setSymbol(s.symbol);
    setPrice('');
    setPicking(false);
    await ensureStocks([s.symbol]);
    refreshQuotes([s.symbol]);
  };

  const save = (e: React.FormEvent) => {
    e.preventDefault();
    const input = {
      symbol,
      type,
      quantity: q,
      price: p,
      fees: Number.isFinite(fe) ? fe : NaN,
      date,
      note: note.trim() || undefined,
    };
    const err = isEdit ? updateTransaction({ ...existing!, ...input }) : addTransaction(input);
    if (err) {
      setError(err);
      return;
    }
    showToast(t(isEdit ? 'tx.updated' : 'tx.added'), 'success');
    navigate(-1);
  };

  const remove = () =>
    presentAlert({
      header: t('tx.deleteTitle'),
      message: t('tx.deleteText'),
      buttons: [
        { text: t('common.cancel'), role: 'cancel' },
        {
          text: t('common.delete'),
          role: 'destructive',
          handler: () => {
            const err = deleteTransaction(existing!.id);
            if (err) setError(err);
            else {
              showToast(t('tx.deleted'));
              navigate(-1);
            }
          },
        },
      ],
    });

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/portfolio" text={t('common.cancel')} />
          </IonButtons>
          <IonTitle>{t(isEdit ? 'tx.editTitle' : 'tx.newTitle')}</IonTitle>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <form onSubmit={save} className="v-form v-page-width" noValidate>
          <div className="ion-padding-horizontal" style={{ marginBottom: 14 }}>
            <IonSegment value={type} onIonChange={(e) => setType(e.detail.value as TransactionType)}>
              {(['BUY', 'SELL', 'DIVIDEND'] as const).map((tt) => (
                <IonSegmentButton key={tt} value={tt}>
                  <IonLabel>{t(`tx.types.${tt}`)}</IonLabel>
                </IonSegmentButton>
              ))}
            </IonSegment>
          </div>

          <div className="v-card">
            {/* ----- Choix de l'action ----- */}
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
                    <h3 style={{ fontWeight: 700 }}>{stock?.name ?? symbol}</h3>
                    <p className="muted">
                      {symbol} · {currency}
                      {quote ? ` · ${t('tx.currentPrice')} ${f.price(quote.price, currency)}` : ''}
                    </p>
                  </IonLabel>
                </>
              ) : (
                <IonLabel color="medium">{t('tx.chooseStock')}</IonLabel>
              )}
            </IonItem>

            <div className="v-grid-2">
              <IonInput
                label={type === 'DIVIDEND' ? t('tx.sharesHeld') : t('tx.quantity')}
                labelPlacement="floating"
                fill="outline"
                inputmode="decimal"
                placeholder={suggestedQty}
                value={quantity}
                onIonInput={(e) => setQuantity(String(e.detail.value ?? ''))}
              />
              <IonInput
                label={type === 'DIVIDEND' ? t('tx.dividendPerShare', { currency }) : t('tx.price', { currency })}
                labelPlacement="floating"
                fill="outline"
                inputmode="decimal"
                placeholder={suggestedPrice}
                value={price}
                onIonInput={(e) => setPrice(String(e.detail.value ?? ''))}
              />
            </div>
            <div className="v-grid-2">
              <IonInput
                label={type === 'DIVIDEND' ? t('tx.withholding', { currency }) : t('tx.fees', { currency })}
                labelPlacement="floating"
                fill="outline"
                inputmode="decimal"
                value={fees}
                onIonInput={(e) => setFees(String(e.detail.value ?? ''))}
              />
              <IonInput
                label={t('tx.date')}
                labelPlacement="floating"
                fill="outline"
                type="date"
                max={todayKey()}
                value={date}
                onIonInput={(e) => setDate(String(e.detail.value ?? ''))}
              />
            </div>
            <IonTextarea
              label={t('tx.note')}
              labelPlacement="floating"
              fill="outline"
              autoGrow
              maxlength={200}
              value={note}
              onIonInput={(e) => setNote(String(e.detail.value ?? ''))}
            />

            {type === 'SELL' && symbol && (
              <p className="muted" style={{ fontSize: '0.85rem', margin: '0 0 8px' }}>
                {t('tx.heldAtDate', { quantity: f.number(held, 6) })}
              </p>
            )}
            {total !== null && Number.isFinite(total) && (
              <div className="v-kv">
                <span>
                  {type === 'DIVIDEND'
                    ? t('tx.netDividend')
                    : type === 'BUY'
                      ? t('tx.totalCost')
                      : t('tx.totalProceeds')}
                </span>
                <span>{f.price(type === 'DIVIDEND' ? q * p - (fe || 0) : total, currency)}</span>
              </div>
            )}
          </div>

          {error && (
            <IonText color="danger">
              <p className="error ion-padding-horizontal" role="alert">
                {t(error, { quantity: f.number(held, 6) })}
              </p>
            </IonText>
          )}

          <div className="ion-padding-horizontal">
            <IonButton type="submit" expand="block" shape="round">
              {t('common.save')}
            </IonButton>
            {isEdit && (
              <IonButton expand="block" fill="clear" color="danger" onClick={remove}>
                {t('tx.delete')}
              </IonButton>
            )}
          </div>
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
            <StockPicker onPick={pick} autoFocus />
          </IonContent>
        </IonModal>
      </IonContent>
    </IonPage>
  );
};

export default TransactionForm;
