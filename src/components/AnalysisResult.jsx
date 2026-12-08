import { AlertTriangle, BookOpenText, Compass, Layers, ListChecks, CheckCircle2, XCircle, GitBranch, Sparkles, ScanEye } from 'lucide-react';
import { Card, CardTitle, Badge, Meter, BulletList, toneFor } from './ui.jsx';
import TradePlan from './TradePlan.jsx';
import PositionCalc from './PositionCalc.jsx';
import ChartAnnotator from './ChartAnnotator.jsx';
import LeverageCard from './LeverageCard.jsx';
import Insights from './Insights.jsx';
import { strategyLabel, styleLabel, tradeTypeLabel } from '../lib/options.js';

export function MetaBar({ detected = {}, input = {}, model }) {
  return (
    <div className="flex flex-wrap items-center gap-2 text-sm">
      <span className="text-lg font-bold">{detected.symbol || input.symbol || 'Chart'}</span>
      {(detected.timeframe || input.timeframe) && <Badge tone="brand">{detected.timeframe || input.timeframe}</Badge>}
      {(detected.market || input.market) && <Badge>{detected.market || input.market}</Badge>}
      {input.style && input.style !== 'auto' && <Badge tone="brand">{styleLabel(input.style)}</Badge>}
      {tradeTypeLabel(input) && <Badge tone={input.tradeType === 'futures' ? 'wait' : 'muted'}>{tradeTypeLabel(input)}</Badge>}
      {input.strategy && <Badge>{strategyLabel(input.strategy)}</Badge>}
      {detected.currentPrice && <span className="num text-muted">Last ≈ {detected.currentPrice}</span>}
      {model && <span className="ml-auto text-xs text-muted">via {model}</span>}
    </div>
  );
}

export function ReadabilityWarning({ r }) {
  if (r.chartReadable && !/estimat|unclear|blur|not visible|cannot/i.test(r.readabilityNote || '')) return null;
  return (
    <div className={`flex gap-3 rounded-xl border p-4 text-sm ${r.chartReadable ? 'border-wait/30 bg-wait/10' : 'border-sell/30 bg-sell/10'}`}>
      <AlertTriangle size={18} className={r.chartReadable ? 'text-wait' : 'text-sell'} />
      <div>
        <b>{r.chartReadable ? 'Heads up' : 'Chart could not be read'}</b>
        <p className="mt-0.5 text-muted">{r.readabilityNote || 'Try a clearer, full-screen screenshot that includes the price axis.'}</p>
      </div>
    </div>
  );
}

export default function AnalysisResult({ data, thumb, image }) {
  const r = data.result;
  const biasTone = toneFor(r.bias?.direction);

  return (
    <div className="fade-up space-y-4">
      <MetaBar detected={r.detected} input={data.input} model={data.model} />
      <ReadabilityWarning r={r} />

      {(image || thumb) && (
        <ChartAnnotator src={image || thumb} drawings={r.drawings} plan={r.signal} fileName={r.detected?.symbol || data.input?.symbol || 'chart'} />
      )}

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <TradePlan plan={r.signal} detected={r.detected} />

        <div className="space-y-4">
          <Card>
            <CardTitle icon={Sparkles} title="Chart summary" />
            <div className="p-5 pt-3">
              <p className="text-sm leading-relaxed">{r.summary}</p>
            </div>
          </Card>
          <Card>
            <CardTitle icon={Compass} title="AI bias" right={<Badge tone={biasTone}>{r.bias?.direction}</Badge>} />
            <div className="space-y-3 p-5 pt-3">
              <div className="flex items-center gap-3">
                <Meter value={r.bias?.strength} tone={biasTone} />
                <span className="num text-sm font-semibold">{r.bias?.strength}%</span>
              </div>
              <p className="text-sm leading-relaxed text-muted">{r.bias?.reasoning}</p>
              <div className="rounded-xl bg-surface-2/60 p-3 text-sm">
                <div className="mb-1 flex flex-wrap items-center gap-2">
                  <span className="font-semibold">Structure:</span>
                  <Badge tone={toneFor(r.marketStructure?.trend)}>{r.marketStructure?.trend}</Badge>
                  <Badge>{r.marketStructure?.phase}</Badge>
                </div>
                <p className="leading-relaxed text-muted">{r.marketStructure?.description}</p>
              </div>
            </div>
          </Card>
        </div>
      </div>

      <LeverageCard plan={r.signal} input={data.input} futures={r.futures} />
      <Insights r={r} />

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle icon={Layers} title="Confluences found" sub={`${r.confluences?.length || 0} signals`} />
          <div className="space-y-2 p-5 pt-3">
            {(r.confluences || []).map((c, i) => (
              <div key={i} className="rounded-xl border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{c.concept}</span>
                  <Badge tone={toneFor(c.sentiment)}>{c.sentiment}</Badge>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-muted">{c.detail}</p>
              </div>
            ))}
          </div>
        </Card>

        <Card>
          <CardTitle icon={ScanEye} title="Key levels" />
          <div className="p-5 pt-3">
            <div className="overflow-hidden rounded-xl border border-line">
              {(r.keyLevels || []).map((k, i) => (
                <div key={i} className="grid grid-cols-[1fr_auto] gap-x-3 border-b border-line px-3.5 py-2.5 last:border-0 odd:bg-surface-2/40">
                  <span className="text-sm font-medium">{k.type}</span>
                  <span className="num text-right text-sm font-semibold">{k.price}</span>
                  {k.note && <span className="col-span-2 text-xs text-muted">{k.note}</span>}
                </div>
              ))}
            </div>
          </div>
        </Card>
      </div>

      <div className="grid gap-4 lg:grid-cols-3">
        <Card>
          <CardTitle icon={ListChecks} title="Pre-trade checklist" />
          <ul className="space-y-2 p-5 pt-3">
            {(r.checklist || []).map((c, i) => (
              <li key={i} className="flex items-start gap-2.5 text-sm">
                {c.passed ? <CheckCircle2 size={17} className="mt-0.5 shrink-0 text-buy" /> : <XCircle size={17} className="mt-0.5 shrink-0 text-sell" />}
                <span className={c.passed ? '' : 'text-muted'}>{c.item}</span>
              </li>
            ))}
          </ul>
        </Card>
        <Card>
          <CardTitle icon={AlertTriangle} title="Risks to watch" />
          <div className="p-5 pt-3"><BulletList items={r.risks} tone="wait" /></div>
        </Card>
        <Card>
          <CardTitle icon={GitBranch} title="Alternative scenario" />
          <p className="p-5 pt-3 text-sm leading-relaxed">{r.alternativeScenario}</p>
        </Card>
      </div>

      <Card>
        <CardTitle icon={BookOpenText} title={`How ${strategyLabel(data.input?.strategy)} was applied`} />
        <p className="whitespace-pre-line p-5 pt-3 text-sm leading-relaxed">{r.strategyNotes}</p>
      </Card>

      {r.signal?.action !== 'WAIT' && r.signal?.stopLoss && (
        <PositionCalc plan={r.signal} leverage={data.input?.tradeType === 'futures' ? data.input.leverage : 0} />
      )}
    </div>
  );
}
