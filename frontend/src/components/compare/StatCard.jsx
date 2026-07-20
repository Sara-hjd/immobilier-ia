import { RiArrowUpLine, RiArrowDownLine, RiEqualizerLine } from 'react-icons/ri';

/**
 * StatCard Component
 * Comparison metric card with delta indicator
 */
export default function StatCard({ 
  title, 
  value1, 
  value2, 
  ville1, 
  ville2, 
  format = 'number', 
  suffix = '',
  icon: Icon,
  color = 'primary',
}) {
  const getFormattedValue = (val) => {
    if (val === null || val === undefined) return '-';
    
    switch (format) {
      case 'currency':
        return `${val.toLocaleString('fr-MA')} DH`;
      case 'percentage':
        return `${val.toFixed(1)}%`;
      case 'number':
        return val.toLocaleString('fr-MA');
      case 'm2':
        return `${val.toLocaleString('fr-MA')} m²`;
      default:
        return val;
    }
  };

  const getDelta = () => {
    if (value1 === null || value2 === null || value1 === undefined || value2 === undefined) {
      return null;
    }
    
    const delta = value2 - value1;
    const percentage = value1 !== 0 ? (delta / value1) * 100 : 0;
    
    return {
      value: delta,
      percentage: percentage,
      isPositive: percentage > 0,
      isNeutral: percentage === 0,
    };
  };

  const delta = getDelta();

  const colorConfig = {
    primary: 'var(--primary)',
    success: 'var(--success)',
    warning: 'var(--warning)',
    danger: 'var(--danger)',
    accent: 'var(--accent)',
  };

  const bgColor = colorConfig[color] || colorConfig.primary;

  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 'var(--radius)',
      border: '1px solid var(--border)',
      padding: 'var(--space-lg)',
      boxShadow: 'var(--shadow-sm)',
      transition: 'var(--transition)',
      height: '100%',
    }}>
      {/* Header */}
      <div style={{ display: 'flex', alignItems: 'center', gap: '10px', marginBottom: 'var(--space-md)' }}>
        {Icon && (
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: 'var(--radius-sm)',
            background: `${bgColor}15`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: bgColor,
            fontSize: '20px',
          }}>
            <Icon />
          </div>
        )}
        <div>
          <h3 style={{
            fontFamily: "'Sora', sans-serif",
            fontSize: '14px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            margin: 0,
          }}>
            {title}
          </h3>
        </div>
      </div>

      {/* Values */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-md)' }}>
        {/* Ville 1 */}
        <div style={{ flex: 1 }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
            {ville1 || 'Ville 1'}
          </div>
          <div style={{
            fontFamily: "'Sora', sans-serif",
            fontSize: '20px',
            fontWeight: 700,
            color: 'var(--text-primary)',
          }}>
            {getFormattedValue(value1)}{suffix}
          </div>
        </div>

        {/* Delta */}
        {delta && (
          <div style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            gap: '4px',
            padding: '4px 12px',
            borderRadius: '100px',
            background: delta.isPositive ? 'var(--success-light)' : delta.isNeutral ? 'var(--warning-light)' : 'var(--danger-light)',
            color: delta.isPositive ? 'var(--success)' : delta.isNeutral ? 'var(--warning)' : 'var(--danger)',
            fontSize: '13px',
            fontWeight: 700,
          }}>
            {delta.isPositive ? <RiArrowUpLine /> : delta.isNeutral ? <RiEqualizerLine /> : <RiArrowDownLine />}
            {Math.abs(delta.percentage).toFixed(1)}%
          </div>
        )}

        {/* Ville 2 */}
        <div style={{ flex: 1, textAlign: 'right' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '4px' }}>
            {ville2 || 'Ville 2'}
          </div>
          <div style={{
            fontFamily: "'Sora', sans-serif",
            fontSize: '20px',
            fontWeight: 700,
            color: 'var(--text-primary)',
          }}>
            {getFormattedValue(value2)}{suffix}
          </div>
        </div>
      </div>
    </div>
  );
}

/**
 * PerformanceScoreCard Component
 * Special card for displaying performance score with gauge
 */
export function PerformanceScoreCard({ score1, score2, ville1, ville2 }) {
  const getScoreColor = (score) => {
    if (score >= 80) return 'var(--success)';
    if (score >= 60) return 'var(--primary)';
    if (score >= 40) return 'var(--warning)';
    return 'var(--danger)';
  };

  const getScoreLabel = (score) => {
    if (score >= 80) return 'Excellent';
    if (score >= 60) return 'Bon';
    if (score >= 40) return 'Moyen';
    return 'Faible';
  };

  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 'var(--radius)',
      border: '1px solid var(--border)',
      padding: 'var(--space-lg)',
      boxShadow: 'var(--shadow-sm)',
      height: '100%',
    }}>
      <h3 style={{
        fontFamily: "'Sora', sans-serif",
        fontSize: '14px',
        fontWeight: 600,
        color: 'var(--text-secondary)',
        marginBottom: 'var(--space-md)',
      }}>
        Score de performance IA
      </h3>

      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-md)' }}>
        {/* Ville 1 Score */}
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
            {ville1 || 'Ville 1'}
          </div>
          <div style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            border: `8px solid ${getScoreColor(score1)}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 8px',
            background: `${getScoreColor(score1)}15`,
          }}>
            <span style={{
              fontFamily: "'Sora', sans-serif",
              fontSize: '24px',
              fontWeight: 800,
              color: getScoreColor(score1),
            }}>
              {score1}
            </span>
          </div>
          <div style={{
            fontSize: '12px',
            fontWeight: 600,
            color: getScoreColor(score1),
          }}>
            {getScoreLabel(score1)}
          </div>
        </div>

        {/* VS */}
        <div style={{
          fontSize: '18px',
          fontWeight: 800,
          color: 'var(--text-muted)',
        }}>
          VS
        </div>

        {/* Ville 2 Score */}
        <div style={{ flex: 1, textAlign: 'center' }}>
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginBottom: '8px' }}>
            {ville2 || 'Ville 2'}
          </div>
          <div style={{
            width: '80px',
            height: '80px',
            borderRadius: '50%',
            border: `8px solid ${getScoreColor(score2)}`,
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            margin: '0 auto 8px',
            background: `${getScoreColor(score2)}15`,
          }}>
            <span style={{
              fontFamily: "'Sora', sans-serif",
              fontSize: '24px',
              fontWeight: 800,
              color: getScoreColor(score2),
            }}>
              {score2}
            </span>
          </div>
          <div style={{
            fontSize: '12px',
            fontWeight: 600,
            color: getScoreColor(score2),
          }}>
            {getScoreLabel(score2)}
          </div>
        </div>
      </div>
    </div>
  );
}
