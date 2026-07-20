import api from './api';

/**
 * Portfolio API Service
 * Handles all portfolio-related API calls
 */

/**
 * Get user's portfolio properties
 */
export const getPortfolio = () =>
  api.get('/portfolio/properties');

/**
 * Get portfolio summary
 */
export const getPortfolioSummary = () =>
  api.get('/portfolio/summary');

/**
 * Add a property to portfolio
 */
export const addProperty = (propertyData) =>
  api.post('/portfolio/properties', propertyData);

/**
 * Update a property
 */
export const updateProperty = (id, propertyData) =>
  api.patch(`/portfolio/properties/${id}`, propertyData);

/**
 * Remove a property
 */
export const removeProperty = (id) =>
  api.delete(`/portfolio/properties/${id}`);

/**
 * Get property performance metrics
 */
export const getPropertyPerformance = (id) =>
  api.get(`/portfolio/properties/${id}/performance`);

/**
 * Get all properties performance
 */
export const getPropertiesPerformance = () =>
  api.get('/portfolio/properties/performance');

/**
 * Get monthly cashflow data
 */
export const getMonthlyCashflow = (months = 12) =>
  api.get('/portfolio/cashflow', { params: { months } });

/**
 * Link a bien from database to portfolio
 */
export const linkBienToPortfolio = (bienId, portfolioData) =>
  api.post(`/portfolio/link-bien/${bienId}`, portfolioData);

/**
 * Get financial history
 */
export const getFinancialHistory = (propertyId) =>
  api.get(`/portfolio/properties/${propertyId}/history`);

/**
 * Add financial history entry
 */
export const addFinancialHistory = (propertyId, historyData) =>
  api.post(`/portfolio/properties/${propertyId}/history`, historyData);

/**
 * Get portfolio alerts
 */
export const getPortfolioAlerts = () =>
  api.get('/portfolio/alerts');

/**
 * Mark alert as read
 */
export const markAlertAsRead = (alertId) =>
  api.patch(`/portfolio/alerts/${alertId}`, { read: true });

export default {
  getPortfolio,
  getPortfolioSummary,
  addProperty,
  updateProperty,
  removeProperty,
  getPropertyPerformance,
  getPropertiesPerformance,
  getMonthlyCashflow,
  linkBienToPortfolio,
  getFinancialHistory,
  addFinancialHistory,
  getPortfolioAlerts,
  markAlertAsRead,
};
