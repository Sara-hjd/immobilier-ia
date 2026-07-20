import { useState, useEffect, useCallback } from 'react';
import legalFeesService from '../services/legalFeesService';
import { calculateTotalAcquisitionCosts } from '../utils/legalFeesCalculations';

/**
 * Custom hook for legal fees calculation and management
 * Supports both API calls and direct calculations
 */
export default function useLegalFees(useAPI = false) {
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [legalFeesData, setLegalFeesData] = useState(null);
  const [rates, setRates] = useState(null);

  /**
   * Calculate legal fees for a property
   */
  const calculateFees = useCallback(async (params) => {
    setLoading(true);
    setError(null);

    try {
      let result;
      
      if (useAPI) {
        const response = await legalFeesService.calculateLegalFees(params);
        if (response.success) {
          result = response.data;
        } else {
          throw new Error(response.error);
        }
      } else {
        // Direct calculation without API
        result = calculateTotalAcquisitionCosts(params);
      }

      setLegalFeesData(result);
      return { success: true, data: result };
    } catch (err) {
      setError(err.message || 'Erreur lors du calcul des frais juridiques');
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, [useAPI]);

  /**
   * Get legal fee rates and regulations
   */
  const fetchRates = useCallback(async () => {
    setLoading(true);
    setError(null);

    try {
      const response = await legalFeesService.getLegalFeeRates();
      if (response.success) {
        setRates(response.data);
      } else {
        throw new Error(response.error);
      }
    } catch (err) {
      setError(err.message || 'Erreur lors du chargement des taux');
    } finally {
      setLoading(false);
    }
  }, []);

  /**
   * Calculate fees for multiple properties (bulk)
   */
  const calculateBulkFees = useCallback(async (properties) => {
    setLoading(true);
    setError(null);

    try {
      let result;
      
      if (useAPI) {
        const response = await legalFeesService.getBulkLegalFees(properties);
        if (response.success) {
          result = response.data;
        } else {
          throw new Error(response.error);
        }
      } else {
        // Direct calculation without API
        result = properties.map(property => {
          const params = {
            propertyPrice: property.purchase_price,
            propertyType: property.type,
            surface: property.surface,
            city: property.city,
            lawyerComplexity: 'standard',
            mortgageAmount: property.mortgageAmount || 0,
          };
          
          return {
            propertyId: property.id,
            ...calculateTotalAcquisitionCosts(params),
          };
        });
      }

      return { success: true, data: result };
    } catch (err) {
      setError(err.message || 'Erreur lors du calcul des frais juridiques');
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, [useAPI]);

  /**
   * Get legal fee estimate for a property listing
   */
  const getEstimate = useCallback(async (propertyData) => {
    setLoading(true);
    setError(null);

    try {
      let result;
      
      if (useAPI) {
        const response = await legalFeesService.getLegalFeeEstimate(propertyData);
        if (response.success) {
          result = response.data;
        } else {
          throw new Error(response.error);
        }
      } else {
        // Direct calculation without API
        const params = {
          propertyPrice: propertyData.price || propertyData.purchase_price,
          propertyType: propertyData.type || 'appartement',
          surface: propertyData.surface || 0,
          city: propertyData.city || 'casablanca',
          lawyerComplexity: 'standard',
          mortgageAmount: 0,
        };
        
        result = {
          ...calculateTotalAcquisitionCosts(params),
          estimate: true,
        };
      }

      return { success: true, data: result };
    } catch (err) {
      setError(err.message || 'Erreur lors du calcul de l\'estimation');
      return { success: false, error: err.message };
    } finally {
      setLoading(false);
    }
  }, [useAPI]);

  // Load rates on mount
  useEffect(() => {
    if (useAPI) {
      fetchRates();
    }
  }, [useAPI, fetchRates]);

  return {
    loading,
    error,
    legalFeesData,
    rates,
    calculateFees,
    fetchRates,
    calculateBulkFees,
    getEstimate,
  };
}
