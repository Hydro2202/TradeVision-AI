import { useEffect, useState } from 'react';
import { Check, Loader2 } from 'lucide-react';
import { Card } from './ui.jsx';

const STEPS_ANALYZE = [
  'Reading price axis & candles',
  'Mapping market structure (BOS / CHoCH)',
  'Locating order blocks, FVGs & liquidity',
  'Determining bias & premium / discount',
  'Building entry, stop loss & targets',
];
const STEPS_REVIEW = [
  'Reading the chart independently',
  'Forming AI bias',
  'Auditing your analysis',
  'Checking entry, SL & TP logic',
  'Writing coaching feedback',
];

export default function Loader({ preview, mode = 'analyze', onCancel }) {
  const steps = mode === 'review' ? STEPS_REVIEW : STEPS_ANALYZE;
  const [step, setStep] = useState(0);
  useEffect(() => {
    const t = setInterval(() => setStep((s) => Math.min(s + 1, steps.length - 1)), 2600);
    return () => clearInterval(t);
  }, [steps.length]);

  return (
    <Card className="fade-up overflow-hidden">
      <div className="grid gap-0 md:grid-cols-2">
        <div className="relative aspect-video bg-surface-2 md:aspect-auto md:min-h-72">
          {preview && <img src={preview} alt="" className="absolute inset-0 size-full object-cover opacity-70" />}
          <div className="absolute inset-0 bg-gradient-to-t from-surface/80 to-transparent" />
          <div className="scan-line" />
        </div>
        <div className="p-6">
          <p className="text-xs font-semibold uppercase tracking-wider text-brand">AI is analyzing</p>
          <h3 className="mt-1 text-lg font-bold">Hang tight, this usually takes 20-60 seconds</h3>
          <ul className="mt-5 space-y-3">
            {steps.map((s, i) => (
              <li key={s} className={`flex items-center gap-3 text-sm transition ${i > step ? 'text-muted/60' : ''}`}>
                <span className={`grid size-6 place-items-center rounded-full ${i < step ? 'bg-buy/15 text-buy' : i === step ? 'bg-brand/15 text-brand' : 'bg-surface-2'}`}>
                  {i < step ? <Check size={14} /> : i === step ? <Loader2 size={14} className="animate-spin" /> : <span className="size-1.5 rounded-full bg-muted/50" />}
                </span>
                {s}
              </li>
            ))}
          </ul>
          <button onClick={onCancel} className="mt-6 text-sm font-medium text-muted hover:text-sell">Cancel</button>
        </div>
      </div>
    </Card>
  );
}
