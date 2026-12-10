import { useEffect, useId, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { Download, Maximize2, PenLine, X } from 'lucide-react';
import { Card, CardTitle, Toggle } from './ui.jsx';
import { toNum } from '../lib/api.js';
import { load, save } from '../lib/storage.js';

// Fixed colors (not CSS variables) so the downloaded PNG looks the same as the screen.
const COLORS = {
  support: '#22c55e', bullish: '#22c55e',
  resistance: '#ef4444', bearish: '#ef4444',
  liquidity: '#f59e0b', neutral: '#60a5fa',
};
const ENTRY = '#818cf8';

const LAYERS = [
  { id: 'trade', label: 'Trade plan' },
  { id: 'level', label: 'Levels' },
  { id: 'zone', label: 'Zones' },
  { id: 'trendline', label: 'Trendlines' },
  { id: 'label', label: 'Structure' },
  { id: 'arrow', label: 'Path' },
];
const LAYER_KEY = 'tv-layers';
const ALL_ON = Object.fromEntries(LAYERS.map((l) => [l.id, true]));

const clamp = (v, lo = 0, hi = 1000) => Math.min(hi, Math.max(lo, Number(v) || 0));

// Least-squares line y = my + k * (price - mx) through the axis ticks.
function fit(pts) {
  const n = pts.length;
  const mx = pts.reduce((s, p) => s + p.p, 0) / n;
  const my = pts.reduce((s, p) => s + p.y, 0) / n;
  const den = pts.reduce((s, p) => s + (p.p - mx) ** 2, 0);
  if (!den) return null;
  const k = pts.reduce((s, p) => s + (p.p - mx) * (p.y - my), 0) / den;
  return { mx, my, k };
}

const isBox = (b) => Array.isArray(b) && b.length === 4 && b.every((v) => Number.isFinite(Number(v)));
const isPt = (p) => Array.isArray(p) && p.length >= 2 && Number.isFinite(Number(p[0])) && Number.isFinite(Number(p[1]));

// The AI returns points as [y, x] and boxes as [ymin, xmin, ymax, xmax] (0-1000). Convert to x1/y1/x2/y2.
function normalizeItem(it) {
  const p1 = isPt(it.p1) ? it.p1 : [it.y1, it.x1];
  const p2 = isPt(it.p2) ? it.p2 : p1;
  return { ...it, x1: Number(p1[1]), y1: Number(p1[0]), x2: Number(p2[1]), y2: Number(p2[0]) };
}

// Right edge of the candle area = left edge of the price-axis labels.
function plotRightOf(d) {
  const xs = (d?.axisTicks || []).filter((t) => isBox(t.box_2d)).map((t) => Number(t.box_2d[1]));
  const x = xs.length ? Math.min(...xs) - 4 : Number(d?.plotRight);
  return x > 500 && x <= 1000 ? x : 960;
}
const lastCandleXOf = (d) => (isBox(d?.lastCandle) ? (Number(d.lastCandle[1]) + Number(d.lastCandle[3])) / 2 : Number(d?.lastCandleX) || NaN);

// Maps a price to a normalized y (0-1000) using price labels the AI read from the price axis.
function priceScale(d) {
  const a = d?.priceAxis || {};
  const raw = Array.isArray(d?.axisTicks)
    ? d.axisTicks.map((t) => ({ price: t.price, y: isBox(t.box_2d) ? (Number(t.box_2d[0]) + Number(t.box_2d[2])) / 2 : NaN }))
    : Array.isArray(a.ticks) ? a.ticks : [{ price: a.highPrice, y: a.highY }, { price: a.lowPrice, y: a.lowY }];
  let pts = raw
    .map((t) => ({ p: toNum(t?.price), y: Number(t?.y) }))
    .filter((t) => Number.isFinite(t.p) && Number.isFinite(t.y));
  if (pts.length < 2) return null;
  let f = fit(pts);
  // Drop one badly-read label (if any) and refit.
  if (f && pts.length >= 4) {
    const res = pts.map((t) => Math.abs(t.y - (f.my + (t.p - f.mx) * f.k)));
    const worst = res.indexOf(Math.max(...res));
    const typical = [...res].sort((x, y) => x - y)[Math.floor(res.length / 2)];
    if (res[worst] > 8 && res[worst] > typical * 3) { pts = pts.filter((_, i) => i !== worst); f = fit(pts); }
  }
  if (!f || !(f.k < 0)) return null; // higher price must be higher on screen
  const span = Math.max(...pts.map((t) => t.y)) - Math.min(...pts.map((t) => t.y));
  if (span < 20) return null;
  const { mx, my, k } = f;
  return (price) => {
    const n = toNum(price);
    if (!Number.isFinite(n)) return NaN;
    const y = my + (n - mx) * k;
    return y > -50 && y < 1050 ? y : NaN;
  };
}

function loadImg(src) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(new Error('Could not load image'));
    img.src = src;
  });
}

