/**
 * Legal Fees Calculation Utilities
 * Moroccan real estate legal fees calculation based on current regulations
 */

/**
 * Calculate notary fees based on property price
 * Moroccan notary fees scale (progressive)
 */
export function calculateNotaryFees(propertyPrice) {
  if (propertyPrice <= 0) return 0;
  
  // Progressive scale for notary fees in Morocco
  let fees = 0;
  
  if (propertyPrice <= 100000) {
    fees = propertyPrice * 0.01; // 1%
  } else if (propertyPrice <= 500000) {
    fees = 1000 + (propertyPrice - 100000) * 0.008; // 0.8% on amount > 100k
  } else if (propertyPrice <= 1000000) {
    fees = 4200 + (propertyPrice - 500000) * 0.006; // 0.6% on amount > 500k
  } else if (propertyPrice <= 5000000) {
    fees = 7200 + (propertyPrice - 1000000) * 0.004; // 0.4% on amount > 1M
  } else {
    fees = 23200 + (propertyPrice - 5000000) * 0.002; // 0.2% on amount > 5M
  }
  
  // Minimum fee
  return Math.max(fees, 1000);
}

/**
 * Calculate registration fees (taxe d'enregistrement)
 * Typically 4% of property price in Morocco
 */
export function calculateRegistrationFees(propertyPrice) {
  if (propertyPrice <= 0) return 0;
  return propertyPrice * 0.04; // 4%
}

/**
 * Calculate property tax (taxe d'habitation)
 * Annual tax based on rental value
 */
export function calculatePropertyTax(propertyPrice, propertyType = 'appartement') {
  if (propertyPrice <= 0) return 0;
  
  // Estimated annual rental value (typically 5-6% of property value)
  const annualRentalValue = propertyPrice * 0.05;
  
  // Tax rates based on property type
  const taxRates = {
    appartement: 0.10, // 10% of rental value
    maison: 0.10,
    studio: 0.08,
    loft: 0.12,
    terrain: 0.15,
  };
  
  return annualRentalValue * (taxRates[propertyType] || 0.10);
}

/**
 * Calculate lawyer fees (honoraires avocat)
 * Typically 1-2% of property price
 */
export function calculateLawyerFees(propertyPrice, complexity = 'standard') {
  if (propertyPrice <= 0) return 0;
  
  const complexityRates = {
    simple: 0.005, // 0.5%
    standard: 0.01, // 1%
    complex: 0.015, // 1.5%
  };
  
  return propertyPrice * (complexityRates[complexity] || 0.01);
}

/**
 * Calculate administrative fees (frais administratifs)
 * Fixed fees for various administrative procedures
 */
export function calculateAdministrativeFees(propertyType = 'appartement') {
  const fees = {
    appartement: 2000,
    maison: 2500,
    studio: 1500,
    loft: 3000,
    terrain: 1000,
  };
  
  return fees[propertyType] || 2000;
}

/**
 * Calculate urban planning fees (frais d'urbanisme)
 * Based on property surface
 */
export function calculateUrbanPlanningFees(surface, city = 'casablanca') {
  if (surface <= 0) return 0;
  
  // Different rates per city
  const cityRates = {
    casablanca: 50, // DH per m²
    rabat: 40,
    marrakech: 45,
    tanger: 35,
    agadir: 30,
    fes: 35,
    oujda: 25,
    kenitra: 30,
    other: 25,
  };
  
  const rate = cityRates[city.toLowerCase()] || cityRates.other;
  return surface * rate;
}

/**
 * Calculate mortgage registration fees (if applicable)
 * 1% of mortgage amount
 */
export function calculateMortgageRegistrationFees(mortgageAmount) {
  if (!mortgageAmount || mortgageAmount <= 0) return 0;
  return mortgageAmount * 0.01; // 1%
}

/**
 * Calculate total acquisition costs
 */
export function calculateTotalAcquisitionCosts(params) {
  const {
    propertyPrice,
    propertyType = 'appartement',
    surface = 0,
    city = 'casablanca',
    lawyerComplexity = 'standard',
    mortgageAmount = 0,
  } = params;
  
  const notaryFees = calculateNotaryFees(propertyPrice);
  const registrationFees = calculateRegistrationFees(propertyPrice);
  const lawyerFees = calculateLawyerFees(propertyPrice, lawyerComplexity);
  const administrativeFees = calculateAdministrativeFees(propertyType);
  const urbanPlanningFees = calculateUrbanPlanningFees(surface, city);
  const mortgageRegistrationFees = calculateMortgageRegistrationFees(mortgageAmount);
  
  const totalLegalFees = notaryFees + registrationFees + lawyerFees + 
                          administrativeFees + urbanPlanningFees + mortgageRegistrationFees;
  
  return {
    propertyPrice,
    notaryFees,
    registrationFees,
    lawyerFees,
    administrativeFees,
    urbanPlanningFees,
    mortgageRegistrationFees,
    totalLegalFees,
    totalAcquisitionCost: propertyPrice + totalLegalFees,
    breakdown: {
      notaryFeesPercentage: (notaryFees / propertyPrice) * 100,
      registrationFeesPercentage: (registrationFees / propertyPrice) * 100,
      lawyerFeesPercentage: (lawyerFees / propertyPrice) * 100,
      totalLegalFeesPercentage: (totalLegalFees / propertyPrice) * 100,
    },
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
 * Get fee description for tooltips
 */
export function getFeeDescription(feeType) {
  const descriptions = {
    notaryFees: 'Frais de notaire : Honoraires pour la rédaction et l\'authentification de l\'acte de vente. Tarif progressif selon le prix du bien.',
    registrationFees: 'Taxe d\'enregistrement : 4% du prix du bien. Taxe obligatoire payée lors du transfert de propriété.',
    lawyerFees: 'Honoraires d\'avocat : Conseils juridiques et vérification des documents. Tarif selon la complexité de la transaction.',
    administrativeFees: 'Frais administratifs : Coûts fixes pour les démarches administratives (cadastre, urbanisme, etc.).',
    urbanPlanningFees: 'Frais d\'urbanisme : Taxes liées à la conformité du bien aux règles d\'urbanisme de la ville.',
    mortgageRegistrationFees: 'Frais d\'enregistrement d\'hypothèque : 1% du montant du prêt si financement par crédit.',
  };
  
  return descriptions[feeType] || '';
}
