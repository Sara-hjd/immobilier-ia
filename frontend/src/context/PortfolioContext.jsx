import { createContext, useContext, useState, useCallback, useEffect } from 'react';
import { calculatePortfolioSummary, calculatePropertyPerformance, calculateTotalInvestment, calculateAnnualCashflow, calculateMonthlyCashflow, calculateRealRentability, calculateRealROI, calculateAppreciation, calculateAppreciationPercent } from '../utils/portfolioCalculations';
import { calculateTotalAcquisitionCosts } from '../utils/legalFeesCalculations';

const PortfolioContext = createContext(null);

export function PortfolioProvider({ children }) {
  const [properties, setProperties] = useState([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [summary, setSummary] = useState(null);

  // Load portfolio from localStorage on mount
  useEffect(() => {
    const savedProperties = localStorage.getItem('portfolio_properties');
    if (savedProperties) {
      try {
        const parsed = JSON.parse(savedProperties);
        setProperties(parsed);
        setSummary(calculatePortfolioSummary(parsed));
      } catch (err) {
        console.error('Error loading portfolio:', err);
      }
    }
  }, []);

  // Save to localStorage whenever properties change
  useEffect(() => {
    if (properties.length > 0) {
      localStorage.setItem('portfolio_properties', JSON.stringify(properties));
    }
    setSummary(calculatePortfolioSummary(properties));
  }, [properties]);

  /**
   * Add a new property to portfolio
   */
  const addProperty = useCallback((propertyData) => {
    // Calculate legal fees automatically
    const legalFeesParams = {
      propertyPrice: propertyData.purchase_price,
      propertyType: propertyData.type,
      surface: propertyData.surface,
      city: propertyData.city,
      lawyerComplexity: 'standard',
      mortgageAmount: propertyData.mortgage_amount || 0,
    };
    
    const legalFeesResult = calculateTotalAcquisitionCosts(legalFeesParams);

    const newProperty = {
      id: crypto.randomUUID(),
      ...propertyData,
      legal_fees: legalFeesResult.totalLegalFees,
      legal_fees_breakdown: legalFeesResult,
      total_investment: propertyData.purchase_price + legalFeesResult.totalLegalFees + (propertyData.renovation_costs || 0),
      annual_rent: propertyData.monthly_rent * 12,
      annual_charges: (propertyData.monthly_charges || 0) * 12,
      real_rentability: 0, // Will be calculated
      real_roi: 0, // Will be calculated
      cashflow_monthly: propertyData.monthly_rent - (propertyData.monthly_charges || 0),
      cashflow_annual: 0, // Will be calculated
      appreciation: 0, // Will be calculated
      appreciation_percent: 0, // Will be calculated
      created_at: new Date().toISOString(),
      updated_at: new Date().toISOString(),
      status: 'active',
    };

    // Calculate derived metrics
    newProperty.real_rentability = calculateRealRentability(newProperty);
    newProperty.real_roi = calculateRealROI(newProperty);
    newProperty.cashflow_annual = calculateAnnualCashflow(newProperty);
    newProperty.appreciation = calculateAppreciation(newProperty);
    newProperty.appreciation_percent = calculateAppreciationPercent(newProperty);

    setProperties((prev) => [...prev, newProperty]);
    return newProperty;
  }, []);

  /**
   * Update an existing property
   */
  const updateProperty = useCallback((id, updates) => {
    setProperties((prev) =>
      prev.map((prop) => {
        if (prop.id === id) {
          const updated = {
            ...prop,
            ...updates,
            updated_at: new Date().toISOString(),
          };

          // Recalculate derived metrics if financial fields changed
          if (updates.monthly_rent !== undefined || updates.monthly_charges !== undefined || updates.purchase_price !== undefined) {
            updated.total_investment = calculateTotalInvestment(updated);
            updated.annual_rent = updated.monthly_rent * 12;
            updated.annual_charges = (updated.monthly_charges || 0) * 12;
            updated.real_rentability = calculateRealRentability(updated);
            updated.real_roi = calculateRealROI(updated);
            updated.cashflow_monthly = calculateMonthlyCashflow(updated);
            updated.cashflow_annual = calculateAnnualCashflow(updated);
          }

          if (updates.current_value !== undefined) {
            updated.appreciation = calculateAppreciation(updated);
            updated.appreciation_percent = calculateAppreciationPercent(updated);
            updated.real_roi = calculateRealROI(updated);
          }

          return updated;
        }
        return prop;
      })
    );
  }, []);

  /**
   * Remove a property from portfolio
   */
  const removeProperty = useCallback((id) => {
    setProperties((prev) => prev.filter((prop) => prop.id !== id));
  }, []);

  /**
   * Get property by ID
   */
  const getProperty = useCallback((id) => {
    return properties.find((prop) => prop.id === id);
  }, [properties]);

  /**
   * Get all property performances
   */
  const getPropertyPerformances = useCallback(() => {
    return properties.map((prop) => calculatePropertyPerformance(prop));
  }, [properties]);

  /**
   * Clear all properties
   */
  const clearPortfolio = useCallback(() => {
    setProperties([]);
    localStorage.removeItem('portfolio_properties');
  }, []);

  const value = {
    properties,
    loading,
    error,
    summary,
    addProperty,
    updateProperty,
    removeProperty,
    getProperty,
    getPropertyPerformances,
    clearPortfolio,
  };

  return <PortfolioContext.Provider value={value}>{children}</PortfolioContext.Provider>;
}

/**
 * Custom hook to use portfolio context
 */
export function usePortfolio() {
  const context = useContext(PortfolioContext);
  if (!context) {
    throw new Error('usePortfolio must be used within a PortfolioProvider');
  }
  return context;
}
