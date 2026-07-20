import { calculateTotalAcquisitionCosts } from './legalFeesCalculations';

/**
 * Financial Calculation Utilities
 * Optimized functions for portfolio financial metrics
 */

/**
 * Calculate total investment for a property
 * Including legal fees (notary, registration, taxes, etc.)
 */
export function calculateTotalInvestment(property) {
  // If legal fees are already calculated, use them
  if (property.legal_fees) {
    return property.purchase_price + property.legal_fees + (property.renovation_costs || 0);
  }
  
  // Otherwise, calculate legal fees automatically
  const legalFeesParams = {
    propertyPrice: property.purchase_price,
    propertyType: property.type || 'appartement',
    surface: property.surface || 0,
    city: property.city || 'casablanca',
    lawyerComplexity: 'standard',
    mortgageAmount: property.mortgage_amount || 0,
  };
  
  const legalFeesResult = calculateTotalAcquisitionCosts(legalFeesParams);
  
  return property.purchase_price + legalFeesResult.totalLegalFees + (property.renovation_costs || 0);
}

/**
 * Calculate annual rental income
 */
export function calculateAnnualRent(property) {
  return property.monthly_rent * 12;
}

/**
 * Calculate annual expenses
 */
export function calculateAnnualExpenses(property) {
  return (
    (property.monthly_charges || 0) * 12 +
    (property.property_tax || 0) +
    (property.insurance || 0) +
    (property.maintenance || 0)
  );
}

/**
 * Calculate monthly cashflow
 */
export function calculateMonthlyCashflow(property) {
  return property.monthly_rent - (property.monthly_charges || 0);
}

/**
 * Calculate annual cashflow
 */
export function calculateAnnualCashflow(property) {
  return calculateMonthlyCashflow(property) * 12 -
    (property.property_tax || 0) -
    (property.insurance || 0) -
    (property.maintenance || 0);
}

/**
 * Calculate real rentability (% annual)
 */
export function calculateRealRentability(property) {
  const investment = calculateTotalInvestment(property);
  const annualCashflow = calculateAnnualCashflow(property);
  
  if (investment === 0) return 0;
  
  return (annualCashflow / investment) * 100;
}

/**
 * Calculate appreciation (value increase)
 */
export function calculateAppreciation(property) {
  return (property.current_value || property.purchase_price) - property.purchase_price;
}

/**
 * Calculate appreciation percentage
 */
export function calculateAppreciationPercent(property) {
  if (property.purchase_price === 0) return 0;
  
  const appreciation = calculateAppreciation(property);
  return (appreciation / property.purchase_price) * 100;
}

/**
 * Calculate real ROI (including appreciation)
 */
export function calculateRealROI(property) {
  const investment = calculateTotalInvestment(property);
  const annualCashflow = calculateAnnualCashflow(property);
  const appreciation = calculateAppreciation(property);
  
  if (investment === 0) return 0;
  
  // ROI = (Cashflow + Appreciation) / Investment * 100
  // For annual ROI, we need to divide appreciation by years held
  const purchaseDate = new Date(property.purchase_date);
  const currentDate = new Date();
  const yearsHeld = Math.max(1, (currentDate.getTime() - purchaseDate.getTime()) / (1000 * 60 * 60 * 24 * 365));
  
  return ((annualCashflow + (appreciation / yearsHeld)) / investment) * 100;
}

/**
 * Calculate portfolio summary from properties
 */
export function calculatePortfolioSummary(properties) {
  if (properties.length === 0) {
    return {
      total_properties: 0,
      total_investment: 0,
      total_current_value: 0,
      total_appreciation: 0,
      total_appreciation_percent: 0,
      annual_rental_income: 0,
      annual_expenses: 0,
      annual_cashflow: 0,
      average_rentability_estimated: 0,
      average_rentability_real: 0,
      rentability_delta: 0,
      average_roi_estimated: 0,
      average_roi_real: 0,
      roi_delta: 0,
      monthly_cashflow: 0,
    };
  }

  const totalInvestment = properties.reduce((sum, p) => sum + calculateTotalInvestment(p), 0);
  const totalCurrentValue = properties.reduce((sum, p) => sum + (p.current_value || p.purchase_price), 0);
  const totalAppreciation = properties.reduce((sum, p) => sum + calculateAppreciation(p), 0);
  const annualRentalIncome = properties.reduce((sum, p) => sum + calculateAnnualRent(p), 0);
  const annualExpenses = properties.reduce((sum, p) => sum + calculateAnnualExpenses(p), 0);
  const monthlyCashflow = properties.reduce((sum, p) => sum + calculateMonthlyCashflow(p), 0);

  const avgEstimatedRentability = properties.reduce((sum, p) => sum + (p.estimated_rentability || 0), 0) / properties.length;
  const avgRealRentability = properties.reduce((sum, p) => sum + calculateRealRentability(p), 0) / properties.length;
  const avgEstimatedROI = properties.reduce((sum, p) => sum + (p.estimated_roi || 0), 0) / properties.length;
  const avgRealROI = properties.reduce((sum, p) => sum + calculateRealROI(p), 0) / properties.length;

  return {
    total_properties: properties.length,
    total_investment: totalInvestment,
    total_current_value: totalCurrentValue,
    total_appreciation: totalAppreciation,
    total_appreciation_percent: totalInvestment > 0 ? (totalAppreciation / totalInvestment) * 100 : 0,
    annual_rental_income: annualRentalIncome,
    annual_expenses: annualExpenses,
    annual_cashflow: annualRentalIncome - annualExpenses,
    average_rentability_estimated: avgEstimatedRentability,
    average_rentability_real: avgRealRentability,
    rentability_delta: avgRealRentability - avgEstimatedRentability,
    average_roi_estimated: avgEstimatedROI,
    average_roi_real: avgRealROI,
    roi_delta: avgRealROI - avgEstimatedROI,
    monthly_cashflow: monthlyCashflow,
  };
}

