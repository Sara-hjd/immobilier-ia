import { useState, useEffect, useCallback } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { RiBuilding2Line, RiArrowLeftSLine, RiArrowRightSLine, RiAlertLine, RiEqualizerLine, RiCloseLine, RiFileExcel2Line, RiLoader4Line, RiFilter3Line, RiCloseCircleLine } from 'react-icons/ri';
import { getCompareIds, clearCompare } from '../utils/compareStore';
import { getBiens, getBonnesAffaires, searchBiens, getFavoris, addFavori, removeFavori, getVilles, getQuartiers, downloadExcelBiens } from '../services/api';
import BienCard from '../components/immobilier/BienCard';
import FiltresBar from '../components/immobilier/FiltresBar';
import AdvancedFilters from '../components/filters/AdvancedFilters';
import Skeleton from '../components/ui/Skeleton';
import EmptyState from '../components/ui/EmptyState';
import Footer from '../components/layout/Footer';
import { useFilters } from '../context/FilterContext';

const LIMIT = 20;

function getPageRange(current, total) {
  if (total <= 7) return Array.from({ length: total }, (_, i) => i + 1);
  const pages = [1];
  if (current > 4) pages.push('…');
  for (let p = Math.max(2, current - 2); p <= Math.min(total - 1, current + 2); p++) pages.push(p);
  if (current < total - 3) pages.push('…');
  pages.push(total);
  return pages;
}

function BienCardSkeleton() {
  return (
    <div style={{ background: 'var(--bg-card)', borderRadius: 'var(--radius)', border: '1px solid var(--border)', overflow: 'hidden' }}>
      <Skeleton height="200px" rounded={false} />
      <div style={{ padding: 'var(--space-md)', display: 'flex', flexDirection: 'column', gap: 'var(--space-sm)' }}>
        <Skeleton height="16px" width="80%" />
        <Skeleton height="13px" width="50%" />
        <Skeleton height="13px" width="65%" />
        <Skeleton height="18px" width="45%" />
      </div>
    </div>
  );
}

const MAX_COMPARE = 3;

