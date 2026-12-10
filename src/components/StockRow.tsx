import { IonItem, IonLabel, IonNote } from '@ionic/react';
import { useTranslation } from 'react-i18next';

import { useApp } from '../context/AppContext';
import { useFormat } from '../hooks/useFormat';

import Change from './common/Change';
import StockAvatar from './common/StockAvatar';

interface StockRowProps {
  symbol: string;
  routerLink?: string;
  onClick?: () => void;
  /** Texte affiché à la place du nom du marché (ex. quantité détenue) */
  subtitle?: string;
  /** Valeur affichée à droite à la place du cours (ex. valeur de la position) */
  value?: string;
  /** Variation affichée à la place de la variation du jour */
  changePct?: number;
  lines?: 'full' | 'inset' | 'none';
}

/** Ligne d'action réutilisée partout : avatar, nom, cours et variation */
const StockRow: React.FC<StockRowProps> = ({ symbol, routerLink, onClick, subtitle, value, changePct, lines }) => {
  const { t } = useTranslation();
  const { stockOf, quotes } = useApp();
  const f = useFormat();
  const stock = stockOf(symbol);
  const quote = quotes[symbol];

  return (
    <IonItem
      button={!!(routerLink || onClick)}
      routerLink={routerLink}
      onClick={onClick}
      detail={false}
      lines={lines ?? 'inset'}
    >
      <div slot="start">
        <StockAvatar symbol={symbol} />
      </div>
      <IonLabel>
        <h3 style={{ fontWeight: 650 }}>{stock?.name ?? symbol}</h3>
        <p className="muted">{subtitle ?? `${symbol} · ${stock ? t(`markets.names.${stock.market}`) : ''}`}</p>
      </IonLabel>
      <IonNote slot="end" style={{ textAlign: 'right' }} color="dark">
        <div className="num" style={{ fontWeight: 650, color: 'var(--ion-text-color)', fontSize: '0.92rem' }}>
          {value ?? (quote ? f.price(quote.price, stock?.currency ?? 'USD') : '—')}
        </div>
        {(changePct !== undefined || quote) && <Change pct={changePct ?? quote!.changePct} plain />}
      </IonNote>
    </IonItem>
  );
};

export default StockRow;
