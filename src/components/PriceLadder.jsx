import { toNum } from '../lib/api.js';

// Visual vertical ladder of SL / Entry / TPs scaled to real prices.
export default function PriceLadder({ plan }) {
  const points = [
    { key: 'SL', label: 'Stop Loss', value: plan.stopLoss, tone: 'sell' },
    { key: 'EN', label: 'Entry', value: plan.entry || plan.entryZoneHigh || plan.entryZoneLow, tone: 'brand' },
    ...(plan.takeProfits || []).map((t) => ({ key: t.label, label: t.label, value: t.price, tone: 'buy' })),
  ].map((p) => ({ ...p, n: toNum(p.value) })).filter((p) => Number.isFinite(p.n));

  if (points.length < 2) return null;
  const nums = points.map((p) => p.n);
  const max = Math.max(...nums), min = Math.min(...nums);
  const span = max - min || 1;
  const y = (n) => 6 + ((max - n) / span) * 88; // percent from top
  const entry = points.find((p) => p.key === 'EN');
  const sl = points.find((p) => p.key === 'SL');

  const color = { sell: 'var(--sell)', brand: 'var(--brand)', buy: 'var(--buy)' };

  return (
    <div className="relative h-56 w-full select-none rounded-xl border border-line bg-surface-2/50">
      {/* risk & reward zones */}
      {entry && sl && (
        <div className="absolute inset-x-[34%] rounded-sm bg-sell/15"
          style={{ top: `${Math.min(y(entry.n), y(sl.n))}%`, height: `${Math.abs(y(entry.n) - y(sl.n))}%` }} />
      )}
      {entry && points.filter((p) => p.tone === 'buy').length > 0 && (() => {
        const far = points.filter((p) => p.tone === 'buy').reduce((a, b) => (Math.abs(b.n - entry.n) > Math.abs(a.n - entry.n) ? b : a));
        return (
          <div className="absolute inset-x-[34%] rounded-sm bg-buy/15"
            style={{ top: `${Math.min(y(entry.n), y(far.n))}%`, height: `${Math.abs(y(entry.n) - y(far.n))}%` }} />
        );
      })()}
      {points.map((p) => (
        <div key={p.key + p.value} className="absolute inset-x-0 flex items-center" style={{ top: `${y(p.n)}%`, transform: 'translateY(-50%)' }}>
          <span className="w-[34%] truncate pl-3 text-xs font-semibold" style={{ color: color[p.tone] }}>{p.label}</span>
          <span className="h-px flex-1" style={{ background: color[p.tone], opacity: 0.9 }} />
          <span className="num w-[34%] pr-3 text-right text-xs font-semibold">{p.value}</span>
        </div>
      ))}
    </div>
  );
}
