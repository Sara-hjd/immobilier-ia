import { useState, useEffect, useRef, useMemo } from 'react';
import { MapContainer, TileLayer, Marker, Popup, ZoomControl, useMap } from 'react-leaflet';
import MarkerClusterGroup from 'react-leaflet-cluster';
import { Link, useSearchParams } from 'react-router-dom';
import L from 'leaflet';
import 'leaflet/dist/leaflet.css';
import 'leaflet.heat';
import {
  RiMapPin2Line, RiLoader4Line, RiAlertLine,
  RiBuilding2Line, RiStackLine, RiFilter3Line, RiEarthLine, RiCloseLine,
} from 'react-icons/ri';
import { getBiens, getPrixParRegion } from '../services/api';
import ChoroplethLayer from '../components/map/ChoroplethLayer';
import StreetViewThumbnail from '../components/map/StreetViewThumbnail';

// ── Constantes ───────────────────────────────────────────────────────────────
const CENTER_MAROC  = [31.7917, -7.0926];
const DEFAULT_ZOOM  = 6;
const MAX_BIENS     = 100;
const GEOCODE_DELAY = 400; // ms entre chaque requête Nominatim

const KNOWN_CITIES = [
  'Casablanca', 'Rabat', 'Marrakech', 'Tanger', 'Agadir',
  'Fès', 'Meknès', 'Oujda', 'Kénitra', 'Salé',
  'Témara', 'Mohammedia', 'El Jadida', 'Safi', 'Tétouan',
  'Errachidia', 'Ifrane', 'Dakhla', 'Ouarzazate', 'Nador',
  'Tiznit', 'Essaouira', 'Larache', 'Berkane', 'Settat',
  'Khouribga', 'Laâyoune', 'Al Hoceima', 'Beni Mellal',
];

// ── Helpers ──────────────────────────────────────────────────────────────────
const _geocodeCache = new Map();

function extractCity(villeStr) {
  if (!villeStr) return null;
  for (const city of KNOWN_CITIES) {
    if (villeStr.toLowerCase().includes(city.toLowerCase())) return city;
  }
  const afterComma = villeStr.split(',').pop()?.trim();
  return afterComma?.split(' ')[0] || villeStr.split(' ')[0] || null;
}

async function geocodeCity(cityName) {
  if (_geocodeCache.has(cityName)) return _geocodeCache.get(cityName);
  try {
    const url =
      `https://nominatim.openstreetmap.org/search` +
      `?q=${encodeURIComponent(cityName + ', Maroc')}` +
      `&format=json&limit=1&countrycodes=ma`;
    const res  = await fetch(url, { headers: { 'Accept-Language': 'fr' } });
    const data = await res.json();
    const coords = data[0]
      ? [parseFloat(data[0].lat), parseFloat(data[0].lon)]
      : null;
    _geocodeCache.set(cityName, coords);
    return coords;
  } catch {
    _geocodeCache.set(cityName, null);
    return null;
  }
}

function sleep(ms) { return new Promise(r => setTimeout(r, ms)); }

function applyJitter(coords, bienId) {
  const angle = (bienId * 137.508) % 360;
  const dist  = ((bienId * 31) % 80) * 0.0001 + 0.0015;
  return [
    coords[0] + dist * Math.cos(angle * Math.PI / 180),
    coords[1] + dist * Math.sin(angle * Math.PI / 180),
  ];
}

// ── HeatmapLayer ─────────────────────────────────────────────────────────────
function HeatmapLayer({ markers, visible }) {
  const map = useMap();
  const heatRef = useRef(null);

  const points = useMemo(() => {
    const pts = markers
      .filter(m => m.bien.prix && m.bien.surface > 0)
      .map(m => {
        const pm2 = m.bien.prix_m2 ?? (m.bien.prix / m.bien.surface);
        return { lat: m.coords[0], lng: m.coords[1], pm2 };
      });
    if (!pts.length) return [];
    const vals  = pts.map(p => p.pm2);
    const minV  = Math.min(...vals);
    const range = (Math.max(...vals) - minV) || 1;
    return pts.map(p => [p.lat, p.lng, (p.pm2 - minV) / range]);
  }, [markers]);

  useEffect(() => {
    const cleanup = () => {
      if (heatRef.current) { map.removeLayer(heatRef.current); heatRef.current = null; }
    };
    if (!visible || typeof L.heatLayer !== 'function' || !points.length) {
      cleanup();
      return;
    }
    cleanup();
    heatRef.current = L.heatLayer(points, {
      radius:   40,
      blur:     30,
      maxZoom:  12,
      gradient: { 0: '#00c853', 0.35: '#ffeb3b', 0.65: '#ff9800', 1: '#f44336' },
    }).addTo(map);
    return cleanup;
  }, [points, visible, map]);

  return null;
}

