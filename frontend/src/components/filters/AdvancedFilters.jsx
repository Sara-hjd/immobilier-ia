import { RiMoneyDollarCircleLine, RiExpandDiagonalLine, RiHome4Line, RiBuildingLine, RiLeafLine, RiCarLine, RiSunLine, RiArmchairLine, RiTempColdLine, RiCloseLine, RiFilter3Line } from 'react-icons/ri';
import FilterAccordion from './FilterAccordion';
import FilterSlider from './FilterSlider';
import FilterCheckbox from './FilterCheckbox';
import { useFilters } from '../../context/FilterContext';

/**
 * Advanced Filters Sidebar Component
 * Premium professional filtering interface for real estate listings
 */
export default function AdvancedFilters({ onClose }) {
  const { filters, setFilter, resetFilters, activeFiltersCount } = useFilters();

  const DPE_OPTIONS = [
    { value: 'A', label: 'A - Très performant' },
    { value: 'B', label: 'B - Performant' },
    { value: 'C', label: 'C - Moyen' },
    { value: 'D', label: 'D - Médiocre' },
    { value: 'E', label: 'E - Faible' },
    { value: 'F', label: 'F - Très faible' },
    { value: 'G', label: 'G - Passable' },
  ];

  const ETAGE_OPTIONS = [
    { value: 'RDC', label: 'RDC' },
    { value: '1', label: '1er étage' },
    { value: '2', label: '2ème étage' },
    { value: '3', label: '3ème étage' },
    { value: '4', label: '4ème étage' },
    { value: '5', label: '5ème étage' },
    { value: '6+', label: '6ème étage et plus' },
  ];

  const handlePriceChange = ({ min, max }) => {
    setFilter('prix_min', min);
    setFilter('prix_max', max);
  };

  const handleSurfaceChange = ({ min, max }) => {
    setFilter('surface_min', min);
    setFilter('surface_max', max);
  };

  const handleChambresChange = ({ min, max }) => {
    setFilter('chambres_min', min);
    setFilter('chambres_max', max);
  };

  const handleAnneeChange = ({ min, max }) => {
    setFilter('annee_construction_min', min);
    setFilter('annee_construction_max', max);
  };

  return (
    <div style={{
      position: 'fixed',
      top: 0,
      right: 0,
      bottom: 0,
      width: '380px',
      maxWidth: '90vw',
      background: 'var(--bg-card)',
      borderLeft: '1px solid var(--border)',
      boxShadow: '-4px 0 24px rgba(0,0,0,0.1)',
      zIndex: 1050,
      display: 'flex',
      flexDirection: 'column',
      animation: 'slideInRight 0.3s ease',
    }}>
      {/* Header */}
      <div style={{
        padding: 'var(--space-lg)',
        borderBottom: '1px solid var(--border)',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
        background: 'var(--bg-main)',
      }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
          <RiFilter3Line style={{ color: 'var(--primary)', fontSize: '20px' }} />
          <div>
            <h2 style={{ 
              fontFamily: "'Sora', sans-serif", 
              fontSize: '18px', 
              fontWeight: 700, 
              color: 'var(--text-primary)',
              margin: 0,
            }}>
              Filtres avancés
            </h2>
            {activeFiltersCount > 0 && (
              <span style={{ fontSize: '12px', color: 'var(--primary)', fontWeight: 600 }}>
                {activeFiltersCount} filtre{activeFiltersCount > 1 ? 's' : ''} actif{activeFiltersCount > 1 ? 's' : ''}
              </span>
            )}
          </div>
        </div>
        <button
          onClick={onClose}
          style={{
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            width: '36px',
            height: '36px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border)',
            background: 'var(--bg-card)',
            color: 'var(--text-secondary)',
            cursor: 'pointer',
            transition: 'var(--transition-fast)',
          }}
          onMouseEnter={(e) => {
            e.currentTarget.style.background = 'var(--danger-light)';
            e.currentTarget.style.borderColor = 'var(--danger)';
            e.currentTarget.style.color = 'var(--danger)';
          }}
          onMouseLeave={(e) => {
            e.currentTarget.style.background = 'var(--bg-card)';
            e.currentTarget.style.borderColor = 'var(--border)';
            e.currentTarget.style.color = 'var(--text-secondary)';
          }}
        >
          <RiCloseLine style={{ fontSize: '18px' }} />
        </button>
      </div>

      {/* Filters Content */}
      <div style={{ 
        flex: 1, 
        overflowY: 'auto',
        padding: 'var(--space-md)',
      }}>
        {/* Price */}
        <FilterAccordion 
          title="Prix" 
          icon={RiMoneyDollarCircleLine}
          defaultOpen={true}
          badge={filters.prix_min || filters.prix_max ? '1' : null}
        >
          <FilterSlider
            label="Budget (DH)"
            min={0}
            max={10000000}
            valueMin={filters.prix_min}
            valueMax={filters.prix_max}
            onChange={handlePriceChange}
            step={100000}
          />
        </FilterAccordion>

        {/* Surface */}
        <FilterAccordion 
          title="Surface" 
          icon={RiExpandDiagonalLine}
          badge={filters.surface_min || filters.surface_max ? '1' : null}
        >
          <FilterSlider
            label="Surface habitable (m²)"
            min={0}
            max={500}
            valueMin={filters.surface_min}
            valueMax={filters.surface_max}
            onChange={handleSurfaceChange}
            step={5}
          />
        </FilterAccordion>

        {/* Rooms */}
        <FilterAccordion 
          title="Pièces" 
          icon={RiHome4Line}
          badge={filters.chambres_min || filters.chambres_max ? '1' : null}
        >
          <FilterSlider
            label="Chambres"
            min={0}
            max={10}
            valueMin={filters.chambres_min}
            valueMax={filters.chambres_max}
            onChange={handleChambresChange}
            step={1}
          />
          <FilterSlider
            label="Salles de bain"
            min={0}
            max={5}
            valueMin={filters.salles_de_bain_min}
            valueMax={filters.salles_de_bain_max}
            onChange={({ min, max }) => {
              setFilter('salles_de_bain_min', min);
              setFilter('salles_de_bain_max', max);
            }}
            step={1}
          />
        </FilterAccordion>

        {/* Building Characteristics */}
        <FilterAccordion 
          title="Caractéristiques du bien" 
          icon={RiBuildingLine}
          badge={
            (filters.annee_construction_min || filters.annee_construction_max || filters.etage) ? '1' : null
          }
        >
          <FilterSlider
            label="Année de construction"
            min={1950}
            max={2026}
            valueMin={filters.annee_construction_min}
            valueMax={filters.annee_construction_max}
            onChange={handleAnneeChange}
            step={1}
          />
          
          <div style={{ marginBottom: 'var(--space-md)' }}>
            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 'var(--space-sm)' }}>
              Étage
            </span>
            <div style={{ display: 'flex', flexWrap: 'wrap', gap: '8px' }}>
              {ETAGE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setFilter('etage', filters.etage === option.value ? '' : option.value)}
                  style={{
                    padding: '8px 14px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: filters.etage === option.value ? 'var(--primary)' : 'var(--bg-card)',
                    color: filters.etage === option.value ? '#fff' : 'var(--text-secondary)',
                    fontSize: '13px',
                    fontWeight: 500,
                    cursor: 'pointer',
                    transition: 'var(--transition-fast)',
                  }}
                >
                  {option.label}
                </button>
              ))}
            </div>
          </div>
        </FilterAccordion>

        {/* Energy Performance */}
        <FilterAccordion 
          title="Performance énergétique" 
          icon={RiLeafLine}
          badge={filters.dpe ? '1' : null}
        >
          <div style={{ marginBottom: 'var(--space-md)' }}>
            <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)', display: 'block', marginBottom: 'var(--space-sm)' }}>
              Classe DPE
            </span>
            <div style={{ display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: '8px' }}>
              {DPE_OPTIONS.map((option) => (
                <button
                  key={option.value}
                  onClick={() => setFilter('dpe', filters.dpe === option.value ? '' : option.value)}
                  style={{
                    padding: '10px',
                    borderRadius: 'var(--radius-sm)',
                    border: filters.dpe === option.value ? '2px solid var(--primary)' : '1px solid var(--border)',
                    background: getDPEColor(option.value),
                    color: '#fff',
                    fontSize: '14px',
                    fontWeight: 700,
                    cursor: 'pointer',
                    transition: 'var(--transition-fast)',
                    textAlign: 'center',
                  }}
                >
                  {option.value}
                </button>
              ))}
            </div>
          </div>
        </FilterAccordion>

        {/* Amenities */}
        <FilterAccordion 
          title="Équipements" 
          icon={RiSunLine}
          badge={
            (filters.parking || filters.terrasse || filters.meuble || filters.ascenseur || filters.climatisation) 
              ? '1' 
              : null
          }
        >
          <FilterCheckbox
            label="Parking"
            checked={filters.parking}
            onChange={(checked) => setFilter('parking', checked)}
            description="Place de parking privative"
          />
          <FilterCheckbox
            label="Terrasse"
            checked={filters.terrasse}
            onChange={(checked) => setFilter('terrasse', checked)}
            description="Terrasse ou balcon"
          />
          <FilterCheckbox
            label="Meublé"
            checked={filters.meuble}
            onChange={(checked) => setFilter('meuble', checked)}
            description="Logement meublé"
          />
          <FilterCheckbox
            label="Ascenseur"
            checked={filters.ascenseur}
            onChange={(checked) => setFilter('ascenseur', checked)}
            description="Ascenseur dans l'immeuble"
          />
          <FilterCheckbox
            label="Climatisation"
            checked={filters.climatisation}
            onChange={(checked) => setFilter('climatisation', checked)}
            description="Climatisation réversible"
          />
        </FilterAccordion>
      </div>

      {/* Footer */}
      <div style={{
        padding: 'var(--space-lg)',
        borderTop: '1px solid var(--border)',
        background: 'var(--bg-main)',
        display: 'flex',
        gap: 'var(--space-sm)',
      }}>
        <button
          onClick={resetFilters}
          disabled={!activeFiltersCount}
          style={{
            flex: 1,
            padding: '12px 20px',
            borderRadius: 'var(--radius-sm)',
            border: '1px solid var(--border)',
            background: 'var(--bg-card)',
            color: 'var(--text-secondary)',
            fontSize: '14px',
            fontWeight: 600,
            cursor: activeFiltersCount ? 'pointer' : 'not-allowed',
            transition: 'var(--transition-fast)',
            opacity: activeFiltersCount ? 1 : 0.5,
          }}
        >
          Réinitialiser
        </button>
        <button
          onClick={onClose}
          style={{
            flex: 1,
            padding: '12px 20px',
            borderRadius: 'var(--radius-sm)',
            border: 'none',
            background: 'var(--gradient-primary)',
            color: '#fff',
            fontSize: '14px',
            fontWeight: 700,
            cursor: 'pointer',
            transition: 'var(--transition)',
            boxShadow: 'var(--shadow-md)',
          }}
        >
          Appliquer ({activeFiltersCount})
        </button>
      </div>

      <style>{`
        @keyframes slideInRight {
          from {
            transform: translateX(100%);
            opacity: 0;
          }
          to {
            transform: translateX(0);
            opacity: 1;
          }
        }
      `}</style>
    </div>
  );
}

/**
 * Get background color for DPE rating
 */
function getDPEColor(rating) {
  const colors = {
    'A': '#00a651',
    'B': '#50b848',
    'C': '#b8ca43',
    'D': '#fff200',
    'E': '#f8b400',
    'F': '#e64a19',
    'G': '#ff0000',
  };
  return colors[rating] || '#ccc';
}
