/**
 * Portfolio Data Types
 * Type definitions for investor portfolio tracking
 */

// Property interface structure
export const PropertyShape = {
  id: 'string',
  bien_id: 'string?',
  title: 'string',
  address: 'string',
  city: 'string',
  type: 'appartement|maison|studio|loft|terrain',
  surface: 'number',
  purchase_date: 'string',
  purchase_price: 'number',
  notary_fees: 'number',
  renovation_costs: 'number',
  total_investment: 'number',
  monthly_rent: 'number',
  annual_rent: 'number',
  monthly_charges: 'number',
  annual_charges: 'number',
  property_tax: 'number',
  insurance: 'number',
  maintenance: 'number',
  estimated_rentability: 'number',
  real_rentability: 'number',
  estimated_roi: 'number',
  real_roi: 'number',
  cashflow_monthly: 'number',
  cashflow_annual: 'number',
  current_value: 'number',
  appreciation: 'number',
  appreciation_percent: 'number',
  created_at: 'string',
  updated_at: 'string',
  status: 'active|sold|rented|vacant',
};

// PortfolioSummary interface structure
export const PortfolioSummaryShape = {
  total_properties: 'number',
  total_investment: 'number',
  total_current_value: 'number',
  total_appreciation: 'number',
  total_appreciation_percent: 'number',
  annual_rental_income: 'number',
  annual_expenses: 'number',
  annual_cashflow: 'number',
  average_rentability_estimated: 'number',
  average_rentability_real: 'number',
  rentability_delta: 'number',
  average_roi_estimated: 'number',
  average_roi_real: 'number',
  roi_delta: 'number',
  monthly_cashflow: 'number',
};

// MonthlyCashflow interface structure
export const MonthlyCashflowShape = {
  month: 'string',
  income: 'number',
  expenses: 'number',
  cashflow: 'number',
  cumulative: 'number',
};

// PropertyPerformance interface structure
export const PropertyPerformanceShape = {
  property_id: 'string',
  property_title: 'string',
  estimated_rentability: 'number',
  real_rentability: 'number',
  rentabilityDelta: 'number',
  estimated_roi: 'number',
  real_roi: 'number',
  roiDelta: 'number',
  performance_rating: 'excellent|good|average|poor',
};

// PropertyFormData interface structure
export const PropertyFormDataShape = {
  title: 'string',
  address: 'string',
  city: 'string',
  type: 'appartement|maison|studio|loft|terrain',
  surface: 'number',
  purchase_date: 'string',
  purchase_price: 'number',
  notary_fees: 'number?',
  renovation_costs: 'number?',
  monthly_rent: 'number',
  monthly_charges: 'number?',
  property_tax: 'number?',
  insurance: 'number?',
  maintenance: 'number?',
  estimated_rentability: 'number?',
  estimated_roi: 'number?',
  current_value: 'number?',
  bien_id: 'string?',
};

// FinancialHistory interface structure
export const FinancialHistoryShape = {
  date: 'string',
  property_id: 'string',
  type: 'rent|expense|purchase|sale|renovation',
  amount: 'number',
  description: 'string',
};

// PortfolioAlert interface structure
export const PortfolioAlertShape = {
  id: 'string',
  type: 'performance_drop|vacancy|expense_spike|rent_increase',
  severity: 'low|medium|high',
  message: 'string',
  property_id: 'string?',
  created_at: 'string',
  read: 'boolean',
};
