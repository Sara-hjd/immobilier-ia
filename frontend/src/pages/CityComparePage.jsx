import { useState, useMemo } from 'react';
import { RiMapPin2Line, RiMoneyDollarCircleLine, RiArrowUpLine, RiHome4Line, RiTimeLine, RiBrainLine, RiLoader4Line, RiAlertLine } from 'react-icons/ri';
import CitySelector from '../components/compare/CitySelector';
import StatCard, { PerformanceScoreCard } from '../components/compare/StatCard';
import { ComparisonBarChart, ComparisonLineChart, ComparisonRadarChart } from '../components/compare/ComparisonCharts';
import PriceHeatmap from '../components/compare/PriceHeatmap';
import useCityComparison, { calculatePerformanceScore } from '../hooks/useCityComparison';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';

export default function CityComparePage() {
  const [ville1, setVille1] = useState('');
  const [ville2, setVille2] = useState('');
  const { data, loading, error, villes, refetch } = useCityComparison(ville1, ville2);

  const handleSwap = () => {
    const temp = ville1;
    setVille1(ville2);
    setVille2(temp);
  };

  // Prepare chart data
  const chartData = useMemo(() => {
    if (!data) return [];

    const metrics = [
      { name: 'Prix/m²', ville1: data.ville1?.prix_moyen_m2 || 0, ville2: data.ville2?.prix_moyen_m2 || 0 },
      { name: 'Rentabilité', ville1: data.ville1?.rentabilite_locative || 0, ville2: data.ville2?.rentabilite_locative || 0 },
      { name: 'Croissance', ville1: data.ville1?.croissance_marche || 0, ville2: data.ville2?.croissance_marche || 0 },
      { name: 'Annonces', ville1: data.ville1?.nombre_annonces || 0, ville2: data.ville2?.nombre_annonces || 0 },
    ];

    return metrics;
  }, [data]);

  const trendData = useMemo(() => {
    if (!data) return [];

    const months = ['Jan', 'Fév', 'Mar', 'Avr', 'Mai', 'Jun'];
    return months.map((month, i) => ({
      month,
      [ville1]: data.ville1?.tendance_prix?.[i] || 0,
      [ville2]: data.ville2?.tendance_prix?.[i] || 0,
    }));
  }, [data, ville1, ville2]);

  const radarData = useMemo(() => {
    if (!data) return [];

    return [
      { metric: 'Prix', [ville1]: data.ville1?.prix_moyen_m2 || 0, [ville2]: data.ville2?.prix_moyen_m2 || 0 },
      { metric: 'Rentabilité', [ville1]: data.ville1?.rentabilite_locative || 0, [ville2]: data.ville2?.rentabilite_locative || 0 },
      { metric: 'Croissance', [ville1]: data.ville1?.croissance_marche || 0, [ville2]: data.ville2?.croissance_marche || 0 },
      { metric: 'Score IA', [ville1]: data.ville1?.score_investissement || 0, [ville2]: data.ville2?.score_investissement || 0 },
      { metric: 'Volume', [ville1]: data.ville1?.nombre_annonces || 0, [ville2]: data.ville2?.nombre_annonces || 0 },
    ];
  }, [data, ville1, ville2]);

  const score1 = data?.ville1 ? calculatePerformanceScore(data.ville1) : 0;
  const score2 = data?.ville2 ? calculatePerformanceScore(data.ville2) : 0;

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-main)' }}>
      <div style={{ maxWidth: '1400px', margin: '0 auto', padding: 'var(--space-xl) var(--space-lg)' }}>

        {/* Header */}
        <div style={{ marginBottom: 'var(--space-lg)' }}>
          <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: '32px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '8px' }}>
            Comparaison de villes
          </h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '16px', margin: 0 }}>
            Comparez les marchés immobiliers de deux villes marocaines
          </p>
        </div>

        {/* City Selector */}
        <div style={{ marginBottom: 'var(--space-lg)' }}>
          <CitySelector
            ville1={ville1}
            ville2={ville2}
            villes={villes}
            onVille1Change={setVille1}
            onVille2Change={setVille2}
            onSwap={handleSwap}
          />
        </div>

        {/* Error */}
        {error && (
          <div style={{ 
            display: 'flex', 
            alignItems: 'center', 
            gap: '10px', 
            padding: 'var(--space-md)', 
            borderRadius: 'var(--radius-sm)', 
            background: 'var(--danger-light)', 
            border: '1px solid var(--danger)', 
            color: 'var(--danger)', 
            marginBottom: 'var(--space-lg)', 
            fontSize: '14px', 
            fontWeight: 500 
          }}>
            <RiAlertLine style={{ flexShrink: 0, fontSize: '18px' }} /> {error}
          </div>
        )}

        {/* Loading State */}
        {loading && (
          <div className="row g-4">
            {Array.from({ length: 6 }).map((_, i) => (
              <div key={i} className="col-12 col-md-6 col-lg-4">
                <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)' }}>
                  <Skeleton height="24px" width="60%" />
                  <Skeleton height="48px" width="100%" style={{ marginTop: 'var(--space-md)' }} />
                </div>
              </div>
            ))}
          </div>
        )}

        {/* Empty State */}
        {!loading && (!ville1 || !ville2) && (
          <EmptyState
            icon={<RiMapPin2Line />}
            title="Sélectionnez deux villes à comparer"
            subtitle="Choisissez deux villes dans les menus déroulants ci-dessus pour commencer la comparaison."
          />
        )}

        {/* Comparison Dashboard */}
        {!loading && ville1 && ville2 && data && (
          <div>
            {/* Performance Score */}
            <div style={{ marginBottom: 'var(--space-lg)' }}>
              <PerformanceScoreCard
                score1={score1}
                score2={score2}
                ville1={ville1}
                ville2={ville2}
              />
            </div>

            {/* Stat Cards Grid */}
            <div className="row g-4" style={{ marginBottom: 'var(--space-lg)' }}>
              <div className="col-12 col-md-6 col-lg-3">
                <StatCard
                  title="Prix moyen/m²"
                  value1={data.ville1?.prix_moyen_m2}
                  value2={data.ville2?.prix_moyen_m2}
                  ville1={ville1}
                  ville2={ville2}
                  format="currency"
                  icon={RiMoneyDollarCircleLine}
                  color="primary"
                />
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <StatCard
                  title="Rentabilité locative"
                  value1={data.ville1?.rentabilite_locative}
                  value2={data.ville2?.rentabilite_locative}
                  ville1={ville1}
                  ville2={ville2}
                  format="percentage"
                  icon={RiArrowUpLine}
                  color="success"
                />
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <StatCard
                  title="Croissance du marché"
                  value1={data.ville1?.croissance_marche}
                  value2={data.ville2?.croissance_marche}
                  ville1={ville1}
                  ville2={ville2}
                  format="percentage"
                  icon={RiHome4Line}
                  color="warning"
                />
              </div>
              <div className="col-12 col-md-6 col-lg-3">
                <StatCard
                  title="Nombre d'annonces"
                  value1={data.ville1?.nombre_annonces}
                  value2={data.ville2?.nombre_annonces}
                  ville1={ville1}
                  ville2={ville2}
                  format="number"
                  icon={RiMapPin2Line}
                  color="accent"
                />
              </div>
            </div>

            {/* Additional Stats */}
            <div className="row g-4" style={{ marginBottom: 'var(--space-lg)' }}>
              <div className="col-12 col-md-6">
                <StatCard
                  title="Temps moyen de vente"
                  value1={data.ville1?.temps_vente_moyen}
                  value2={data.ville2?.temps_vente_moyen}
                  ville1={ville1}
                  ville2={ville2}
                  format="number"
                  suffix=" jours"
                  icon={RiTimeLine}
                  color="primary"
                />
              </div>
              <div className="col-12 col-md-6">
                <StatCard
                  title="Score IA d'investissement"
                  value1={data.ville1?.score_investissement}
                  value2={data.ville2?.score_investissement}
                  ville1={ville1}
                  ville2={ville2}
                  format="number"
                  suffix="/10"
                  icon={RiBrainLine}
                  color="success"
                />
              </div>
            </div>

            {/* Charts Row 1 */}
            <div className="row g-4" style={{ marginBottom: 'var(--space-lg)' }}>
              <div className="col-12 col-lg-8">
                <ComparisonBarChart
                  data={chartData}
                  title="Comparaison des métriques clés"
                  dataKey1="ville1"
                  dataKey2="ville2"
                  ville1={ville1}
                  ville2={ville2}
                />
              </div>
              <div className="col-12 col-lg-4">
                <ComparisonRadarChart
                  data={radarData}
                  title="Analyse multidimensionnelle"
                  ville1={ville1}
                  ville2={ville2}
                />
              </div>
            </div>

            {/* Charts Row 2 */}
            <div className="row g-4" style={{ marginBottom: 'var(--space-lg)' }}>
              <div className="col-12">
                <ComparisonLineChart
                  data={trendData}
                  title="Tendance des prix (6 derniers mois)"
                  dataKey1={ville1}
                  dataKey2={ville2}
                  ville1={ville1}
                  ville2={ville2}
                />
              </div>
            </div>

            {/* Price Heatmap */}
            <div style={{ marginBottom: 'var(--space-lg)' }}>
              <PriceHeatmap
                data1={data.ville1?.distribution_quartiers}
                data2={data.ville2?.distribution_quartiers}
                ville1={ville1}
                ville2={ville2}
              />
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
