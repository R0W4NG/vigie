import { Line, LineChart, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';

import { useChartColors } from '../../hooks/useChartColors';
import { useFormat } from '../../hooks/useFormat';
import type { PricePoint } from '../../models/types';
import { priceAt } from '../../services/portfolio';

interface CompareChartProps {
  series: { symbol: string; label: string; points: PricePoint[] }[];
  formatTime: (t: number) => string;
}

/**
 * Comparaison de plusieurs actions : chaque courbe est "normalisée" en % depuis le début
 * de la période, pour comparer des actions de prix et de devises différents.
 */
const CompareChart: React.FC<CompareChartProps> = ({ series, formatTime }) => {
  const colors = useChartColors();
  const f = useFormat();

  const times = [...new Set(series.flatMap((s) => s.points.map((p) => p.t)))].sort((a, b) => a - b);
  const data = times.map((t) => {
    const row: Record<string, number> = { t };
    series.forEach((s) => {
      const first = s.points[0]?.v;
      const v = priceAt(s.points, t);
      if (first && v !== undefined) row[s.symbol] = ((v - first) / first) * 100;
    });
    return row;
  });

  return (
    <div className="v-chart">
      <ResponsiveContainer width="100%" height="100%">
        <LineChart data={data} margin={{ top: 8, right: 8, bottom: 0, left: 0 }}>
          <XAxis dataKey="t" type="number" domain={['dataMin', 'dataMax']} hide />
          <YAxis
            width={44}
            tick={{ fill: colors.text, fontSize: 10 }}
            tickFormatter={(v: number) => `${Math.round(v)}%`}
            axisLine={false}
            tickLine={false}
          />
          <Tooltip
            content={({ active, payload, label }) =>
              active && payload?.length ? (
                <div className="v-tooltip">
                  <div className="muted">{formatTime(Number(label))}</div>
                  {payload.map((p) => (
                    <div key={String(p.dataKey)} style={{ color: p.color }}>
                      {series.find((s) => s.symbol === p.dataKey)?.label} : {f.pct(Number(p.value))}
                    </div>
                  ))}
                </div>
              ) : null
            }
          />
          {series.map((s, i) => (
            <Line
              key={s.symbol}
              dataKey={s.symbol}
              stroke={colors.palette[i % colors.palette.length]}
              strokeWidth={2}
              dot={false}
              isAnimationActive={false}
            />
          ))}
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
};

export default CompareChart;
