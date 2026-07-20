import { 
  BarChart, 
  Bar, 
  XAxis, 
  YAxis, 
  CartesianGrid, 
  Tooltip, 
  Legend, 
  ResponsiveContainer,
  LineChart,
  Line,
  RadarChart,
  PolarGrid,
  PolarAngleAxis,
  PolarRadiusAxis,
  Radar,
} from 'recharts';

/**
 * ComparisonBarChart Component
 * Side-by-side bar chart for comparing metrics
 */
export function ComparisonBarChart({ data, title, dataKey1, dataKey2, ville1, ville2, color1 = '#4361ee', color2 = '#f72585' }) {
  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)', boxShadow: 'var(--shadow-sm)' }}>
      <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-md)' }}>
        {title}
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <BarChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis 
            dataKey="name" 
            tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
            stroke="var(--text-secondary)"
          />
          <YAxis 
            tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
            stroke="var(--text-secondary)"
          />
          <Tooltip 
            contentStyle={{ 
              background: 'var(--bg-card)', 
              border: '1px solid var(--border)', 
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-primary)',
            }}
          />
          <Legend />
          <Bar dataKey={dataKey1} name={ville1} fill={color1} radius={[4, 4, 0, 0]} />
          <Bar dataKey={dataKey2} name={ville2} fill={color2} radius={[4, 4, 0, 0]} />
        </BarChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * ComparisonLineChart Component
 * Line chart for trend comparison over time
 */
export function ComparisonLineChart({ data, title, dataKey1, dataKey2, ville1, ville2, color1 = '#4361ee', color2 = '#f72585' }) {
  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)', boxShadow: 'var(--shadow-sm)' }}>
      <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-md)' }}>
        {title}
      </h3>
      <ResponsiveContainer width="100%" height={300}>
        <LineChart data={data}>
          <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" />
          <XAxis 
            dataKey="month" 
            tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
            stroke="var(--text-secondary)"
          />
          <YAxis 
            tick={{ fill: 'var(--text-secondary)', fontSize: 12 }}
            stroke="var(--text-secondary)"
          />
          <Tooltip 
            contentStyle={{ 
              background: 'var(--bg-card)', 
              border: '1px solid var(--border)', 
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-primary)',
            }}
          />
          <Legend />
          <Line 
            type="monotone" 
            dataKey={dataKey1} 
            name={ville1} 
            stroke={color1} 
            strokeWidth={3}
            dot={{ fill: color1, strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6 }}
          />
          <Line 
            type="monotone" 
            dataKey={dataKey2} 
            name={ville2} 
            stroke={color2} 
            strokeWidth={3}
            dot={{ fill: color2, strokeWidth: 2, r: 4 }}
            activeDot={{ r: 6 }}
          />
        </LineChart>
      </ResponsiveContainer>
    </div>
  );
}

/**
 * ComparisonRadarChart Component
 * Radar chart for multi-dimensional comparison
 */
export function ComparisonRadarChart({ data, title, ville1, ville2, color1 = '#4361ee', color2 = '#f72585' }) {
  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)', boxShadow: 'var(--shadow-sm)' }}>
      <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-md)' }}>
        {title}
      </h3>
      <ResponsiveContainer width="100%" height={350}>
        <RadarChart data={data}>
          <PolarGrid stroke="var(--border)" />
          <PolarAngleAxis 
            dataKey="metric" 
            tick={{ fill: 'var(--text-secondary)', fontSize: 11 }}
          />
          <PolarRadiusAxis 
            angle={90} 
            domain={[0, 100]}
            tick={{ fill: 'var(--text-muted)', fontSize: 10 }}
          />
          <Radar 
            name={ville1} 
            dataKey={ville1} 
            stroke={color1} 
            fill={color1} 
            fillOpacity={0.3}
            strokeWidth={2}
          />
          <Radar 
            name={ville2} 
            dataKey={ville2} 
            stroke={color2} 
            fill={color2} 
            fillOpacity={0.3}
            strokeWidth={2}
          />
          <Tooltip 
            contentStyle={{ 
              background: 'var(--bg-card)', 
              border: '1px solid var(--border)', 
              borderRadius: 'var(--radius-sm)',
              color: 'var(--text-primary)',
            }}
          />
          <Legend />
        </RadarChart>
      </ResponsiveContainer>
    </div>
  );
}
