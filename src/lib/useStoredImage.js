import { useEffect, useState } from 'react';
import { loadImage } from './account.js';

// Object URL for a saved chart screenshot (from this device, or downloaded from the account).
export function useStoredImage(key, fallback = null) {
  const [url, setUrl] = useState(null);
  useEffect(() => {
    if (!key) return undefined;
    let alive = true;
    let objectUrl;
    loadImage(key).then((blob) => {
      if (alive && blob) { objectUrl = URL.createObjectURL(blob); setUrl(objectUrl); }
    });
    return () => { alive = false; setUrl(null); if (objectUrl) URL.revokeObjectURL(objectUrl); };
  }, [key]);
  return url || fallback;
}

// Compact JSON of an entry (settings, analysis, confirmations) for the AI. Drawings are left out.
export function entryContext(entry, maxChars = 55000) {
  const strip = (r = {}) => { const { drawings: _d, ...rest } = r; return rest; };
  const ctx = {
    type: entry.mode === 'review' ? 'Review of the trader\'s own analysis' : 'AI chart analysis',
    analyzedAt: new Date(entry.at).toISOString(),
    settings: entry.input,
    analysis: strip(entry.result),
    confirmationCharts: (entry.confirmations || []).map((c) => ({ at: new Date(c.at).toISOString(), note: c.note || '', result: strip(c.result) })),
  };
  let text = JSON.stringify(ctx);
  if (text.length > maxChars) {
    ctx.confirmationCharts = ctx.confirmationCharts.map((c) => ({ at: c.at, status: c.result.status, recommendation: c.result.recommendation, updatedPlan: c.result.updatedPlan }));
    text = JSON.stringify(ctx).slice(0, maxChars);
  }
  return text;
}
