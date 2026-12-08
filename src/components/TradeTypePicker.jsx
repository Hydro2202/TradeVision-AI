import { AlertTriangle } from 'lucide-react';
import { TRADE_TYPES, LEVERAGE_PRESETS, MAX_LEVERAGE, clampLeverage } from '../lib/options.js';
import { inputCls } from './ui.jsx';

// Spot / Futures switch, plus a leverage picker for futures.
export default function TradeTypePicker({ tradeType, setTradeType, leverage, setLeverage, compact = false }) {
  const lev = clampLeverage(leverage);
  return (
    <div className="space-y-3">
      <div className="grid grid-cols-3 gap-2">
        {TRADE_TYPES.map((t) => {
          const on = tradeType === t.id;
          return (
            <button key={t.id} type="button" onClick={() => setTradeType(t.id)} aria-pressed={on}
              className={`rounded-xl border p-2.5 text-left transition ${on ? 'border-brand bg-brand/10 ring-2 ring-brand/15' : 'border-line hover:border-muted/40'}`}>
              <div className={`text-sm font-semibold ${on ? 'text-brand' : ''}`}>{t.label}</div>
              {!compact && <div className="mt-0.5 text-[11px] leading-snug text-muted">{t.desc}</div>}
            </button>
          );
        })}
      </div>

      {tradeType === 'futures' && (
        <div className="fade-up space-y-2.5 rounded-xl border border-line bg-surface-2/40 p-3">
          <div className="flex items-center justify-between gap-3">
            <span className="text-sm font-semibold">Leverage</span>
            <div className="flex items-center gap-1.5">
              <input type="number" min={1} max={MAX_LEVERAGE} inputMode="numeric" value={lev} aria-label="Leverage"
                onChange={(e) => setLeverage(clampLeverage(e.target.value))}
                className={`${inputCls} num w-20 py-1.5 text-right font-semibold`} />
              <span className="text-sm font-bold text-muted">x</span>
            </div>
          </div>
          <input type="range" min={1} max={MAX_LEVERAGE} value={lev} onChange={(e) => setLeverage(clampLeverage(e.target.value))}
            className="w-full accent-[var(--brand)]" aria-label="Leverage slider" />
          <div className="flex flex-wrap gap-1.5">
            {LEVERAGE_PRESETS.map((p) => (
              <button key={p} type="button" onClick={() => setLeverage(p)}
                className={`num rounded-lg border px-2 py-0.5 text-xs font-semibold ${lev === p ? 'border-brand bg-brand/10 text-brand' : 'border-line text-muted hover:text-text'}`}>
                {p}x
              </button>
            ))}
          </div>
          <p className={`flex items-start gap-1.5 text-[11px] leading-snug ${lev >= 20 ? 'text-wait' : 'text-muted'}`}>
            {lev >= 20 && <AlertTriangle size={13} className="mt-px shrink-0" />}
            At {lev}x a ~{(100 / lev).toFixed(lev >= 20 ? 2 : 1)}% move against you liquidates the position. The AI checks that your stop is hit first.
          </p>
        </div>
      )}
    </div>
  );
}
