import { CandlestickChart, Newspaper, ExternalLink, CalendarClock, SearchX } from 'lucide-react';
import { Card, CardTitle, Badge, toneFor } from './ui.jsx';

const IMPACT = { High: 'sell', Medium: 'wait', Low: 'muted' };
const STATUS = { Completed: 'brand', Forming: 'wait', Failed: 'muted' };

// Trend / chart / candlestick patterns the AI found, and its live news check.
export default function Insights({ r }) {
  if (!r?.patterns?.length && !r?.news) return null;
  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <PatternsCard patterns={r.patterns || []} />
      <NewsCard news={r.news} sources={r.newsSources || []} />
    </div>
  );
}

function PatternsCard({ patterns }) {
  return (
    <Card>
      <CardTitle icon={CandlestickChart} title="Trend & candle patterns" sub={`${patterns.length} found on the chart`} />
      <div className="space-y-2 p-5 pt-3">
        {!patterns.length && <p className="text-sm text-muted">No clear pattern on this chart.</p>}
        {patterns.map((p, i) => (
          <div key={i} className="rounded-xl border border-line p-3">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <span className="text-sm font-semibold">{p.name}</span>
              <div className="flex gap-1.5">
                <Badge tone={STATUS[p.status] || 'muted'}>{p.status}</Badge>
                <Badge tone={toneFor(p.sentiment)}>{p.sentiment}</Badge>
              </div>
            </div>
            <div className="mt-0.5 text-[11px] font-medium uppercase tracking-wide text-muted">{p.category} · {p.location}</div>
            <p className="mt-1 text-sm leading-relaxed text-muted">{p.implication}</p>
          </div>
        ))}
      </div>
    </Card>
  );
}

function NewsCard({ news, sources }) {
  if (!news) return null;
  const items = news.items || [];
  const checked = news.checked && (items.length > 0 || sources.length > 0 || news.summary);
  return (
    <Card>
      <CardTitle icon={Newspaper} title="News & events" sub={checked ? 'Checked with live Google Search' : 'Not checked'}
        right={checked && <Badge tone={toneFor(news.sentiment)}>{news.sentiment}</Badge>} />
      <div className="space-y-3 p-5 pt-3">
        {!news.checked && (
          <p className="flex items-start gap-2 text-sm text-muted">
            <SearchX size={16} className="mt-0.5 shrink-0" />
            Live news could not be checked for this analysis. Check an economic calendar and the latest headlines before trading.
          </p>
        )}
        {news.summary && <p className="text-sm leading-relaxed">{news.summary}</p>}
        {items.map((n, i) => (
          <div key={i} className="rounded-xl border border-line p-3">
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-semibold leading-snug">{n.title}</span>
              <Badge tone={IMPACT[n.impact] || 'muted'}>{n.impact}</Badge>
            </div>
            <div className="mt-1 flex flex-wrap items-center gap-x-2 gap-y-1 text-xs text-muted">
              {n.kind === 'Scheduled event' && <CalendarClock size={12} />}
              <span>{n.date}</span>
              {n.source && <span>· {n.source}</span>}
              <Badge tone={toneFor(n.sentiment)} className="ml-auto">{n.sentiment}</Badge>
            </div>
          </div>
        ))}
        {news.tradeImpact && (
          <p className="rounded-xl bg-wait/10 p-3 text-sm leading-relaxed"><b>What to do: </b>{news.tradeImpact}</p>
        )}
        <Sources sources={sources} />
      </div>
    </Card>
  );
}

export function Sources({ sources = [] }) {
  if (!sources.length) return null;
  return (
    <div className="flex flex-wrap gap-1.5">
      {sources.map((s) => (
        <a key={s.url} href={s.url} target="_blank" rel="noreferrer noopener"
          className="inline-flex max-w-full items-center gap-1 rounded-full border border-line px-2.5 py-1 text-[11px] font-medium text-muted hover:border-brand/50 hover:text-brand">
          <ExternalLink size={11} className="shrink-0" /> <span className="truncate">{s.title}</span>
        </a>
      ))}
    </div>
  );
}
