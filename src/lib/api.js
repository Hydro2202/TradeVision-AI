import { getSettings, currentAI } from './storage.js';
import { authHeaders } from './account.js';

function requestHeaders() {
  const headers = { ...authHeaders() };
  const { appPassword } = getSettings();
  const { provider, key, model } = currentAI();
  if (provider) headers['x-ai-provider'] = provider;
  if (key) headers['x-ai-key'] = key;
  if (key && model) headers['x-ai-model'] = model;
  if (appPassword) headers['x-app-password'] = appPassword;
  return headers;
}

// body: FormData (file upload) or a plain object (sent as JSON)
async function post(path, body, signal) {
  const json = !(body instanceof FormData);
  let res;
  try {
    res = await fetch(path, {
      method: 'POST',
      body: json ? JSON.stringify(body) : body,
      headers: { ...requestHeaders(), ...(json ? { 'Content-Type': 'application/json' } : {}) },
      signal,
    });
  } catch (e) {
    if (e.name === 'AbortError') throw e;
    throw new Error('Cannot reach the TradeVision server. Check your internet connection or that the server is running.');
  }
  const data = await res.json().catch(() => ({}));
  if (!res.ok) throw new Error(data.error || `Request failed (${res.status})`);
  return data;
}

// images: [{ file }] (from the upload zone) or Blobs
export function analyzeChart({ images, fields, signal }) {
  const fd = new FormData();
  images.forEach((img) => fd.append('images', img.file || img, 'chart.jpg'));
  Object.entries(fields).forEach(([k, v]) => v != null && fd.append(k, v));
  return post('/api/analyze', fd, signal);
}

async function toBase64(blob) {
  const bytes = new Uint8Array(await blob.arrayBuffer());
  let bin = '';
  for (let i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode(...bytes.subarray(i, i + 0x8000));
  return btoa(bin);
}

// Ask a follow-up question about an analysis. messages: [{ role: 'user' | 'model', text }], images: Blobs
export async function askChat({ context, messages, images = [], signal }) {
  const encoded = await Promise.all(images.filter(Boolean).slice(0, 2).map((b) => toBase64(b).catch(() => null)));
  return post('/api/chat', {
    context,
    messages: messages.slice(-24).map(({ role, text }) => ({ role, text })),
    images: encoded.filter(Boolean),
  }, signal);
}

// Checks the API key chosen in Settings and returns the models it can use.
export const fetchModels = () => post('/api/models', {}).then((d) => d.models);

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

// Futures math for a plan (isolated margin, linear contracts, ~0.5% maintenance margin).
const MMR = 0.005;
export function leverageMath(plan, leverage) {
  const e = toNum(plan?.entry || plan?.entryZoneHigh);
  const sl = toNum(plan?.stopLoss);
  const lev = Math.max(1, Number(leverage) || 1);
  if (!Number.isFinite(e) || e <= 0) return null;
  const long = plan?.action === 'SELL' ? false : plan?.action === 'BUY' ? true : !(sl > e);
  const liq = long ? e * (1 - 1 / lev + MMR) : e * (1 + 1 / lev - MMR);
  const stopPct = Number.isFinite(sl) ? Math.abs(e - sl) / e * 100 : NaN;
  const tp = toNum(plan?.takeProfits?.at(-1)?.price);
  const tpPct = Number.isFinite(tp) ? Math.abs(tp - e) / e * 100 : NaN;
  const liqBeforeStop = Number.isFinite(sl) && (long ? liq >= sl : liq <= sl);
  // Highest leverage where liquidation stays beyond the stop with a 20% buffer.
  const maxSafe = stopPct > 0 ? Math.max(1, Math.floor(100 / (stopPct * 1.2 + MMR * 100))) : NaN;
  return { entry: e, long, lev, liq, stopPct, lossAtStop: stopPct * lev, tpPct, roeAtTp: tpPct * lev, liqBeforeStop, maxSafe };
}
