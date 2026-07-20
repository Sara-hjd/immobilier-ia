import { RiScales3Line, RiInformationLine } from 'react-icons/ri';
import { formatCurrency } from '../../utils/legalFeesCalculations';
import LegalFeesBreakdown from './LegalFeesBreakdown';

/**
 * LegalFeesCard Component
 * Displays legal fees summary with detailed breakdown
 */
export default function LegalFeesCard({ legalFeesData, loading = false, showBreakdown = true }) {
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
      }}>
        <div style={{
          display: 'flex',
          alignItems: 'center',
          gap: '12px',
          marginBottom: 'var(--space-md)',
        }}>
          <div style={{
            width: '40px',
            height: '40px',
            borderRadius: 'var(--radius-sm)',
            background: 'var(--primary-light)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            color: 'var(--primary)',
            fontSize: '20px',
          }}>
            <RiScales3Line />
          </div>
          <div>
            <h3 style={{
              fontFamily: '"Sora", sans-serif',
              fontSize: '13px',
              fontWeight: 600,
              color: 'var(--text-secondary)',
              margin: 0,
            }}>
              Frais juridiques
            </h3>
          </div>
        </div>
        <div style={{ height: '32px', width: '60%', background: 'var(--border)', borderRadius: '4px' }} />
      </div>
    );
  }

  if (!legalFeesData) {
    return null;
  }

  return (
    <div style={{
      background: 'var(--bg-card)',
      borderRadius: 'var(--radius)',
      border: '1px solid var(--border)',
      padding: 'var(--space-lg)',
      boxShadow: 'var(--shadow-sm)',
      height: '100%',
    }}>
      {/* Header */}
      <div style={{
        display: 'flex',
        alignItems: 'center',
        gap: '12px',
        marginBottom: 'var(--space-md)',
      }}>
        <div style={{
          width: '40px',
          height: '40px',
          borderRadius: 'var(--radius-sm)',
          background: 'var(--gradient-primary)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          color: '#fff',
          fontSize: '20px',
        }}>
          <RiScales3Line />
        </div>
        <div>
          <h3 style={{
            fontFamily: '"Sora", sans-serif',
            fontSize: '13px',
            fontWeight: 600,
            color: 'var(--text-secondary)',
            margin: 0,
          }}>
            Frais juridiques
          </h3>
        </div>
      </div>

      {/* Total Legal Fees */}
      <div style={{ marginBottom: 'var(--space-sm)' }}>
        <div style={{
          fontFamily: '"Sora", sans-serif',
          fontSize: '28px',
          fontWeight: 800,
          color: 'var(--text-primary)',
          lineHeight: 1,
        }}>
          {formatCurrency(legalFeesData.totalLegalFees)}
        </div>
        <div style={{
          fontSize: '12px',
          color: 'var(--text-muted)',
          marginTop: '4px',
        }}>
          {legalFeesData.breakdown?.totalLegalFeesPercentage?.toFixed(1)}% du prix du bien
        </div>
      </div>

      {/* Total Acquisition Cost */}
      <div style={{
        padding: 'var(--space-sm)',
        background: 'var(--bg-main)',
        borderRadius: 'var(--radius-sm)',
        marginBottom: 'var(--space-sm)',
      }}>
        <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '4px' }}>
          Coût total acquisition
        </div>
        <div style={{
          fontSize: '16px',
          fontWeight: 700,
          color: 'var(--text-primary)',
        }}>
          {formatCurrency(legalFeesData.totalAcquisitionCost)}
        </div>
      </div>

      {/* Breakdown */}
      {showBreakdown && <LegalFeesBreakdown legalFeesData={legalFeesData} />}
    </div>
  );
}
