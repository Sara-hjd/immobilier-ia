import { useState, useEffect, useCallback } from 'react';
import { compareVilles, getVilles } from '../services/api';

/**
 * Custom hook for fetching city comparison data
 * Handles parallel API calls, loading states, and error management
 */
export default function useCityComparison(ville1, ville2) {
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState(null);
  const [villes, setVilles] = useState([]);

  // Fetch available cities
  useEffect(() => {
    getVilles()
      .then((res) => {
        if (res.data?.length) {
          setVilles(res.data);
        }
      })
      .catch((err) => {
        console.error('Error fetching cities:', err);
      });
  }, []);

  // Fetch comparison data when both cities are selected
  const fetchComparison = useCallback(async () => {
    if (!ville1 || !ville2 || ville1 === ville2) {
      setData(null);
      setError(null);
      return;
    }

    setLoading(true);
    setError(null);

    try {
      const res = await compareVilles(ville1, ville2);
      setData(res.data);
    } catch (err) {
      setError(err.response?.data?.detail || 'Impossible de charger les données de comparaison');
      console.error('Error fetching comparison data:', err);
    } finally {
      setLoading(false);
    }
  }, [ville1, ville2]);

  useEffect(() => {
    fetchComparison();
  }, [fetchComparison]);

  return {
    data,
    loading,
    error,
    villes,
    refetch: fetchComparison,
  };
}

/**
 * Calculate performance score for a city based on metrics
 */
export function calculatePerformanceScore(cityData) {
  if (!cityData) return 0;

  const {
    prix_moyen_m2,
    rentabilite_locative,
    croissance_marche,
    score_investissement,
  } = cityData;

  // Weighted score calculation
  const weights = {
    prix_moyen_m2: 0.25,
    rentabilite_locative: 0.35,
    croissance_marche: 0.25,
    score_investissement: 0.15,
  };

  // Normalize values to 0-100 scale
  const normalized = {
    prix_moyen_m2: Math.min(100, (prix_moyen_m2 / 20000) * 100), // Assuming max 20k DH/m²
    rentabilite_locative: Math.min(100, (rentabilite_locative / 10) * 100), // Assuming max 10%
    croissance_marche: Math.min(100, Math.max(0, (croissance_marche / 20) * 100 + 50)), // -20% to +20% mapped to 0-100
    score_investissement: score_investissement || 50, // IA score 0-10 mapped to 0-100
  };

  const score = 
    normalized.prix_moyen_m2 * weights.prix_moyen_m2 +
    normalized.rentabilite_locative * weights.rentabilite_locative +
    normalized.croissance_marche * weights.croissance_marche +
    normalized.score_investissement * weights.score_investissement;

  return Math.round(score);
}

/**
 * Get comparison delta between two cities
 */
export function getComparisonDelta(value1, value2, format = 'percentage') {
  if (value1 === null || value2 === null) return null;
  
  const delta = value2 - value1;
  
  if (format === 'percentage') {
    const percentage = value1 !== 0 ? (delta / value1) * 100 : 0;
    return {
      value: delta,
      percentage: percentage,
      isPositive: percentage > 0,
      isNeutral: percentage === 0,
    };
  }
  
  return {
    value: delta,
    isPositive: delta > 0,
    isNeutral: delta === 0,
  };
}
