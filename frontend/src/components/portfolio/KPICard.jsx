import { RiArrowUpLine, RiArrowDownLine, RiEqualizerLine } from 'react-icons/ri';
import { formatCurrency, formatPercentage, getPerformanceColor } from '../../utils/portfolioCalculations';

/**
 * KPICard Component
 * Displays a key performance indicator with trend indicator
 */
export default function KPICard({ title, value, delta, format = 'number', suffix = '', icon: Icon, color = 'primary', loading = false }) {
  const getColor = () => {
    const colors = {
      primary: 'var(--primary)',
      success: 'var(--success)',
      warning: 'var(--warning)',
      danger: 'var(--danger)',
      accent: 'var(--accent)',
    };
    return colors[color] || colors.primary;
  };

  const formatValue = (val) => {
    if (val === null || val === undefined || loading) return '-';
    
    switch (format) {
      case 'currency':
        return formatCurrency(val);
      case 'percentage':
        return formatPercentage(val);
      case 'number':
        return val.toLocaleString('fr-MA');
      default:
        return val;
    }
  };

  const getDeltaIndicator = () => {
    if (delta === null || delta === undefined) return null;
    
    const isPositive = delta > 0;
    const isNeutral = delta === 0;
    const deltaColor = getPerformanceColor(delta, 'delta');
    
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        padding: '4px 12px',
        borderRadius: '100px',
        background: isPositive ? 'var(--success-light)' : isNeutral ? 'var(--warning-light)' : 'var(--danger-light)',
        color: deltaColor,
        fontSize: '13px',
        fontWeight: 700,
      }}>
        {isPositive ? <RiArrowUpLine /> : isNeutral ? <RiEqualizerLine /> : <RiArrowDownLine />}
        {Math.abs(delta).toFixed(1)}%
      </div>
    );
  };

  if (loading) {
    return (
      <div style={{
        background: 'var(--bg-card)',
        borderRadius: 'var(--radius)',
        border: '1px solid var(--border)',
        padding: 'var(--space-lg)',
        boxShadow: 'var(--shadow-sm)',
        height: '100%',
        minHeight: '140px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
      }}>
        <div style={{ width: '100%' }}>
          <div style={{ height: '16px', width: '40%', background: 'var(--border)', borderRadius: '4px', marginBottom: 'var(--space-md)' }} />
          <div style={{ height: '32px', width: '60%', background: 'var(--border)', borderRadius: '4px' }} />
        </div>
      </div>
    );
  }

  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 'var(--radius)',
      border: '1px solid var(--border)',
      padding: 'var(--space-lg)',
      boxShadow: 'var(--shadow-sm)',
      height: '100%',
      transition: 'var(--transition)',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '12px', marginBottom: 'var(--space-md)' }}>
        {Icon && (
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: 'var(--radius-sm)',
            background: `${getColor()}15`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: getColor(),
            fontSize: '20px',
          }}>
            <Icon />
          </div>
        )}
        <div>
          <h3 style={{
            fontFamily: "'Sora', sans-serif",
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            margin: 0,
          }}>
            {title}
          </h3>
        </div>
      </div>

      {/* Value */}
      <div style={{ marginBottom: delta !== null ? 'var(--space-sm)' : 0 }}>
        <div style={{
          fontFamily: "'Sora', sans-serif",
          fontSize: '28px',
          fontWeight: 800,
          color: 'var(--text-primary)',
          lineHeight: 1,
        }}>
          {formatValue(value)}{suffix}
        </div>
      </div>

      {/* Delta */}
      {delta !== null && delta !== undefined && getDeltaIndicator()}
    </div>
  );
}
