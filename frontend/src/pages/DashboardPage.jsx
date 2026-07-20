import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  RiBuilding2Line, RiMoneyDollarCircleLine, RiMapPinLine, RiBarChart2Line,
  RiStarLine, RiArrowRightLine, RiRefreshLine, RiAlertLine,
} from 'react-icons/ri';
import { BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Cell, PieChart, Pie, Legend } from 'recharts';
import { getStatsMarche, getBonnesAffaires } from '../services/api';
import { formatPrice } from '../utils/formatters';
import VilleChart from '../components/data/VilleChart';
import BienCard from '../components/immobilier/BienCard';
import AnalyseBlock from '../components/immobilier/AnalyseBlock';
import Skeleton from '../components/ui/Skeleton';
import Footer from '../components/layout/Footer';

const KPI_COLORS = ['var(--primary)', 'var(--accent)', 'var(--success)', 'var(--warning)'];
const PIE_COLORS = ['#0d6efd', '#6f42c1', '#198754', '#fd7e14', '#dc3545', '#20c997', '#0dcaf0'];
const PRIX_LABELS = { moins_500k: '< 500k', '500k_1M': '500k–1M', '1M_2M': '1M–2M', '2M_5M': '2M–5M', plus_5M: '> 5M' };

function KpiCard({ icon, label, value, color, loading }) {
  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', padding: 'var(--space-lg)', boxShadow: 'var(--shadow-sm)', display: 'flex', alignItems: 'center', gap: 'var(--space-md)' }}>
      <div style={{ width: '52px', height: '52px', borderRadius: 'var(--radius-sm)', background: `${color}18`, display: 'flex', alignItems: 'center', justifyContent: 'center', color, fontSize: '24px', flexShrink: 0 }}>
        {icon}
      </div>
      <div style={{ flex: 1, minWidth: 0 }}>
        <p style={{ fontSize: '12px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.06em', fontWeight: 600, margin: '0 0 4px' }}>{label}</p>
        {loading ? <Skeleton height="24px" width="70%" /> : (
          <p style={{ fontFamily: "'Sora', sans-serif", fontWeight: 800, fontSize: '22px', color: 'var(--text-primary)', margin: 0 }}>{value}</p>
        )}
      </div>
    </div>
  );
}

