import { useState } from 'react';
import { RiInformationLine, RiArrowDownSLine } from 'react-icons/ri';
import { formatCurrency, getFeeDescription } from '../../utils/legalFeesCalculations';

/**
 * LegalFeesBreakdown Component
 * Displays detailed breakdown of legal fees with tooltips
 */
export default function LegalFeesBreakdown({ legalFeesData }) {
  const [expanded, setExpanded] = useState(false);

  if (!legalFeesData) return null;

  const feeItems = [
    {
      key: 'notaryFees',
      label: 'Frais de notaire',
      value: legalFeesData.notaryFees,
      percentage: legalFeesData.breakdown?.notaryFeesPercentage,
      description: getFeeDescription('notaryFees'),
    },
    {
      key: 'registrationFees',
      label: 'Taxe d\'enregistrement',
      value: legalFeesData.registrationFees,
      percentage: 4,
      description: getFeeDescription('registrationFees'),
    },
    {
      key: 'lawyerFees',
      label: 'Honoraires avocat',
      value: legalFeesData.lawyerFees,
      percentage: legalFeesData.breakdown?.lawyerFeesPercentage,
      description: getFeeDescription('lawyerFees'),
    },
    {
      key: 'administrativeFees',
      label: 'Frais administratifs',
      value: legalFeesData.administrativeFees,
      percentage: null,
      description: getFeeDescription('administrativeFees'),
    },
    {
      key: 'urbanPlanningFees',
      label: 'Frais d\'urbanisme',
      value: legalFeesData.urbanPlanningFees,
      percentage: null,
      description: getFeeDescription('urbanPlanningFees'),
    },
  ];

  // Only show mortgage fees if they exist
  if (legalFeesData.mortgageRegistrationFees > 0) {
    feeItems.push({
      key: 'mortgageRegistrationFees',
      label: 'Frais d\'hypothèque',
      value: legalFeesData.mortgageRegistrationFees,
      percentage: 1,
      description: getFeeDescription('mortgageRegistrationFees'),
    });
  }

  return (
    <div style={{ marginTop: 'var(--space-md)' }}>
      <button
        onClick={() => setExpanded(!expanded)}
        style={{
          display: 'flex',
          alignItems: 'center',
          gap: '4px',
          padding: '8px 12px',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border)',
          background: 'var(--bg-main)',
          color: 'var(--text-secondary)',
          fontSize: '12px',
          fontWeight: 600,
          cursor: 'pointer',
          transition: 'var(--transition)',
          width: '100%',
        }}
      >
        <RiArrowDownSLine style={{
          fontSize: '16px',
          transition: 'transform 0.2s ease',
          transform: expanded ? 'rotate(180deg)' : 'rotate(0deg)',
        }} />
        {expanded ? 'Masquer le détail' : 'Voir le détail'}
      </button>

      {expanded && (
        <div style={{
          marginTop: 'var(--space-md)',
          padding: 'var(--space-md)',
          background: 'var(--bg-main)',
          borderRadius: 'var(--radius-sm)',
          border: '1px solid var(--border)',
        }}>
          {feeItems.map((item) => (
            <FeeItem key={item.key} item={item} />
          ))}

          {/* Total */}
          <div style={{
            marginTop: 'var(--space-md)',
            paddingTop: 'var(--space-md)',
            borderTop: '1px solid var(--border)',
            display: 'flex',
            justifyContent: 'space-between',
            alignItems: 'center',
          }}>
            <div style={{
              fontSize: '13px',
              fontWeight: 700,
              color: 'var(--text-primary)',
            }}>
              Total frais juridiques
            </div>
            <div style={{
              fontSize: '14px',
              fontWeight: 800,
              color: 'var(--primary)',
            }}>
              {formatCurrency(legalFeesData.totalLegalFees)}
            </div>
          </div>
        </div>
      )}
    </div>
  );
}

/**
 * FeeItem Component
 * Individual fee item with tooltip
 */
function FeeItem({ item }) {
  const [showTooltip, setShowTooltip] = useState(false);

  return (
    <div
      style={{
        display: 'flex',
        justifyContent: 'space-between',
        alignItems: 'center',
        padding: '8px 0',
        borderBottom: '1px solid var(--border-light)',
        position: 'relative',
      }}
      onMouseEnter={() => setShowTooltip(true)}
      onMouseLeave={() => setShowTooltip(false)}
    >
      <div style={{ flex: 1 }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '6px',
          fontSize: '13px',
          color: 'var(--text-primary)',
          fontWeight: 500,
        }}>
          {item.label}
          <RiInformationLine
            style={{
              fontSize: '14px',
              color: 'var(--text-muted)',
              cursor: 'help',
            }}
          />
        </div>
        {item.percentage !== null && (
          <div style={{
            fontSize: '11px',
            color: 'var(--text-muted)',
            marginTop: '2px',
          }}>
            {item.percentage.toFixed(1)}%
          </div>
        )}
      </div>

      <div style={{
        fontSize: '13px',
        fontWeight: 600,
        color: 'var(--text-primary)',
      }}>
        {formatCurrency(item.value)}
      </div>

      {/* Tooltip */}
      {showTooltip && (
        <div style={{
          position: 'absolute',
          left: '100%',
          top: '50%',
          transform: 'translateY(-50%)',
          marginLeft: '12px',
          padding: '12px',
          background: 'var(--bg-card)',
          border: '1px solid var(--border)',
          borderRadius: 'var(--radius-sm)',
          boxShadow: 'var(--shadow-lg)',
          width: '280px',
          zIndex: 100,
          fontSize: '12px',
          color: 'var(--text-secondary)',
          lineHeight: 1.5,
        }}>
          {item.description}
        </div>
      )}
    </div>
  );
}
