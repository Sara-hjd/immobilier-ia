import { useState, useEffect } from 'react';
import { RiCloseLine, RiHome4Line, RiMapPinLine, RiMoneyDollarCircleLine, RiCalculatorLine } from 'react-icons/ri';
import { calculateTotalAcquisitionCosts, formatCurrency } from '../../utils/legalFeesCalculations';

/**
 * AddPropertyModal Component
 * Modal for adding/editing portfolio properties
 */
export default function AddPropertyModal({ isOpen, onClose, onSave, property = null }) {
  const [formData, setFormData] = useState(
    property || {
      title: '',
      address: '',
      city: '',
      type: 'appartement',
      surface: '',
      purchase_date: '',
      purchase_price: '',
      notary_fees: '',
      renovation_costs: '',
      monthly_rent: '',
      monthly_charges: '',
      property_tax: '',
      insurance: '',
      maintenance: '',
      estimated_rentability: '',
      estimated_roi: '',
      current_value: '',
    }
  );
  const [legalFees, setLegalFees] = useState(null);

  // Auto-calculate legal fees when relevant fields change
  useEffect(() => {
    if (formData.purchase_price && formData.type && formData.city) {
      const params = {
        propertyPrice: parseFloat(formData.purchase_price) || 0,
        propertyType: formData.type,
        surface: parseFloat(formData.surface) || 0,
        city: formData.city,
        lawyerComplexity: 'standard',
        mortgageAmount: 0,
      };
      
      const result = calculateTotalAcquisitionCosts(params);
      setLegalFees(result);
    } else {
      setLegalFees(null);
    }
  }, [formData.purchase_price, formData.type, formData.surface, formData.city]);

  const handleChange = (e) => {
    setFormData({ ...formData, [e.target.name]: e.target.value });
  };

  const handleSubmit = (e) => {
    e.preventDefault();
    
    const propertyData = {
      ...formData,
      surface: parseFloat(formData.surface) || 0,
      purchase_price: parseFloat(formData.purchase_price) || 0,
      notary_fees: parseFloat(formData.notary_fees) || 0,
      renovation_costs: parseFloat(formData.renovation_costs) || 0,
      monthly_rent: parseFloat(formData.monthly_rent) || 0,
      monthly_charges: parseFloat(formData.monthly_charges) || 0,
      property_tax: parseFloat(formData.property_tax) || 0,
      insurance: parseFloat(formData.insurance) || 0,
      maintenance: parseFloat(formData.maintenance) || 0,
      estimated_rentability: parseFloat(formData.estimated_rentability) || 0,
      estimated_roi: parseFloat(formData.estimated_roi) || 0,
      current_value: parseFloat(formData.current_value) || parseFloat(formData.purchase_price) || 0,
    };

    onSave(propertyData);
    onClose();
  };

  if (!isOpen) return null;

  return (
    <>
      {/* Backdrop */}
      <div
        onClick={onClose}
        style={{
          position: 'fixed',
          inset: 0,
          background: 'rgba(0, 0, 0, 0.5)',
          zIndex: 1000,
        }}
      />

      {/* Modal */}
      <div style={{
        position: 'fixed',
        top: '50%',
        left: '50%',
        transform: 'translate(-50%, -50%)',
        width: '90%',
        maxWidth: '600px',
        maxHeight: '90vh',
        background: 'var(--bg-card)',
        borderRadius: 'var(--radius-lg)',
        border: '1px solid var(--border)',
        boxShadow: 'var(--shadow-xl)',
        zIndex: 1001,
        overflow: 'auto',
      }}>
        {/* Header */}
        <div style={{
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          padding: 'var(--space-lg)',
          borderBottom: '1px solid var(--border)',
        }}>
          <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: '20px', fontWeight: 700, color: 'var(--text-primary)', margin: 0 }}>
            {property ? 'Modifier le bien' : 'Ajouter un bien'}
          </h2>
          <button
            onClick={onClose}
            style={{
              width: '32px',
              height: '32px',
              borderRadius: '50%',
              border: 'none',
              background: 'var(--bg-main)',
              color: 'var(--text-muted)',
              cursor: 'pointer',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              fontSize: '18px',
            }}
          >
            <RiCloseLine />
          </button>
        </div>

        {/* Form */}
        <form onSubmit={handleSubmit} style={{ padding: 'var(--space-lg)' }}>
          {/* Basic Info */}
          <div style={{ marginBottom: 'var(--space-lg)' }}>
            <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', margin: 0 }}>
              Informations générales
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Titre *
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleChange}
                  required
                  placeholder="Appartement centre-ville"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Type *
                </label>
                <select
                  name="type"
                  value={formData.type}
                  onChange={handleChange}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                >
                  <option value="appartement">Appartement</option>
                  <option value="maison">Maison</option>
                  <option value="studio">Studio</option>
                  <option value="loft">Loft</option>
                  <option value="terrain">Terrain</option>
                </select>
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Adresse *
                </label>
                <input
                  type="text"
                  name="address"
                  value={formData.address}
                  onChange={handleChange}
                  required
                  placeholder="123 Rue Example"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Ville *
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  required
                  placeholder="Casablanca"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Surface (m²) *
                </label>
                <input
                  type="number"
                  name="surface"
                  value={formData.surface}
                  onChange={handleChange}
                  required
                  placeholder="80"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Purchase Info */}
          <div style={{ marginBottom: 'var(--space-lg)' }}>
            <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', margin: 0 }}>
              Achat
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Date d'achat *
                </label>
                <input
                  type="date"
                  name="purchase_date"
                  value={formData.purchase_date}
                  onChange={handleChange}
                  required
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Prix d'achat (DH) *
                </label>
                <input
                  type="number"
                  name="purchase_price"
                  value={formData.purchase_price}
                  onChange={handleChange}
                  required
                  placeholder="500000"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Frais notaire (DH)
                </label>
                <input
                  type="number"
                  name="notary_fees"
                  value={formData.notary_fees}
                  onChange={handleChange}
                  placeholder="25000"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Coûts rénovation (DH)
                </label>
                <input
                  type="number"
                  name="renovation_costs"
                  value={formData.renovation_costs}
                  onChange={handleChange}
                  placeholder="15000"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div style={{ gridColumn: '1 / -1' }}>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Valeur actuelle (DH)
                </label>
                <input
                  type="number"
                  name="current_value"
                  value={formData.current_value}
                  onChange={handleChange}
                  placeholder="550000"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Legal Fees Summary */}
          {legalFees && (
            <div style={{ marginBottom: 'var(--space-lg)' }}>
              <h3 style={{ fontFamily: '"Sora", sans-serif', fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', margin: 0 }}>
                Frais juridiques (calculés automatiquement)
              </h3>
              <div style={{
                padding: 'var(--space-md)',
                background: 'var(--primary-light)',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--primary-light)',
              }}>
                <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Frais de notaire</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatCurrency(legalFees.notaryFees)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Taxe d\'enregistrement</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatCurrency(legalFees.registrationFees)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Honoraires avocat</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatCurrency(legalFees.lawyerFees)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Frais administratifs</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatCurrency(legalFees.administrativeFees)}
                    </div>
                  </div>
                  <div>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Frais d\'urbanisme</div>
                    <div style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>
                      {formatCurrency(legalFees.urbanPlanningFees)}
                    </div>
                  </div>
                  <div style={{ gridColumn: '1 / -1', paddingTop: 'var(--space-sm)', borderTop: '1px solid var(--border-light)' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Total frais juridiques</div>
                    <div style={{ fontSize: '16px', fontWeight: 700, color: 'var(--primary)' }}>
                      {formatCurrency(legalFees.totalLegalFees)}
                    </div>
                  </div>
                  <div style={{ gridColumn: '1 / -1' }}>
                    <div style={{ fontSize: '11px', color: 'var(--text-muted)', marginBottom: '2px' }}>Coût total acquisition</div>
                    <div style={{ fontSize: '18px', fontWeight: 800, color: 'var(--text-primary)' }}>
                      {formatCurrency(legalFees.totalAcquisitionCost)}
                    </div>
                  </div>
                </div>
              </div>
            </div>
          )}

          {/* Rental Income */}
          <div style={{ marginBottom: 'var(--space-lg)' }}>
            <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', margin: 0 }}>
              Revenus locatifs
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Loyer mensuel (DH) *
                </label>
                <input
                  type="number"
                  name="monthly_rent"
                  value={formData.monthly_rent}
                  onChange={handleChange}
                  required
                  placeholder="5000"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Charges mensuelles (DH)
                </label>
                <input
                  type="number"
                  name="monthly_charges"
                  value={formData.monthly_charges}
                  onChange={handleChange}
                  placeholder="500"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Expenses */}
          <div style={{ marginBottom: 'var(--space-lg)' }}>
            <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', margin: 0 }}>
              Charges annuelles
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr 1fr', gap: 'var(--space-md)' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Taxe foncière (DH/an)
                </label>
                <input
                  type="number"
                  name="property_tax"
                  value={formData.property_tax}
                  onChange={handleChange}
                  placeholder="1000"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Assurance (DH/an)
                </label>
                <input
                  type="number"
                  name="insurance"
                  value={formData.insurance}
                  onChange={handleChange}
                  placeholder="500"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Entretien (DH/an)
                </label>
                <input
                  type="number"
                  name="maintenance"
                  value={formData.maintenance}
                  onChange={handleChange}
                  placeholder="2000"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
            </div>
          </div>

          {/* IA Estimates (Optional) */}
          <div style={{ marginBottom: 'var(--space-lg)' }}>
            <h3 style={{ fontFamily: "'Sora', sans-serif", fontSize: '14px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: 'var(--space-md)', margin: 0 }}>
              Estimations IA (optionnel)
            </h3>
            <div style={{ display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 'var(--space-md)' }}>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  Rentabilité estimée (%)
                </label>
                <input
                  type="number"
                  name="estimated_rentability"
                  value={formData.estimated_rentability}
                  onChange={handleChange}
                  placeholder="6.5"
                  step="0.1"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
              <div>
                <label style={{ display: 'block', fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginBottom: '8px' }}>
                  ROI estimé (%)
                </label>
                <input
                  type="number"
                  name="estimated_roi"
                  value={formData.estimated_roi}
                  onChange={handleChange}
                  placeholder="8.0"
                  step="0.1"
                  style={{
                    width: '100%',
                    padding: '10px 12px',
                    borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)',
                    background: 'var(--bg-main)',
                    color: 'var(--text-primary)',
                    fontSize: '14px',
                  }}
                />
              </div>
            </div>
          </div>

          {/* Actions */}
          <div style={{ display: 'flex', gap: 'var(--space-md)', justifyContent: 'flex-end', paddingTop: 'var(--space-lg)', borderTop: '1px solid var(--border)' }}>
            <button
              type="button"
              onClick={onClose}
              style={{
                padding: '10px 24px',
                borderRadius: 'var(--radius-sm)',
                border: '1px solid var(--border)',
                background: 'var(--bg-main)',
                color: 'var(--text-primary)',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'var(--transition)',
              }}
            >
              Annuler
            </button>
            <button
              type="submit"
              style={{
                padding: '10px 24px',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                background: 'var(--gradient-primary)',
                color: '#fff',
                fontSize: '14px',
                fontWeight: 700,
                cursor: 'pointer',
                transition: 'var(--transition)',
              }}
            >
              {property ? 'Modifier' : 'Ajouter'}
            </button>
          </div>
        </form>
      </div>
    </>
  );
}