function ChartTooltip({ active, payload, label, isPrice }) {
  if (!active || !payload?.length) return null;
  return (
    <div style={{ background: 'var(--bg-card)', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', padding: 'var(--space-md)', boxShadow: 'var(--shadow-lg)' }}>
      <p style={{ fontWeight: 700, color: 'var(--text-primary)', marginBottom: '4px', fontSize: '13px' }}>{label}</p>
      {payload.map((e) => (
        <p key={e.name} style={{ color: e.fill ?? 'var(--primary)', fontSize: '13px', fontWeight: 600, margin: 0 }}>
          {isPrice ? formatPrice(e.value) : e.value.toLocaleString('fr-MA')}
        </p>
      ))}
    </div>
  );
}

export default function DashboardPage() {
  const [stats, setStats] = useState(null);
  const [bonnesAffaires, setBonnesAffaires] = useState([]);
  const [loading, setLoading] = useState(true);
  const [loadingBA, setLoadingBA] = useState(true);
  const [error, setError] = useState(null);

  const loadData = () => {
    setLoading(true);
    setError(null);
    getStatsMarche()
      .then((res) => setStats(res.data))
      .catch(() => setError('Impossible de charger les statistiques.'))
      .finally(() => setLoading(false));

    setLoadingBA(true);
    getBonnesAffaires(15, 6)
      .then((res) => setBonnesAffaires(res.data.biens ?? []))
      .catch(() => setBonnesAffaires([]))
      .finally(() => setLoadingBA(false));
  };

  useEffect(() => { loadData(); }, []);

  const sg = stats?.stats_globales;
  const nbVilles = stats ? Object.keys(stats.prix_m2_moyen_par_ville ?? {}).length : 0;

  const villeM2Data = stats ? Object.entries(stats.prix_m2_moyen_par_ville ?? {}).map(([ville, prix_m2_moyen]) => ({ ville, prix_m2_moyen })) : [];
  const villeNbData = stats?.top_villes_nb_annonces ?? [];
  const rentabiliteData = stats?.top_villes_rentabilite ?? [];
  const distributionPrixData = stats ? Object.entries(stats.distribution_prix ?? {}).map(([key, count]) => ({ name: PRIX_LABELS[key] ?? key, count })) : [];
  const typesData = stats ? Object.entries(stats.distribution_types_bien ?? {}).map(([name, value]) => ({ name: name.charAt(0).toUpperCase() + name.slice(1), value })) : [];

  return (
    <div style={{ background: 'var(--bg-main)', minHeight: '100vh' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: 'var(--space-xl) var(--space-lg)' }}>

        {/* Header */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-xl)', flexWrap: 'wrap', gap: 'var(--space-md)' }}>
          <div>
            <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>Tableau de bord marché</h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '15px', margin: 0 }}>Statistiques agrégées du marché immobilier marocain</p>
          </div>
          <button onClick={loadData} style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 16px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)', color: 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600, fontSize: '13px', transition: 'var(--transition-fast)' }}>
            <RiRefreshLine /> Actualiser
          </button>
        </div>

        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)', background: 'var(--danger-light)', border: '1px solid var(--danger)', color: 'var(--danger)', marginBottom: 'var(--space-lg)', fontSize: '14px' }}>
            <RiAlertLine /> {error}
          </div>
        )}

        {/* KPI Cards */}
        <div className="row g-3" style={{ marginBottom: 'var(--space-xl)' }}>
          {[
            { icon: <RiBuilding2Line />, label: 'Total biens', value: sg?.total_biens?.toLocaleString('fr-MA') ?? '—', color: KPI_COLORS[0] },
            { icon: <RiMoneyDollarCircleLine />, label: 'Prix moyen', value: sg?.prix_moyen_global ? formatPrice(sg.prix_moyen_global) : '—', color: KPI_COLORS[1] },
            { icon: <RiMapPinLine />, label: 'Villes couvertes', value: nbVilles || '—', color: KPI_COLORS[2] },
            { icon: <RiBarChart2Line />, label: 'Prix/m² moyen', value: sg?.prix_m2_moyen_global ? `${sg.prix_m2_moyen_global.toLocaleString('fr-MA')} MAD` : '—', color: KPI_COLORS[3] },
          ].map((kpi) => (
            <div key={kpi.label} className="col-6 col-lg-3">
              <KpiCard {...kpi} loading={loading} />
            </div>
          ))}
        </div>

        {/* Charts row 1 */}
        <div className="row g-3" style={{ marginBottom: 'var(--space-lg)' }}>
          <div className="col-12 col-lg-6">
            <AnalyseBlock title="Prix/m² moyen par ville" icon={<RiMoneyDollarCircleLine />} loading={loading} collapsible={true} defaultExpanded={false}>
              {villeM2Data.length > 0 && <VilleChart data={villeM2Data} dataKey="prix_m2_moyen" label="Prix/m² (MAD)" />}
            </AnalyseBlock>
          </div>
          <div className="col-12 col-lg-6">
            <AnalyseBlock title="Annonces par ville (Top 10)" icon={<RiMapPinLine />} loading={loading} collapsible={true} defaultExpanded={false}>
              {villeNbData.length > 0 && (
                <ResponsiveContainer width="100%" height={Math.max(200, villeNbData.length * 44)}>
                  <BarChart data={villeNbData} layout="vertical" margin={{ top: 5, right: 40, left: 0, bottom: 5 }} barCategoryGap="25%">
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" horizontal={false} />
                    <XAxis type="number" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis type="category" dataKey="ville" width={90} tick={{ fill: 'var(--text-secondary)', fontSize: 13, fontWeight: 600 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip isPrice={false} />} cursor={{ fill: 'var(--primary-light)' }} />
                    <Bar dataKey="nb_annonces" name="Annonces" radius={[0, 6, 6, 0]} maxBarSize={28}>
                      {villeNbData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </AnalyseBlock>
          </div>
        </div>

        {/* Charts row 2 */}
        <div className="row g-3" style={{ marginBottom: 'var(--space-lg)' }}>
          <div className="col-12 col-md-6 col-lg-4">
            <AnalyseBlock title="Distribution des prix (MAD)" icon={<RiBarChart2Line />} loading={loading} collapsible={true} defaultExpanded={false}>
              {distributionPrixData.length > 0 && (
                <ResponsiveContainer width="100%" height={220}>
                  <BarChart data={distributionPrixData} margin={{ top: 10, right: 10, left: 0, bottom: 5 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="var(--border)" vertical={false} />
                    <XAxis dataKey="name" tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <YAxis tick={{ fill: 'var(--text-muted)', fontSize: 11 }} axisLine={false} tickLine={false} />
                    <Tooltip content={<ChartTooltip isPrice={false} />} cursor={{ fill: 'var(--primary-light)' }} />
                    <Bar dataKey="count" name="Biens" radius={[6, 6, 0, 0]} maxBarSize={48}>
                      {distributionPrixData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Bar>
                  </BarChart>
                </ResponsiveContainer>
              )}
            </AnalyseBlock>
          </div>

          <div className="col-12 col-md-6 col-lg-4">
            <AnalyseBlock title="Types de biens" icon={<RiBuilding2Line />} loading={loading} collapsible={true} defaultExpanded={false}>
              {typesData.length > 0 && (
                <ResponsiveContainer width="100%" height={220}>
                  <PieChart>
                    <Pie data={typesData} cx="50%" cy="50%" outerRadius={80} dataKey="value" label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`} labelLine={false} fontSize={11}>
                      {typesData.map((_, i) => <Cell key={i} fill={PIE_COLORS[i % PIE_COLORS.length]} />)}
                    </Pie>
                    <Tooltip formatter={(v) => v.toLocaleString('fr-MA')} />
                  </PieChart>
                </ResponsiveContainer>
              )}
            </AnalyseBlock>
          </div>

          {rentabiliteData.length > 0 && (
            <div className="col-12 col-lg-4">
              <AnalyseBlock title="Top rentabilité par ville" icon={<RiStarLine />} loading={loading} collapsible={true} defaultExpanded={false}>
                <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                  {rentabiliteData.map((v, i) => (
                    <div key={i} style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', padding: '10px 0', borderBottom: '1px solid var(--border)' }}>
                      <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
                        <span style={{ width: '24px', height: '24px', borderRadius: '50%', background: PIE_COLORS[i] + '30', color: PIE_COLORS[i], fontSize: '12px', fontWeight: 800, display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{i + 1}</span>
                        <span style={{ fontSize: '14px', fontWeight: 600, color: 'var(--text-primary)' }}>{v.ville}</span>
                      </div>
                      <div style={{ textAlign: 'right' }}>
                        <span style={{ fontSize: '15px', fontWeight: 800, color: 'var(--success)' }}>{v.rendement_net_moyen_pct?.toFixed(1)}%</span>
                        <p style={{ fontSize: '11px', color: 'var(--text-muted)', margin: 0 }}>{v.nb_analyses} analyse{v.nb_analyses > 1 ? 's' : ''}</p>
                      </div>
                    </div>
                  ))}
                </div>
              </AnalyseBlock>
            </div>
          )}
        </div>

        {/* Bonnes affaires */}
        <div style={{ marginTop: 'var(--space-xl)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 'var(--space-lg)' }}>
            <div>
              <h2 style={{ fontFamily: "'Sora', sans-serif", fontSize: '22px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px', display: 'flex', alignItems: 'center', gap: '8px' }}>
                <RiStarLine style={{ color: 'var(--warning)' }} /> Bonnes affaires du moment
              </h2>
              <p style={{ color: 'var(--text-secondary)', fontSize: '14px', margin: 0 }}>Biens dont le prix est ≥ 15% sous la moyenne de leur groupe</p>
            </div>
            <Link to="/biens" style={{ display: 'inline-flex', alignItems: 'center', gap: '6px', padding: '9px 16px', borderRadius: 'var(--radius-sm)', background: 'var(--gradient-primary)', color: '#fff', fontWeight: 600, fontSize: '13px', textDecoration: 'none' }}>
              Voir tout <RiArrowRightLine />
            </Link>
          </div>

          {loadingBA ? (
            <div className="row g-3">
              {Array.from({ length: 6 }).map((_, i) => (
                <div key={i} className="col-12 col-sm-6 col-lg-4">
                  <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', overflow: 'hidden' }}>
                    <Skeleton height="200px" rounded={false} />
                    <div style={{ padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
                      <Skeleton height="16px" width="80%" /><Skeleton height="13px" width="50%" /><Skeleton height="18px" width="45%" />
                    </div>
                  </div>
                </div>
              ))}
            </div>
          ) : bonnesAffaires.length > 0 ? (
            <div className="row g-3">
              {bonnesAffaires.map((bien) => (
                <div key={bien.id} className="col-12 col-sm-6 col-lg-4">
                  <div style={{ position: 'relative' }}>
                    <BienCard bien={bien} />
                    {bien.ecart_marche_pct != null && (
                      <div style={{ position: 'absolute', bottom: '60px', left: '10px', background: 'var(--success)', color: '#fff', fontSize: '11px', fontWeight: 800, padding: '3px 8px', borderRadius: '100px' }}>
                        {Math.abs(bien.ecart_marche_pct).toFixed(0)}% sous le marché
                      </div>
                    )}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <div style={{ textAlign: 'center', padding: 'var(--space-2xl)', color: 'var(--text-muted)', fontSize: '14px' }}>
              Aucune bonne affaire détectée pour l'instant.
            </div>
          )}
        </div>
      </div>
      <Footer />
    </div>
  );
}
