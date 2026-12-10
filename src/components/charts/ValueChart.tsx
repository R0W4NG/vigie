import { Area, ComposedChart, Line, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useChartColors } from '../../hooks/useChartColors';

export interface ChartPoint {
  t: number;
  value: number;
  invested?: number;
}

interface ValueChartProps {
  data: ChartPoint[];
  formatValue: (v: number) => string;
  formatTime: (t: number) => string;
  /** Couleur verte si la période est positive, rouge sinon */
  positive: boolean;
  /** Affiche la ligne pointillée du capital investi */
  showInvested?: boolean;
  investedLabel?: string;
  small?: boolean;
}

/**
 * Graphique d'évolution interactif (Recharts) : on glisse le doigt sur la courbe
 * pour voir la valeur à chaque instant.
 */
const ValueChart: React.FC<ValueChartProps> = ({
  data,
  formatValue,
  formatTime,
  positive,
  showInvested,
  investedLabel,
  small,
}) => {
  const colors = useChartColors();
  const color = positive ? colors.gain : colors.loss;
  const gradientId = positive ? 'grad-up' : 'grad-down';

  return (
    <div className={`v-chart${small ? ' small' : ''}`}>
      <ResponsiveContainer width="100%" height="100%">
        <ComposedChart data={data} margin={{ top: 8, right: 0, bottom: 0, left: 0 }}>
          <defs>
            <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
              <stop offset="0%" stopColor={color} stopOpacity={0.28} />
              <stop offset="100%" stopColor={color} stopOpacity={0} />
            </linearGradient>
          </defs>
          <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} hide />
          <YAxis domain={['auto', 'auto']} hide />
          <Tooltip
            cursor={{ stroke: colors.text, strokeDasharray: '3 3', strokeWidth: 1 }}
            content={({ active, payload }) => {
              if (!active || !payload?.length) return null;
              const p = payload[0].payload as ChartPoint;
              return (
                <div className="v-tooltip">
                  <div className="muted">{formatTime(p.t)}</div>
                  <strong>{formatValue(p.value)}</strong>
                  {showInvested && p.invested !== undefined && (
                    <div className="muted">
                      {investedLabel} : {formatValue(p.invested)}
                    </div>
                  )}
                </div>
              );
            }}
          />
          <Area
            type="monotone"
            dataKey="value"
            stroke={color}
            strokeWidth={2.2}
            fill={`url(#${gradientId})`}
            isAnimationActive={false}
            dot={false}
            activeDot={{ r: 4, strokeWidth: 0, fill: color }}
          />
          {showInvested && (
            <Line
              type="stepAfter"
              dataKey="invested"
              stroke={colors.text}
              strokeDasharray="4 4"
              strokeWidth={1.2}
              dot={false}
              isAnimationActive={false}
              activeDot={false}
            />
          )}
        </ComposedChart>
      </ResponsiveContainer>
    </div>
  );
};

export default ValueChart;
