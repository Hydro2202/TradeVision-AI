import { getSettings } from './storage.js';

export async function analyzeChart({ images, fields, signal }) {
  const fd = new FormData();
  images.forEach((img) => fd.append('images', img.file));
  Object.entries(fields).forEach(([k, v]) => v != null && fd.append(k, v));

  const headers = {};
  const { apiKey, appPassword } = getSettings();
  if (apiKey?.trim()) headers['x-gemini-key'] = apiKey.trim();
  if (appPassword) headers['x-app-password'] = appPassword;

  let res;
  try {
    res = await fetch('/api/analyze', { method: 'POST', body: fd, headers, signal });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Cannot reach the TradeVision server. Check your internet connection or that the server is running.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

export async function getHealth() {
  try {
    const r = await fetch('/api/health');
    return r.ok ? r.json() : null;
  } catch { return null; }
}

// ---- number helpers used by the UI ----
export function toNum(v) {
  if (v == null) return NaN;
  const m = String(v).replace(/,/g, '').match(/-?\d+(\.\d+)?/);
  return m ? Number(m[0]) : NaN;
}
export function decimals(v) {
  const m = String(v ?? '').replace(/,/g, '').match(/\.(\d+)/);
  return m ? m[1].length : 0;
}
export function fmt(n, d = 2) {
  if (!Number.isFinite(n)) return '—';
  return n.toLocaleString(undefined, { minimumFractionDigits: d, maximumFractionDigits: d });
}