function Tag({ x, y, text, color, fs, anchor = 'start' }) {
  return (
    <text x={x} y={y} fill={color} fontSize={fs} fontWeight="700" fontFamily="Inter, Arial, sans-serif" textAnchor={anchor}
      stroke="#000" strokeWidth={fs / 4} strokeLinejoin="round" paintOrder="stroke">
      {text}
    </text>
  );
}

export function Overlay({ W, H, drawings, plan, layers, svgRef }) {
  const markerId = `arrow${useId().replace(/[^a-zA-Z0-9]/g, '')}`;
  const X = (v) => (clamp(v) / 1000) * W;
  const Y = (v) => (clamp(v) / 1000) * H;
  const fs = Math.max(12, W / 70);
  const sw = Math.max(1.5, W / 650);
  const scale = priceScale(drawings);
  const plotRight = plotRightOf(drawings);
  const right = X(plotRight);
  const yOf = (price, fallback) => {
    const y = scale?.(price);
    return Number.isFinite(y) ? (y / 1000) * H : Y(fallback);
  };
  const items = Array.isArray(drawings?.items) ? drawings.items.slice(0, 16).map(normalizeItem) : [];

  const shapes = items.map((it, i) => {
    if (!layers[it.kind]) return null;
    const color = COLORS[it.role] || COLORS.neutral;
    const label = String(it.label || '').slice(0, 28);

    if (it.kind === 'level') {
      const y = yOf(it.price, it.y1);
      const x1 = Number(it.x1) < plotRight - 20 ? X(it.x1) : 0;
      return (
        <g key={i}>
          <line x1={x1} y1={y} x2={right} y2={y} stroke={color} strokeWidth={sw * 1.3} strokeDasharray={`${sw * 6} ${sw * 4}`} />
          <Tag x={x1 + fs * 0.4} y={y - fs * 0.45} text={`${label}${it.price ? ` ${it.price}` : ''}`} color={color} fs={fs * 0.9} />
        </g>
      );
    }
    if (it.kind === 'zone') {
      const ya = yOf(it.price, it.y1), yb = yOf(it.price2, it.y2);
      const top = Math.min(ya, yb), h = Math.max(Math.abs(ya - yb), sw * 3);
      const xs = X(it.x1);
      let xe = Number(it.x2) > Number(it.x1) + 10 ? X(it.x2) : right;
      if (xe - xs < W * 0.03) xe = right;
      return (
        <g key={i}>
          <rect x={xs} y={top} width={Math.max(xe - xs, sw)} height={h} fill={color} fillOpacity="0.16" stroke={color} strokeOpacity="0.75" strokeWidth={sw} />
          <Tag x={xs + fs * 0.4} y={top + fs * 1.05} text={label} color={color} fs={fs * 0.9} />
        </g>
      );
    }
    if (it.kind === 'trendline') {
      return (
        <g key={i}>
          <line x1={X(it.x1)} y1={Y(it.y1)} x2={X(it.x2)} y2={Y(it.y2)} stroke={color} strokeWidth={sw * 1.6} strokeLinecap="round" />
          {label && <Tag x={X(it.x2)} y={Y(it.y2) - fs * 0.5} text={label} color={color} fs={fs * 0.9} anchor="end" />}
        </g>
      );
    }
    if (it.kind === 'label') {
      const x1 = X(it.x1), y1 = Y(it.y1), x2 = X(it.x2);
      const span = Math.abs(Number(it.x2) - Number(it.x1)) > 8;
      return (
        <g key={i}>
          {span
            ? <line x1={x1} y1={y1} x2={x2} y2={y1} stroke={color} strokeWidth={sw * 1.3} strokeDasharray={`${sw * 4} ${sw * 3}`} />
            : <circle cx={x1} cy={y1} r={sw * 2.5} fill={color} stroke="#000" strokeWidth={sw * 0.6} />}
          <Tag x={span ? (x1 + x2) / 2 : x1} y={y1 - fs * 0.5} text={label} color={color} fs={fs * 0.95} anchor="middle" />
        </g>
      );
    }
    if (it.kind === 'arrow') {
      return (
        <g key={i}>
          <line x1={X(it.x1)} y1={Y(it.y1)} x2={X(it.x2)} y2={Y(it.y2)} stroke={color} strokeWidth={sw * 1.8}
            strokeDasharray={`${sw * 5} ${sw * 3}`} markerEnd={`url(#${markerId})`} />
          {label && <Tag x={X(it.x2)} y={Y(it.y2) + (Number(it.y2) > Number(it.y1) ? fs * 1.4 : -fs * 0.7)} text={label} color={color} fs={fs * 0.9} anchor="end" />}
        </g>
      );
    }
    return null;
  });

  // Trade plan (entry / SL / TPs) projected from prices, like a TradingView position tool.
  let trade = null;
  if (layers.trade && scale && plan) {
    const entryPrice = plan.entry || (plan.entryZoneLow && plan.entryZoneHigh
      ? String((toNum(plan.entryZoneLow) + toNum(plan.entryZoneHigh)) / 2) : '');
    const ey = yOf(entryPrice, NaN), sy = yOf(plan.stopLoss, NaN);
    const tps = (plan.takeProfits || []).map((t) => ({ ...t, y: yOf(t.price, NaN) })).filter((t) => Number.isFinite(t.y));
    if (Number.isFinite(ey) && Number.isFinite(sy)) {
      const lc = lastCandleXOf(drawings);
      const last = X(Number.isFinite(lc) ? lc : plotRight - 60);
      let left = Math.min(last + W * 0.01, right - W * 0.05);
      if (right - left < W * 0.12) left = right - W * 0.16;
      const width = right - left;
      const farTp = tps.reduce((a, b) => (Math.abs(b.y - ey) > Math.abs((a?.y ?? ey) - ey) ? b : a), null);
      const zl = yOf(plan.entryZoneLow, NaN), zh = yOf(plan.entryZoneHigh, NaN);
      trade = (
        <g>
          {Number.isFinite(zl) && Number.isFinite(zh) && Math.abs(zl - zh) > sw && (
            <rect x={left} y={Math.min(zl, zh)} width={width} height={Math.abs(zl - zh)} fill={ENTRY} fillOpacity="0.14" />
          )}
          <rect x={left} y={Math.min(ey, sy)} width={width} height={Math.abs(ey - sy)} fill="#ef4444" fillOpacity="0.22" />
          {farTp && <rect x={left} y={Math.min(ey, farTp.y)} width={width} height={Math.abs(ey - farTp.y)} fill="#22c55e" fillOpacity="0.2" />}
          <line x1={left} y1={sy} x2={right} y2={sy} stroke="#ef4444" strokeWidth={sw * 1.5} />
          <Tag x={left + fs * 0.3} y={sy + (sy > ey ? fs * 1.15 : -fs * 0.35)} text={`SL ${plan.stopLoss}`} color="#ef4444" fs={fs} />
          {tps.map((t) => (
            <g key={t.label + t.price}>
              <line x1={left} y1={t.y} x2={right} y2={t.y} stroke="#22c55e" strokeWidth={sw * 1.3} />
              <Tag x={left + fs * 0.3} y={t.y + (t.y > ey ? fs * 1.15 : -fs * 0.35)} text={`${t.label} ${t.price}`} color="#22c55e" fs={fs} />
            </g>
          ))}
          <line x1={left} y1={ey} x2={right} y2={ey} stroke={ENTRY} strokeWidth={sw * 1.8} />
          <Tag x={left + fs * 0.3} y={ey - fs * 0.35} text={`${plan.action === 'SELL' ? 'Sell' : plan.action === 'BUY' ? 'Buy' : 'Entry'} ${entryPrice}`} color={ENTRY} fs={fs} />
        </g>
      );
    }
  }

  return (
    <svg ref={svgRef} viewBox={`0 0 ${W} ${H}`} className="pointer-events-none absolute inset-0 size-full">
      <defs>
        <marker id={markerId} viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5" markerHeight="5" orient="auto-start-reverse">
          <path d="M0,0 L10,5 L0,10 z" fill="#60a5fa" />
        </marker>
      </defs>
      {shapes}
      {trade}
    </svg>
  );
}

