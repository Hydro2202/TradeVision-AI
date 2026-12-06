// Small, failure-safe localStorage helpers (private mode / blocked storage won't crash the app).
export function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v == null ? fallback : JSON.parse(v);
  } catch { return fallback; }
}
export function save(key, value) {
  try { localStorage.setItem(key, JSON.stringify(value)); return true; } catch { return false; }
}

const HISTORY_KEY = 'tv-history';
const MAX_ITEMS = 40;

export function getHistory() { return load(HISTORY_KEY, []); }

export function addHistory(entry) {
  let list = [entry, ...getHistory()].slice(0, MAX_ITEMS);
  // If storage is full, drop the oldest items until it fits.
  while (list.length && !save(HISTORY_KEY, list)) list = list.slice(0, -1);
  return list;
}
export function removeHistory(id) {
  const list = getHistory().filter((h) => h.id !== id);
  save(HISTORY_KEY, list);
  return list;
}
export function clearHistory() { save(HISTORY_KEY, []); return []; }

const DEFAULT_SETTINGS = { apiKey: '', appPassword: '', market: '', strategy: 'smc', style: 'auto', risk: 'balanced', account: '', riskPct: '1', drawOnChart: true };
export const getSettings = () => ({ ...DEFAULT_SETTINGS, ...load('tv-settings', {}) });
export const saveSettings = (s) => save('tv-settings', s);
