/**
 * Utilitaire Mapillary Graph API v4 — images de rue proches d'un point GPS.
 *
 * Configuration requise dans frontend/.env :
 *   VITE_MAPILLARY_ACCESS_TOKEN=MLY|xxxxxxx
 *
 * Obtenir un token : https://www.mapillary.com/developer/api-documentation
 *   1. Créer un compte Mapillary
 *   2. Dashboard → Applications → Create Application
 *   3. Copier le "Client Access Token"
 *
 * Cache module-level : chaque paire (lat, lng) arrondie à 4 décimales
 * n'est appelée qu'une seule fois, même si le popup se ferme/rouvre.
 */

const ACCESS_TOKEN = import.meta.env.VITE_MAPILLARY_ACCESS_TOKEN ?? '';
const API_BASE     = 'https://graph.mapillary.com/images';
const FIELDS       = 'id,thumb_256_url,thumb_1024_url,captured_at,compass_angle';

/** @type {Map<string, Array>} */
const _cache = new Map();

/**
 * Récupère les images Mapillary les plus proches d'un point GPS.
 *
 * @param {number} lat        Latitude décimale (WGS84)
 * @param {number} lng        Longitude décimale (WGS84)
 * @param {object} [options]
 * @param {number} [options.radiusM=150]  Rayon de recherche en mètres
 * @param {number} [options.limit=3]      Nombre max d'images retournées
 * @returns {Promise<Array>}  Tableau d'objets image Mapillary (peut être vide)
 */
export async function fetchMapillaryImages(lat, lng, { radiusM = 150, limit = 3 } = {}) {
  if (!ACCESS_TOKEN) return [];
  if (lat == null || lng == null || lat === 0 || lng === 0) return [];

  const cacheKey = `${lat.toFixed(4)},${lng.toFixed(4)}`;
  if (_cache.has(cacheKey)) return _cache.get(cacheKey);

  const url = new URL(API_BASE);
  url.searchParams.set('fields',      FIELDS);
  url.searchParams.set('closeto',     `${lng},${lat}`);  // ⚠️ longitude PUIS latitude
  url.searchParams.set('radius',      radiusM);
  url.searchParams.set('limit',       limit);
  url.searchParams.set('access_token', ACCESS_TOKEN);

  try {
    const res = await fetch(url.toString(), {
      signal: AbortSignal.timeout(6000),
    });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const json   = await res.json();
    const images = Array.isArray(json.data) ? json.data : [];
    _cache.set(cacheKey, images);
    return images;
  } catch (err) {
    if (err.name !== 'AbortError') {
      console.warn('[Mapillary] fetch error:', err.message);
    }
    _cache.set(cacheKey, []);
    return [];
  }
}

/** Vérifie si le token est configuré (pour affichage conditionnel côté UI). */
export const mapillaryEnabled = Boolean(ACCESS_TOKEN);