// ── FlyToMarker : centre + ouvre le popup du bien cible ─────────────────────
function FlyToMarker({ coords, markerRef }) {
  const map = useMap();
  useEffect(() => {
    if (!coords) return;
    map.flyTo(coords, 14, { duration: 1.2 });
    const timer = setTimeout(() => {
      markerRef.current?.openPopup();
    }, 1400);
    return () => clearTimeout(timer);
  }, [coords, map, markerRef]);
  return null;
}

function makePin(color) {
  return new L.DivIcon({
    className: '',
    html: `<div style="
      width:22px;height:22px;
      border-radius:50% 50% 50% 0;
      background:${color};
      border:2.5px solid #fff;
      transform:rotate(-45deg);
      box-shadow:0 2px 8px rgba(0,0,0,0.32);
    "></div>`,
    iconSize:    [22, 22],
    iconAnchor:  [11, 22],
    popupAnchor: [0, -26],
  });
}

const PIN_VENTE    = makePin('#4361ee');
const PIN_LOCATION = makePin('#2ec4b6');
const PIN_OTHER    = makePin('#9b5de5');

function getPin(type) {
  if (type === 'vente')    return PIN_VENTE;
  if (type === 'location') return PIN_LOCATION;
  return PIN_OTHER;
}

function formatPrix(prix) {
  if (!prix) return '—';
  return new Intl.NumberFormat('fr-MA').format(prix) + ' DH';
}

