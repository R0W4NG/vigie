import { IonItem, IonLabel, IonNote } from '@ionic/react';
import { useTranslation } from 'react-i18next';

import { useApp } from '../context/AppContext';
import { useFormat } from '../hooks/useFormat';
import type { Transaction } from '../models/types';

/** Ligne d'historique : achat, vente ou dividende */
const TransactionRow: React.FC<{ tx: Transaction; result?: number; showName?: boolean }> = ({
  tx,
  result,
  showName = true,
}) => {
  const { t } = useTranslation();
  const { stockOf, currencyOf } = useApp();
  const f = useFormat();
  const currency = currencyOf(tx.symbol);
  const amount =
    tx.type === 'DIVIDEND'
      ? tx.quantity * tx.price - tx.fees
      : tx.quantity * tx.price + (tx.type === 'BUY' ? tx.fees : -tx.fees);
  const icon = tx.type === 'BUY' ? '↓' : tx.type === 'SELL' ? '↑' : '◆';
  const color =
    tx.type === 'BUY' ? 'var(--vigie-accent)' : tx.type === 'SELL' ? 'var(--ion-color-warning)' : 'var(--vigie-gain)';

  return (
    <IonItem routerLink={`/portfolio/transaction/${tx.id}`} detail={false} lines="inset">
      <span
        slot="start"
        aria-hidden="true"
        style={{
          width: 34,
          height: 34,
          borderRadius: 10,
          display: 'inline-flex',
          alignItems: 'center',
          justifyContent: 'center',
          fontWeight: 800,
          color,
          background: `color-mix(in srgb, ${color} 14%, transparent)`,
        }}
      >
        {icon}
      </span>
      <IonLabel>
        <h3 style={{ fontWeight: 650 }}>
          {t(`tx.types.${tx.type}`)}
          {showName ? ` · ${stockOf(tx.symbol)?.name ?? tx.symbol}` : ''}
        </h3>
        <p className="muted">
          {f.date(tx.date)} · {f.qty(tx.quantity)} × {f.price(tx.price, currency)}
        </p>
      </IonLabel>
      <IonNote slot="end" style={{ textAlign: 'right' }}>
        <div className="num" style={{ fontWeight: 650, color: 'var(--ion-text-color)' }}>
          {tx.type === 'BUY' ? '−' : '+'}
          {f.privateAmount(amount, currency)}
        </div>
        {result !== undefined && tx.type === 'SELL' && (
          <small className={`num ${result >= 0 ? 'gain' : 'loss'}`}>
            {f.privateAmount(result, currency, { sign: true })}
          </small>
        )}
      </IonNote>
    </IonItem>
  );
};

export default TransactionRow;
