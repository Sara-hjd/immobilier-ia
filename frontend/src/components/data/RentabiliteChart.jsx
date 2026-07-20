import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, LabelList } from 'recharts';
import { formatPrice, formatPct } from '../../utils/formatters';

const SCENARIO_COLORS = {
  Pessimiste: '#dc3545',
  Moyen:      '#fd7e14',
  Optimiste:  '#198754',
};

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const color = SCENARIO_COLORS[label] ?? 'var(--primary)';
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 'var(--space-md)', boxShadow: 'var(--shadow-lg)', minWidth: '180px' }}>
      <p style={{ fontWeight: 700, color, marginBottom: '8px', fontSize: '14px' }}>{label}</p>
      {payload.map((entry) => (
        <div key={entry.name} style={{ display: 'flex', justifyContent: 'space-between', gap: '12px', fontSize: '13px', color: 'var(--text-secondary)', marginBottom: '4px' }}>
          <span>{entry.name}</span>
          <span style={{ fontWeight: 600, color: 'var(--text-primary)' }}>
            {entry.name.includes('Cash') ? formatPrice(entry.value) : formatPct(entry.value)}
          </span>
        </div>
      ))}
    </div>
  );
}

export default function RentabiliteChart({ scenarios }) {
  if (!scenarios) return null;

  const data = [
    {
      name: 'Pessimiste',
      'Rendement (%)': scenarios.pessimiste?.rendement_brut ?? 0,
      'Cashflow mensuel': scenarios.pessimiste?.cashflow_mensuel ?? 0,
    },
    {
      name: 'Moyen',
      'Rendement (%)': scenarios.moyen?.rendement_brut ?? 0,
      'Cashflow mensuel': scenarios.moyen?.cashflow_mensuel ?? 0,
    },
    {
      name: 'Optimiste',
      'Rendement (%)': scenarios.optimiste?.rendement_brut ?? 0,
      'Cashflow mensuel': scenarios.optimiste?.cashflow_mensuel ?? 0,
    },
  ];

  return (
    <ResponsiveContainer width="100%" height={240}>
      <BarChart data={data} margin={{ top: 16, right: 20, left: 10, bottom: 5 }} barCategoryGap="30%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: 'var(--text-secondary)', fontSize: 13, fontWeight: 600 }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={(v) => `${v}%`} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'rgba(0,0,0,0.04)' }} />
        <Bar dataKey="Rendement (%)" radius={[8, 8, 0, 0]} maxBarSize={72}>
          {data.map((entry) => (
            <Cell key={entry.name} fill={SCENARIO_COLORS[entry.name]} />
          ))}
          <LabelList dataKey="Rendement (%)" position="top" formatter={(v) => `${v}%`} style={{ fontSize: '12px', fontWeight: 700, fill: 'var(--text-secondary)' }} />
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
