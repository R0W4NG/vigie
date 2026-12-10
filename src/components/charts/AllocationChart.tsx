import { Cell, Pie, PieChart, ResponsiveContainer } from 'recharts';

import { useChartColors } from '../../hooks/useChartColors';
import { useFormat } from '../../hooks/useFormat';
import type { AllocationSlice } from '../../services/portfolio';

interface AllocationChartProps {
  slices: AllocationSlice[];
  labelOf: (key: string) => string;
  /** Nombre maximum de parts affichées (le reste est regroupé dans "Autres") */
  max?: number;
  othersLabel: string;
}

/** Anneau de répartition + légende avec les pourcentages */
const AllocationChart: React.FC<AllocationChartProps> = ({ slices, labelOf, max = 6, othersLabel }) => {
  const colors = useChartColors();
  const f = useFormat();

  const shown = slices.slice(0, max);
  const rest = slices.slice(max);
  const data = rest.length
    ? [
        ...shown,
        {
          key: '__others',
          value: rest.reduce((a, s) => a + s.value, 0),
          pct: rest.reduce((a, s) => a + s.pct, 0),
        },
      ]
    : shown;

  return (
    <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
      <div style={{ width: 128, height: 128, flexShrink: 0 }}>
        <ResponsiveContainer width="100%" height="100%">
          <PieChart>
            <Pie
              data={data}
              dataKey="value"
              nameKey="key"
              innerRadius={40}
              outerRadius={62}
              paddingAngle={2}
              stroke="none"
              isAnimationActive={false}
            >
              {data.map((s, i) => (
                <Cell key={s.key} fill={colors.palette[i % colors.palette.length]} />
              ))}
            </Pie>
          </PieChart>
        </ResponsiveContainer>
      </div>
      <ul style={{ listStyle: 'none', margin: 0, padding: 0, flex: 1, minWidth: 0 }}>
        {data.map((s, i) => (
          <li
            key={s.key}
            style={{ display: 'flex', alignItems: 'center', gap: 8, padding: '3px 0', fontSize: '0.84rem' }}
          >
            <span
              style={{
                width: 9,
                height: 9,
                borderRadius: 3,
                background: colors.palette[i % colors.palette.length],
                flexShrink: 0,
              }}
            />
            <span style={{ flex: 1, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap' }}>
              {s.key === '__others' ? othersLabel : labelOf(s.key)}
            </span>
            <strong className="num">{f.pct(s.pct, false)}</strong>
          </li>
        ))}
      </ul>
    </div>
  );
};

export default AllocationChart;
