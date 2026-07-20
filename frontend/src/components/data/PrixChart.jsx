import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, Cell } from 'recharts';
import { formatPrice } from '../../utils/formatters';

function CustomTooltip({ active, payload, label }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 'var(--space-md)', boxShadow: 'var(--shadow-lg)' }}>
      <p style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '6px', fontSize: '13px' }}>{label}</p>
      {payload.map((entry) => (
        <p key={entry.name} style={{ color: entry.color, fontSize: '13px', margin: '2px 0', fontWeight: 600 }}>
          {entry.name} : {formatPrice(entry.value)}
        </p>
      ))}
    </div>
  );
}

export default function PrixChart({ prixAnnonce, prixEstime }) {
  if (!prixAnnonce && !prixEstime) return null;

  const data = [
    {
      name: 'Comparaison',
      'Prix annoncé': prixAnnonce ?? 0,
      'Prix estimé':  prixEstime  ?? 0,
    },
  ];

  return (
    <ResponsiveContainer width="100%" height={220}>
      <BarChart data={data} margin={{ top: 10, right: 20, left: 20, bottom: 5 }} barCategoryGap="40%">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
        <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 12 }} axisLine={false} tickLine={false} />
        <YAxis tickFormatter={(v) => `${(v / 1000).toFixed(0)}k`} tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
        <Tooltip content={<CustomTooltip />} cursor={{ fill: 'var(--primary-light)' }} />
        <Legend wrapperStyle={{ fontSize: '13px', paddingTop: '12px' }} />
        <Bar dataKey="Prix annoncé" fill="#0d6efd" radius={[6, 6, 0, 0]} maxBarSize={80} />
        <Bar dataKey="Prix estimé"  fill="#6f42c1" radius={[6, 6, 0, 0]} maxBarSize={80} />
      </BarChart>
    </ResponsiveContainer>
  );
}