// ── Composant MapPage ────────────────────────────────────────────────────────
export default function MapPage() {
  const [searchParams] = useSearchParams();
  const targetBienId   = searchParams.get('bien_id') ? Number(searchParams.get('bien_id')) : null;

  const [biens,       setBiens]       = useState([]);
  const [markers,     setMarkers]     = useState([]);
  const [loading,     setLoading]     = useState(true);
  const [geocoding,   setGeocoding]   = useState(false);
  const [progress,    setProgress]    = useState({ done: 0, total: 0 });
  const [error,       setError]       = useState(null);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [clusterMode, setClusterMode] = useState(true);
  const abortRef  = useRef(false);
  const targetRef = useRef(null);

  const pm2Stats = useMemo(() => {
    const vals = markers
      .filter(m => m.bien.prix && m.bien.surface > 0)
      .map(m => m.bien.prix_m2 ?? (m.bien.prix / m.bien.surface));
    if (!vals.length) return { min: 0, max: 0 };
    return { min: Math.round(Math.min(...vals)), max: Math.round(Math.max(...vals)) };
  }, [markers]);

  const [showChoropleth,    setShowChoropleth]    = useState(false);
  const [regionData,       setRegionData]        = useState(null);
  const [choroplethLoading, setChoroplethLoading] = useState(false);

  const [satellite,   setSatellite]   = useState(false);
  const [showFilters, setShowFilters] = useState(false);
  const [mapFilters,  setMapFilters]  = useState({
    type_transaction: '', type_bien: '', prix_min: '', prix_max: '',
  });

  const typesBienOptions = useMemo(
    () => [...new Set(biens.map(b => b.type_bien).filter(Boolean))].sort(),
    [biens],
  );

  const activeFiltersCount = [
    mapFilters.type_transaction, mapFilters.type_bien,
    mapFilters.prix_min, mapFilters.prix_max,
  ].filter(Boolean).length;

  const filteredMarkers = useMemo(() => markers.filter(({ bien }) => {
    if (mapFilters.type_transaction && bien.type_transaction !== mapFilters.type_transaction) return false;
    if (mapFilters.type_bien        && bien.type_bien        !== mapFilters.type_bien)        return false;
    if (mapFilters.prix_min && bien.prix < Number(mapFilters.prix_min)) return false;
    if (mapFilters.prix_max && bien.prix > Number(mapFilters.prix_max)) return false;
    return true;
  }), [markers, mapFilters]);

  // ── 0. Charger les prix par région au premier clic choroplèthe ─────────────
  useEffect(() => {
    if (!showChoropleth || regionData) return;
    setChoroplethLoading(true);
    getPrixParRegion()
      .then(res => setRegionData(res.data))
      .catch(err => console.error('[MapPage] prix-par-region:', err))
      .finally(() => setChoroplethLoading(false));
  }, [showChoropleth, regionData]);

  // ── 1. Charger les biens ──────────────────────────────────────────────────
  useEffect(() => {
    abortRef.current = false;
    setLoading(true);

    getBiens({ limit: MAX_BIENS, page: 1 })
      .then((res) => {
        const data = res.data?.data ?? [];
        setBiens(data);
        setLoading(false);
        if (data.length > 0) startGeocoding(data);
      })
      .catch(() => {
        setError('Impossible de charger les biens. Vérifiez que le serveur est démarré.');
        setLoading(false);
      });

    return () => { abortRef.current = true; };
  }, []);

  // ── 2. Géocoder ville par ville (rate-limited) ────────────────────────────
  async function startGeocoding(biensList) {
    setGeocoding(true);

    const uniqueCities = [
      ...new Set(biensList.map(b => extractCity(b.ville)).filter(Boolean))
    ];
    setProgress({ done: 0, total: uniqueCities.length });

    const cityCoords = new Map();

    for (let i = 0; i < uniqueCities.length; i++) {
      if (abortRef.current) break;

      const city   = uniqueCities[i];
      const coords = await geocodeCity(city);
      if (coords) cityCoords.set(city, coords);
      setProgress({ done: i + 1, total: uniqueCities.length });

      if (i < uniqueCities.length - 1) await sleep(GEOCODE_DELAY);
    }

    // ── 3. Construire les markers avec jitter par ville ───────────────────
    const newMarkers = [];
    const cityCount  = new Map();

    for (const bien of biensList) {
      if (abortRef.current) break;
      const city      = extractCity(bien.ville);
      if (!city) continue;
      const baseCoords = cityCoords.get(city);
      if (!baseCoords) continue;

      const count = cityCount.get(city) ?? 0;
      cityCount.set(city, count + 1);

      newMarkers.push({
        id:     bien.id,
        coords: count === 0 ? baseCoords : applyJitter(baseCoords, bien.id),
        bien,
      });
    }

    if (!abortRef.current) setMarkers(newMarkers);
    setGeocoding(false);
  }

  // ── Écrans loading / erreur ───────────────────────────────────────────────
  if (loading) {
    return (
      <div style={{ height: 'calc(100vh - 64px)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '16px', background: 'var(--bg-main)' }}>
        <RiLoader4Line style={{ fontSize: '42px', color: 'var(--primary)', animation: 'spin 1s linear infinite' }} />
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>Chargement des biens…</p>
      </div>
    );
  }

  if (error) {
    return (
      <div style={{ height: 'calc(100vh - 64px)', display: 'flex', alignItems: 'center', justifyContent: 'center', flexDirection: 'column', gap: '12px', background: 'var(--bg-main)' }}>
        <RiAlertLine style={{ fontSize: '42px', color: 'var(--danger)' }} />
        <p style={{ color: 'var(--text-secondary)', fontSize: '15px' }}>{error}</p>
      </div>
    );
  }

  // ── Rendu principal ───────────────────────────────────────────────────────
  const pct = progress.total > 0 ? Math.round((progress.done / progress.total) * 100) : 0;

  const markerNodes = filteredMarkers.map(({ id, coords, bien }) => (
    <Marker
      key={id}
      position={coords}
      icon={getPin(bien.type_transaction)}
      ref={id === targetBienId ? targetRef : null}
    >
      <Popup minWidth={230} maxWidth={260}>
        <div style={{ fontFamily: "'DM Sans', sans-serif", padding: '2px 0' }}>
          <div style={{ display: 'flex', gap: '6px', marginBottom: '8px', flexWrap: 'wrap' }}>
            <span style={{
              fontSize: '10px', fontWeight: 700, padding: '2px 8px',
              borderRadius: '100px', textTransform: 'uppercase',
              background: bien.type_transaction === 'vente' ? '#e8ecff' : bien.type_transaction === 'location' ? '#e6faf8' : '#f3ecff',
              color:      bien.type_transaction === 'vente' ? '#4361ee' : bien.type_transaction === 'location' ? '#2ec4b6' : '#9b5de5',
            }}>
              {bien.type_transaction || 'bien'}
            </span>
            {bien.type_bien && (
              <span style={{ fontSize: '10px', color: '#888', textTransform: 'capitalize', padding: '2px 6px', background: '#f5f5f5', borderRadius: '100px' }}>
                {bien.type_bien}
              </span>
            )}
          </div>
          <p style={{ margin: '0 0 4px', fontWeight: 700, fontSize: '13px', color: '#111', lineHeight: 1.35 }}>
            {bien.titre?.length > 50 ? bien.titre.slice(0, 50) + '…' : bien.titre || 'Sans titre'}
          </p>
          <p style={{ margin: '0 0 8px', fontSize: '12px', color: '#777' }}>
            📍 {bien.ville?.split(',')[0] || '—'}
          </p>
          <p style={{ margin: '0 0 8px', fontWeight: 800, fontSize: '17px', color: '#4361ee' }}>
            {formatPrix(bien.prix)}
          </p>
          <div style={{ display: 'flex', gap: '10px', fontSize: '12px', color: '#555', marginBottom: '12px', flexWrap: 'wrap' }}>
            {bien.surface   && <span>🏠 {bien.surface} m²</span>}
            {bien.nb_pieces && <span>🚪 {bien.nb_pieces} p.</span>}
            {bien.prix_m2   && <span>📊 {Math.round(bien.prix_m2).toLocaleString()} DH/m²</span>}
          </div>

          {/* Vue de rue Mapillary — coordonnées exactes si dispo, sinon ville */}
          <StreetViewThumbnail
            lat={bien.latitude  != null ? bien.latitude  : coords[0]}
            lng={bien.longitude != null ? bien.longitude : coords[1]}
          />

          <Link
            to={`/biens/${id}`}
            style={{
              display: 'block', textAlign: 'center',
              padding: '8px 14px', borderRadius: '8px',
              background: '#4361ee', color: '#fff',
              fontSize: '13px', fontWeight: 600, textDecoration: 'none',
            }}
          >
            Voir le détail →
          </Link>
        </div>
      </Popup>
    </Marker>
  ));

  return (
    <div style={{ display: 'flex', flexDirection: 'column', height: 'calc(100vh - 64px)' }}>

      {/* ── Barre de statut + contrôles ─────────────────────────────────── */}
      <div style={{
        padding: '10px 24px',
        background: 'var(--bg-card)',
        borderBottom: '1px solid var(--border)',
        display: 'flex', alignItems: 'center', gap: '16px',
        flexShrink: 0, flexWrap: 'wrap',
        boxShadow: 'var(--shadow-sm)',
      }}>
        {/* Compteur */}
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px' }}>
          <RiMapPin2Line style={{ color: 'var(--primary)', fontSize: '18px' }} />
          <span style={{ fontWeight: 700, fontSize: '15px', color: 'var(--text-primary)' }}>
            {filteredMarkers.length} bien{filteredMarkers.length > 1 ? 's' : ''} localisé{filteredMarkers.length > 1 ? 's' : ''}
          </span>
          <span style={{ fontSize: '13px', color: 'var(--text-muted)' }}>
            {activeFiltersCount > 0 ? `filtrés sur ${markers.length}` : `sur ${biens.length} chargés`}
          </span>
        </div>

        {/* Progression géocoding */}
        {geocoding && (
          <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
            <RiLoader4Line style={{ fontSize: '15px', color: 'var(--primary)', animation: 'spin 1s linear infinite', flexShrink: 0 }} />
            <span style={{ fontSize: '13px', color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>
              Géolocalisation… {progress.done}/{progress.total} villes
            </span>
            <div style={{ width: '100px', height: '4px', background: 'var(--border)', borderRadius: '2px', flexShrink: 0 }}>
              <div style={{ height: '100%', width: `${pct}%`, background: 'var(--primary)', borderRadius: '2px', transition: 'width 0.3s ease' }} />
            </div>
          </div>
        )}

        {/* Contrôles droite */}
        <div style={{ display: 'flex', gap: '8px', alignItems: 'center', marginLeft: 'auto', flexWrap: 'wrap' }}>

          {/* Toggle clustering */}
          <button
            onClick={() => setClusterMode(c => !c)}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '7px 13px', borderRadius: 'var(--radius-sm)',
              border: '1px solid var(--border)',
              background: clusterMode ? 'var(--primary)' : 'var(--bg-card)',
              color:      clusterMode ? '#fff' : 'var(--text-secondary)',
              fontSize: '13px', fontWeight: 600, cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
          >
            <RiStackLine /> Clusters
          </button>

          {/* Toggle heatmap */}
          <button
            onClick={() => setShowHeatmap(h => !h)}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '7px 13px', borderRadius: 'var(--radius-sm)',
              border: `1px solid ${showHeatmap ? '#ff6b35' : 'var(--border)'}`,
              background: showHeatmap ? '#ff6b35' : 'var(--bg-card)',
              color:      showHeatmap ? '#fff'    : 'var(--text-secondary)',
              fontSize: '13px', fontWeight: 600, cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
          >
            🌡️ Heatmap prix/m²
          </button>

          {/* Toggle choroplèthe */}
          <button
            onClick={() => setShowChoropleth(c => !c)}
            title="Carte choroplèthe — prix moyen/m² par région"
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '7px 13px', borderRadius: 'var(--radius-sm)',
              border: `1px solid ${showChoropleth ? '#10b981' : 'var(--border)'}`,
              background: showChoropleth ? '#10b981' : 'var(--bg-card)',
              color:      showChoropleth ? '#fff'    : 'var(--text-secondary)',
              fontSize: '13px', fontWeight: 600, cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
          >
            🗺️ {choroplethLoading ? 'Chargement…' : 'Choroplèthe'}
          </button>

          {/* Toggle satellite */}
          <button
            onClick={() => setSatellite(s => !s)}
            title={satellite ? 'Passer en vue carte' : 'Passer en vue satellite'}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '7px 13px', borderRadius: 'var(--radius-sm)',
              border: `1px solid ${satellite ? '#0ea5e9' : 'var(--border)'}`,
              background: satellite ? '#0ea5e9' : 'var(--bg-card)',
              color:      satellite ? '#fff'    : 'var(--text-secondary)',
              fontSize: '13px', fontWeight: 600, cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
          >
            <RiEarthLine /> {satellite ? 'OSM' : 'Satellite'}
          </button>

          {/* Toggle filtres */}
          <button
            onClick={() => setShowFilters(f => !f)}
            style={{
              display: 'flex', alignItems: 'center', gap: '6px',
              padding: '7px 13px', borderRadius: 'var(--radius-sm)',
              border: `1px solid ${showFilters || activeFiltersCount > 0 ? 'var(--primary)' : 'var(--border)'}`,
              background: showFilters ? 'var(--primary)' : activeFiltersCount > 0 ? 'var(--primary-light,#eef2ff)' : 'var(--bg-card)',
              color:      showFilters ? '#fff' : activeFiltersCount > 0 ? 'var(--primary)' : 'var(--text-secondary)',
              fontSize: '13px', fontWeight: 600, cursor: 'pointer',
              transition: 'var(--transition-fast)',
            }}
          >
            <RiFilter3Line /> Filtres{activeFiltersCount > 0 ? ` (${activeFiltersCount})` : ''}
          </button>

          {/* Légende markers */}
          <div className="d-none d-md-flex" style={{ alignItems: 'center', gap: '14px', paddingLeft: '12px', borderLeft: '1px solid var(--border)' }}>
            {[
              { color: '#4361ee', label: 'Vente' },
              { color: '#2ec4b6', label: 'Location' },
              { color: '#9b5de5', label: 'Autre' },
            ].map(({ color, label }) => (
              <div key={label} style={{ display: 'flex', alignItems: 'center', gap: '5px', fontSize: '12px', color: 'var(--text-secondary)' }}>
                <div style={{ width: '10px', height: '10px', borderRadius: '50%', background: color }} />
                {label}
              </div>
            ))}
          </div>
        </div>
      </div>

      {/* ── Légende heatmap ─────────────────────────────────────────────── */}
      {showHeatmap && pm2Stats.max > 0 && (
        <div style={{
          padding: '8px 24px',
          background: 'var(--bg-card)',
          borderBottom: '1px solid var(--border)',
          display: 'flex', alignItems: 'center', gap: '12px',
          flexShrink: 0,
        }}>
          <span style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', whiteSpace: 'nowrap' }}>Prix/m² :</span>
          <span style={{ fontSize: '12px', color: '#00c853', fontWeight: 700, whiteSpace: 'nowrap' }}>
            {pm2Stats.min.toLocaleString('fr-MA')} DH
          </span>
          <div style={{
            flex: 1, maxWidth: '220px', height: '10px', borderRadius: '6px',
            background: 'linear-gradient(to right, #00c853, #ffeb3b, #ff9800, #f44336)',
            flexShrink: 0,
          }} />
          <span style={{ fontSize: '12px', color: '#f44336', fontWeight: 700, whiteSpace: 'nowrap' }}>
            {pm2Stats.max.toLocaleString('fr-MA')} DH
          </span>
          <span style={{ fontSize: '11px', color: 'var(--text-muted)', whiteSpace: 'nowrap' }}>— moins cher → plus cher</span>
        </div>
      )}

      {/* ── Carte ───────────────────────────────────────────────────────── */}
      <div style={{ flex: 1, position: 'relative' }}>
        <MapContainer
          center={CENTER_MAROC}
          zoom={DEFAULT_ZOOM}
          style={{ width: '100%', height: '100%' }}
          zoomControl={false}
        >
          {satellite ? (
            <TileLayer
              key="satellite"
              url="https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
              attribution='&copy; <a href="https://www.esri.com/">Esri</a> &mdash; Sources: Esri, DigitalGlobe, GeoEye, USDA FSA, USGS, AeroGRID, IGN'
              maxZoom={19}
            />
          ) : (
            <TileLayer
              key="osm"
              url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
              attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
              maxZoom={19}
            />
          )}
          <ZoomControl position="bottomright" />

          {/* Fly to bien cible */}
          {(() => {
            const t = targetBienId ? markers.find(m => m.id === targetBienId) : null;
            return t ? <FlyToMarker coords={t.coords} markerRef={targetRef} /> : null;
          })()}

          {/* Heatmap layer */}
          <HeatmapLayer markers={filteredMarkers} visible={showHeatmap} />

          {/* Choroplèthe — prix moyen/m² par région */}
          {showChoropleth && regionData && (
            <ChoroplethLayer prixParRegion={regionData} />
          )}

          {/* Markers — avec ou sans clustering */}
          {clusterMode
            ? <MarkerClusterGroup chunkedLoading>{markerNodes}</MarkerClusterGroup>
            : markerNodes
          }

        </MapContainer>

        {/* ── Panneau de filtres flottant ──────────────────────────────── */}
        {showFilters && (
          <div style={{
            position: 'absolute', top: '12px', left: '12px', zIndex: 1000,
            background: 'var(--bg-card)', borderRadius: 'var(--radius)',
            boxShadow: 'var(--shadow-lg)', padding: '16px 18px',
            minWidth: '248px', border: '1px solid var(--border)',
            fontFamily: "'DM Sans', sans-serif",
          }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '14px' }}>
              <span style={{ fontWeight: 700, fontSize: '14px', color: 'var(--text-primary)' }}>Filtres carte</span>
              <button
                onClick={() => setShowFilters(false)}
                style={{ background: 'none', border: 'none', cursor: 'pointer', color: 'var(--text-muted)', padding: '2px', display: 'flex' }}
              >
                <RiCloseLine style={{ fontSize: '18px' }} />
              </button>
            </div>

            {/* Transaction */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Transaction</label>
              <div style={{ display: 'flex', gap: '6px', flexWrap: 'wrap' }}>
                {['', 'vente', 'location'].map(v => (
                  <button
                    key={v || 'all'}
                    onClick={() => setMapFilters(f => ({ ...f, type_transaction: v }))}
                    style={{
                      padding: '5px 12px', borderRadius: '100px', fontSize: '12px', fontWeight: 600, cursor: 'pointer', border: '1px solid',
                      background: mapFilters.type_transaction === v ? 'var(--primary)' : 'transparent',
                      borderColor: mapFilters.type_transaction === v ? 'var(--primary)' : 'var(--border)',
                      color: mapFilters.type_transaction === v ? '#fff' : 'var(--text-secondary)',
                    }}
                  >
                    {v === '' ? 'Tous' : v.charAt(0).toUpperCase() + v.slice(1)}
                  </button>
                ))}
              </div>
            </div>

            {/* Type de bien */}
            <div style={{ marginBottom: '14px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Type de bien</label>
              <select
                value={mapFilters.type_bien}
                onChange={e => setMapFilters(f => ({ ...f, type_bien: e.target.value }))}
                style={{
                  width: '100%', padding: '7px 10px', borderRadius: 'var(--radius-sm)',
                  border: '1px solid var(--border)', background: 'var(--bg-card)',
                  color: 'var(--text-primary)', fontSize: '13px', cursor: 'pointer',
                }}
              >
                <option value="">Tous les types</option>
                {typesBienOptions.map(t => (
                  <option key={t} value={t}>{t.charAt(0).toUpperCase() + t.slice(1)}</option>
                ))}
              </select>
            </div>

            {/* Prix */}
            <div style={{ marginBottom: '16px' }}>
              <label style={{ fontSize: '12px', fontWeight: 600, color: 'var(--text-secondary)', display: 'block', marginBottom: '6px', textTransform: 'uppercase', letterSpacing: '0.04em' }}>Prix (DH)</label>
              <div style={{ display: 'flex', gap: '8px', alignItems: 'center' }}>
                <input
                  type="number"
                  placeholder="Min"
                  value={mapFilters.prix_min}
                  onChange={e => setMapFilters(f => ({ ...f, prix_min: e.target.value }))}
                  style={{
                    flex: 1, padding: '7px 8px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)', background: 'var(--bg-card)',
                    color: 'var(--text-primary)', fontSize: '13px', width: 0,
                  }}
                />
                <span style={{ color: 'var(--text-muted)', fontSize: '12px', flexShrink: 0 }}>—</span>
                <input
                  type="number"
                  placeholder="Max"
                  value={mapFilters.prix_max}
                  onChange={e => setMapFilters(f => ({ ...f, prix_max: e.target.value }))}
                  style={{
                    flex: 1, padding: '7px 8px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--border)', background: 'var(--bg-card)',
                    color: 'var(--text-primary)', fontSize: '13px', width: 0,
                  }}
                />
              </div>
            </div>

            {/* Résultat + Reset */}
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', paddingTop: '10px', borderTop: '1px solid var(--border)' }}>
              <span style={{ fontSize: '12px', color: 'var(--text-secondary)' }}>
                <strong>{filteredMarkers.length}</strong> bien{filteredMarkers.length > 1 ? 's' : ''}
              </span>
              {activeFiltersCount > 0 && (
                <button
                  onClick={() => setMapFilters({ type_transaction: '', type_bien: '', prix_min: '', prix_max: '' })}
                  style={{
                    padding: '5px 12px', borderRadius: 'var(--radius-sm)',
                    border: '1px solid var(--danger)', background: 'transparent',
                    color: 'var(--danger)', fontSize: '12px', fontWeight: 600, cursor: 'pointer',
                  }}
                >
                  Réinitialiser
                </button>
              )}
            </div>
          </div>
        )}

        {/* Overlay aucun résultat */}
        {!geocoding && filteredMarkers.length === 0 && markers.length > 0 && (
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            background: 'rgba(255,255,255,0.95)', borderRadius: 'var(--radius)',
            padding: '24px 32px', textAlign: 'center',
            boxShadow: 'var(--shadow-lg)', zIndex: 1000,
          }}>
            <RiFilter3Line style={{ fontSize: '36px', color: 'var(--text-muted)', marginBottom: '8px' }} />
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Aucun bien ne correspond aux filtres.<br />
              <button
                onClick={() => setMapFilters({ type_transaction: '', type_bien: '', prix_min: '', prix_max: '' })}
                style={{ background: 'none', border: 'none', color: 'var(--primary)', cursor: 'pointer', fontWeight: 600, fontSize: '14px', padding: 0 }}
              >Réinitialiser les filtres</button>
            </p>
          </div>
        )}

        {/* Overlay aucun résultat */}
        {!geocoding && markers.length === 0 && (
          <div style={{
            position: 'absolute', top: '50%', left: '50%',
            transform: 'translate(-50%, -50%)',
            background: 'rgba(255,255,255,0.95)', borderRadius: 'var(--radius)',
            padding: '24px 32px', textAlign: 'center',
            boxShadow: 'var(--shadow-lg)', zIndex: 1000,
          }}>
            <RiBuilding2Line style={{ fontSize: '36px', color: 'var(--text-muted)', marginBottom: '8px' }} />
            <p style={{ color: 'var(--text-secondary)', fontSize: '14px' }}>
              Aucun bien n'a pu être localisé.<br />
              Vérifiez la connexion au service de géolocalisation.
            </p>
          </div>
        )}
      </div>

    </div>
  );
}
