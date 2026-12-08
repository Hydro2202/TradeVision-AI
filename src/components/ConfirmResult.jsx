import { CheckCircle2, XCircle, ArrowRightLeft, Lightbulb, Trash2 } from 'lucide-react';
import { Card, CardTitle, Badge, Ring, Meter, BulletList, toneFor } from './ui.jsx';
import TradePlan from './TradePlan.jsx';
import ChartAnnotator from './ChartAnnotator.jsx';
import LeverageCard from './LeverageCard.jsx';
import Insights from './Insights.jsx';
import { MetaBar, ReadabilityWarning } from './AnalysisResult.jsx';
import { useStoredImage } from '../lib/useStoredImage.js';

const STATUS_TONE = { Confirmed: 'buy', 'Partially Confirmed': 'wait', 'Not Confirmed': 'wait', Invalidated: 'sell' };

// Result of a confirmation chart, compared with the earlier analysis.
export default function ConfirmResult({ entryId, conf, index, onDelete }) {
  const r = conf.result || {};
  const tone = STATUS_TONE[r.status] || 'muted';
  const image = useStoredImage(`${entryId}.${conf.id}`, conf.preview || conf.thumb);
  const newTone = toneFor(r.newBias?.direction);

  return (
    <div className="fade-up space-y-4 rounded-2xl border border-brand/25 bg-brand/[0.03] p-3 md:p-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2 text-sm font-semibold">
          <span className="grid size-6 place-items-center rounded-full bg-brand text-xs font-bold text-white">{index + 1}</span>
          Confirmation chart <span className="font-normal text-muted">· {new Date(conf.at).toLocaleString()}</span>
        </div>
        {onDelete && (
          <button type="button" onClick={onDelete} className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-sell">
            <Trash2 size={13} /> Remove
          </button>
        )}
      </div>
      <MetaBar detected={r.detected} input={conf.input} model={conf.model} />
      <ReadabilityWarning r={r} />
      {conf.note && <p className="text-sm text-muted">Your note: {conf.note}</p>}

      <Card className="overflow-hidden">
        <div className="grid gap-5 p-5 md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex items-center gap-4">
            <Ring value={r.score ?? 0} tone={tone} size={84} label="match" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Trend confirmation</p>
              <div className={`text-2xl font-extrabold text-${tone}`}>{r.status}</div>
            </div>
          </div>
          <div className="space-y-2 text-sm leading-relaxed md:border-l md:border-line md:pl-5">
            <p>{r.summary}</p>
            {r.recommendation && <p className="font-semibold">{r.recommendation}</p>}
          </div>
        </div>
        <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
          <div className="bg-surface p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">Earlier bias</div>
            <div className="mt-1.5"><Badge tone={toneFor(r.previousBias)} className="text-sm">{r.previousBias}</Badge></div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{r.trendAlignment}</p>
          </div>
          <div className="bg-surface p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">New chart bias</div>
            <div className="mt-1.5 flex items-center gap-3">
              <Badge tone={newTone} className="text-sm">{r.newBias?.direction}</Badge>
              <Meter value={r.newBias?.strength} tone={newTone} />
              <span className="num text-sm font-semibold">{r.newBias?.strength}%</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{r.newBias?.reasoning}</p>
          </div>
        </div>
      </Card>

      {image && <ChartAnnotator src={image} drawings={r.drawings} plan={r.updatedPlan} fileName={`${r.detected?.symbol || 'chart'}-confirmation`} />}

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardTitle icon={CheckCircle2} title="What confirms it" />
          <div className="p-5 pt-3"><BulletList items={r.confirmations} tone="buy" /></div>
        </Card>
        <Card>
          <CardTitle icon={XCircle} title="What conflicts" />
          <div className="p-5 pt-3"><BulletList items={r.conflicts} tone="sell" /></div>
        </Card>
        <Card>
          <CardTitle icon={ArrowRightLeft} title="What changed" />
          <p className="p-5 pt-3 text-sm leading-relaxed">{r.whatChanged || '—'}</p>
        </Card>
      </div>

      <Insights r={r} />

      {r.updatedPlan && <TradePlan plan={r.updatedPlan} detected={r.detected} title="Updated trade plan" />}
      {r.updatedPlan && <LeverageCard plan={r.updatedPlan} input={conf.input} futures={r.futures} />}
      {!r.updatedPlan && <Card className="p-5 text-sm text-muted"><Lightbulb size={16} className="mr-1 inline" /> No updated plan.</Card>}
    </div>
  );
}
