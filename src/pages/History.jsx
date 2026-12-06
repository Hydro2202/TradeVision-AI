import { useEffect, useMemo, useState } from 'react';
import { ArrowLeft, Trash2, History as HistoryIcon, Search } from 'lucide-react';
import { Card, Badge, toneFor, inputCls } from '../components/ui.jsx';
import AnalysisResult from '../components/AnalysisResult.jsx';
import ReviewResult from '../components/ReviewResult.jsx';
import { removeHistory, clearHistory } from '../lib/storage.js';
import { strategyLabel, styleLabel } from '../lib/options.js';
import { getImage, deleteImage, clearImages } from '../lib/imagestore.js';

export default function History({ items, setItems, goAnalyze }) {
  const [open, setOpen] = useState(null);
  const [q, setQ] = useState('');
  const [filter, setFilter] = useState('all');
  const [image, setImage] = useState(null);

  // Load the full-size screenshot saved for this entry (if any).
  useEffect(() => {
    if (!open) return undefined;
    let url; let alive = true;
    getImage(open.id).then((blob) => { if (alive && blob) { url = URL.createObjectURL(blob); setImage(url); } });
    return () => { alive = false; setImage(null); if (url) URL.revokeObjectURL(url); };
  }, [open]);

  const list = useMemo(() => items.filter((h) => {
    const r = h.result || {};
    const text = `${r.detected?.symbol} ${h.input?.symbol} ${r.detected?.market} ${strategyLabel(h.input?.strategy)} ${styleLabel(h.input?.style) || ''}`.toLowerCase();
    if (q && !text.includes(q.toLowerCase())) return false;
    if (filter !== 'all' && (filter === 'review' ? h.mode !== 'review' : h.mode === 'review')) return false;
    return true;
  }), [items, q, filter]);

  if (open) {
    return (
      <div className="space-y-4">
        <button onClick={() => setOpen(null)} className="inline-flex items-center gap-1.5 text-sm font-medium text-muted hover:text-text">
          <ArrowLeft size={16} /> Back to history
        </button>
        <p className="text-xs text-muted">{new Date(open.at).toLocaleString()}</p>
        {open.mode === 'review'
          ? <ReviewResult data={open} thumb={open.thumb} image={image} />
          : <AnalysisResult data={open} thumb={open.thumb} image={image} />}
      </div>
    );
  }

  if (!items.length) {
    return (
      <Card className="grid place-items-center px-6 py-16 text-center">
        <div className="grid size-14 place-items-center rounded-2xl bg-brand/10 text-brand"><HistoryIcon size={26} /></div>
        <h3 className="mt-4 text-lg font-bold">No analyses yet</h3>
        <p className="mt-1 max-w-sm text-sm text-muted">Your analyzed charts are saved on this device so you can review past setups and track your progress.</p>
        <button onClick={goAnalyze} className="btn-primary mt-5 rounded-xl px-5 py-2.5 text-sm font-semibold text-white">Analyze your first chart</button>
      </Card>
    );
  }

  return (
    <div className="space-y-4">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center">
        <div className="relative flex-1">
          <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-muted" />
          <input className={`${inputCls} pl-10`} placeholder="Search symbol, market, strategy…" value={q} onChange={(e) => setQ(e.target.value)} />
        </div>
        <div className="flex gap-2">
          {['all', 'analyze', 'review'].map((f) => (
            <button key={f} onClick={() => setFilter(f)}
              className={`rounded-xl border px-3 py-2 text-sm font-medium capitalize ${filter === f ? 'border-brand bg-brand/10 text-brand' : 'border-line text-muted'}`}>
              {f === 'analyze' ? 'Signals' : f === 'review' ? 'Reviews' : 'All'}
            </button>
          ))}
          <button onClick={() => { if (confirm('Delete all saved analyses on this device?')) { setItems(clearHistory()); clearImages(); } }}
            className="rounded-xl border border-line px-3 py-2 text-sm font-medium text-muted hover:border-sell/50 hover:text-sell">Clear</button>
        </div>
      </div>

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-3">
        {list.map((h) => {
          const r = h.result || {};
          const plan = h.mode === 'review' ? r.improvedPlan : r.signal;
          return (
            <Card key={h.id} className="group cursor-pointer overflow-hidden transition hover:-translate-y-0.5 hover:border-brand/40" onClick={() => setOpen(h)}>
              <div className="relative h-32 bg-surface-2">
                {h.thumb && <img src={h.thumb} alt="" className="size-full object-cover" />}
                <div className="absolute left-2 top-2 flex gap-1.5">
                  <Badge tone={toneFor(plan?.action)} className="bg-surface/90 backdrop-blur">{plan?.action || '—'}</Badge>
                  {h.mode === 'review' && <Badge tone="brand" className="bg-surface/90 backdrop-blur">Review {r.score}</Badge>}
                </div>
                <button aria-label="Delete" onClick={(e) => { e.stopPropagation(); setItems(removeHistory(h.id)); deleteImage(h.id); }}
                  className="absolute right-2 top-2 grid size-8 place-items-center rounded-full bg-black/55 text-white opacity-0 transition group-hover:opacity-100 max-md:opacity-100">
                  <Trash2 size={14} />
                </button>
              </div>
              <div className="p-4">
                <div className="flex items-center justify-between gap-2">
                  <span className="truncate font-semibold">{r.detected?.symbol || h.input?.symbol || 'Chart'} <span className="text-muted">{r.detected?.timeframe}</span></span>
                  <span className="shrink-0 text-xs text-muted">{new Date(h.at).toLocaleDateString()}</span>
                </div>
                <p className="mt-1 line-clamp-2 text-sm text-muted">{r.summary}</p>
                <div className="num mt-2 flex gap-3 text-xs">
                  {plan?.entry && <span>E <b className="text-brand">{plan.entry}</b></span>}
                  {plan?.stopLoss && <span>SL <b className="text-sell">{plan.stopLoss}</b></span>}
                  {plan?.takeProfits?.at(-1) && <span>TP <b className="text-buy">{plan.takeProfits.at(-1).price}</b></span>}
                </div>
              </div>
            </Card>
          );
        })}
      </div>
      {!list.length && <p className="py-8 text-center text-sm text-muted">No matches.</p>}
    </div>
  );
}
