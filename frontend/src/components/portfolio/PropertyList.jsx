import { RiEditLine, RiDeleteBinLine, RiMapPinLine, RiHome4Line, RiArrowRightLine } from 'react-icons/ri';
import { formatCurrency, formatPercentage, getPerformanceColor, getPerformanceRatingColor } from '../../utils/portfolioCalculations';

/**
 * PropertyList Component
 * Displays list of portfolio properties with actions
 */
export default function PropertyList({ properties, onEdit, onDelete, onView }) {
  const getStatusBadge = (status) => {
    const colors = {
      active: 'var(--success)',
      rented: 'var(--accent)',
      vacant: 'var(--warning)',
      sold: 'var(--danger)',
    };
    
    const labels = {
      active: 'Actif',
      rented: 'Loué',
      vacant: 'Vacant',
      sold: 'Vendu',
    };
    
    return (
      <span style={{
        padding: '4px 12px',
        borderRadius: '100px',
        background: `${colors[status]}15`,
        color: colors[status],
        fontSize: '11px',
        fontWeight: 600,
      }}>
        {labels[status]}
      </span>
    );
  };

  const getPerformanceBadge = (rating) => {
    return (
      <span style={{
        padding: '4px 12px',
        borderRadius: '100px',
        background: `${getPerformanceRatingColor(rating)}15`,
        color: getPerformanceRatingColor(rating),
        fontSize: '11px',
        fontWeight: 600,
        textTransform: 'capitalize',
      }}>
        {rating === 'excellent' ? 'Excellent' : rating === 'good' ? 'Bon' : rating === 'average' ? 'Moyen' : 'Faible'}
      </span>
    );
  };

  if (!properties || properties.length === 0) {
    return (
      <div style={{
        background: 'var(--bg-card)',
        borderRadius: 'var(--radius)',
        border: '1px solid var(--border)',
        padding: 'var(--space-2xl)',
        textAlign: 'center',
      }}>
        <RiHome4Line style={{ fontSize: '48px', color: 'var(--text-muted)', marginBottom: 'var(--space-md)' }} />
        <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '18px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: '8px' }}>
          Aucun bien dans votre portefeuille
        </h3>
        <p style={{ color: 'var(--text-secondary)', fontSize: '14px', marginBottom: 'var(--space-lg)' }}>
          Commencez par ajouter votre premier bien immobilier
        </p>
      </div>
    );
  }

  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 'var(--radius)',
      border: '1px solid var(--border)',
      boxShadow: 'var(--shadow-sm)',
    }}>
      <div style={{ padding: 'var(--space-lg)', borderBottom: '1px solid var(--border)' }}>
        <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
          Mes biens ({properties.length})
        </h3>
      </div>
      
      <div style={{ display: 'flex', flexDirection: 'column' }}>
        {properties.map((property) => (
          <div
            key={property.id}
            style={{
              padding: 'var(--space-lg)',
              borderBottom: '1px solid var(--border)',
              transition: 'var(--transition)',
              cursor: 'pointer',
            }}
            onClick={() => onView && onView(property)}
            onMouseEnter={(e) => {
              e.currentTarget.style.background = 'var(--bg-main)';
            }}
            onMouseLeave={(e) => {
              e.currentTarget.style.background = 'transparent';
            }}
          >
            <div style={{ display: 'flex', gap: 'var(--space-md)', alignItems: 'flex-start' }}>
              {/* Property Image/Icon */}
              <div style={{
                width: '80px',
                height: '80px',
                borderRadius: 'var(--radius-sm)',
                background: 'var(--gradient-primary)',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                color: '#fff',
                fontSize: '32px',
                flexShrink: 0,
              }}>
                <RiHome4Line />
              </div>

              {/* Property Info */}
              <div style={{ flex: 1 }}>
                <div style={{ display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', marginBottom: '8px' }}>
                  <div>
                    <h4 style={{
                      fontFamily: "'Sora', sans-serif",
                      fontSize: '16px',
                      fontWeight: 700,
                      color: 'var(--text-primary)',
                      margin: 0,
                      marginBottom: '4px',
                    }}>
                      {property.title}
                    </h4>
                    <div style={{ display: 'flex', alignItems: 'center', gap: '4px', color: 'var(--text-secondary)', fontSize: '13px' }}>
                      <RiMapPinLine style={{ fontSize: '14px' }} />
                      {property.city}
                    </div>
                  </div>
                  <div style={{ display: 'flex', gap: '8px' }}>
                    {getStatusBadge(property.status)}
                  </div>
                </div>

                {/* Key Metrics */}
                <div style={{ display: 'flex', gap: 'var(--space-lg)', marginBottom: '8px', flexWrap: 'wrap' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Achat</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatCurrency(property.purchase_price)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Loyer/mois</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatCurrency(property.monthly_rent)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Rentabilité</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: getPerformanceColor(property.real_rentability) }}>
                      {formatPercentage(property.real_rentability)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Plus-value</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: getPerformanceColor(property.appreciation_percent) }}>
                      {formatPercentage(property.appreciation_percent)}
                    </div>
                  </div>
                </div>

                {/* Performance Comparison */}
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-md)', fontSize: '12px' }}>
                  <div style={{ color: 'var(--text-secondary)' }}>
                    Est. IA: {formatPercentage(property.estimated_rentability || 0)} → Réel: {formatPercentage(property.real_rentability)}
                  </div>
                  {getPerformanceBadge(calculatePropertyPerformance(property).performance_rating)}
                </div>
              </div>

              {/* Actions */}
              <div style={{ display: 'flex', flexDirection: 'column', gap: '8px' }}>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onEdit && onEdit(property);
                  }}
                  style={{
                    padding: '8px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    cursor: 'pointer',
                    transition: 'var(--transition)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--primary)';
                    e.currentTarget.style.background = 'var(--primary-light)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border)';
                    e.currentTarget.style.background = 'var(--bg-main)';
                  }}
                >
                  <RiEditLine style={{ fontSize: '16px' }} />
                </button>
                <button
                  onClick={(e) => {
                    e.stopPropagation();
                    onDelete && onDelete(property.id);
                  }}
                  style={{
                    padding: '8px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--danger)',
                    cursor: 'pointer',
                    transition: 'var(--transition)',
                  }}
                  onMouseEnter={(e) => {
                    e.currentTarget.style.borderColor = 'var(--danger)';
                    e.currentTarget.style.background = 'var(--danger-light)';
                  }}
                  onMouseLeave={(e) => {
                    e.currentTarget.style.borderColor = 'var(--border)';
                    e.currentTarget.style.background = 'var(--bg-main)';
                  }}
                >
                  <RiDeleteBinLine style={{ fontSize: '16px' }} />
                </button>
              </div>
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}

// Helper function to calculate performance rating
function calculatePropertyPerformance(property) {
  const rentabilityDelta = property.real_rentability - (property.estimated_rentability || 0);
  
  let rating = 'average';
  if (rentabilityDelta > 2) rating = 'excellent';
  else if (rentabilityDelta > 0) rating = 'good';
  else if (rentabilityDelta > -2) rating = 'average';
  else rating = 'poor';
  
  return { performance_rating: rating };
}
