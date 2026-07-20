const KEY = 'immo_compare_ids';
const MAX = 3;

export function getCompareIds() {
  try { return JSON.parse(localStorage.getItem(KEY) ?? '[]'); }
  catch { return []; }
}

export function addToCompare(id) {
  const ids = getCompareIds();
  if (ids.includes(id)) return 'already';
  if (ids.length >= MAX) return 'full';
  localStorage.setItem(KEY, JSON.stringify([...ids, id]));
  window.dispatchEvent(new Event('compareChange'));
  return 'added';
}

export function removeFromCompare(id) {
  const ids = getCompareIds().filter(i => i !== id);
  localStorage.setItem(KEY, JSON.stringify(ids));
  window.dispatchEvent(new Event('compareChange'));
}

export function clearCompare() {
  localStorage.removeItem(KEY);
  window.dispatchEvent(new Event('compareChange'));
}

export function isInCompare(id) {
  return getCompareIds().includes(Number(id));
}
