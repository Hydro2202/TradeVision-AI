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

// ---- History ----
// The full list lives in memory (a signed-in account can hold more than fits in localStorage);
// the local copy keeps as many of the newest entries as storage allows.
const HISTORY_KEY = 'tv-history';
const MAX_LOCAL = 60;
let history = load(HISTORY_KEY, []);
const byNewest = (a, b) => (b.at || 0) - (a.at || 0);

const historyListeners = new Set();

function persist() {
  let list = history.slice(0, MAX_LOCAL);
  while (list.length && !save(HISTORY_KEY, list)) list = list.slice(0, -1);
  historyListeners.forEach((fn) => fn(history));
  return history;
}

export const getHistory = () => history;
export function subscribeHistory(fn) { historyListeners.add(fn); return () => historyListeners.delete(fn); }

export function setHistory(list) {
  history = [...list].sort(byNewest);
  return persist();
}

export function addHistory(entry) {
  history = [entry, ...history.filter((h) => h.id !== entry.id)].sort(byNewest);
  return persist();
}

// Replace an entry (e.g. after a confirmation chart or chat message was added).
export function updateHistory(entry) {
  history = history.some((h) => h.id === entry.id)
    ? history.map((h) => (h.id === entry.id ? entry : h))
    : [entry, ...history].sort(byNewest);
  return persist();
}

export function removeHistory(id) {
  history = history.filter((h) => h.id !== id);
  return persist();
}
export function clearHistory() { history = []; return persist(); }

const DEFAULT_SETTINGS = {
  provider: '', apiKeys: {}, aiModels: {}, appPassword: '', market: '', strategy: 'smc', style: 'auto', risk: 'balanced', account: '', riskPct: '1',
  drawOnChart: true, tradeType: 'auto', leverage: 10,
};
export function getSettings() {
  const { apiKey, ...s } = load('tv-settings', {});
  // Older versions stored a single Gemini key.
  if (apiKey && !s.apiKeys) { s.provider = 'gemini'; s.apiKeys = { gemini: apiKey }; }
  return { ...DEFAULT_SETTINGS, ...s };
}
// The AI chosen in Settings. An empty provider means "use the server's AI".
export function currentAI(s = getSettings()) {
  return { provider: s.provider, key: s.apiKeys[s.provider] || '', model: s.aiModels[s.provider] || '' };
}
export const saveSettings = (s) => save('tv-settings', s);