export default function ChartAnnotator({ src, drawings, plan, fileName = 'chart' }) {
  const [dims, setDims] = useState(null);
  const [show, setShow] = useState(true);
  const [layers, setLayers] = useState(() => ({ ...ALL_ON, ...load(LAYER_KEY, {}) }));
  const [full, setFull] = useState(false);
  const svgRef = useRef(null);

  const hasDrawings = Boolean(drawings && (drawings.items?.length || priceScale(drawings)));
  const counts = Object.fromEntries(LAYERS.map((l) => [l.id, (drawings?.items || []).filter((i) => i.kind === l.id).length]));
  counts.trade = priceScale(drawings) && plan?.stopLoss ? 1 : 0;

  useEffect(() => { setDims(null); }, [src]);
  useEffect(() => {
    if (!full) return undefined;
    const onKey = (e) => e.key === 'Escape' && setFull(false);
    document.addEventListener('keydown', onKey);
    document.body.style.overflow = 'hidden';
    return () => { document.removeEventListener('keydown', onKey); document.body.style.overflow = ''; };
  }, [full]);

  const toggleLayer = (id) => setLayers((l) => { const n = { ...l, [id]: !l[id] }; save(LAYER_KEY, n); return n; });
  const onLoad = (e) => setDims({ W: e.currentTarget.naturalWidth, H: e.currentTarget.naturalHeight });

  async function download() {
    try {
      const base = await loadImg(src);
      const W = base.naturalWidth, H = base.naturalHeight;
      const c = document.createElement('canvas');
      c.width = W; c.height = H;
      const ctx = c.getContext('2d');
      ctx.drawImage(base, 0, 0);
      if (show && hasDrawings && svgRef.current) {
        const clone = svgRef.current.cloneNode(true);
        clone.setAttribute('xmlns', 'http://www.w3.org/2000/svg');
        clone.setAttribute('width', W);
        clone.setAttribute('height', H);
        clone.removeAttribute('class');
        const url = `data:image/svg+xml;charset=utf-8,${encodeURIComponent(new XMLSerializer().serializeToString(clone))}`;
        ctx.drawImage(await loadImg(url), 0, 0, W, H);
      }
      c.toBlob((b) => {
        if (!b) return;
        const a = document.createElement('a');
        a.href = URL.createObjectURL(b);
        a.download = `${fileName.replace(/[^\w.-]+/g, '_')}-tradevision.png`;
        a.click();
        setTimeout(() => URL.revokeObjectURL(a.href), 3000);
      }, 'image/png');
    } catch { /* ignore */ }
  }

  const overlay = dims && show && hasDrawings
    ? (ref) => <Overlay W={dims.W} H={dims.H} drawings={drawings} plan={plan} layers={layers} svgRef={ref} />
    : () => null;

  const controls = hasDrawings && (
    <div className="flex flex-wrap items-center gap-2">
      {LAYERS.map((l) => (
        <button key={l.id} type="button" onClick={() => toggleLayer(l.id)} disabled={!show || !counts[l.id]}
          className={`rounded-lg border px-2.5 py-1 text-xs font-medium transition disabled:opacity-35 ${
            layers[l.id] && show ? 'border-brand bg-brand/10 text-brand' : 'border-line text-muted hover:text-text'}`}>
          {l.label}{l.id !== 'trade' && counts[l.id] ? <span className="num ml-1 opacity-70">{counts[l.id]}</span> : null}
        </button>
      ))}
    </div>
  );

  return (
    <Card className="overflow-hidden">
      <CardTitle icon={PenLine} title="AI chart drawings"
        sub={hasDrawings ? 'Levels, zones and structure marked on your screenshot' : 'Drawing was off for this analysis'}
        right={hasDrawings && (
          <label className="flex items-center gap-2 text-xs font-medium text-muted">
            {show ? 'On' : 'Off'} <Toggle checked={show} onChange={setShow} label="Show drawings" />
          </label>
        )} />
      <div className="space-y-3 p-5 pt-3">
        {controls}
        <div className="relative overflow-hidden rounded-xl border border-line bg-black">
          <img src={src} alt="Chart with AI drawings" onLoad={onLoad} draggable={false} className="block h-auto w-full select-none" />
          {overlay(svgRef)}
        </div>
        <div className="flex flex-wrap items-center justify-between gap-3">
          {hasDrawings ? (
            <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] text-muted">
              <span><i className="mr-1 inline-block size-2 rounded-full" style={{ background: COLORS.support }} />Support / bullish</span>
              <span><i className="mr-1 inline-block size-2 rounded-full" style={{ background: COLORS.resistance }} />Resistance / bearish</span>
              <span><i className="mr-1 inline-block size-2 rounded-full" style={{ background: COLORS.liquidity }} />Liquidity</span>
              <span><i className="mr-1 inline-block size-2 rounded-full" style={{ background: ENTRY }} />Entry</span>
            </div>
          ) : (
            <p className="text-xs text-muted">Turn on <b>Draw on chart</b> before analyzing to see levels, zones and structure here.</p>
          )}
          <div className="flex gap-2">
            <button type="button" onClick={() => setFull(true)} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted hover:text-text">
              <Maximize2 size={14} /> Fullscreen
            </button>
            <button type="button" onClick={download} className="inline-flex items-center gap-1.5 rounded-lg border border-line px-2.5 py-1.5 text-xs font-medium text-muted hover:text-text">
              <Download size={14} /> Download PNG
            </button>
          </div>
        </div>
        {hasDrawings && <p className="text-[11px] text-muted">Drawings are AI estimates from the screenshot. Confirm the exact levels on your live chart.</p>}
      </div>

      {/* Rendered on <body>: inside the animated result container, "fixed" would be relative to that container, not the screen. */}
      {full && createPortal(
        <div className="fixed inset-0 z-[60] flex flex-col bg-black/95 p-3 md:p-6" role="dialog" aria-modal="true">
          <div className="mb-3 flex items-center justify-between gap-3 text-white">
            <div className="flex flex-wrap items-center gap-3">
              {hasDrawings && <Toggle checked={show} onChange={setShow} label="Show drawings" />}
              <div className="[&_button]:border-white/20 [&_button]:text-white/80">{controls}</div>
            </div>
            <button type="button" onClick={() => setFull(false)} aria-label="Close" className="grid size-9 shrink-0 place-items-center rounded-full bg-white/10 hover:bg-white/20">
              <X size={18} />
            </button>
          </div>
          <div className="grid min-h-0 flex-1 place-items-center overflow-auto">
            <div className="relative inline-block">
              <img src={src} alt="Chart with AI drawings" draggable={false} className="block max-h-[85dvh] w-auto max-w-full select-none" />
              {overlay(null)}
            </div>
          </div>
        </div>,
        document.body,
      )}
    </Card>
  );
}
