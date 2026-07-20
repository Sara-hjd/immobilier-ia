import { useState } from 'react';
import { RiAddLine, RiHome4Line, RiMoneyDollarCircleLine, RiArrowUpLine, RiPieChartLine } from 'react-icons/ri';
import { PortfolioProvider, usePortfolio } from '../context/PortfolioContext';
import KPICard from '../components/portfolio/KPICard';
import PropertyList from '../components/portfolio/PropertyList';
import AddPropertyModal from '../components/portfolio/AddPropertyModal';
import { CashflowChart, PropertyPerformanceChart, ROITrendChart } from '../components/portfolio/ProfitabilityChart';
import RealVsEstimated from '../components/portfolio/RealVsEstimated';
import LegalFeesCard from '../components/portfolio/LegalFeesCard';
import { formatCurrency } from '../utils/portfolioCalculations';

function PortfolioContent() {
  const { properties, summary, addProperty, updateProperty, removeProperty } = usePortfolio();
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingProperty, setEditingProperty] = useState(null);
  const [activeTab, setActiveTab] = useState('overview');

  const handleAddProperty = (propertyData) => {
    addProperty(propertyData);
    setIsModalOpen(false);
  };

  const handleEditProperty = (property) => {
    setEditingProperty(property);
    setIsModalOpen(true);
  };

  const handleUpdateProperty = (propertyData) => {
    updateProperty(editingProperty.id, propertyData);
    setIsModalOpen(false);
    setEditingProperty(null);
  };

  const handleDeleteProperty = (id) => {
    if (window.confirm('Êtes-vous sûr de vouloir supprimer ce bien ?')) {
      removeProperty(id);
    }
  };

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-main)', padding: 'var(--space-xl)' }}>
      {/* Header */}
      <div style={{ marginBottom: 'var(--space-2xl)' }}>
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-md)' }}>
          <div>
            <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: '32px', fontWeight: 800, color: 'var(--text-primary)', margin: 0 }}>
              Portefeuille Investisseur
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '15px', margin: '8px 0 0 0' }}>
              Suivez vos investissements immobiliers et comparez les performances réelles aux estimations IA
            </p>
          </div>
          <button
            onClick={() => {
              setEditingProperty(null);
              setIsModalOpen(true);
            }}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '12px 24px',
              borderRadius: 'var(--radius-sm)',
              border: 'none',
              background: 'var(--gradient-primary)',
              color: '#fff',
              fontSize: '14px',
              fontWeight: 700,
              cursor: 'pointer',
              transition: 'var(--transition)',
              boxShadow: 'var(--shadow-md)',
            }}
          >
            <RiAddLine style={{ fontSize: '18px' }} />
            Ajouter un bien
          </button>
        </div>

        {/* Tabs */}
        <div style={{ display: 'flex', gap: 'var(--space-sm)', borderBottom: '1px solid var(--border)' }}>
          {['overview', 'properties', 'performance', 'analytics'].map((tab) => (
            <button
              key={tab}
              onClick={() => setActiveTab(tab)}
              style={{
                padding: '12px 24px',
                borderRadius: 'var(--radius-sm)',
                border: 'none',
                background: activeTab === tab ? 'var(--bg-card)' : 'transparent',
                color: activeTab === tab ? 'var(--primary)' : 'var(--text-secondary)',
                fontSize: '14px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'var(--transition)',
                borderBottom: activeTab === tab ? '2px solid var(--primary)' : 'none',
              }}
            >
              {tab === 'overview' ? 'Vue d\'ensemble' : tab === 'properties' ? 'Biens' : tab === 'performance' ? 'Performance' : 'Analytics'}
            </button>
          ))}
        </div>
      </div>

      {/* Overview Tab */}
      {activeTab === 'overview' && (
        <>
          {/* KPI Cards */}
          <div className="row g-4" style={{ marginBottom: 'var(--space-xl)' }}>
            <div className="col-12 col-md-6 col-lg-3">
              <KPICard
                title="Valeur totale"
                value={summary?.total_current_value}
                delta={summary?.total_appreciation_percent}
                format="currency"
                icon={RiHome4Line}
                color="primary"
              />
            </div>
            <div className="col-12 col-md-6 col-lg-3">
              <KPICard
                title="Cashflow annuel"
                value={summary?.annual_cashflow}
                delta={null}
                format="currency"
                icon={RiMoneyDollarCircleLine}
                color="success"
              />
            </div>
            <div className="col-12 col-md-6 col-lg-3">
              <KPICard
                title="Rentabilité moyenne"
                value={summary?.average_rentability_real}
                delta={summary?.rentability_delta}
                format="percentage"
                icon={RiArrowUpLine}
                color="accent"
              />
            </div>
            <div className="col-12 col-md-6 col-lg-3">
              <KPICard
                title="ROI moyen"
                value={summary?.average_roi_real}
                delta={summary?.roi_delta}
                format="percentage"
                icon={RiPieChartLine}
                color="primary"
              />
            </div>
          </div>

          {/* Legal Fees Summary Card */}
          {properties.length > 0 && properties.find(p => p.legal_fees_breakdown) && (
            <div className="row g-4" style={{ marginBottom: 'var(--space-xl)' }}>
              <div className="col-12">
                <LegalFeesCard
                  legalFeesData={properties.find(p => p.legal_fees_breakdown)?.legal_fees_breakdown}
                  loading={false}
                  showBreakdown={true}
                />
              </div>
            </div>
          )}

          {/* Charts Row */}
          <div className="row g-4" style={{ marginBottom: 'var(--space-xl)' }}>
            <div className="col-12 col-lg-8">
              <div style={{
                background: 'var(--bg-card)',
                borderRadius: 'var(--radius)',
                border: '1px solid var(--border)',
                padding: 'var(--space-lg)',
                boxShadow: 'var(--shadow-sm)',
              }}>
                <h3 style={{ fontFamily: '"Sora", sans-serif', fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-lg)' }}>
                  Performance par bien
                </h3>
                <PropertyPerformanceChart properties={properties} />
              </div>
            </div>
            <div className="col-12 col-lg-4">
              <RealVsEstimated properties={properties} />
            </div>
          </div>

          {/* Quick Stats */}
          <div style={{
            background: 'var(--bg-card)',
            borderRadius: 'var(--radius)',
            border: '1px solid var(--border)',
            padding: 'var(--space-lg)',
            boxShadow: 'var(--shadow-sm)',
          }}>
            <h3 style={{ fontFamily: '"Sora", sans-serif', fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-lg)' }}>
              Résumé portefeuille
            </h3>
            <div className="row g-4">
              <div className="col-6 col-md-3">
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--primary)', fontFamily: '"Sora", sans-serif' }}>
                    {summary?.total_properties || 0}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Biens</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--success)', fontFamily: '"Sora", sans-serif' }}>
                    {formatCurrency(summary?.annual_rental_income || 0)}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Revenus/an</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--danger)', fontFamily: '"Sora", sans-serif' }}>
                    {formatCurrency(summary?.annual_expenses || 0)}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Dépenses/an</div>
                </div>
              </div>
              <div className="col-6 col-md-3">
                <div style={{ textAlign: 'center' }}>
                  <div style={{ fontSize: '32px', fontWeight: 800, color: 'var(--accent)', fontFamily: '"Sora", sans-serif' }}>
                    {formatCurrency(summary?.monthly_cashflow || 0)}
                  </div>
                  <div style={{ fontSize: '13px', color: 'var(--text-secondary)' }}>Cashflow/mois</div>
                </div>
              </div>
            </div>
          </div>
        </>
      )}

      {/* Properties Tab */}
      {activeTab === 'properties' && (
        <PropertyList
          properties={properties}
          onEdit={handleEditProperty}
          onDelete={handleDeleteProperty}
        />
      )}

      {/* Performance Tab */}
      {activeTab === 'performance' && (
        <div className="row g-4">
          <div className="col-12">
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--border)',
              padding: 'var(--space-lg)',
              boxShadow: 'var(--shadow-sm)',
            }}>
              <h3 style={{ fontFamily: '"Sora", sans-serif', fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-lg)' }}>
                Comparaison Rentabilité
              </h3>
              <PropertyPerformanceChart properties={properties} />
            </div>
          </div>
          <div className="col-12">
            <div style={{
              background: 'var(--bg-card)',
              borderRadius: 'var(--radius)',
              border: '1px solid var(--border)',
              padding: 'var(--space-lg)',
              boxShadow: 'var(--shadow-sm)',
            }}>
              <h3 style={{ fontFamily: '"Sora", sans-serif', fontSize: '16px', fontWeight: 700, color: 'var(--text-primary)', marginBottom: 'var(--space-lg)' }}>
                ROI & Plus-value
              </h3>
              <ROITrendChart properties={properties} />
            </div>
          </div>
        </div>
      )}

      {/* Analytics Tab */}
      {activeTab === 'analytics' && (
        <div className="row g-4">
          <div className="col-12">
            <RealVsEstimated properties={properties} />
          </div>
        </div>
      )}

      {/* Add Property Modal */}
      <AddPropertyModal
        isOpen={isModalOpen}
        onClose={() => {
          setIsModalOpen(false);
          setEditingProperty(null);
        }}
        onSave={editingProperty ? handleUpdateProperty : handleAddProperty}
        property={editingProperty}
      />
    </div>
  );
}

export default function PortfolioPage() {
  return (
    <PortfolioProvider>
      <PortfolioContent />
    </PortfolioProvider>
  );
}
