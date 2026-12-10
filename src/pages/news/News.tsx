import {
  IonButton,
  IonButtons,
  IonChip,
  IonContent,
  IonHeader,
  IonIcon,
  IonLabel,
  IonModal,
  IonPage,
  IonRefresher,
  IonRefresherContent,
  IonSegment,
  IonSegmentButton,
  IonSpinner,
  IonTitle,
  IonToolbar,
} from '@ionic/react';
import { calendarOutline, newspaperOutline, openOutline, optionsOutline } from 'ionicons/icons';
import { useCallback, useEffect, useMemo, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { useNavigate } from 'react-router-dom';

import NewsCard from '../../components/NewsCard';
import { Banner, Disclaimer, EmptyState } from '../../components/common/Feedback';
import { useApp } from '../../context/AppContext';
import { NEWS_CATEGORIES } from '../../data/defaults';
import { useFormat } from '../../hooks/useFormat';
import { useNewsText } from '../../hooks/useNewsText';
import type { CalendarEvent, NewsCategory, NewsItem } from '../../models/types';
import { addDays } from '../../services/marketHours';
import { buildFeed } from '../../services/news';
import { todayKey } from '../../utils/format';

type Tab = 'feed' | 'calendar';

const News: React.FC = () => {
  const { t } = useTranslation();
  const navigate = useNavigate();
  const { provider, settings, openPositions, data } = useApp();
  const f = useFormat();
  const newsText = useNewsText();
  const [tab, setTab] = useState<Tab>('feed');
  const [category, setCategory] = useState<NewsCategory | 'all'>('all');
  const [items, setItems] = useState<NewsItem[]>([]);
  const [events, setEvents] = useState<CalendarEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(false);
  const [selected, setSelected] = useState<NewsItem | null>(null);

  const owned = useMemo(() => openPositions.map((p) => p.symbol), [openPositions]);
  const watchlist = useMemo(() => data?.watchlist ?? [], [data?.watchlist]);
  const symbolsKey = [...new Set([...owned, ...watchlist])].sort().join(',');

  const fetchAll = useCallback(() => {
    const symbols = symbolsKey.split(',').filter(Boolean);
    const from = todayKey();
    return Promise.all([provider.getNews(symbols), provider.getCalendar(symbols, from, addDays(from, 60))]);
  }, [provider, symbolsKey]);

  const apply = (result: Promise<[NewsItem[], CalendarEvent[]]>, isCancelled = () => false) =>
    result
      .then(([news, calendar]) => {
        if (isCancelled()) return;
        setItems(news);
        setEvents(calendar);
        setError(false);
      })
      .catch(() => !isCancelled() && setError(true))
      .finally(() => !isCancelled() && setLoading(false));

  useEffect(() => {
    let cancelled = false;
    apply(fetchAll(), () => cancelled);
    return () => {
      cancelled = true;
    };
  }, [fetchAll]);

  const load = () => apply(fetchAll());

  const feed = useMemo(() => buildFeed(items, settings, owned, watchlist), [items, settings, owned, watchlist]);
  const shown = category === 'all' ? feed : feed.filter((i) => i.category === category);
  // Seules les catégories activées dans les réglages apparaissent en filtre
  const categories = NEWS_CATEGORIES.filter(
    (c) =>
      settings.newsCategories[c] &&
      ((c !== 'partners' && c !== 'brokers') || (settings.adsEnabled && settings.sponsored)),
  );

  // Agenda groupé par jour
  const days = useMemo(() => {
    const map = new Map<string, CalendarEvent[]>();
    events.forEach((e) => map.set(e.date, [...(map.get(e.date) ?? []), e]));
    return [...map.entries()];
  }, [events]);

  const eventText = (e: CalendarEvent) => e.title ?? t(e.i18nKey ?? `calendar.types.${e.type}`, e.params ?? {});
  const selectedText = selected ? newsText(selected) : null;

  return (
    <IonPage>
      <IonHeader className="ion-no-border">
        <IonToolbar>
          <IonTitle>{t('news.title')}</IonTitle>
          <IonButtons slot="end">
            <IonButton routerLink="/settings/content" aria-label={t('settings.content')}>
              <IonIcon slot="icon-only" icon={optionsOutline} />
            </IonButton>
          </IonButtons>
        </IonToolbar>
        <IonToolbar>
          <IonSegment value={tab} onIonChange={(e) => setTab(e.detail.value as Tab)}>
            <IonSegmentButton value="feed">
              <IonLabel>{t('news.feed')}</IonLabel>
            </IonSegmentButton>
            <IonSegmentButton value="calendar">
              <IonLabel>{t('news.calendar')}</IonLabel>
            </IonSegmentButton>
          </IonSegment>
        </IonToolbar>
      </IonHeader>
      <IonContent fullscreen>
        <IonRefresher slot="fixed" onIonRefresh={(e) => load().finally(() => e.detail.complete())}>
          <IonRefresherContent />
        </IonRefresher>
        <div className="v-page-width" style={{ paddingTop: 10 }}>
          {loading && (
            <div className="ion-text-center ion-padding">
              <IonSpinner />
            </div>
          )}
          {error && <Banner kind="warning">{t('errors.newsFailed')}</Banner>}

          {tab === 'feed' && !loading && (
            <>
              <div className="v-chips">
                <IonChip
                  outline={category !== 'all'}
                  color={category === 'all' ? 'primary' : undefined}
                  onClick={() => setCategory('all')}
                >
                  {t('news.forYou')}
                </IonChip>
                {categories.map((c) => (
                  <IonChip
                    key={c}
                    outline={category !== c}
                    color={category === c ? 'primary' : undefined}
                    onClick={() => setCategory(c)}
                  >
                    {t(`news.categories.${c}`)}
                  </IonChip>
                ))}
              </div>
              {shown.length === 0 ? (
                <EmptyState icon={newspaperOutline} title={t('news.empty')} text={t('news.emptyText')} />
              ) : (
                shown.map((item) => (
                  <NewsCard
                    key={item.id}
                    item={item}
                    owned={item.symbols.some((s) => owned.includes(s))}
                    onOpen={setSelected}
                  />
                ))
              )}
              {provider.mode === 'demo' && <p className="v-disclaimer">{t('news.demoNote')}</p>}
            </>
          )}

          {tab === 'calendar' && !loading && (
            <>
              {days.length === 0 ? (
                <EmptyState icon={calendarOutline} title={t('news.noEvents')} />
              ) : (
                days.map(([date, list]) => (
                  <div key={date} className="v-card">
                    <div className="v-section-label" style={{ margin: '0 0 6px' }}>
                      {f.date(date)}
                    </div>
                    {list.map((e) => (
                      <div key={e.id} style={{ display: 'flex', gap: 10, alignItems: 'baseline', padding: '5px 0' }}>
                        <span className={`v-badge ${e.type === 'DIVIDEND' ? 'open' : 'info'}`}>
                          {t(`calendar.types.${e.type}`)}
                        </span>
                        <span style={{ fontSize: '0.88rem' }}>{eventText(e)}</span>
                      </div>
                    ))}
                  </div>
                ))
              )}
              <p className="v-disclaimer">
                {provider.mode === 'demo' ? t('news.calendarDemoNote') : t('news.calendarLiveNote')}
              </p>
            </>
          )}
          <Disclaimer />
        </div>

        {/* ----- Détail d'une actualité ----- */}
        <IonModal
          isOpen={!!selected}
          onDidDismiss={() => setSelected(null)}
          initialBreakpoint={0.75}
          breakpoints={[0, 0.75, 1]}
        >
          {selected && selectedText && (
            <IonContent className="ion-padding">
              <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', margin: '8px 0 10px' }}>
                {selected.sponsored && <span className="v-badge sponsored">{t('news.sponsored')}</span>}
                <span className="v-badge info">{t(`news.categories.${selected.category}`)}</span>
                {selected.isDemo && <span className="v-badge demo">{t('news.fictional')}</span>}
              </div>
              <h2 style={{ fontWeight: 750, lineHeight: 1.25 }}>{selectedText.title}</h2>
              <p className="muted" style={{ fontSize: '0.8rem' }}>
                {selected.source} · {f.dateTime(selected.datetime)}
              </p>
              <p style={{ lineHeight: 1.55 }}>{selectedText.summary}</p>
              {selected.sponsored && <Banner kind="warning">{t('news.sponsoredExplain')}</Banner>}
              {selected.url && (
                <IonButton
                  expand="block"
                  shape="round"
                  fill="outline"
                  href={selected.url}
                  target="_blank"
                  rel="noopener noreferrer"
                >
                  {t('news.readSource')}
                  <IonIcon slot="end" icon={openOutline} />
                </IonButton>
              )}
              {selected.symbols.length > 0 && (
                <div className="v-chips" style={{ padding: 0, marginTop: 12 }}>
                  {selected.symbols.map((s) => (
                    <IonChip
                      key={s}
                      onClick={() => {
                        setSelected(null);
                        navigate(`/markets/stock/${encodeURIComponent(s)}`);
                      }}
                    >
                      {s}
                    </IonChip>
                  ))}
                </div>
              )}
              <Disclaimer />
            </IonContent>
          )}
        </IonModal>
      </IonContent>
    </IonPage>
  );
};

export default News;