/**
 * Generate monthly cashflow data for charts
 */
export function generateMonthlyCashflow(properties, months = 12) {
  const data = [];
  const today = new Date();
  
  for (let i = months - 1; i >= 0; i--) {
    const date = new Date(today.getFullYear(), today.getMonth() - i, 1);
    const monthKey = date.toLocaleDateString('fr-FR', { month: 'short', year: '2-digit' });
    
    const income = properties.reduce((sum, p) => {
      // Check if property was owned during this month
      const purchaseDate = new Date(p.purchase_date);
      if (purchaseDate > date) return sum;
      return sum + p.monthly_rent;
    }, 0);
    
    const expenses = properties.reduce((sum, p) => {
      const purchaseDate = new Date(p.purchase_date);
      if (purchaseDate > date) return sum;
      return sum + (p.monthly_charges || 0);
    }, 0);
    
    const cashflow = income - expenses;
    const cumulative = data.length > 0 ? data[data.length - 1].cumulative + cashflow : cashflow;
    
    data.push({
      month: monthKey,
      income,
      expenses,
      cashflow,
      cumulative,
    });
  }
  
  return data;
}

/**
 * Calculate property performance metrics
 */
export function calculatePropertyPerformance(property) {
  const realRentability = calculateRealRentability(property);
  const realROI = calculateRealROI(property);
  const rentabilityDelta = realRentability - (property.estimated_rentability || 0);
  const roiDelta = realROI - (property.estimated_roi || 0);
  
  // Determine performance rating based on delta
  let performanceRating = 'average';
  
  if (rentabilityDelta > 2) {
    performanceRating = 'excellent';
  } else if (rentabilityDelta > 0) {
    performanceRating = 'good';
  } else if (rentabilityDelta > -2) {
    performanceRating = 'average';
  } else {
    performanceRating = 'poor';
  }
  
  return {
    property_id: property.id,
    property_title: property.title,
    estimated_rentability: property.estimated_rentability || 0,
    real_rentability: realRentability,
    rentabilityDelta: rentabilityDelta,
    estimated_roi: property.estimated_roi || 0,
    real_roi: realROI,
    roiDelta: roiDelta,
    performance_rating: performanceRating,
  };
}

/**
 * Format currency for display
 */
export function formatCurrency(amount, currency = 'DH') {
  return new Intl.NumberFormat('fr-MA', {
    style: 'currency',
    currency: 'MAD',
    minimumFractionDigits: 0,
    maximumFractionDigits: 0,
  }).format(amount).replace('MAD', currency);
}

/**
 * Format percentage for display
 */
export function formatPercentage(value, decimals = 2) {
  return `${value.toFixed(decimals)}%`;
}

/**
 * Get performance color based on value
 */
export function getPerformanceColor(value, type = 'delta') {
  if (type === 'delta') {
    if (value > 0) return 'var(--success)';
    if (value < 0) return 'var(--danger)';
    return 'var(--warning)';
  }
  
  // For absolute values
  if (value >= 8) return 'var(--success)';
  if (value >= 5) return 'var(--accent)';
  if (value >= 3) return 'var(--warning)';
  return 'var(--danger)';
}

/**
 * Get performance rating color
 */
export function getPerformanceRatingColor(rating) {
  const colors = {
    excellent: 'var(--success)',
    good: 'var(--accent)',
    average: 'var(--warning)',
    poor: 'var(--danger)',
  };
  return colors[rating];
}
