import { createContext, useContext, useState, useCallback, useMemo } from 'react';

/**
 * Filter Context for managing advanced real estate filters
 * Provides global state management for all filter parameters
 */

const INITIAL_FILTERS = {
  // Basic filters
  q: '',
  ville: '',
  quartier: '',
  type_bien: '',
  type_transaction: '',
  bonnes_affaires: false,
  
  // Price range
  prix_min: '',
  prix_max: '',
  
  // Surface range
  surface_min: '',
  surface_max: '',
  
  // Rooms
  chambres_min: '',
  chambres_max: '',
  salles_de_bain_min: '',
  salles_de_bain_max: '',
  
  // Building characteristics
  annee_construction_min: '',
  annee_construction_max: '',
  etage: '',
  
  // Energy performance
  dpe: '',
  
  // Amenities (boolean)
  parking: false,
  terrasse: false,
  meuble: false,
  ascenseur: false,
  climatisation: false,
};

const FilterContext = createContext(null);

export function FilterProvider({ children }) {
  const [filters, setFilters] = useState(INITIAL_FILTERS);
  const [isFilterOpen, setIsFilterOpen] = useState(false);

  /**
   * Update a single filter value
   */
  const setFilter = useCallback((key, value) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  }, []);

  /**
   * Update multiple filters at once
   */
  const setFiltersBulk = useCallback((newFilters) => {
    setFilters(prev => ({ ...prev, ...newFilters }));
  }, []);

  /**
   * Reset all filters to initial state
   */
  const resetFilters = useCallback(() => {
    setFilters(INITIAL_FILTERS);
  }, []);

  /**
   * Check if any filter is active
   */
  const hasActiveFilters = useMemo(() => {
    return Object.entries(filters).some(([key, value]) => {
      if (key === 'bonnes_affaires' || key === 'parking' || key === 'terrasse' || 
          key === 'meuble' || key === 'ascenseur' || key === 'climatisation') {
        return value === true;
      }
      return value !== '' && value !== false;
    });
  }, [filters]);

  /**
   * Get count of active filters
   */
  const activeFiltersCount = useMemo(() => {
    return Object.entries(filters).filter(([key, value]) => {
      if (key === 'bonnes_affaires' || key === 'parking' || key === 'terrasse' || 
          key === 'meuble' || key === 'ascenseur' || key === 'climatisation') {
        return value === true;
      }
      return value !== '' && value !== false;
    }).length;
  }, [filters]);

  /**
   * Convert filters to API query parameters
   */
  const toQueryParams = useCallback(() => {
    const params = {};
    
    // Basic filters
    if (filters.q) params.q = filters.q;
    if (filters.ville) params.ville = filters.ville;
    if (filters.quartier) params.quartier = filters.quartier;
    if (filters.type_bien) params.type_bien = filters.type_bien;
    if (filters.type_transaction) params.type_transaction = filters.type_transaction;
    
    // Price
    if (filters.prix_min) params.prix_min = Number(filters.prix_min);
    if (filters.prix_max) params.prix_max = Number(filters.prix_max);
    
    // Surface
    if (filters.surface_min) params.surface_min = Number(filters.surface_min);
    if (filters.surface_max) params.surface_max = Number(filters.surface_max);
    
    // Rooms
    if (filters.chambres_min) params.chambres_min = Number(filters.chambres_min);
    if (filters.chambres_max) params.chambres_max = Number(filters.chambres_max);
    if (filters.salles_de_bain_min) params.salles_de_bain_min = Number(filters.salles_de_bain_min);
    if (filters.salles_de_bain_max) params.salles_de_bain_max = Number(filters.salles_de_bain_max);
    
    // Building characteristics
    if (filters.annee_construction_min) params.annee_construction_min = Number(filters.annee_construction_min);
    if (filters.annee_construction_max) params.annee_construction_max = Number(filters.annee_construction_max);
    if (filters.etage) params.etage = filters.etage;
    
    // Energy
    if (filters.dpe) params.dpe = filters.dpe;
    
    // Amenities
    if (filters.parking) params.parking = true;
    if (filters.terrasse) params.terrasse = true;
    if (filters.meuble) params.meuble = true;
    if (filters.ascenseur) params.ascenseur = true;
    if (filters.climatisation) params.climatisation = true;
    
    return params;
  }, [filters]);

  /**
   * Load filters from URL query params
   */
  const loadFromURL = useCallback((searchParams) => {
    const newFilters = {};
    
    for (const [key, value] of searchParams.entries()) {
      if (key in INITIAL_FILTERS) {
        // Convert numeric strings to numbers
        if (['prix_min', 'prix_max', 'surface_min', 'surface_max', 
             'chambres_min', 'chambres_max', 'salles_de_bain_min', 'salles_de_bain_max',
             'annee_construction_min', 'annee_construction_max', 'etage'].includes(key)) {
          newFilters[key] = Number(value);
        } 
        // Convert boolean strings
        else if (['bonnes_affaires', 'parking', 'terrasse', 'meuble', 'ascenseur', 'climatisation'].includes(key)) {
          newFilters[key] = value === 'true';
        } 
        else {
          newFilters[key] = value;
        }
      }
    }
    
    if (Object.keys(newFilters).length > 0) {
      setFiltersBulk(newFilters);
    }
  }, [setFiltersBulk]);

  /**
   * Get active filter labels for badges
   */
  const getActiveFilterLabels = useCallback(() => {
    const labels = [];
    
    if (filters.ville) labels.push({ key: 'ville', label: `Ville: ${filters.ville}` });
    if (filters.type_bien) labels.push({ key: 'type_bien', label: `Type: ${filters.type_bien}` });
    if (filters.type_transaction) labels.push({ key: 'type_transaction', label: filters.type_transaction });
    if (filters.prix_min || filters.prix_max) {
      const priceRange = [filters.prix_min, filters.prix_max].filter(Boolean).join(' - ');
      labels.push({ key: 'prix', label: `Prix: ${priceRange} DH` });
    }
    if (filters.surface_min || filters.surface_max) {
      const surfaceRange = [filters.surface_min, filters.surface_max].filter(Boolean).join(' - ');
      labels.push({ key: 'surface', label: `Surface: ${surfaceRange} m²` });
    }
    if (filters.chambres_min) labels.push({ key: 'chambres', label: `≥ ${filters.chambres_min} chambres` });
    if (filters.dpe) labels.push({ key: 'dpe', label: `DPE: ${filters.dpe}` });
    if (filters.parking) labels.push({ key: 'parking', label: 'Parking' });
    if (filters.terrasse) labels.push({ key: 'terrasse', label: 'Terrasse' });
    if (filters.meuble) labels.push({ key: 'meuble', label: 'Meublé' });
    if (filters.ascenseur) labels.push({ key: 'ascenseur', label: 'Ascenseur' });
    if (filters.climatisation) labels.push({ key: 'climatisation', label: 'Climatisation' });
    
    return labels;
  }, [filters]);

  const value = {
    filters,
    setFilter,
    setFiltersBulk,
    resetFilters,
    hasActiveFilters,
    activeFiltersCount,
    toQueryParams,
    loadFromURL,
    getActiveFilterLabels,
    isFilterOpen,
    setIsFilterOpen,
  };

  return <FilterContext.Provider value={value}>{children}</FilterContext.Provider>;
}

export function useFilters() {
  const context = useContext(FilterContext);
  if (!context) {
    throw new Error('useFilters must be used within a FilterProvider');
  }
  return context;
}
