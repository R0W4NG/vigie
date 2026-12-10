import { useTranslation } from 'react-i18next';

import { useFormat } from '../hooks/useFormat';
import { useNewsText } from '../hooks/useNewsText';
import type { NewsItem } from '../models/types';

interface NewsCardProps {
  item: NewsItem;
  owned: boolean;
  onOpen: (item: NewsItem) => void;
}

const NewsCard: React.FC<NewsCardProps> = ({ item, owned, onOpen }) => {
  const { t } = useTranslation();
  const f = useFormat();
  const text = useNewsText()(item);

  return (
    <button
      type="button"
      className="v-card"
      onClick={() => onOpen(item)}
      style={{
        display: 'block',
        width: 'calc(100% - 32px)',
        textAlign: 'left',
        color: 'inherit',
        font: 'inherit',
        cursor: 'pointer',
        borderLeft: item.sponsored ? '3px solid var(--ion-color-warning)' : undefined,
      }}
    >
      <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 8 }}>
        {/* Les contenus sponsorisés sont TOUJOURS étiquetés comme tels */}
        {item.sponsored && <span className="v-badge sponsored">{t('news.sponsored')}</span>}
        <span className="v-badge info">{t(`news.categories.${item.category}`)}</span>
        {owned && <span className="v-badge open">{t('news.inPortfolio')}</span>}
        {item.isDemo && <span className="v-badge demo">{t('news.fictional')}</span>}
      </div>
      <h3 style={{ fontSize: '0.98rem', fontWeight: 700, margin: '0 0 6px', lineHeight: 1.3 }}>{text.title}</h3>
      <p className="muted" style={{ margin: '0 0 8px', fontSize: '0.85rem', lineHeight: 1.4 }}>
        {text.summary.length > 140 ? `${text.summary.slice(0, 140)}…` : text.summary}
      </p>
      <small className="muted">
        {item.source} · {f.relative(item.datetime)}
        {item.symbols.length > 0 && ` · ${item.symbols.join(', ')}`}
      </small>
    </button>
  );
};

export default NewsCard;
