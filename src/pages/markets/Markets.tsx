import {
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonList,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonLabel,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { gitCompareOutline, starOutline } from 'ionicons/icons';
import { useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import MarketStatusList from '../../components/MarketStatusList';
import StockPicker from '../../components/StockPicker';
import StockRow from '../../components/StockRow';
import { DemoBadge, Disclaimer, EmptyState } from '../../components/common/Feedback';
import { useApp } from '../../context/AppContext';
import { MARKETS } from '../../data/markets';
import { SECTORS } from '../../data/universe';
import { useFormat } from '../../hooks/useFormat';

type Ranking = 'gainers' | 'losers';

const Markets: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { data, stocks, quotes, provider, refreshQuotes, quotesUpdatedAt } = useApp();
  const f = useFormat();
  const [ranking, setRanking] = useState<Ranking>('gainers');
  const [sector, setSector] = useState<string>('all');

  const watchlist = data?.watchlist ?? [];
  const all = useMemo(() => Object.values(stocks), [stocks]);

  // Au premier affichage, on charge les cours des actions de la liste (classements)
  useEffect(() => {
    const missing = all.map((s) => s.symbol).filter((s) => !quotes[s]);
    if (missing.length > 0) refreshQuotes(missing);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [all.length]);

  // Classements : plus fortes hausses / baisses du jour parmi les actions suivies par l'app
  const ranked = useMemo(() => {
    const withQuote = all.filter((s) => quotes[s.symbol]);
    withQuote.sort((a, b) => quotes[b.symbol].changePct - quotes[a.symbol].changePct);
    return (ranking === 'gainers' ? withQuote : withQuote.reverse()).slice(0, 5);
  }, [all, quotes, ranking]);

  const bySector = useMemo(
    () => all.filter((s) => sector === 'all' || s.sector === sector).sort((a, b) => a.name.localeCompare(b.name)),
    [all, sector],
  );

  const open = (symbol: string) => navigate(`/markets/stock/${encodeURIComponent(symbol)}`);

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{t('markets.title')}</IonTitle>
          <IonButtons slot="end">
            <IonButton routerLink="/markets/compare" aria-label={t('compare.title')}>
              <IonIcon slot="icon-only" icon={gitCompareOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonRefresher
          slot="fixed"
          onIonRefresh={(e) => refreshQuotes(all.map((s) => s.symbol)).finally(() => e.detail.complete())}
        >
          <IonRefresherContent />
        </IonRefresher>
        <div className="v-page-width">
          {/* ----- Recherche par nom ou symbole ----- */}
          <StockPicker onPick={(s) => open(s.symbol)} />

          {provider.mode === 'demo' && (
            <p className="muted" style={{ fontSize: '0.78rem', padding: '0 20px', margin: '0 0 10px' }}>
              <DemoBadge /> {t('markets.demoNote')}
            </p>
          )}

          {/* ----- Favoris ----- */}
          <div className="v-card flush">
            <div className="v-card-header">
              <h2 className="v-card-title">{t('markets.watchlist')}</h2>
            </div>
            {watchlist.length === 0 ? (
              <EmptyState icon={starOutline} title={t('markets.noFavorites')} text={t('markets.noFavoritesText')} />
            ) : (
              <IonList lines="none">
                {watchlist.map((symbol) => (
                  <StockRow key={symbol} symbol={symbol} routerLink={`/markets/stock/${encodeURIComponent(symbol)}`} />
                ))}
              </IonList>
            )}
          </div>

          {/* ----- Classements du jour ----- */}
          <div className="v-card flush">
            <div className="v-card-header">
              <h2 className="v-card-title">{t('markets.rankings')}</h2>
            </div>
            <div className="ion-padding-horizontal">
              <IonSegment value={ranking} onIonChange={(e) => setRanking(e.detail.value as Ranking)}>
                <IonSegmentButton value="gainers">
                  <IonLabel>{t('markets.gainers')}</IonLabel>
                </IonSegmentButton>
                <IonSegmentButton value="losers">
                  <IonLabel>{t('markets.losers')}</IonLabel>
                </IonSegmentButton>
              </IonSegment>
            </div>
            <IonList lines="none">
              {ranked.map((s) => (
                <StockRow
                  key={s.symbol}
                  symbol={s.symbol}
                  routerLink={`/markets/stock/${encodeURIComponent(s.symbol)}`}
                />
              ))}
            </IonList>
            {ranked.length === 0 && <p className="muted ion-padding-horizontal">{t('common.loading')}</p>}
            <p className="muted" style={{ fontSize: '0.72rem', padding: '0 16px 12px', margin: 0 }}>
              {t('markets.rankingNote')}
            </p>
          </div>

          {/* ----- Places boursières ----- */}
          <div className="v-card">
            <div className="v-card-header">
              <h2 className="v-card-title">{t('markets.exchanges')}</h2>
            </div>
            <MarketStatusList markets={MARKETS.map((m) => m.id)} />
          </div>

          {/* ----- Par secteur ----- */}
          <div className="v-card flush">
            <div className="v-card-header">
              <h2 className="v-card-title">{t('markets.sectors')}</h2>
            </div>
            <div className="v-chips">
              {['all', ...SECTORS].map((s) => (
                <IonChip
                  key={s}
                  outline={sector !== s}
                  color={sector === s ? 'primary' : undefined}
                  onClick={() => setSector(s)}
                >
                  {s === 'all' ? t('common.all') : t(`sectors.${s}`)}
                </IonChip>
              ))}
            </div>
            <IonList lines="none">
              {bySector.map((s) => (
                <StockRow
                  key={s.symbol}
                  symbol={s.symbol}
                  routerLink={`/markets/stock/${encodeURIComponent(s.symbol)}`}
                />
              ))}
            </IonList>
          </div>

          {quotesUpdatedAt && (
            <p className="muted ion-text-center" style={{ fontSize: '0.72rem' }}>
              {t('common.updatedAt', { time: f.time(quotesUpdatedAt) })}
            </p>
          )}
          <Disclaimer />
        </div>
      </IonContent>
    </IonPage>
  );
};

export default Markets;
