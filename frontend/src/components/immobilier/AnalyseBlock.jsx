import { useState } from 'react';
import { RiArrowDownSLine, RiArrowUpSLine } from 'react-icons/ri';
import Skeleton from '../ui/Skeleton';
import Badge from '../ui/Badge';

const statusConfig = {
  en_attente: { type: 'muted',   label: 'En attente' },
  en_cours:   { type: 'warning', label: 'En cours…'  },
  terminé:    { type: 'success', label: 'Terminé'    },
  erreur:     { type: 'danger',  label: 'Erreur'     },
};

export default function AnalyseBlock({
  title,
  icon = null,
  loading = false,
  statut = null,
  children,
  skeletonLines = 4,
  style = {},
  collapsible = false,
  defaultExpanded = true,
}) {
  const [isExpanded, setIsExpanded] = useState(defaultExpanded);
  const sc = statut ? (statusConfig[statut] ?? statusConfig.en_attente) : null;

  const handleToggle = () => {
    if (collapsible) {
      setIsExpanded(!isExpanded);
    }
  };

  return (
    <div
      style={{
        background: 'var(--bg-card)',
        borderRadius: 'var(--radius)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-sm)',
        overflow: 'hidden',
        ...style,
      }}
    >
      {/* Header */}
      {(title || statut) && (
        <div
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'space-between',
            gap: 'var(--space-sm)',
            padding: 'var(--space-md) var(--space-lg)',
            borderBottom: isExpanded ? '1px solid var(--border)' : 'none',
            background: 'var(--bg-sidebar)',
            cursor: collapsible ? 'pointer' : 'default',
          }}
          onClick={handleToggle}
        >
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
            {icon && (
              <div
                style={{
                  width: '32px',
                  height: '32px',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--primary-light)',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  color: 'var(--primary)',
                  fontSize: '17px',
                  flexShrink: 0,
                }}
              >
                {icon}
              </div>
            )}
            {title && (
              <h4
                style={{
                  fontFamily: "'Sora', sans-serif",
                  fontSize: '15px',
                  fontWeight: 700,
                  color: 'var(--text-primary)',
                  margin: 0,
                }}
              >
                {title}
              </h4>
            )}
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-sm)' }}>
            {sc && <Badge type={sc.type} size="sm">{sc.label}</Badge>}
            {collapsible && (
              <button
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '4px',
                  padding: '4px 8px',
                  border: '1px solid var(--border)',
                  borderRadius: 'var(--radius-sm)',
                  background: 'var(--bg-card)',
                  color: 'var(--text-secondary)',
                  fontSize: '12px',
                  fontWeight: 600,
                  cursor: 'pointer',
                  transition: 'var(--transition-fast)',
                }}
              >
                {isExpanded ? (
                  <>
                    <RiArrowUpSLine /> Voir moins
                  </>
                ) : (
                  <>
                    <RiArrowDownSLine /> Voir plus
                  </>
                )}
              </button>
            )}
          </div>
        </div>
      )}

      {/* Body */}
      {isExpanded && (
        <div style={{ padding: 'var(--space-lg)' }}>
          {loading ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
              <Skeleton height="14px" width="60%" />
              {Array.from({ length: skeletonLines - 1 }).map((_, i) => (
                <Skeleton key={i} height="14px" width={i % 2 === 0 ? '100%' : '80%'} />
              ))}
            </div>
          ) : (
            children
          )}
        </div>
      )}
    </div>
  );
}
