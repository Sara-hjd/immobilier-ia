import { LineChart, Line, BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, Legend, ResponsiveContainer, AreaChart, Area } from 'recharts';
import { formatCurrency } from '../../utils/portfolioCalculations';

/**
 * CashflowChart Component
 * Displays monthly cashflow trends
 */
export function CashflowChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Aucune donnée disponible
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <AreaChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis 
          dataKey="month" 
          stroke="var(--text-secondary)"
          fontSize={12}
        />
        <YAxis 
          stroke="var(--text-secondary)"
          fontSize={12}
          tickFormatter={(value) => `${value.toLocaleString()} DH`}
        />
        <Tooltip 
          contentStyle={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-primary)',
          }}
          formatter={(value) => formatCurrency(value)}
        />
        <Legend />
        <Area 
          type="monotone" 
          dataKey="income" 
          stackId="1" 
          stroke="var(--success)" 
          fill="var(--success)" 
          fillOpacity={0.3}
          name="Revenus"
        />
        <Area 
          type="monotone" 
          dataKey="expenses" 
          stackId="2" 
          stroke="var(--danger)" 
          fill="var(--danger)" 
          fillOpacity={0.3}
          name="Dépenses"
        />
        <Area 
          type="monotone" 
          dataKey="cashflow" 
          stroke="var(--primary)" 
          fill="var(--primary)" 
          fillOpacity={0.5}
          name="Cashflow"
        />
      </AreaChart>
    </ResponsiveContainer>
  );
}

/**
 * CumulativeCashflowChart Component
 * Displays cumulative cashflow over time
 */
export function CumulativeCashflowChart({ data }) {
  if (!data || data.length === 0) {
    return (
      <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Aucune donnée disponible
      </div>
    );
  }

  return (
    <ResponsiveContainer width="100%" height={300}>
      <LineChart data={data}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis 
          dataKey="month" 
          stroke="var(--text-secondary)"
          fontSize={12}
        />
        <YAxis 
          stroke="var(--text-secondary)"
          fontSize={12}
          tickFormatter={(value) => `${value.toLocaleString()} DH`}
        />
        <Tooltip 
          contentStyle={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-primary)',
          }}
          formatter={(value) => formatCurrency(value)}
        />
        <Legend />
        <Line 
          type="monotone" 
          dataKey="cumulative" 
          stroke="var(--primary)" 
          strokeWidth={3}
          dot={{ fill: 'var(--primary)', r: 4 }}
          name="Cashflow cumulé"
        />
      </LineChart>
    </ResponsiveContainer>
  );
}

/**
 * PropertyPerformanceChart Component
 * Compares performance across properties
 */
export function PropertyPerformanceChart({ properties }) {
  if (!properties || properties.length === 0) {
    return (
      <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Aucune donnée disponible
      </div>
    );
  }

  const chartData = properties.map((prop) => ({
    name: prop.title.substring(0, 20),
    estimated: prop.estimated_rentability || 0,
    real: prop.real_rentability,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData}>
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis 
          dataKey="name" 
          stroke="var(--text-secondary)"
          fontSize={11}
          angle={-45}
          textAnchor="end"
          height={80}
        />
        <YAxis 
          stroke="var(--text-secondary)"
          fontSize={12}
          tickFormatter={(value) => `${value}%`}
        />
        <Tooltip 
          contentStyle={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-primary)',
          }}
          formatter={(value) => `${value.toFixed(1)}%`}
        />
        <Legend />
        <Bar 
          dataKey="estimated" 
          fill="var(--accent)" 
          name="Est. IA"
          radius={[4, 4, 0, 0]}
        />
        <Bar 
          dataKey="real" 
          fill="var(--primary)" 
          name="Réel"
          radius={[4, 4, 0, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}

/**
 * ROITrendChart Component
 * Displays ROI trend over time
 */
export function ROITrendChart({ properties }) {
  if (!properties || properties.length === 0) {
    return (
      <div style={{ height: '300px', display: 'flex', alignItems: 'center', justifyContent: 'center', color: 'var(--text-muted)' }}>
        Aucune donnée disponible
      </div>
    );
  }

  const chartData = properties.map((prop) => ({
    name: prop.title.substring(0, 20),
    roi: prop.real_roi,
    appreciation: prop.appreciation_percent,
  }));

  return (
    <ResponsiveContainer width="100%" height={300}>
      <BarChart data={chartData} layout="vertical">
        <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
        <XAxis 
          type="number"
          stroke="var(--text-secondary)"
          fontSize={12}
          tickFormatter={(value) => `${value}%`}
        />
        <YAxis 
          type="category"
          dataKey="name" 
          stroke="var(--text-secondary)"
          fontSize={11}
          width={120}
        />
        <Tooltip 
          contentStyle={{
            background: 'var(--bg-card)',
            border: '1px solid var(--border)',
            borderRadius: 'var(--radius-sm)',
            color: 'var(--text-primary)',
          }}
          formatter={(value) => `${value.toFixed(1)}%`}
        />
        <Legend />
        <Bar 
          dataKey="roi" 
          fill="var(--primary)" 
          name="ROI"
          radius={[0, 4, 4, 0]}
        />
        <Bar 
          dataKey="appreciation" 
          fill="var(--success)" 
          name="Plus-value"
          radius={[0, 4, 4, 0]}
        />
      </BarChart>
    </ResponsiveContainer>
  );
}
