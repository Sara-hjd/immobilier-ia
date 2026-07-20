import { RiArrowUpLine, RiArrowDownLine, RiEqualizerLine } from 'react-icons/ri';
import { formatPercentage, getPerformanceColor, getPerformanceRatingColor } from '../../utils/portfolioCalculations';

/**
 * RealVsEstimated Component
 * Compares estimated IA performance vs real performance
 */
export default function RealVsEstimated({ properties }) {
  if (!properties || properties.length === 0) {
    return (
      <div style={{
        background: 'var(--bg-card)',
        borderRadius: 'var(--radius)',
        border: '1px solid var(--border)',
        padding: 'var(--space-lg)',
        textAlign: 'center',
      }}>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
          Aucun bien à comparer
        </p>
      </div>
    );
  }

  const getDeltaIndicator = (delta) => {
    const isPositive = delta > 0;
    const isNeutral = delta === 0;
    const deltaColor = getPerformanceColor(delta, 'delta');
    
    return (
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '4px',
        padding: '4px 8px',
        borderRadius: '100px',
        background: isPositive ? 'var(--success-light)' : isNeutral ? 'var(--warning-light)' : 'var(--danger-light)',
        color: deltaColor,
        fontSize: '12px',
        fontWeight: 700,
      }}>
        {isPositive ? <RiArrowUpLine /> : isNeutral ? <RiEqualizerLine /> : <RiArrowDownLine />}
        {delta > 0 ? '+' : ''}{delta.toFixed(1)}%
      </div>
    );
  };

  const getRatingBadge = (rating) => {
    const colors = {
      excellent: { bg: 'var(--success-light)', text: 'var(--success)' },
      good: { bg: 'var(--accent-light)', text: 'var(--accent)' },
      average: { bg: 'var(--warning-light)', text: 'var(--warning)' },
      poor: { bg: 'var(--danger-light)', text: 'var(--danger)' },
    };
    
    const labels = {
      excellent: 'Excellent',
      good: 'Bon',
      average: 'Moyen',
      poor: 'Faible',
    };
    
    const { bg, text } = colors[rating];
    
    return (
      <span style={{
        padding: '4px 12px',
        borderRadius: '100px',
        background: bg,
        color: text,
        fontSize: '11px',
        fontWeight: 600,
      }}>
        {labels[rating]}
      </span>
    );
  };

  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 'var(--radius)',
      border: '1px solid var(--border)',
      boxShadow: 'var(--shadow-sm)',
    }}>
      <div style={{ padding: 'var(--space-lg)', borderBottom: '1px solid var(--border)' }}>
        <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
          Est. IA vs Réel
        </h3>
      </div>
      
      <div style={{ padding: 'var(--space-lg)' }}>
        {properties.map((property) => {
          const rentabilityDelta = property.real_rentability - (property.estimated_rentability || 0);
          const roiDelta = property.real_roi - (property.estimated_roi || 0);
          
          let rating = 'average';
          if (rentabilityDelta > 2) rating = 'excellent';
          else if (rentabilityDelta > 0) rating = 'good';
          else if (rentabilityDelta > -2) rating = 'average';
          else rating = 'poor';
          
          return (
            <div
              key={property.id}
              style={{
                padding: 'var(--space-md)',
                marginBottom: 'var(--space-md)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                background: 'var(--bg-main)',
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 'var(--space-sm)' }}>
                <div>
                  <h4 style={{
                    fontFamily: "'Sora', sans-serif",
                    fontSize: '14px',
                    fontWeight: 700,
                    color: 'var(--text-primary)',
                    margin: 0,
                  }}>
                    {property.title}
                  </h4>
                  <p style={{ fontSize: '12px', color: 'var(--text-secondary)', margin: 0 }}>
                    {property.city}
                  </p>
                </div>
                {getRatingBadge(rating)}
              </div>

              <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                {/* Rentability Comparison */}
                <div style={{ background: 'var(--bg-card)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>Rentabilité</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '2px' }}>Est. IA</div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--accent)' }}>
                        {formatPercentage(property.estimated_rentability || 0)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '2px' }}>Réel</div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--primary)' }}>
                        {formatPercentage(property.real_rentability)}
                      </div>
                    </div>
                    {getDeltaIndicator(rentabilityDelta)}
                  </div>
                </div>

                {/* ROI Comparison */}
                <div style={{ background: 'var(--bg-card)', padding: 'var(--space-sm)', borderRadius: 'var(--radius-sm)' }}>
                  <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>ROI</div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '2px' }}>Est. IA</div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--accent)' }}>
                        {formatPercentage(property.estimated_roi || 0)}
                      </div>
                    </div>
                    <div>
                      <div style={{ fontSize: '12px', color: 'var(--text-secondary)', marginBottom: '2px' }}>Réel</div>
                      <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--primary)' }}>
                        {formatPercentage(property.real_roi)}
                      </div>
                    </div>
                    {getDeltaIndicator(roiDelta)}
                  </div>
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
}
