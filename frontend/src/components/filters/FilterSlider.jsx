import { useState } from 'react';
import { RiCloseLine } from 'react-icons/ri';

/**
 * Dual-handle slider component for range filtering
 * Supports min/max values with visual feedback
 */
export default function FilterSlider({ 
  label, 
  min, 
  max, 
  valueMin, 
  valueMax, 
  onChange, 
  unit = '', 
  step = 1 
}) {
  const [localMin, setLocalMin] = useState(valueMin || min);
  const [localMax, setLocalMax] = useState(valueMax || max);

  const handleMinChange = (e) => {
    const newValue = Number(e.target.value);
    if (newValue <= localMax) {
      setLocalMin(newValue);
      onChange({ min: newValue, max: localMax });
    }
  };

  const handleMaxChange = (e) => {
    const newValue = Number(e.target.value);
    if (newValue >= localMin) {
      setLocalMax(newValue);
      onChange({ min: localMin, max: newValue });
    }
  };

  const handleReset = () => {
    setLocalMin(min);
    setLocalMax(max);
    onChange({ min: '', max: '' });
  };

  const hasValue = localMin !== min || localMax !== max;

  return (
    <div style={{ marginBottom: 'var(--space-md)' }}>
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-sm)' }}>
        <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{label}</span>
        {hasValue && (
          <button
            onClick={handleReset}
            style={{ 
              display: 'flex', 
              alignItems: 'center', 
              gap: '4px', 
              padding: '4px 8px', 
              border: 'none', 
              background: 'transparent', 
              color: 'var(--danger)', 
              fontSize: '12px', 
              fontWeight: 600, 
              cursor: 'pointer',
              borderRadius: 'var(--radius-sm)',
            }}
          >
            <RiCloseLine style={{ fontSize: '14px' }} /> Reset
          </button>
        )}
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-sm)', alignItems: 'center' }}>
        <div style={{ flex: 1 }}>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={localMin}
            onChange={handleMinChange}
            style={{ 
              width: '100%', 
              cursor: 'pointer',
              accentColor: 'var(--primary)',
            }}
          />
        </div>
        <div style={{ flex: 1 }}>
          <input
            type="range"
            min={min}
            max={max}
            step={step}
            value={localMax}
            onChange={handleMaxChange}
            style={{ 
              width: '100%', 
              cursor: 'pointer',
              accentColor: 'var(--primary)',
            }}
          />
        </div>
      </div>

      <div style={{ display: 'flex', gap: 'var(--space-sm)', marginTop: 'var(--space-sm)' }}>
        <div style={{ flex: 1 }}>
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={localMin === min ? '' : localMin}
            onChange={(e) => handleMinChange({ target: { value: e.target.value || min } })}
            placeholder={`Min ${unit}`}
            style={{
              width: '100%',
              padding: '8px 12px',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              color: 'var(--text-primary)',
              background: 'var(--bg-card)',
              outline: 'none',
              transition: 'var(--transition-fast)',
            }}
          />
        </div>
        <span style={{ color: 'var(--text-muted)', alignSelf: 'center' }}>—</span>
        <div style={{ flex: 1 }}>
          <input
            type="number"
            min={min}
            max={max}
            step={step}
            value={localMax === max ? '' : localMax}
            onChange={(e) => handleMaxChange({ target: { value: e.target.value || max } })}
            placeholder={`Max ${unit}`}
            style={{
              width: '100%',
              padding: '8px 12px',
              border: '1px solid var(--border)',
              borderRadius: 'var(--radius-sm)',
              fontSize: '13px',
              color: 'var(--text-primary)',
              background: 'var(--bg-card)',
              outline: 'none',
              transition: 'var(--transition-fast)',
            }}
          />
        </div>
      </div>
    </div>
  );
}
