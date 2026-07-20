import { calculateTotalAcquisitionCosts } from '../utils/legalFeesCalculations';

/**
 * Legal Fees API Service (Mock)
 * Simulates API calls for legal fees calculation
 * Ready for future integration with real backend
 */

const MOCK_DELAY = 500; // Simulate network delay

/**
 * Calculate legal fees for a property
 */
export const calculateLegalFees = async (params) => {
  // Simulate API delay
  await new Promise(resolve => setTimeout(resolve, MOCK_DELAY));
  
  try {
    const result = calculateTotalAcquisitionCosts(params);
    
    return {
      success: true,
      data: result,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Get legal fee rates and regulations
 */
export const getLegalFeeRates = async () => {
  await new Promise(resolve => setTimeout(resolve, MOCK_DELAY));
  
  return {
    success: true,
    data: {
      notaryFees: {
        description: 'Frais de notaire',
        scale: [
          { max: 100000, rate: 0.01 },
          { max: 500000, rate: 0.008 },
          { max: 1000000, rate: 0.006 },
          { max: 5000000, rate: 0.004 },
          { max: Infinity, rate: 0.002 },
        ],
        minimum: 1000,
      },
      registrationFees: {
        description: 'Taxe d\'enregistrement',
        rate: 0.04,
      },
      lawyerFees: {
        description: 'Honoraires d\'avocat',
        rates: {
          simple: 0.005,
          standard: 0.01,
          complex: 0.015,
        },
      },
      propertyTax: {
        description: 'Taxe d\'habitation',
        rentalValueRate: 0.05,
        taxRates: {
          appartement: 0.10,
          maison: 0.10,
          studio: 0.08,
          loft: 0.12,
          terrain: 0.15,
        },
      },
      administrativeFees: {
        description: 'Frais administratifs',
        fixedFees: {
          appartement: 2000,
          maison: 2500,
          studio: 1500,
          loft: 3000,
          terrain: 1000,
        },
      },
      urbanPlanningFees: {
        description: 'Frais d\'urbanisme',
        cityRates: {
          casablanca: 50,
          rabat: 40,
          marrakech: 45,
          tanger: 35,
          agadir: 30,
          fes: 35,
          oujda: 25,
          kenitra: 30,
          other: 25,
        },
      },
      mortgageRegistrationFees: {
        description: 'Frais d\'enregistrement d\'hypothèque',
        rate: 0.01,
      },
    },
  };
};

/**
 * Get legal fee breakdown for multiple properties
 */
export const getBulkLegalFees = async (properties) => {
  await new Promise(resolve => setTimeout(resolve, MOCK_DELAY * 2));
  
  try {
    const results = properties.map(property => {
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
    
    return {
      success: true,
      data: results,
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
};

/**
 * Get legal fee estimate for a property listing
 */
export const getLegalFeeEstimate = async (propertyData) => {
  await new Promise(resolve => setTimeout(resolve, MOCK_DELAY));
  
  try {
    const params = {
      propertyPrice: propertyData.price || propertyData.purchase_price,
      propertyType: propertyData.type || 'appartement',
      surface: propertyData.surface || 0,
      city: propertyData.city || 'casablanca',
      lawyerComplexity: 'standard',
      mortgageAmount: 0,
    };
    
    const result = calculateTotalAcquisitionCosts(params);
    
    return {
      success: true,
      data: {
        ...result,
        estimate: true,
      },
    };
  } catch (error) {
    return {
      success: false,
      error: error.message,
    };
  }
};

export default {
  calculateLegalFees,
  getLegalFeeRates,
  getBulkLegalFees,
  getLegalFeeEstimate,
};
