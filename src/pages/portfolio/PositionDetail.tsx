import {
  IonBackButton,
  IonButton,
  IonButtons,
  IonContent,
  IonHeader,
  IonIcon,
  IonList,
  IonPage,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { notificationsOutline, openOutline } from 'ionicons/icons';
import { useMemo } from 'react';
import { useTranslation } from 'react-i18next';
import { useParams } from 'react-router-dom';

import TransactionRow from '../../components/TransactionRow';
import Change from '../../components/common/Change';
import { Disclaimer } from '../../components/common/Feedback';
import StockAvatar from '../../components/common/StockAvatar';
import { useApp } from '../../context/AppContext';
import { useFormat } from '../../hooks/useFormat';
import { sortTransactions, transactionResults } from '../../services/portfolio';

const PositionDetail: React.FC = () => {
  const { t } = useTranslation();
  // Comme la note de l'exercice 4 : l'identifiant vient de l'URL
  const { symbol = '' } = useParams<{ symbol: string }>();
  const { data, positionMap, stockOf, quotes, summary, convert } = useApp();
  const f = useFormat();

  const position = positionMap[symbol];
  const stock = stockOf(symbol);
  const quote = quotes[symbol];
  const transactions = useMemo(() => data?.transactions ?? [], [data?.transactions]);
  const own = useMemo(
    () => sortTransactions(transactions.filter((tx) => tx.symbol === symbol)).reverse(),
    [transactions, symbol],
  );
  const results = useMemo(() => transactionResults(transactions), [transactions]);

  const enc = encodeURIComponent(symbol);
  const weight =
    position && summary.value > 0 ? (convert(position.marketValue, position.currency) / summary.value) * 100 : 0;

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonButtons slot="start">
            <IonBackButton defaultHref="/portfolio" text={t('common.back')} />
          </IonButtons>
          <IonTitle>{symbol}</IonTitle>
          <IonButtons slot="end">
            <IonButton routerLink={`/settings/alerts/new?symbol=${enc}`} aria-label={t('alerts.create')}>
              <IonIcon slot="icon-only" icon={notificationsOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <div className="v-page-width">
          <div className="v-card" style={{ display: 'flex', gap: 14, alignItems: 'center' }}>
            <StockAvatar symbol={symbol} size={48} />
            <div style={{ flex: 1 }}>
              <h2 style={{ margin: 0, fontSize: '1.15rem', fontWeight: 750 }}>{stock?.name ?? symbol}</h2>
              <div className="muted" style={{ fontSize: '0.82rem' }}>
                {stock ? `${t(`markets.names.${stock.market}`)} · ${t(`sectors.${stock.sector}`)}` : symbol}
              </div>
            </div>
            {quote && stock && (
              <div style={{ textAlign: 'right' }}>
                <div className="num" style={{ fontWeight: 750 }}>
                  {f.price(quote.price, stock.currency)}
                </div>
                <Change pct={quote.changePct} plain />
              </div>
            )}
          </div>

          {position && (
            <div className="v-card">
              <div className="v-grid-2" style={{ marginBottom: 10 }}>
                <div className="v-stat">
                  <div className="v-stat-label">{t('position.value')}</div>
                  <div className="v-stat-value">{f.privateAmount(position.marketValue, position.currency)}</div>
                  <small className="muted">{f.money(convert(position.marketValue, position.currency))}</small>
                </div>
                <div className="v-stat">
                  <div className="v-stat-label">{t('dashboard.unrealized')}</div>
                  <div className={`v-stat-value ${position.unrealized >= 0 ? 'gain' : 'loss'}`}>
                    {f.privateAmount(position.unrealized, position.currency, { sign: true })}
                  </div>
                  <Change pct={position.unrealizedPct} plain />
                </div>
              </div>
              <div className="v-kv">
                <span>{t('position.quantity')}</span>
                <span>{f.qty(position.quantity)}</span>
              </div>
              <div className="v-kv">
                <span>{t('position.avgCost')}</span>
                <span>{f.price(position.avgCost, position.currency)}</span>
              </div>
              <div className="v-kv">
                <span>{t('position.invested')}</span>
                <span>{f.privateAmount(position.invested, position.currency)}</span>
              </div>
              <div className="v-kv">
                <span>{t('position.dayChange')}</span>
                <span className={position.dayChange >= 0 ? 'gain' : 'loss'}>
                  {f.privateAmount(position.dayChange, position.currency, { sign: true })}
                </span>
              </div>
              <div className="v-kv">
                <span>{t('position.realized')}</span>
                <span>{f.privateAmount(position.realized, position.currency, { sign: true })}</span>
              </div>
              <div className="v-kv">
                <span>{t('position.dividends')}</span>
                <span>{f.privateAmount(position.dividends, position.currency)}</span>
              </div>
              <div className="v-kv">
                <span>{t('position.weight')}</span>
                <span>{f.pct(weight, false)}</span>
              </div>
              <p className="muted" style={{ fontSize: '0.75rem', margin: '8px 0 0' }}>
                {t('position.avgCostHelp')}
              </p>
            </div>
          )}

          <div
            className="ion-padding-horizontal"
            style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 8, marginBottom: 14 }}
          >
            <IonButton shape="round" routerLink={`/portfolio/transaction/new?symbol=${enc}&type=BUY`}>
              {t('tx.types.BUY')}
            </IonButton>
            <IonButton
              shape="round"
              color="medium"
              disabled={!position || position.quantity <= 0}
              routerLink={`/portfolio/transaction/new?symbol=${enc}&type=SELL`}
            >
              {t('tx.types.SELL')}
            </IonButton>
            <IonButton
              shape="round"
              fill="outline"
              routerLink={`/portfolio/transaction/new?symbol=${enc}&type=DIVIDEND`}
            >
              {t('tx.types.DIVIDEND')}
            </IonButton>
          </div>

          <div className="v-card flush">
            <div className="v-card-header">
              <h2 className="v-card-title">{t('position.operations')}</h2>
              <IonButton fill="clear" size="small" routerLink={`/markets/stock/${enc}`}>
                {t('position.seeStock')}
                <IonIcon slot="end" icon={openOutline} />
              </IonButton>
            </div>
            <IonList lines="none">
              {own.map((tx) => (
                <TransactionRow key={tx.id} tx={tx} result={results[tx.id]} showName={false} />
              ))}
            </IonList>
          </div>
          <Disclaimer />
        </div>
      </IonContent>
    </IonPage>
  );
};

export default PositionDetail;