export default function BiensPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [biens, setBiens] = useState([]);
  const [pagination, setPagination] = useState({ total: 0, page: 1, pages: 1 });
  const [favoriIds, setFavoriIds] = useState(new Set());
  const [compareIds, setCompareIds] = useState(() => new Set(getCompareIds()));
  const [villes,     setVilles]     = useState([]);
  const [quartiers,  setQuartiers]  = useState([]);
  const [xlsLoading, setXlsLoading] = useState(false);
  const [page, setPage] = useState(1);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  
  const { filters, setFilter, setFiltersBulk, resetFilters, hasActiveFilters, activeFiltersCount, getActiveFilterLabels, isFilterOpen, setIsFilterOpen, loadFromURL, toQueryParams } = useFilters();

  async function handleExcelExport() {
    if (compareIds.size === 0) return;
    setXlsLoading(true);
    try {
      await downloadExcelBiens([...compareIds]);
    } catch {
      /* silently ignore — browser shows the error if download fails */
    } finally {
      setXlsLoading(false);
    }
  }

  useEffect(() => {
    getFavoris()
      .then((res) => setFavoriIds(new Set(res.data.map((f) => f.bien_id))))
      .catch(() => {});
    getVilles()
      .then((res) => { if (res.data?.length) setVilles(res.data); })
      .catch(() => {});
    
    // Load filters from URL on mount
    loadFromURL(searchParams);
  }, [searchParams, loadFromURL]);

  // Update URL when filters change
  useEffect(() => {
    const params = toQueryParams();
    if (Object.keys(params).length > 0) {
      setSearchParams(params, { replace: true });
    } else {
      setSearchParams({}, { replace: true });
    }
  }, [filters, setSearchParams, toQueryParams]);

  const fetchBiens = useCallback(async (currentPage) => {
    setLoading(true);
    setError(null);
    try {
      if (filters.bonnes_affaires) {
        const res = await getBonnesAffaires(15);
        setBiens(res.data.biens ?? []);
        setPagination({ total: res.data.total, page: 1, pages: 1 });
      } else if (filters.q && filters.q.length >= 2) {
        const res = await searchBiens(filters.q);
        const list = res.data ?? [];
        setBiens(list);
        setPagination({ total: list.length, page: 1, pages: 1 });
      } else {
        const villeParam = filters.quartier
          ? `${filters.ville} ${filters.quartier}`
          : filters.ville;
        const params = {
          page: currentPage,
          limit: LIMIT,
          ...(villeParam                      && { ville: villeParam }),
          ...(filters.type_bien      && { type_bien: filters.type_bien }),
          ...(filters.type_transaction && { type_transaction: filters.type_transaction }),
          ...(filters.prix_min       && { prix_min: Number(filters.prix_min) }),
          ...(filters.prix_max       && { prix_max: Number(filters.prix_max) }),
          ...(filters.surface_min    && { surface_min: Number(filters.surface_min) }),
          ...(filters.surface_max    && { surface_max: Number(filters.surface_max) }),
          ...(filters.chambres_min    && { chambres_min: Number(filters.chambres_min) }),
          ...(filters.chambres_max    && { chambres_max: Number(filters.chambres_max) }),
          ...(filters.salles_de_bain_min && { salles_de_bain_min: Number(filters.salles_de_bain_min) }),
          ...(filters.salles_de_bain_max && { salles_de_bain_max: Number(filters.salles_de_bain_max) }),
          ...(filters.annee_construction_min && { annee_construction_min: Number(filters.annee_construction_min) }),
          ...(filters.annee_construction_max && { annee_construction_max: Number(filters.annee_construction_max) }),
          ...(filters.etage            && { etage: filters.etage }),
          ...(filters.dpe              && { dpe: filters.dpe }),
          ...(filters.parking          && { parking: true }),
          ...(filters.terrasse         && { terrasse: true }),
          ...(filters.meuble           && { meuble: true }),
          ...(filters.ascenseur        && { ascenseur: true }),
          ...(filters.climatisation    && { climatisation: true }),
        };
        const res = await getBiens(params);
        setBiens(res.data.data ?? []);
        setPagination(res.data.pagination ?? { total: 0, page: 1, pages: 1 });
      }
    } catch (e) {
      setError('Impossible de charger les biens. Vérifiez que le serveur est démarré.');
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchBiens(page);
  }, [filters, page, fetchBiens]);

  const handleFilterChange = (newFilters) => {
    if (newFilters.ville !== filters.ville) {
      if (newFilters.ville) {
        getQuartiers(newFilters.ville)
          .then((res) => setQuartiers(res.data ?? []))
          .catch(() => setQuartiers([]));
      } else {
        setQuartiers([]);
      }
    }
    Object.entries(newFilters).forEach(([key, value]) => {
      setFilter(key, value);
    });
    setPage(1);
  };

  const handleRemoveFilter = (filterKey) => {
    if (filterKey === 'prix') {
      setFilter('prix_min', '');
      setFilter('prix_max', '');
    } else if (filterKey === 'surface') {
      setFilter('surface_min', '');
      setFilter('surface_max', '');
    } else if (filterKey === 'chambres') {
      setFilter('chambres_min', '');
      setFilter('chambres_max', '');
    } else {
      setFilter(filterKey, '');
    }
  };

  const handleToggleFavori = async (bienId, isFav) => {
    try {
      if (isFav) {
        await removeFavori(bienId);
        setFavoriIds((prev) => { const s = new Set(prev); s.delete(bienId); return s; });
      } else {
        await addFavori(bienId);
        setFavoriIds((prev) => new Set([...prev, bienId]));
      }
    } catch (e) {}
  };

  const handleToggleCompare = (bienId) => {
    setCompareIds((prev) => {
      const next = new Set(prev);
      if (next.has(bienId)) {
        next.delete(bienId);
      } else if (next.size < MAX_COMPARE) {
        next.add(bienId);
      }
      localStorage.setItem('immo_compare_ids', JSON.stringify([...next]));
      return next;
    });
  };

  useEffect(() => {
    const sync = () => setCompareIds(new Set(getCompareIds()));
    window.addEventListener('compareChange', sync);
    return () => window.removeEventListener('compareChange', sync);
  }, []);

  return (
    <div style={{ minHeight: '100vh', background: 'var(--bg-main)' }}>
      <div style={{ maxWidth: '1280px', margin: '0 auto', padding: 'var(--space-xl) var(--space-lg)' }}>

        {/* Header */}
        <div style={{ marginBottom: 'var(--space-lg)', display: 'flex', alignItems: 'flex-start', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-sm)' }}>
          <div>
            <h1 style={{ fontFamily: "'Sora', sans-serif", fontSize: '28px', fontWeight: 800, color: 'var(--text-primary)', marginBottom: '4px' }}>
              Biens immobiliers
            </h1>
            <p style={{ color: 'var(--text-secondary)', fontSize: '15px', margin: 0 }}>
              {loading ? 'Chargement…' : `${pagination.total.toLocaleString('fr-MA')} bien${pagination.total > 1 ? 's' : ''} disponible${pagination.total > 1 ? 's' : ''}`}
            </p>
          </div>
          <button
            onClick={() => setIsFilterOpen(true)}
            style={{
              display: 'flex',
              alignItems: 'center',
              gap: '8px',
              padding: '10px 18px',
              borderRadius: 'var(--radius-sm)',
              border: hasActiveFilters ? '1px solid var(--primary)' : '1px solid var(--border)',
              background: hasActiveFilters ? 'var(--primary-light)' : 'var(--bg-card)',
              color: hasActiveFilters ? 'var(--primary)' : 'var(--text-primary)',
              fontSize: '14px',
              fontWeight: 600,
              cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
          >
            <RiFilter3Line />
            Filtres
            {activeFiltersCount > 0 && (
              <span style={{
                fontSize: '11px',
                fontWeight: 700,
                color: '#fff',
                background: 'var(--primary)',
                borderRadius: '100px',
                padding: '2px 8px',
                lineHeight: 1.4,
              }}>
                {activeFiltersCount}
              </span>
            )}
          </button>
        </div>

        {/* Active Filters Badges */}
        {hasActiveFilters && (
          <div style={{ marginBottom: 'var(--space-md)', display: 'flex', flexWrap: 'wrap', gap: '8px', alignItems: 'center' }}>
            <span style={{ fontSize: '13px', fontWeight: 600, color: 'var(--text-secondary)', marginRight: '8px' }}>Filtres actifs :</span>
            {getActiveFilterLabels().map((badge) => (
              <div
                key={badge.key}
                style={{
                  display: 'flex',
                  alignItems: 'center',
                  gap: '6px',
                  padding: '6px 12px',
                  borderRadius: '100px',
                  background: 'var(--primary-light)',
                  border: '1px solid var(--primary)',
                  color: 'var(--primary)',
                  fontSize: '12px',
                  fontWeight: 600,
                }}
              >
                {badge.label}
                <button
                  onClick={() => handleRemoveFilter(badge.key)}
                  style={{
                    display: 'flex',
                    alignItems: 'center',
                    justifyContent: 'center',
                    width: '16px',
                    height: '16px',
                    borderRadius: '50%',
                    border: 'none',
                    background: 'var(--primary)',
                    color: '#fff',
                    cursor: 'pointer',
                    fontSize: '10px',
                  }}
                >
                  <RiCloseCircleLine />
                </button>
              </div>
            ))}
            <button
              onClick={resetFilters}
              style={{
                display: 'flex',
                alignItems: 'center',
                gap: '4px',
                padding: '6px 12px',
                borderRadius: '100px',
                border: '1px solid var(--border)',
                background: 'var(--bg-card)',
                color: 'var(--danger)',
                fontSize: '12px',
                fontWeight: 600,
                cursor: 'pointer',
                transition: 'var(--transition-fast)',
              }}
            >
              <RiCloseLine /> Tout effacer
            </button>
          </div>
        )}

        {/* Filters */}
        <div style={{ marginBottom: 'var(--space-lg)' }}>
          <FiltresBar filters={filters} onChange={handleFilterChange} villes={villes} quartiers={quartiers} />
        </div>

        {/* Error */}
        {error && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px', padding: 'var(--space-md)', borderRadius: 'var(--radius-sm)', background: 'var(--danger-light)', border: '1px solid var(--danger)', color: 'var(--danger)', marginBottom: 'var(--space-lg)', fontSize: '14px', fontWeight: 500 }}>
            <RiAlertLine style={{ flexShrink: 0, fontSize: '18px' }} /> {error}
          </div>
        )}

        {/* Grid */}
        {loading ? (
          <div className="row g-3">
            {Array.from({ length: LIMIT }).map((_, i) => (
              <div key={i} className="col-12 col-sm-6 col-lg-4 col-xl-3">
                <BienCardSkeleton />
              </div>
            ))}
          </div>
        ) : biens.length === 0 ? (
          <EmptyState
            icon={<RiBuilding2Line />}
            title="Aucun bien trouvé"
            subtitle="Essayez de modifier vos filtres ou de réinitialiser la recherche."
          />
        ) : (
          <div className="row g-3">
            {biens.map((bien) => (
              <div key={bien.id} className="col-12 col-sm-6 col-lg-4 col-xl-3">
                <BienCard
                  bien={bien}
                  isFavori={favoriIds.has(bien.id)}
                  onToggleFavori={handleToggleFavori}
                  isSelected={compareIds.has(bien.id)}
                  onToggleCompare={handleToggleCompare}
                />
              </div>
            ))}
          </div>
        )}

        {/* Pagination */}
        {!loading && pagination.pages > 1 && (
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'center', gap: 'var(--space-sm)', marginTop: 'var(--space-xl)' }}>
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page === 1}
              style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '8px 16px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)', color: page === 1 ? 'var(--text-muted)' : 'var(--text-primary)', cursor: page === 1 ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '14px', transition: 'var(--transition-fast)' }}
            >
              <RiArrowLeftSLine /> Précédent
            </button>

            <div style={{ display: 'flex', gap: '4px', alignItems: 'center' }}>
              {getPageRange(page, pagination.pages).map((p, i) =>
                p === '…' ? (
                  <span key={`e${i}`} style={{ padding: '0 2px', color: 'var(--text-muted)', fontSize: '14px', userSelect: 'none' }}>…</span>
                ) : (
                  <button
                    key={p}
                    onClick={() => setPage(p)}
                    style={{ width: '36px', height: '36px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: p === page ? 'var(--primary)' : 'var(--bg-card)', color: p === page ? '#fff' : 'var(--text-secondary)', cursor: 'pointer', fontWeight: 600, fontSize: '14px', transition: 'var(--transition-fast)' }}
                  >
                    {p}
                  </button>
                )
              )}
            </div>

            <button
              onClick={() => setPage((p) => Math.min(pagination.pages, p + 1))}
              disabled={page === pagination.pages}
              style={{ display: 'flex', alignItems: 'center', gap: '4px', padding: '8px 16px', border: '1px solid var(--border)', borderRadius: 'var(--radius-sm)', background: 'var(--bg-card)', color: page === pagination.pages ? 'var(--text-muted)' : 'var(--text-primary)', cursor: page === pagination.pages ? 'not-allowed' : 'pointer', fontWeight: 600, fontSize: '14px', transition: 'var(--transition-fast)' }}
            >
              Suivant <RiArrowRightSLine />
            </button>
          </div>
        )}
      </div>
      <Footer />

      {/* ── Advanced Filters Sidebar ───────────────────────────── */}
      {isFilterOpen && (
        <>
          {/* Backdrop */}
          <div
            onClick={() => setIsFilterOpen(false)}
            style={{
              position: 'fixed',
              inset: 0,
              background: 'rgba(0,0,0,0.5)',
              zIndex: 1040,
              animation: 'fadeIn 0.2s ease',
            }}
          />
          <AdvancedFilters onClose={() => setIsFilterOpen(false)} />
        </>
      )}

      {/* ── Sticky comparison bar ───────────────────────────────── */}
      {compareIds.size > 0 && (
        <div style={{
          position: 'fixed', bottom: 0, left: 0, right: 0, zIndex: 1100,
          background: 'var(--primary)', color: '#fff',
          padding: '14px 24px',
          display: 'flex', alignItems: 'center', justifyContent: 'space-between',
          boxShadow: '0 -4px 24px rgba(67,97,238,0.35)',
          animation: 'fadeInUp 0.25s ease',
          flexWrap: 'wrap', gap: '12px',
        }}>
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <RiEqualizerLine style={{ fontSize: '20px' }} />
            <span style={{ fontWeight: 700, fontSize: '15px' }}>
              {compareIds.size} / {MAX_COMPARE} bien{compareIds.size > 1 ? 's' : ''} sélectionné{compareIds.size > 1 ? 's' : ''}
            </span>
            <span style={{ fontSize: '13px', opacity: 0.8 }}>
              {compareIds.size < 2 ? '— Ajoutez au moins 1 bien de plus' : '— prêts à comparer'}
            </span>
          </div>
          <div style={{ display: 'flex', gap: '10px', alignItems: 'center' }}>
            <button
              onClick={() => { clearCompare(); setCompareIds(new Set()); }}
              style={{ display: 'flex', alignItems: 'center', gap: '5px', padding: '8px 14px', borderRadius: 'var(--radius-sm)', border: '1px solid rgba(255,255,255,0.4)', background: 'transparent', color: '#fff', fontSize: '13px', fontWeight: 600, cursor: 'pointer' }}
            >
              <RiCloseLine /> Effacer
            </button>
            {compareIds.size >= 2 && (
              <>
                <button
                  onClick={handleExcelExport}
                  disabled={xlsLoading}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 16px', borderRadius: 'var(--radius-sm)', background: '#1d6f42', color: '#fff', border: 'none', fontSize: '13px', fontWeight: 700, cursor: xlsLoading ? 'not-allowed' : 'pointer', opacity: xlsLoading ? 0.7 : 1 }}
                >
                  {xlsLoading ? <RiLoader4Line style={{ animation: 'spin 1s linear infinite' }} /> : <RiFileExcel2Line />}
                  {xlsLoading ? 'Export…' : 'Excel'}
                </button>
                <Link
                  to={`/comparaison?ids=${[...compareIds].join(',')}`}
                  style={{ display: 'flex', alignItems: 'center', gap: '6px', padding: '9px 20px', borderRadius: 'var(--radius-sm)', background: '#fff', color: 'var(--primary)', fontSize: '14px', fontWeight: 700, textDecoration: 'none', boxShadow: 'var(--shadow-md)' }}
                >
                  <RiEqualizerLine /> Comparer maintenant →
                </Link>
              </>
            )}
          </div>
        </div>
      )}
    </div>
  );
}
