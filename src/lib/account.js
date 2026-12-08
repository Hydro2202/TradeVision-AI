// Accounts and cloud history. Signed-in users get their history (and chart screenshots) on every device.
// History is always kept locally first, then pushed to the server in the background; syncHistory() merges both ways.
import { load, save, getSettings, getHistory, setHistory, updateHistory, removeHistory, clearHistory } from './storage.js';
import { getImage, putImage, clearImages, entryImageKeys, deleteEntryImages } from './imagestore.js';

const SESSION_KEY = 'tv-session';
const DELETED_KEY = 'tv-deleted'; // deletions made while offline, sent on the next sync

let session = load(SESSION_KEY, null);
const listeners = new Set();

export const getSession = () => session;
export function onSessionChange(fn) { listeners.add(fn); return () => listeners.delete(fn); }
function setSession(s) {
  session = s;
  if (s) save(SESSION_KEY, s); else try { localStorage.removeItem(SESSION_KEY); } catch { /* ignore */ }
  listeners.forEach((fn) => fn(s));
}

export const authHeaders = () => (session?.token ? { Authorization: `Bearer ${session.token}` } : {});

async function call(path, { method = 'GET', json, form, headers = {} } = {}) {
  const h = { ...authHeaders(), ...headers };
  let body;
  if (json !== undefined) { h['Content-Type'] = 'application/json'; body = JSON.stringify(json); }
  if (form) body = form;
  let res;
  try {
    res = await fetch(`/api${path}`, { method, headers: h, body });
  } catch {
    throw new Error('Cannot reach the TradeVision server. Check your connection.');
  }
  if (!res.ok) {
    const data = await res.json().catch(() => ({}));
    // The session expired or was revoked: sign out, but keep this device's history.
    if (res.status === 401 && session && !path.startsWith('/auth/')) setSession(null);
    const err = new Error(data.error || `Request failed (${res.status})`);
    err.status = res.status;
    throw err;
  }
  return (res.headers.get('content-type') || '').includes('json') ? res.json() : res.blob();
}

// ---- Sign in / out ----
export async function register(username, password) {
  const { appPassword } = getSettings();
  const s = await call('/auth/register', {
    method: 'POST', json: { username, password }, headers: appPassword ? { 'x-app-password': appPassword } : {},
  });
  setSession(s);
  await syncHistory().catch(() => {});
  return s;
}

export async function login(username, password) {
  const s = await call('/auth/login', { method: 'POST', json: { username, password } });
  setSession(s);
  await syncHistory().catch(() => {});
  return s;
}

// Signing out removes this account's history from the device; it stays safe in the account.
export async function logout() {
  await call('/auth/logout', { method: 'POST' }).catch(() => {});
  setSession(null);
  save(DELETED_KEY, []);
  clearHistory();
  await clearImages();
}

// ---- History ----
async function pushEntry(entry, imageKeys = []) {
  const { synced: _synced, ...data } = entry;
  await call(`/history/${encodeURIComponent(entry.id)}`, { method: 'PUT', json: data });
  for (const key of imageKeys) {
    const blob = await getImage(key);
    if (!blob) continue;
    const fd = new FormData();
    fd.append('image', blob, 'chart.jpg');
    await call(`/images/${encodeURIComponent(key)}`, { method: 'PUT', form: fd }).catch(() => {});
  }
  // Mark as synced, unless it was changed again while uploading.
  const cur = getHistory().find((h) => h.id === entry.id);
  if (cur && (cur.updatedAt || cur.at) === (entry.updatedAt || entry.at)) updateHistory({ ...cur, synced: true });
}

// Save a new or changed entry locally, then upload it (and any new screenshots) when signed in.
export function saveEntry(entry, newImageKeys = []) {
  const e = { ...entry, updatedAt: Date.now(), synced: false };
  updateHistory(e);
  if (session) pushEntry(e, newImageKeys).catch(() => { /* retried by the next syncHistory() */ });
  return e;
}

export async function deleteEntry(entry) {
  removeHistory(entry.id);
  deleteEntryImages(entry);
  if (!session) return;
  try {
    await call(`/history/${encodeURIComponent(entry.id)}`, { method: 'DELETE' });
  } catch {
    save(DELETED_KEY, [...new Set([...load(DELETED_KEY, []), entry.id])]);
  }
}

export async function deleteAllEntries() {
  if (session) await call('/history', { method: 'DELETE' });
  clearHistory();
  await clearImages();
}

let syncing = null;
export function syncHistory() {
  if (!session) return Promise.resolve(getHistory());
  syncing ||= doSync().finally(() => { syncing = null; });
  return syncing;
}

async function doSync() {
  const deleted = load(DELETED_KEY, []);
  for (const id of deleted) await call(`/history/${encodeURIComponent(id)}`, { method: 'DELETE' }).catch(() => {});
  if (deleted.length) save(DELETED_KEY, []);

  const { items = [] } = await call('/history');
  const remote = new Map(items.filter((e) => e?.id).map((e) => [e.id, e]));
  const merged = [];
  const toPush = [];
  for (const l of getHistory()) {
    const r = remote.get(l.id);
    if (r) {
      remote.delete(l.id);
      if ((l.updatedAt || l.at) > (r.updatedAt || r.at)) { merged.push(l); toPush.push(l); } else merged.push({ ...r, synced: true });
    } else if (l.synced) {
      deleteEntryImages(l); // deleted on another device
    } else {
      merged.push(l); // made on this device (or before signing in): upload it
      toPush.push(l);
    }
  }
  for (const r of remote.values()) merged.push({ ...r, synced: true });
  const list = setHistory(merged);
  for (const e of toPush) await pushEntry(e, entryImageKeys(e)).catch(() => {});
  return list;
}

// A chart screenshot from this device, or downloaded from the account (then cached on this device).
export async function loadImage(key) {
  const local = await getImage(key);
  if (local) return local;
  if (!session) return null;
  try {
    const blob = await call(`/images/${encodeURIComponent(key)}`);
    if (blob instanceof Blob && blob.size) { putImage(key, blob); return blob; }
  } catch { /* not uploaded */ }
  return null;
}
