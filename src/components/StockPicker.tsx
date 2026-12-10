import { IonItem, IonLabel, IonList, IonSearchbar, IonSpinner } from '@ionic/react';
import { useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';

import { useApp } from '../context/AppContext';
import type { Stock } from '../models/types';

import StockAvatar from './common/StockAvatar';

/**
 * Recherche d'une action par nom ou symbole.
 * Petite temporisation (300 ms) pour ne pas appeler l'API à chaque lettre tapée.
 */
const StockPicker: React.FC<{ onPick: (stock: Stock) => void; autoFocus?: boolean }> = ({ onPick, autoFocus }) => {
  const { t } = useTranslation();
  const { provider } = useApp();
  const [query, setQuery] = useState('');
  const [results, setResults] = useState<Stock[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(false);

  useEffect(() => {
    const q = query.trim();
    if (!q) return;
    let cancelled = false;
    const timer = setTimeout(() => {
      setLoading(true);
      provider
        .search(q)
        .then((list) => !cancelled && (setResults(list), setError(false)))
        .catch(() => !cancelled && setError(true))
        .finally(() => !cancelled && setLoading(false));
    }, 300);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [query, provider]);

  const visible = query.trim() ? results : [];

  return (
    <div>
      <IonSearchbar
        value={query}
        onIonInput={(e) => setQuery(String(e.detail.value ?? ''))}
        placeholder={t('markets.searchPlaceholder')}
        debounce={0}
        autocapitalize="off"
        ref={(el) => {
          if (autoFocus && el) setTimeout(() => el.setFocus(), 300);
        }}
      />
      {loading && (
        <div className="ion-text-center">
          <IonSpinner name="dots" />
        </div>
      )}
      {error && <p className="muted ion-padding-horizontal">{t('errors.searchFailed')}</p>}
      {!loading && query.trim() && visible.length === 0 && !error && (
        <p className="muted ion-padding-horizontal">{t('markets.noResults')}</p>
      )}
      <IonList lines="inset">
        {visible.map((s) => (
          <IonItem key={s.symbol} button detail={false} onClick={() => onPick(s)}>
            <div slot="start">
              <StockAvatar symbol={s.symbol} />
            </div>
            <IonLabel>
              <h3 style={{ fontWeight: 650 }}>{s.name}</h3>
              <p className="muted">
                {s.symbol} · {t(`markets.names.${s.market}`)} · {s.currency}
              </p>
            </IonLabel>
          </IonItem>
        ))}
      </IonList>
    </div>
  );
};

export default StockPicker;
