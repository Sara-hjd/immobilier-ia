import { RiArrowRightLine, RiExchangeLine } from 'react-icons/ri';

/**
 * CitySelector Component
 * Dual city selector for comparison
 */
export default function CitySelector({ ville1, ville2, villes, onVille1Change, onVille2Change, onSwap }) {
  return (
    <div style={{
      display: 'flex',
      alignItems: 'center',
      gap: 'var(--space-md)',
      padding: 'var(--space-lg)',
      background: 'var(--bg-card)',
      borderRadius: 'var(--radius)',
      border: '1px solid var(--border)',
      boxShadow: 'var(--shadow-sm)',
      flexWrap: 'wrap',
    }}>
      {/* City 1 Selector */}
      <div style={{ flex: 1, minWidth: '200px' }}>
        <label style={{
          display: 'block',
          fontSize: '13px',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          marginBottom: 'var(--space-sm)',
        }}>
          Ville 1
        </label>
        <select
          value={ville1}
          onChange={(e) => onVille1Change(e.target.value)}
          style={{
            width: '100%',
            padding: '12px 16px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border)',
            background: 'var(--bg-main)',
            color: 'var(--text-primary)',
            fontSize: '15px',
            fontWeight: 500,
            cursor: 'pointer',
            outline: 'none',
            transition: 'var(--transition-fast)',
            fontFamily: '"DM Sans", sans-serif',
          }}
        >
          <option value="">Sélectionner une ville</option>
          {villes.map((ville) => (
            <option key={ville} value={ville}>
              {ville}
            </option>
          ))}
        </select>
      </div>

      {/* Swap Button */}
      <button
        onClick={onSwap}
        disabled={!ville1 || !ville2}
        style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          width: '48px',
          height: '48px',
          borderRadius: '50%',
          border: '1px solid var(--border)',
          background: 'var(--bg-main)',
          color: ville1 && ville2 ? 'var(--primary)' : 'var(--text-muted)',
          cursor: ville1 && ville2 ? 'pointer' : 'not-allowed',
          transition: 'var(--transition-fast)',
          fontSize: '20px',
          flexShrink: 0,
        }}
        onMouseEnter={(e) => {
          if (ville1 && ville2) {
            e.currentTarget.style.background = 'var(--primary-light)';
            e.currentTarget.style.borderColor = 'var(--primary)';
          }
        }}
        onMouseLeave={(e) => {
          e.currentTarget.style.background = 'var(--bg-main)';
          e.currentTarget.style.borderColor = 'var(--border)';
        }}
      >
        <RiExchangeLine />
      </button>

      {/* City 2 Selector */}
      <div style={{ flex: 1, minWidth: '200px' }}>
        <label style={{
          display: 'block',
          fontSize: '13px',
          fontWeight: 600,
          color: 'var(--text-secondary)',
          marginBottom: 'var(--space-sm)',
        }}>
          Ville 2
        </label>
        <select
          value={ville2}
          onChange={(e) => onVille2Change(e.target.value)}
          style={{
            width: '100%',
            padding: '12px 16px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border)',
            background: 'var(--bg-main)',
            color: 'var(--text-primary)',
            fontSize: '15px',
            fontWeight: 500,
            cursor: 'pointer',
            outline: 'none',
            transition: 'var(--transition-fast)',
            fontFamily: '"DM Sans", sans-serif',
          }}
        >
          <option value="">Sélectionner une ville</option>
          {villes.map((ville) => (
            <option key={ville} value={ville}>
              {ville}
            </option>
          ))}
        </select>
      </div>
    </div>
  );
}
