import axios from 'axios';

const BASE_URL = import.meta.env.VITE_API_URL ?? '/api';

const api = axios.create({
  baseURL: BASE_URL,
  headers: { 'Content-Type': 'application/json' },
});

// ── BIENS ──────────────────────────────────────────────
export const getBiens = (params = {}) =>
  api.get('/biens/', { params });

export const getBien = (id) =>
  api.get(`/biens/${id}`);

export const searchBiens = (q) =>
  api.get('/biens/search', { params: { q } });

export const getBonnesAffaires = (seuil_pct = 15, limit = 20) =>
  api.get('/biens/bonnes-affaires', { params: { seuil_pct, limit } });

export const getVilles = () =>
  api.get('/biens/villes');

export const getQuartiers = (ville) =>
  api.get('/biens/quartiers', { params: { ville } });

// ── ANALYSES ───────────────────────────────────────────
export const lancerAnalyse = (bien_id) =>
  api.post('/analyses/', { bien_id });

export const getAnalyse = (id) =>
  api.get(`/analyses/${id}`);

export const getAnalyseStatus = (id) =>
  api.get(`/analyses/${id}/status`);

export const getAnalyseBien = (bien_id) =>
  api.get(`/analyses/bien/${bien_id}`);

// ── STATS ──────────────────────────────────────────────
export const getStatsMarche = () =>
  api.get('/stats/marche');

export const getPrixParRegion = () =>
  api.get('/stats/prix-par-region');

export const getStatsVille = (ville) =>
  api.get(`/stats/ville/${ville}`);

export const compareVilles = (ville1, ville2) =>
  api.get('/stats/compare', { params: { ville1, ville2 } });

// ── FAVORIS ────────────────────────────────────────────
export const getFavoris = () =>
  api.get('/favoris/');

export const addFavori = (bien_id) =>
  api.post(`/favoris/${bien_id}`);

export const removeFavori = (bien_id) =>
  api.delete(`/favoris/${bien_id}`);

export const checkFavori = (bien_id) =>
  api.get(`/favoris/${bien_id}/check`);

export const updateNoteFavori = (bien_id, note) =>
  api.patch(`/favoris/${bien_id}/note`, { note });

// ── CHAT ───────────────────────────────────────────────
export const sendChatMessage = (message, historique = []) =>
  api.post('/chat/', { message, historique });

// ── COMPARATEUR ────────────────────────────────────────
export const comparerBiens = (bien_ids) =>
  api.post('/comparer/', { bien_ids });

// ── RECHERCHE SÉMANTIQUE ───────────────────────────────────────
export const searchSemantic = (q, params = {}) =>
  api.get('/biens/semantic', { params: { q, ...params } });

export const getSemanticStatus = () =>
  api.get('/biens/semantic/status');

// ── EXPORT EXCEL ───────────────────────────────────────
export const exportExcelBiens = (ids) =>
  api.get('/export/excel', { params: { ids: ids.join(',') }, responseType: 'blob' });

export async function downloadExcelBiens(ids) {
  const res  = await exportExcelBiens(ids);
  const url  = URL.createObjectURL(new Blob([res.data], {
    type: 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet',
  }));
  const link = document.createElement('a');
  link.href     = url;
  link.download = 'export_biens.xlsx';
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

export default api;
