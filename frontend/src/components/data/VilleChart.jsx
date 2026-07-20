import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell } from 'recharts';
import { formatPrice } from '../../utils/formatters';

const BAR_COLORS = ['#0d6efd', '#6f42c1', '#198754', '#fd7e14', '#dc3545', '#20c997', '#0dcaf0'];

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  const isPrice = payload[0]?.name?.toLowerCase().includes('prix');
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 'var(--space-md)', boxShadow: 'var(--shadow-lg)' }}>
      <p style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px', fontSize: '13px' }}>{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} style={{ color: entry.color ?? 'var(--primary)', fontSize: '13px', fontWeight: 600, margin: 0 }}>
          {entry.name} : {isPrice ? formatPrice(entry.value) : `${entry.value?.toFixed(1)}%`}
        </p>
      ))}
    </div>
  );
}

export default function VilleChart({ data = [], dataKey = 'prix_moyen', label = 'Prix moyen' }) {
  if (!data.length) return null;

  const sorted = [...data].sort((a, b) => (b[dataKey] ?? 0) - (a[dataKey] ?? 0));

  return (
    <ResponsiveContainer width="100%" height={Math.max(200, sorted.length * 44)}>
      <BarChart
        data={sorted}
        layout="vertical"
        margin={{ top: 5, right: 40, left: 0, bottom: 5 }}
        barCategoryGap="25%"
      >
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
        <XAxis
          type="number"
          tickFormatter={(v) => dataKey === 'prix_moyen' ? `${(v / 1000).toFixed(0)}k` : `${v}%`}
          tick={{ fill: 'var(--text-muted)', fontSize: 11 }}
          axisLine={false}
          tickLine={false}
        />
        <YAxis
          type="category"
          dataKey="ville"
          width={90}
          tick={{ fill: 'var(--text-secondary)', fontSize: 13, fontWeight: 600 }}
          axisLine={false}
          tickLine={false}
        />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--primary-light)' }} />
        <Bar dataKey={dataKey} name={label} radius={[0, 6, 6, 0]} maxBarSize={28}>
          {sorted.map((_, i) => (
            <Cell key={i} fill={BAR_COLORS[i % BAR_COLORS.length]} />
          ))}
        </Bar>
      </BarChart>
    </ResponsiveContainer>
  );
}
