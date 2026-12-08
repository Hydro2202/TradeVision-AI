import { useEffect, useState } from 'react';
import { Calculator } from 'lucide-react';
import { Card, CardTitle, inputCls } from './ui.jsx';
import { toNum, fmt } from '../lib/api.js';
import { getSettings, saveSettings } from '../lib/storage.js';

// Simple risk-based position sizing: units = (account * risk%) / |entry - SL|
export default function PositionCalc({ plan, leverage = 0 }) {
  const s = getSettings();
  const [account, setAccount] = useState(s.account || '1000');
  const [riskPct, setRiskPct] = useState(s.riskPct || '1');
  const [entry, setEntry] = useState(plan.entry || plan.entryZoneHigh || '');
  const [sl, setSl] = useState(plan.stopLoss || '');

  useEffect(() => { saveSettings({ ...getSettings(), account, riskPct }); }, [account, riskPct]);

  const a = toNum(account), r = toNum(riskPct), e = toNum(entry), l = toNum(sl);
  const riskAmt = a * (r / 100);
  const dist = Math.abs(e - l);
  const units = dist > 0 ? riskAmt / dist : NaN;
  const notional = units * e;
  const margin = leverage > 0 ? notional / leverage : NaN;
  const tps = (plan.takeProfits || []).map((t) => ({ ...t, profit: units * Math.abs(toNum(t.price) - e) }));

  return (
    <Card>
      <CardTitle icon={Calculator} title="Position size calculator" sub="Risk only what you can afford to lose" />
      <div className="grid grid-cols-2 gap-3 p-5 sm:grid-cols-4">
        <Field label="Account ($)" value={account} onChange={setAccount} />
        <Field label="Risk %" value={riskPct} onChange={setRiskPct} />
        <Field label="Entry" value={entry} onChange={setEntry} />
        <Field label="Stop loss" value={sl} onChange={setSl} />
      </div>
      <div className="grid grid-cols-2 gap-px overflow-hidden rounded-b-2xl border-t border-line bg-line sm:grid-cols-4">
        <Stat label="Risk amount" value={`$${fmt(riskAmt)}`} tone="text-sell" />
        <Stat label="Position size (units)" value={fmt(units, units < 10 ? 4 : 2)} />
        <Stat label={leverage > 0 ? `Margin at ${leverage}x` : 'Notional value'} value={`$${fmt(leverage > 0 ? margin : notional)}`}
          sub={leverage > 0 ? `Notional $${fmt(notional)}` : ''} />
        <Stat label={`Profit at ${tps.at(-1)?.label || 'TP'}`} value={tps.length ? `$${fmt(tps.at(-1).profit)}` : '—'} tone="text-buy" />
      </div>
      <p className="px-5 py-3 text-xs text-muted">
        Units = base asset quantity (coins, shares, or currency units; 1 standard forex lot = 100,000 units). Check your broker's contract size and leverage.
        {leverage > 0 && ' Leverage does not change your risk: position size comes from the stop distance. Higher leverage only locks less margin.'}
      </p>
    </Card>
  );
}

function Field({ label, value, onChange }) {
  return (
    <label className="block">
      <span className="mb-1 block text-xs font-medium text-muted">{label}</span>
      <input inputMode="decimal" className={`${inputCls} num py-2`} value={value} onChange={(e) => onChange(e.target.value)} />
    </label>
  );
}
function Stat({ label, value, tone = '', sub }) {
  return (
    <div className="bg-surface px-4 py-3">
      <div className="text-[11px] text-muted">{label}</div>
      <div className={`num mt-0.5 font-semibold ${tone}`}>{value}</div>
      {sub && <div className="num text-[11px] text-muted">{sub}</div>}
    </div>
  );
}
