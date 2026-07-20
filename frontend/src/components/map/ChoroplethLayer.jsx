/**
 * ChoroplethLayer — Carte choroplèthe des régions marocaines par prix moyen/m².
 * Utilise L.geoJSON (Leaflet impératif) via useMap() pour un contrôle fin du style.
 * GeoJSON source : geoBoundaries MAR ADM1 (shapeName = nom de région).
 */
import { useEffect, useRef } from 'react';
import { useMap } from 'react-leaflet';
import L from 'leaflet';

const GEOJSON_URL =
  'https://raw.githubusercontent.com/wmgeolab/geoBoundaries/main/' +
  'releaseData/gbOpen/MAR/ADM1/geoBoundaries-MAR-ADM1.geojson';

// ── Normalisation pour matching flexible des noms de régions ────────────────
function normalize(str) {
  return str
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/['\-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function matchRegion(geoName, prixMap) {
  if (!geoName) return null;
  if (prixMap[geoName] !== undefined) return prixMap[geoName];
  const normGeo = normalize(geoName);
  for (const [key, val] of Object.entries(prixMap)) {
    if (normalize(key) === normGeo) return val;
  }
  for (const [key, val] of Object.entries(prixMap)) {
    const normKey = normalize(key);
    if (normKey.includes(normGeo) || normGeo.includes(normKey)) return val;
  }
  return null;
}

// ── Gradient vert → jaune → rouge ────────────────────────────────────────────
function getColor(value, min, max) {
  if (value == null) return '#d1d5db';
  const t = Math.max(0, Math.min(1, (value - min) / (max - min || 1)));
  if (t < 0.5) {
    const s = t * 2;
    return `rgb(${Math.round(74 + s * 176)},${Math.round(222 - s * 18)},${Math.round(128 - s * 107)})`;
  }
  const s = (t - 0.5) * 2;
  return `rgb(${Math.round(250 - s * 11)},${Math.round(204 - s * 136)},${Math.round(21 + s * 47)})`;
}

// ── Composant principal ───────────────────────────────────────────────────────
export default function ChoroplethLayer({ prixParRegion }) {
  const map        = useMap();
  const layerRef   = useRef(null);
  const legendRef  = useRef(null);

  useEffect(() => {
    if (!prixParRegion || Object.keys(prixParRegion).length === 0) return;

    const values = Object.values(prixParRegion).filter(v => v > 0);
    const min    = values.length ? Math.min(...values) : 0;
    const max    = values.length ? Math.max(...values) : 1;
    let cancelled = false;

    // ── 1. Fetch GeoJSON ─────────────────────────────────────────────────────
    fetch(GEOJSON_URL)
      .then(r => r.json())
      .then(geojson => {
        if (cancelled) return;

        // Nettoyer couche précédente
        if (layerRef.current) { layerRef.current.remove(); layerRef.current = null; }

        layerRef.current = L.geoJSON(geojson, {
          // ── Style par région ────────────────────────────────────────────────
          style: feature => {
            const name = feature.properties?.shapeName ?? '';
            const prix = matchRegion(name, prixParRegion);
            return {
              fillColor:   getColor(prix, min, max),
              fillOpacity: prix != null ? 0.72 : 0.18,
              color:       '#ffffff',
              weight:      2,
              opacity:     0.9,
            };
          },
          // ── Tooltip hover + mise en évidence ────────────────────────────────
          onEachFeature: (feature, layer) => {
            const name = feature.properties?.shapeName ?? 'Région';
            const prix = matchRegion(name, prixParRegion);
            layer.bindTooltip(
              `<div style="font-family:'DM Sans',sans-serif;padding:4px 2px;min-width:160px">
                <div style="font-weight:700;font-size:13px;color:#111;margin-bottom:4px">${name}</div>
                ${prix != null
                  ? `<div style="font-size:15px;font-weight:800;color:#4361ee">
                       ${prix.toLocaleString('fr-MA')} <span style="font-size:11px;font-weight:500;color:#666">DH/m²</span>
                     </div>`
                  : `<div style="font-size:12px;color:#9ca3af;font-style:italic">Données insuffisantes</div>`}
              </div>`,
              { sticky: true, direction: 'top', offset: [0, -4] }
            );
            layer.on({
              mouseover: e => e.target.setStyle({ weight: 3.5, fillOpacity: 0.88 }),
              mouseout:  e => layerRef.current?.resetStyle(e.target),
            });
          },
        }).addTo(map);

        // Centrer la vue sur le Maroc
        try { map.fitBounds(layerRef.current.getBounds(), { padding: [24, 24] }); }
        catch (_) {}
      })
      .catch(err => console.error('[ChoroplethLayer] GeoJSON fetch error:', err));

    // ── 2. Légende ──────────────────────────────────────────────────────────
    const legend = L.control({ position: 'bottomleft' });
    legend.onAdd = () => {
      const div    = L.DomUtil.create('div');
      const steps  = [0, 0.25, 0.5, 0.75, 1].map(t => {
        const v = Math.round(min + (max - min) * t);
        return `<div style="display:flex;align-items:center;gap:8px;margin:3px 0">
          <div style="width:20px;height:11px;border-radius:3px;background:${getColor(v, min, max)};border:1px solid rgba(0,0,0,.08)"></div>
          <span style="font-size:11px;color:#374151">${v.toLocaleString('fr-MA')} DH/m²</span>
        </div>`;
      });

      div.innerHTML = `
        <div style="
          background:white;padding:14px 16px;
          border-radius:12px;
          box-shadow:0 4px 20px rgba(0,0,0,.16);
          font-family:'DM Sans',sans-serif;
          min-width:190px;
          border:1px solid rgba(0,0,0,.06)
        ">
          <div style="font-weight:700;font-size:13px;color:#111;margin-bottom:10px">
            📍 Prix moyen / m²
          </div>
          <div style="height:11px;background:linear-gradient(to right,#4ade80,#facc15,#ef4444);
                      border-radius:6px;margin-bottom:6px"></div>
          <div style="display:flex;justify-content:space-between;font-size:10px;color:#6b7280;margin-bottom:10px">
            <span>${min.toLocaleString('fr-MA')} DH</span>
            <span>${max.toLocaleString('fr-MA')} DH</span>
          </div>
          ${steps.join('')}
          <div style="display:flex;align-items:center;gap:8px;margin-top:10px;
                      padding-top:8px;border-top:1px solid #f3f4f6">
            <div style="width:20px;height:11px;border-radius:3px;background:#d1d5db;border:1px solid rgba(0,0,0,.08)"></div>
            <span style="font-size:11px;color:#9ca3af">Données insuffisantes</span>
          </div>
        </div>`;
      return div;
    };
    legend.addTo(map);
    legendRef.current = legend;

    return () => {
      cancelled = true;
      if (layerRef.current)  { layerRef.current.remove();  layerRef.current  = null; }
      if (legendRef.current) { legendRef.current.remove(); legendRef.current = null; }
    };
  }, [prixParRegion, map]);

  return null;
}
