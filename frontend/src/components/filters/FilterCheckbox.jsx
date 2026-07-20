import { RiCheckboxLine, RiCheckboxBlankLine } from 'react-icons/ri';

/**
 * Modern checkbox component for boolean filters
 * Supports custom styling and animations
 */
export default function FilterCheckbox({ 
  label, 
  checked, 
  onChange, 
  disabled = false,
  description = null,
}) {
  return (
    <div style={{ display: 'flex', alignItems: 'flex-start', gap: '10px', marginBottom: 'var(--space-sm)', cursor: disabled ? 'not-allowed' : 'pointer' }}>
      <div
        onClick={() => !disabled && onChange(!checked)}
        style={{
          width: '20px',
          height: '20px',
          flexShrink: 0,
          borderRadius: '4px',
          border: checked ? '2px solid var(--primary)' : '2px solid var(--border)',
          background: checked ? 'var(--primary)' : 'var(--bg-card)',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          cursor: disabled ? 'not-allowed' : 'pointer',
          transition: 'var(--transition-fast)',
          marginTop: '2px',
        }}
      >
        {checked && <RiCheckboxLine style={{ color: '#fff', fontSize: '14px' }} />}
      </div>
      
      <div style={{ flex: 1 }}>
        <div
          onClick={() => !disabled && onChange(!checked)}
          style={{
            fontSize: '14px',
            fontWeight: 500,
            color: disabled ? 'var(--text-muted)' : 'var(--text-primary)',
            cursor: disabled ? 'not-allowed' : 'pointer',
            transition: 'var(--transition-fast)',
          }}
        >
          {label}
        </div>
        {description && (
          <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
            {description}
          </div>
        )}
      </div>
    </div>
  );
}

/**
 * Checkbox group for multiple options
 */
export function FilterCheckboxGroup({ 
  label, 
  options, 
  selectedValues, 
  onChange,
  description = null,
}) {
  const handleChange = (value) => {
    if (selectedValues.includes(value)) {
      onChange(selectedValues.filter(v => v !== value));
    } else {
      onChange([...selectedValues, value]);
    }
  };

  return (
    <div style={{ marginBottom: 'var(--space-md)' }}>
      {label && (
        <div style={{ marginBottom: 'var(--space-sm)' }}>
          <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{label}</span>
          {description && (
            <div style={{ fontSize: '12px', color: 'var(--text-muted)', marginTop: '2px' }}>
              {description}
            </div>
          )}
        </div>
      )}
      
      {options.map((option) => (
        <FilterCheckbox
          key={option.value}
          label={option.label}
          checked={selectedValues.includes(option.value)}
          onChange={() => handleChange(option.value)}
          description={option.description}
        />
      ))}
    </div>
  );
}
