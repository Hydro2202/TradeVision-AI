import { ThumbsUp, Bug, Lightbulb, GraduationCap, Scale, Crosshair, ShieldAlert, Target, Sparkles } from 'lucide-react';
import { Card, CardTitle, Badge, Ring, Meter, BulletList, toneFor } from './ui.jsx';
import TradePlan from './TradePlan.jsx';
import { MetaBar, ReadabilityWarning } from './AnalysisResult.jsx';
import ChartAnnotator from './ChartAnnotator.jsx';
import LeverageCard from './LeverageCard.jsx';
import Insights from './Insights.jsx';

const SEV = { High: 'sell', Medium: 'wait', Low: 'muted' };

export default function ReviewResult({ data, thumb, image }) {
  const r = data.result;
  const vTone = toneFor(r.verdict);
  const scoreTone = r.score >= 70 ? 'buy' : r.score >= 45 ? 'wait' : 'sell';
  const aiTone = toneFor(r.aiBias?.direction);
  const same = r.traderBias === r.aiBias?.direction;

  return (
    <div className="fade-up space-y-4">
      <MetaBar detected={r.detected} input={data.input} model={data.model} />
      <ReadabilityWarning r={r} />

      <Card className="overflow-hidden">
        <div className="grid gap-5 p-5 md:grid-cols-[auto_1fr] md:items-center">
          <div className="flex items-center gap-4">
            <Ring value={r.score} tone={scoreTone} size={88} label="score" />
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-muted">Verdict on your analysis</p>
              <div className={`text-2xl font-extrabold text-${vTone}`}>{r.verdict}</div>
            </div>
          </div>
          <p className="text-sm leading-relaxed md:border-l md:border-line md:pl-5">{r.summary}</p>
        </div>
        <div className="grid gap-px border-t border-line bg-line sm:grid-cols-2">
          <div className="bg-surface p-5">
            <div className="text-xs font-semibold uppercase tracking-wide text-muted">Your bias</div>
            <div className="mt-1.5"><Badge tone={toneFor(r.traderBias)} className="text-sm">{r.traderBias}</Badge></div>
          </div>
          <div className="bg-surface p-5">
            <div className="flex items-center justify-between">
              <span className="text-xs font-semibold uppercase tracking-wide text-muted">AI bias</span>
              <Badge tone={same ? 'buy' : 'sell'}>{same ? 'Agrees with you' : 'Disagrees'}</Badge>
            </div>
            <div className="mt-1.5 flex items-center gap-3">
              <Badge tone={aiTone} className="text-sm">{r.aiBias?.direction}</Badge>
              <Meter value={r.aiBias?.strength} tone={aiTone} />
              <span className="num text-sm font-semibold">{r.aiBias?.strength}%</span>
            </div>
            <p className="mt-2 text-sm leading-relaxed text-muted">{r.aiBias?.reasoning}</p>
          </div>
        </div>
      </Card>

      {(image || thumb) && (
        <ChartAnnotator src={image || thumb} drawings={r.drawings} plan={r.improvedPlan} fileName={r.detected?.symbol || data.input?.symbol || 'chart'} />
      )}

      <Card>
        <CardTitle icon={Scale} title="Where the AI agrees & disagrees" />
        <p className="p-5 pt-3 text-sm leading-relaxed">{r.agreement}</p>
      </Card>

      <div className="grid gap-4 lg:grid-cols-2">
        <Card>
          <CardTitle icon={ThumbsUp} title="What you got right" />
          <div className="p-5 pt-3"><BulletList items={r.correctPoints} tone="buy" /></div>
        </Card>
        <Card>
          <CardTitle icon={Bug} title="Mistakes found" sub={`${r.mistakes?.length || 0} issues`} />
          <div className="space-y-2 p-5 pt-3">
            {!r.mistakes?.length && <p className="text-sm text-muted">No significant mistakes. Nice work.</p>}
            {(r.mistakes || []).map((m, i) => (
              <div key={i} className="rounded-xl border border-line p-3">
                <div className="flex items-center justify-between gap-2">
                  <span className="text-sm font-semibold">{m.issue}</span>
                  <Badge tone={SEV[m.severity]}>{m.severity}</Badge>
                </div>
                <p className="mt-1 text-sm leading-relaxed text-muted">{m.explanation}</p>
              </div>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid gap-4 md:grid-cols-3">
        <MiniReview icon={Crosshair} title="Your entry" text={r.entryReview} />
        <MiniReview icon={ShieldAlert} title="Your stop loss" text={r.stopLossReview} />
        <MiniReview icon={Target} title="Your take profit" text={r.takeProfitReview} />
      </div>

      <div className="grid gap-4 lg:grid-cols-[1.35fr_1fr]">
        <TradePlan plan={r.improvedPlan} detected={r.detected} title="AI improved plan" />
        <div className="space-y-4">
          <Card>
            <CardTitle icon={Lightbulb} title="Confluences you missed" />
            <div className="p-5 pt-3"><BulletList items={r.missedConfluences} tone="brand" icon={Sparkles} /></div>
          </Card>
          <Card>
            <CardTitle icon={GraduationCap} title="Coaching tips" />
            <div className="p-5 pt-3"><BulletList items={r.coachingTips} tone="brand" /></div>
          </Card>
        </div>
      </div>
      <LeverageCard plan={r.improvedPlan} input={data.input} futures={r.futures} />
      <Insights r={r} />
    </div>
  );
}

function MiniReview({ icon: Icon, title, text }) {
  return (
    <Card>
      <CardTitle icon={Icon} title={title} />
      <p className="p-5 pt-3 text-sm leading-relaxed">{text || '—'}</p>
    </Card>
  );
}
