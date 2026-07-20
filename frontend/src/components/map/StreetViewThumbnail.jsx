/**
 * StreetViewThumbnail — Miniature de rue Mapillary dans un popup Leaflet.
 *
 * États :
 *   undefined → chargement en cours  (skeleton)
 *   null      → aucune image trouvée (fallback discret)
 *   object    → image affichée       (cliquable → mapillary.com)
 *
 * Si VITE_MAPILLARY_ACCESS_TOKEN n'est pas défini → le composant
 * ne rend rien (return null) pour ne pas polluer le popup.
 */
import { useState, useEffect } from 'react';
import { fetchMapillaryImages, mapillaryEnabled } from '../../utils/mapillary';

const THUMB_HEIGHT = '90px';

export default function StreetViewThumbnail({ lat, lng }) {
  const [img, setImg] = useState(undefined);

  useEffect(() => {
    if (!mapillaryEnabled || lat == null || lng == null) {
      setImg(null);
      return;
    }
    let active = true;
    fetchMapillaryImages(lat, lng).then(imgs => {
      if (active) setImg(imgs[0] ?? null);
    });
    return () => { active = false; };
  }, [lat, lng]);

  if (!mapillaryEnabled) return null;

  // ── Skeleton de chargement ─────────────────────────────────────────────────
  if (img === undefined) {
    return (
      <div style={{
        height: THUMB_HEIGHT,
        borderRadius: '8px',
        marginBottom: '10px',
        background: 'linear-gradient(90deg, #f3f4f6 25%, #e5e7eb 50%, #f3f4f6 75%)',
        backgroundSize: '200% 100%',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '11px',
        color: '#9ca3af',
        gap: '5px',
      }}>
        <span style={{ animation: 'spin 1.2s linear infinite', display: 'inline-block' }}>⏳</span>
        Vue de rue…
      </div>
    );
  }

  // ── Fallback : aucune image dans le rayon ──────────────────────────────────
  if (img === null) {
    return (
      <div style={{
        height: '52px',
        borderRadius: '8px',
        marginBottom: '10px',
        background: '#f9fafb',
        border: '1px dashed #e5e7eb',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        fontSize: '11px',
        color: '#d1d5db',
        gap: '5px',
      }}>
        📷 Aucune vue disponible
      </div>
    );
  }

  // ── Image trouvée ─────────────────────────────────────────────────────────
  const mapillaryLink = `https://www.mapillary.com/app/?pKey=${img.id}`;

  return (
    <a
      href={mapillaryLink}
      target="_blank"
      rel="noopener noreferrer"
      title="Ouvrir sur Mapillary"
      style={{
        display: 'block',
        position: 'relative',
        marginBottom: '10px',
        borderRadius: '8px',
        overflow: 'hidden',
        textDecoration: 'none',
        flexShrink: 0,
      }}
    >
      <img
        src={img.thumb_256_url}
        alt="Vue de rue"
        style={{
          width: '100%',
          height: THUMB_HEIGHT,
          objectFit: 'cover',
          display: 'block',
        }}
        loading="lazy"
      />

      {/* Bandeau bas avec branding + CTA */}
      <div style={{
        position: 'absolute',
        bottom: 0, left: 0, right: 0,
        background: 'linear-gradient(transparent, rgba(0,0,0,0.60))',
        padding: '18px 8px 5px',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'space-between',
      }}>
        <span style={{ color: '#fff', fontSize: '9.5px', fontWeight: 700, letterSpacing: '0.02em' }}>
          📷 Mapillary
        </span>
        <span style={{ color: 'rgba(255,255,255,.75)', fontSize: '9px' }}>
          Ouvrir →
        </span>
      </div>
    </a>
  );
}
