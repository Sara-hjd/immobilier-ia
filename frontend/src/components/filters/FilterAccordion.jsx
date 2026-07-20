import { useState } from 'react';
import { RiArrowDownSLine, RiArrowUpSLine } from 'react-icons/ri';

/**
 * Accordion component for filter sections
 * Collapsible with smooth animations
 */
export default function FilterAccordion({ 
  title, 
  children, 
  defaultOpen = false,
  icon: Icon = null,
  badge = null,
}) {
  const [isOpen, setIsOpen] = useState(defaultOpen);

  return (
    <div style={{ 
      borderBottom: '1px solid var(--border)',
      '&:last-child': { borderBottom: 'none' },
    }}>
      <button
        onClick={() => setIsOpen(!isOpen)}
        style={{
          width: '100%',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'var(--space-md) 0',
          background: 'transparent',
          border: 'none',
          cursor: 'pointer',
          transition: 'var(--transition-fast)',
        }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px', flex: 1 }}>
          {Icon && (
            <Icon style={{ 
              color: 'var(--primary)', 
              fontSize: '18px',
              flexShrink: 0,
            }} />
          )}
          <span style={{ 
            fontSize: '15px', 
            fontWeight: 600, 
            color: 'var(--text-primary)',
            textAlign: 'left',
          }}>
            {title}
          </span>
          {badge && (
            <span style={{
              fontSize: '11px',
              fontWeight: 700,
              color: '#fff',
              background: 'var(--primary)',
              borderRadius: '100px',
              padding: '2px 8px',
              lineHeight: 1.4,
            }}>
              {badge}
            </span>
          )}
        </div>
        {isOpen ? (
          <RiArrowUpSLine style={{ color: 'var(--text-muted)', fontSize: '20px' }} />
        ) : (
          <RiArrowDownSLine style={{ color: 'var(--text-muted)', fontSize: '20px' }} />
        )}
      </button>

      {isOpen && (
        <div style={{ 
          paddingBottom: 'var(--space-md)',
          animation: 'fadeInUp 0.2s ease',
        }}>
          {children}
        </div>
      )}
    </div>
  );
}
