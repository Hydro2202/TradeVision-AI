import { Gauge, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Card, CardTitle, Badge } from './ui.jsx';
import { leverageMath, fmt, decimals } from '../lib/api.js';

// Futures risk for a trade plan: the app's own liquidation / ROE math plus the AI's leverage advice.
export default function LeverageCard({ plan, input = {}, futures }) {
  if (input.tradeType === 'spot') {
    return (
      <Card className="flex items-start gap-3 p-4">
        <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand"><Gauge size={16} /></span>
        <div className="text-sm">
          <b>Spot trade</b>
          <p className="text-muted">No leverage and no liquidation: you own the asset. Shorts are not possible, so bearish setups are shown as WAIT with a lower buy zone.</p>
        </div>
      </Card>
    );
  }
  if (input.tradeType !== 'futures') return null;

  const lev = input.leverage || 1;
  const m = plan?.action !== 'WAIT' || plan?.entry ? leverageMath(plan, lev) : null;
  const d = Math.max(decimals(plan?.entry), decimals(plan?.stopLoss), 2);
  const tooHigh = m?.liqBeforeStop || futures?.leverageOk === false || m?.lossAtStop > 60;

  return (
    <Card>
      <CardTitle icon={Gauge} title={`Futures · ${lev}x leverage`} sub="Isolated margin estimate · check your exchange's exact numbers"
        right={m && (tooHigh
          ? <Badge tone="sell"><AlertTriangle size={12} /> Leverage too high</Badge>
          : <Badge tone="buy"><CheckCircle2 size={12} /> Stop before liquidation</Badge>)} />
      <div className="space-y-3 p-5 pt-3">
        {m ? (
          <div className="grid grid-cols-2 gap-px overflow-hidden rounded-xl border border-line bg-line sm:grid-cols-3">
            <Stat label={`Est. liquidation (${m.long ? 'long' : 'short'})`} value={fmt(m.liq, d)} tone="text-sell" />
            <Stat label="Stop distance" value={Number.isFinite(m.stopPct) ? `${fmt(m.stopPct)}%` : '—'} />
            <Stat label="Margin lost at stop" value={Number.isFinite(m.lossAtStop) ? `${fmt(m.lossAtStop, 1)}%` : '—'} tone={m.lossAtStop > 60 ? 'text-sell' : ''} />
            <Stat label="ROE at final TP" value={Number.isFinite(m.roeAtTp) ? `+${fmt(m.roeAtTp, 1)}%` : '—'} tone="text-buy" />
            <Stat label="Max safe leverage" value={futures?.maxSafeLeverage || (Number.isFinite(m.maxSafe) ? `${m.maxSafe}x` : '—')} />
            <Stat label="AI recommends" value={futures?.recommendedLeverage || '—'} tone="text-brand" />
          </div>
        ) : (
          <p className="text-sm text-muted">No entry yet, so there is no liquidation price to compute.</p>
        )}
        {m?.liqBeforeStop && (
          <p className="flex gap-2 rounded-xl border border-sell/30 bg-sell/10 p-3 text-sm">
            <AlertTriangle size={16} className="mt-0.5 shrink-0 text-sell" />
            At {lev}x the position would be liquidated (≈ {fmt(m.liq, d)}) before the stop loss ({plan.stopLoss}) is hit. Lower the leverage.
          </p>
        )}
        {futures?.advice && <p className="text-sm leading-relaxed">{futures.advice}</p>}
        {futures?.liquidationPrice && <p className="text-xs text-muted">AI estimate of liquidation: <span className="num">{futures.liquidationPrice}</span></p>}
      </div>
    </Card>
  );
}

function Stat({ label, value, tone = '' }) {
  return (
    <div className="bg-surface px-3.5 py-2.5">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={`num mt-0.5 font-semibold ${tone}`}>{value}</div>
    </div>
  );
}
