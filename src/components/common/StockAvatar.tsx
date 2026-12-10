import { hashString } from '../../services/market/provider';

const COLORS = ['#2f6fed', '#0f9d6b', '#c98a12', '#8b5cf6', '#db2777', '#0e9f9a', '#475569', '#dc6b2f'];

/** Pastille avec les initiales de l'entreprise (pas de logo téléchargé : rapide et hors ligne) */
const StockAvatar: React.FC<{ symbol: string; size?: number }> = ({ symbol, size = 38 }) => {
  const label = symbol
    .replace(/\..*$/, '')
    .replace(/^\d+$/, (n) => n.slice(0, 2))
    .slice(0, 4);
  return (
    <span
      className="v-avatar"
      style={{ background: COLORS[hashString(symbol) % COLORS.length], width: size, height: size }}
      aria-hidden="true"
    >
      {label}
    </span>
  );
};

export default StockAvatar;
