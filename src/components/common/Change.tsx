import { useFormat } from '../../hooks/useFormat';

interface ChangeProps {
  /** Variation en % */
  pct: number;
  /** Variation en valeur (optionnelle), déjà mise en forme */
  amount?: string;
  plain?: boolean;
}

/** Pastille de variation : verte si hausse, rouge si baisse, grise si stable */
const Change: React.FC<ChangeProps> = ({ pct, amount, plain }) => {
  const f = useFormat();
  const direction = Math.abs(pct) < 0.005 ? 'flat' : pct > 0 ? 'up' : 'down';
  const arrow = direction === 'up' ? '▲' : direction === 'down' ? '▼' : '';
  return (
    <span className={`v-change ${direction}${plain ? ' plain' : ''}`}>
      {arrow && <span aria-hidden="true">{arrow}</span>}
      {amount ? `${amount} (${f.pct(pct)})` : f.pct(pct)}
    </span>
  );
};

export default Change;
