import { useState, useEffect, useCallback } from 'react';
import { usePortfolio } from '../context/PortfolioContext';
import portfolioService from '../services/portfolioService';
import { generateMonthlyCashflow } from '../utils/portfolioCalculations';

/**
 * Custom hook for portfolio data fetching and management
 * Combines local state management with optional API sync
 */
export default function usePortfolioData(syncWithAPI = false) {
  const { properties, summary, loading, error, addProperty, updateProperty, removeProperty, clearPortfolio } = usePortfolio();
  const [syncLoading, setSyncLoading] = useState(false);
  const [syncError, setSyncError] = useState(null);

  // Fetch portfolio from API if syncWithAPI is enabled
  useEffect(() => {
    if (syncWithAPI) {
      fetchPortfolio();
    }
  }, [syncWithAPI]);

  const fetchPortfolio = useCallback(async () => {
    setSyncLoading(true);
    setSyncError(null);

    try {
      const response = await portfolioService.getPortfolio();
      // Update local state with API data
      // This would need to be integrated with the context
    } catch (err) {
      setSyncError(err.response?.data?.detail || 'Erreur lors du chargement du portefeuille');
      console.error('Error fetching portfolio:', err);
    } finally {
      setSyncLoading(false);
    }
  }, [syncWithAPI]);

  const syncAddProperty = useCallback(async (propertyData) => {
    setSyncLoading(true);
    setSyncError(null);

    try {
      if (syncWithAPI) {
        await portfolioService.addProperty(propertyData);
      }
      // Add to local state
      const newProperty = addProperty(propertyData);
      return { success: true, property: newProperty };
    } catch (err) {
      setSyncError(err.response?.data?.detail || 'Erreur lors de l\'ajout du bien');
      return { success: false, error: err.response?.data?.detail };
    } finally {
      setSyncLoading(false);
    }
  }, [syncWithAPI, addProperty]);

  const syncUpdateProperty = useCallback(async (id, updates) => {
    setSyncLoading(true);
    setSyncError(null);

    try {
      if (syncWithAPI) {
        await portfolioService.updateProperty(id, updates);
      }
      // Update local state
      updateProperty(id, updates);
      return { success: true };
    } catch (err) {
      setSyncError(err.response?.data?.detail || 'Erreur lors de la mise à jour');
      return { success: false, error: err.response?.data?.detail };
    } finally {
      setSyncLoading(false);
    }
  }, [syncWithAPI, updateProperty]);

  const syncRemoveProperty = useCallback(async (id) => {
    setSyncLoading(true);
    setSyncError(null);

    try {
      if (syncWithAPI) {
        await portfolioService.removeProperty(id);
      }
      // Remove from local state
      removeProperty(id);
      return { success: true };
    } catch (err) {
      setSyncError(err.response?.data?.detail || 'Erreur lors de la suppression');
      return { success: false, error: err.response?.data?.detail };
    } finally {
      setSyncLoading(false);
    }
  }, [syncWithAPI, removeProperty]);

  const getCashflowData = useCallback((months = 12) => {
    return generateMonthlyCashflow(properties, months);
  }, [properties]);

  return {
    properties,
    summary,
    loading: loading || syncLoading,
    error: error || syncError,
    addProperty: syncAddProperty,
    updateProperty: syncUpdateProperty,
    removeProperty: syncRemoveProperty,
    clearPortfolio,
    fetchPortfolio,
    getCashflowData,
  };
}
