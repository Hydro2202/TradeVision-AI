import { useState } from 'react';
import { ArrowDownRight, ArrowUpRight, Hourglass, Copy, Check, Target, ShieldAlert, Crosshair } from 'lucide-react';
import { Card, Badge, Ring } from './ui.jsx';
import PriceLadder from './PriceLadder.jsx';

const ACTION = {
  BUY: { tone: 'buy', icon: ArrowUpRight, text: 'text-buy', bg: 'from-buy/15', label: 'BUY / LONG' },
  SELL: { tone: 'sell', icon: ArrowDownRight, text: 'text-sell', bg: 'from-sell/15', label: 'SELL / SHORT' },
  WAIT: { tone: 'wait', icon: Hourglass, text: 'text-wait', bg: 'from-wait/15', label: 'WAIT / NO TRADE' },
};

export function planToText(plan, detected = {}) {
  const lines = [
    `${detected.symbol || 'Chart'} ${detected.timeframe || ''} — ${plan.action} (${plan.orderType})`,
    plan.entry && `Entry: ${plan.entry}${plan.entryZoneLow ? ` (zone ${plan.entryZoneLow} - ${plan.entryZoneHigh})` : ''}`,
    plan.stopLoss && `SL: ${plan.stopLoss}`,
    ...(plan.takeProfits || []).map((t) => `${t.label}: ${t.price}`),
    plan.riskReward && `R:R ${plan.riskReward} · Confidence ${plan.confidence}%`,
    '— TradeVision AI (not financial advice)',
  ];
  return lines.filter(Boolean).join('\n');
}

export default function TradePlan({ plan, detected, title = 'AI trade plan' }) {
  const a = ACTION[plan.action] || ACTION.WAIT;
  const [copied, setCopied] = useState(false);
  const copy = async () => {
    try { await navigator.clipboard.writeText(planToText(plan, detected)); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };

  return (
    <Card className="overflow-hidden">
      <div className={`bg-gradient-to-br ${a.bg} to-transparent p-5`}>
        <div className="flex items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-muted">{title}</p>
            <div className={`mt-1 flex items-center gap-2 text-2xl font-extrabold md:text-3xl ${a.text}`}>
              <a.icon size={30} strokeWidth={2.5} /> {a.label}
            </div>
            <div className="mt-2 flex flex-wrap gap-2">
              {plan.orderType && plan.orderType !== 'None' && <Badge tone={a.tone}>{plan.orderType}</Badge>}
              {plan.riskReward && <Badge tone="brand">R:R {plan.riskReward}</Badge>}
              {plan.validity && <Badge>{plan.validity}</Badge>}
            </div>
          </div>
          <Ring value={plan.confidence ?? 0} tone={a.tone} label="conf." size={68} />
        </div>
      </div>

      <div className="grid gap-5 p-5 md:grid-cols-[1fr_1.1fr]">
        <div className="space-y-2.5">
          <Row icon={Crosshair} label="Entry" value={plan.entry || '—'} sub={plan.entryZoneLow && plan.entryZoneHigh ? `Zone ${plan.entryZoneLow} – ${plan.entryZoneHigh}` : ''} tone="text-brand" />
          <Row icon={ShieldAlert} label="Stop loss" value={plan.stopLoss || '—'} tone="text-sell" />
          {(plan.takeProfits || []).map((t) => (
            <Row key={t.label + t.price} icon={Target} label={t.label} value={t.price} sub={t.rationale} tone="text-buy" />
          ))}
        </div>
        <PriceLadder plan={plan} />
      </div>

      <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
        <Info label="Entry trigger / confirmation" text={plan.entryTrigger} />
        <Info label="Invalidation" text={plan.invalidation} />
      </div>
      <div className="flex justify-end border-t border-line px-5 py-3">
        <button onClick={copy} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-brand">
          {copied ? <Check size={15} /> : <Copy size={15} />} {copied ? 'Copied' : 'Copy signal'}
        </button>
      </div>
    </Card>
  );
}

function Row({ icon: Icon, label, value, sub, tone }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-xl border border-line bg-surface-2/50 px-3.5 py-2.5">
      <div className="flex min-w-0 items-start gap-2.5">
        <Icon size={16} className={`mt-0.5 shrink-0 ${tone}`} />
        <div className="min-w-0">
          <div className="text-sm font-semibold">{label}</div>
          {sub && <div className="text-xs leading-snug text-muted">{sub}</div>}
        </div>
      </div>
      <div className={`num shrink-0 text-base font-bold ${tone}`}>{value}</div>
    </div>
  );
}

function Info({ label, text }) {
  return (
    <div className="bg-surface px-5 py-4">
      <div className="text-xs font-semibold uppercase tracking-wide text-muted">{label}</div>
      <p className="mt-1 text-sm leading-relaxed">{text || '—'}</p>
    </div>
  );
}
