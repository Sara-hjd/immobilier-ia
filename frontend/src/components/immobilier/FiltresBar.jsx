import { RiSearchLine, RiMapPinLine, RiMapPin2Line, RiHome2Line, RiExchangeLine, RiStarLine, RiCloseLine } from 'react-icons/ri';
import VoiceSearchButton from '../ui/VoiceSearchButton';

const TYPES_BIEN = ['appartement', 'maison', 'studio', 'villa', 'terrain', 'bureau', 'local'];
const TYPES_TX   = [{ value: '', label: 'Tout' }, { value: 'vente', label: 'Vente' }, { value: 'location', label: 'Location' }];

const inputStyle = {
  width: '100%',
  padding: '10px 12px 10px 36px',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  fontSize: '14px',
  color: 'var(--text-primary)',
  background: 'var(--bg-card)',
  outline: 'none',
  transition: 'var(--transition-fast)',
  fontFamily: "'DM Sans', sans-serif",
};

const selectStyle = {
  width: '100%',
  padding: '10px 12px',
  border: '1px solid var(--border)',
  borderRadius: 'var(--radius-sm)',
  fontSize: '14px',
  color: 'var(--text-secondary)',
  background: 'var(--bg-card)',
  outline: 'none',
  cursor: 'pointer',
  fontFamily: "'DM Sans', sans-serif",
  appearance: 'none',
};

function IconInput({ icon: Icon, placeholder, value, onChange, name, showVoiceSearch, onVoiceTranscript }) {
  return (
    <div style={{ position: 'relative' }}>
      <Icon style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '16px', pointerEvents: 'none' }} />
      <input
        name={name}
        type="text"
        placeholder={placeholder}
        value={value ?? ''}
        onChange={onChange}
        style={{ ...inputStyle, paddingRight: showVoiceSearch ? '120px' : '12px' }}
      />
      {showVoiceSearch && (
        <div style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)' }}>
          <VoiceSearchButton
            size="sm"
            variant="ghost"
            showLanguageSelector={true}
            onTranscript={(text) => {
              onVoiceTranscript?.(text);
            }}
            onSearch={(text) => {
              onVoiceTranscript?.(text);
            }}
          />
        </div>
      )}
    </div>
  );
}

export default function FiltresBar({ filters = {}, onChange, villes = [], quartiers = [] }) {
  const set = (key, val) => onChange({ ...filters, [key]: val });

  const hasActiveFilters = filters.q || filters.ville || filters.quartier || filters.type_bien || filters.type_transaction || filters.bonnes_affaires || filters.prix_min || filters.prix_max;

  const reset = () => onChange({ q: '', ville: '', quartier: '', type_bien: '', type_transaction: '', bonnes_affaires: false, prix_min: '', prix_max: '' });

  const handleVoiceTranscript = (text) => {
    set('q', text);
  };

  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-md)', boxShadow: 'var(--shadow-sm)' }}>
      <div className="row g-2 align-items-center">

        {/* Search */}
        <div className="col-12 col-md-4">
          <IconInput
            icon={RiSearchLine}
            name="q"
            placeholder="Rechercher (titre, ville…)"
            value={filters.q}
            onChange={(e) => set('q', e.target.value)}
            showVoiceSearch={true}
            onVoiceTranscript={handleVoiceTranscript}
          />
        </div>

        {/* Ville */}
        <div className="col-6 col-md-2">
          <div style={{ position: 'relative' }}>
            <RiMapPinLine style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '15px', pointerEvents: 'none', zIndex: 1 }} />
            <select
              value={filters.ville ?? ''}
              onChange={(e) => onChange({ ...filters, ville: e.target.value, quartier: '' })}
              style={{ ...selectStyle, paddingLeft: '32px' }}
            >
              <option value="">Toutes les villes</option>
              {villes.map((v) => <option key={v} value={v}>{v}</option>)}
            </select>
          </div>
        </div>

        {/* Quartier — apparaît uniquement si une ville est sélectionnée et a des quartiers */}
        {filters.ville && quartiers.length > 0 && (
          <div className="col-6 col-md-2">
            <div style={{ position: 'relative' }}>
              <RiMapPin2Line style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--primary)', fontSize: '15px', pointerEvents: 'none', zIndex: 1 }} />
              <select
                value={filters.quartier ?? ''}
                onChange={(e) => set('quartier', e.target.value)}
                style={{ ...selectStyle, paddingLeft: '32px', borderColor: filters.quartier ? 'var(--primary)' : 'var(--border)', color: filters.quartier ? 'var(--primary)' : 'var(--text-secondary)', fontWeight: filters.quartier ? 600 : 400 }}
              >
                <option value="">Tous les quartiers</option>
                {quartiers.map((q) => <option key={q} value={q}>{q}</option>)}
              </select>
            </div>
          </div>
        )}

        {/* Type de bien */}
        <div className="col-6 col-md-2">
          <div style={{ position: 'relative' }}>
            <RiHome2Line style={{ position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)', color: 'var(--text-muted)', fontSize: '15px', pointerEvents: 'none', zIndex: 1 }} />
            <select
              value={filters.type_bien ?? ''}
              onChange={(e) => set('type_bien', e.target.value)}
              style={{ ...selectStyle, paddingLeft: '32px' }}
            >
              <option value="">Tous types</option>
              {TYPES_BIEN.map((t) => <option key={t} value={t} style={{ textTransform: 'capitalize' }}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>)}
            </select>
          </div>
        </div>

        {/* Transaction */}
        <div className="col-6 col-md-2">
          <div style={{ display: 'flex', gap: '4px' }}>
            {TYPES_TX.map(({ value, label }) => (
              <button
                key={value}
                onClick={() => set('type_transaction', value)}
                style={{
                  flex: 1, padding: '10px 4px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', fontSize: '13px', fontWeight: 600, cursor: 'pointer', transition: 'var(--transition-fast)',
                  background: (filters.type_transaction ?? '') === value ? 'var(--primary)' : 'var(--bg-card)',
                  color: (filters.type_transaction ?? '') === value ? '#fff' : 'var(--text-secondary)',
                }}
              >
                {label}
              </button>
            ))}
          </div>
        </div>

        {/* Prix min/max */}
        <div className="col-12 col-md-2">
          <div style={{ display: 'flex', flexDirection: 'column', gap: '4px' }}>
            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              <div style={{ position: 'relative', flex: 1 }}>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Prix min"
                  value={filters.prix_min ?? ''}
                  onChange={(e) => set('prix_min', e.target.value.replace(/[^0-9]/g, ''))}
                  style={{ ...inputStyle, padding: '10px 32px 10px 8px', fontSize: '13px' }}
                />
                <span style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600, pointerEvents: 'none' }}>DH</span>
              </div>
              <span style={{ color: 'var(--text-muted)', flexShrink: 0, fontSize: '12px' }}>—</span>
              <div style={{ position: 'relative', flex: 1 }}>
                <input
                  type="text"
                  inputMode="numeric"
                  placeholder="Prix max"
                  value={filters.prix_max ?? ''}
                  onChange={(e) => set('prix_max', e.target.value.replace(/[^0-9]/g, ''))}
                  style={{ ...inputStyle, padding: '10px 32px 10px 8px', fontSize: '13px' }}
                />
                <span style={{ position: 'absolute', right: '8px', top: '50%', transform: 'translateY(-50%)', fontSize: '11px', color: 'var(--text-muted)', fontWeight: 600, pointerEvents: 'none' }}>DH</span>
              </div>
            </div>
          </div>
        </div>
      </div>

      {/* Row 2: bonnes affaires + reset */}
      <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginTop: 'var(--space-sm)', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
        <button
          onClick={() => set('bonnes_affaires', !filters.bonnes_affaires)}
          style={{
            display: 'flex', alignItems: 'center', gap: '6px', padding: '8px 14px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', fontSize: '13px', fontWeight: 600, cursor: 'pointer', transition: 'var(--transition-fast)',
            background: filters.bonnes_affaires ? 'var(--success-light)' : 'var(--bg-card)',
            color: filters.bonnes_affaires ? 'var(--success)' : 'var(--text-secondary)',
            borderColor: filters.bonnes_affaires ? 'var(--success)' : 'var(--border)',
          }}
        >
          <RiStarLine />
          Bonnes affaires uniquement
        </button>

        {hasActiveFilters && (
          <button
            onClick={reset}
            style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '8px 12px', border: 'none', borderRadius: 'var(--radius-sm)', fontSize: '13px', fontWeight: 600, cursor: 'pointer', background: 'var(--danger-light)', color: 'var(--danger)', transition: 'var(--transition-fast)' }}
          >
            <RiCloseLine /> Réinitialiser
          </button>
        )}
      </div>
    </div>
  );
}
