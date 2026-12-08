import { useEffect, useRef, useState } from 'react';
import { Wand2, RotateCcw, ChevronDown, AlertCircle, SearchCheck, PenLine } from 'lucide-react';
import UploadZone from '../components/UploadZone.jsx';
import Loader from '../components/Loader.jsx';
import AnalysisResult from '../components/AnalysisResult.jsx';
import ReviewResult from '../components/ReviewResult.jsx';
import { Card, Chips, Label, Toggle, inputCls } from '../components/ui.jsx';
import TradeTypePicker from '../components/TradeTypePicker.jsx';
import FollowUps from '../components/FollowUps.jsx';
import { MARKETS, STRATEGIES, TIMEFRAMES, RISKS, TRADING_STYLES, MAX_STRATEGIES, toStrategyList, toggleStrategy, strategyLabel, clampLeverage } from '../lib/options.js';
import { analyzeChart } from '../lib/api.js';
import { getSettings, saveSettings, getHistory } from '../lib/storage.js';
import { putImage, pruneImages } from '../lib/imagestore.js';
import { saveEntry } from '../lib/account.js';

const REVIEW_PLACEHOLDER = `Example:
EURUSD 1H — Bullish. Price swept sell-side liquidity below 1.0820 and printed a CHoCH.
Buy limit at the 1H order block 1.0835, SL 1.0812, TP1 1.0880, TP2 1.0910 (equal highs).`;

export default function Workspace({ mode, active }) {
  const isReview = mode === 'review';
  const defaults = getSettings();
  const [images, setImages] = useState([]);
  const [market, setMarket] = useState(defaults.market || '');
  const [strategies, setStrategies] = useState(() => toStrategyList(defaults.strategy || 'smc'));
  const [style, setStyle] = useState(defaults.style || 'auto');
  const [timeframe, setTimeframe] = useState('');
  const [risk, setRisk] = useState(defaults.risk || 'balanced');
  const [tradeType, setTradeType] = useState(defaults.tradeType || 'auto');
  const [leverage, setLeverage] = useState(clampLeverage(defaults.leverage || 10));
  const [symbol, setSymbol] = useState('');
  const [notes, setNotes] = useState('');
  const [userAnalysis, setUserAnalysis] = useState('');
  const [more, setMore] = useState(false);
  const [draw, setDrawState] = useState(defaults.drawOnChart !== false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const [result, setResult] = useState(null);
  const abortRef = useRef(null);
  const topRef = useRef(null);

  // Keep the switch in sync with Settings when coming back to this tab.
  useEffect(() => { if (active) setDrawState(getSettings().drawOnChart !== false); }, [active]);
  const setDraw = (v) => { setDrawState(v); saveSettings({ ...getSettings(), drawOnChart: v }); };

  const canSubmit = images.length > 0 && (!isReview || userAnalysis.trim().length >= 10);

  async function submit() {
    setError('');
    if (!images.length) return setError('Upload at least one chart screenshot first.');
    if (isReview && userAnalysis.trim().length < 10) return setError('Write your analysis so the AI can check it.');
    setLoading(true);
    setResult(null);
    abortRef.current = new AbortController();
    try {
      const data = await analyzeChart({
        images,
        signal: abortRef.current.signal,
        fields: {
          mode, market, strategy: strategies.join(','), style, timeframe, risk, symbol, notes, tradeType, leverage,
          draw: draw ? '1' : '0', userAnalysis: isReview ? userAnalysis : '',
        },
      });
      const id = crypto.randomUUID?.() || String(Date.now());
      // Save the screenshot first, so the account sync can upload it together with the entry.
      if (images[0]?.file) await putImage(id, images[0].file);
      const entry = saveEntry({ id, at: Date.now(), thumb: images[0]?.thumb, ...data }, images[0]?.file ? [id] : []);
      setResult(entry);
      pruneImages(getHistory().map((h) => h.id));
      setTimeout(() => topRef.current?.scrollIntoView({ behavior: 'smooth', block: 'start' }), 50);
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  function reset() {
    setResult(null); setImages([]); setUserAnalysis(''); setNotes(''); setSymbol(''); setError('');
  }

  if (loading) return <Loader preview={images[0]?.preview} mode={mode} onCancel={() => abortRef.current?.abort()} />;

  if (result) {
    return (
      <div ref={topRef} className="scroll-mt-24 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-xl font-bold">{isReview ? 'Analysis review' : 'Analysis result'}</h2>
          <div className="flex gap-2">
            <button onClick={() => setResult(null)} className="rounded-xl border border-line bg-surface px-3.5 py-2 text-sm font-medium hover:border-brand/50">Edit inputs</button>
            <button onClick={reset} className="btn-primary inline-flex items-center gap-2 rounded-xl px-4 py-2 text-sm font-semibold text-white">
              <RotateCcw size={15} /> New chart
            </button>
          </div>
        </div>
        {isReview
          ? <ReviewResult data={result} thumb={result.thumb} image={images[0]?.preview} />
          : <AnalysisResult data={result} thumb={result.thumb} image={images[0]?.preview} />}
        <FollowUps entry={result} onChange={setResult} active={active} />
      </div>
    );
  }

  return (
    <div className="grid gap-4 lg:grid-cols-[1.2fr_1fr]">
      <div className="space-y-4">
        <Card className="p-5">
          <Label hint="PNG / JPG · TradingView, MT4/5, Binance…">1. Upload chart</Label>
          <UploadZone images={images} setImages={setImages} onError={setError} active={active} />
        </Card>

        {isReview && (
          <Card className="p-5">
            <Label hint="bias, entry, SL, TP, reasons">2. Your analysis</Label>
            <textarea rows={7} value={userAnalysis} onChange={(e) => setUserAnalysis(e.target.value)}
              placeholder={REVIEW_PLACEHOLDER} className={`${inputCls} resize-y leading-relaxed`} />
            <p className="mt-2 text-xs text-muted">Tip: upload a screenshot with your drawings (zones, lines) and the AI will check them too.</p>
          </Card>
        )}
      </div>

      <div className="space-y-4">
        <Card className="space-y-5 p-5">
          <div>
            <Label hint="How long you plan to hold">{isReview ? '3.' : '2.'} Trading style</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-3 lg:grid-cols-2 xl:grid-cols-3">
              {TRADING_STYLES.map((s) => (
                <button key={s.id} type="button" onClick={() => setStyle(s.id)} aria-pressed={style === s.id}
                  className={`rounded-xl border p-2.5 text-left transition ${s.id === 'auto' ? 'col-span-2 sm:col-span-1 lg:col-span-2 xl:col-span-1' : ''} ${style === s.id ? 'border-brand bg-brand/10 ring-2 ring-brand/15' : 'border-line hover:border-muted/40'}`}>
                  <div className={`text-sm font-semibold ${style === s.id ? 'text-brand' : ''}`}>{s.label}</div>
                  <div className="mt-0.5 text-[11px] leading-snug text-muted">{s.desc}</div>
                </button>
              ))}
            </div>
          </div>
          <div>
            <Label hint={`Pick 1-${MAX_STRATEGIES} to combine`}>{isReview ? '4.' : '3.'} Strategy</Label>
            <div className="grid grid-cols-2 gap-2 sm:grid-cols-4 lg:grid-cols-2 xl:grid-cols-4">
              {STRATEGIES.map((s) => {
                const on = strategies.includes(s.id);
                const full = !on && s.id !== 'auto' && strategies.length >= MAX_STRATEGIES && !strategies.includes('auto');
                return (
                  <button key={s.id} type="button" onClick={() => setStrategies((cur) => toggleStrategy(cur, s.id))} aria-pressed={on}
                    title={full ? `You can combine up to ${MAX_STRATEGIES} strategies. Remove one first.` : s.desc}
                    className={`relative rounded-xl border p-2.5 text-left transition ${s.id === 'auto' ? 'col-span-2 sm:col-span-4 lg:col-span-2 xl:col-span-4' : ''} ${on ? 'border-brand bg-brand/10 ring-2 ring-brand/15' : 'border-line hover:border-muted/40'} ${full ? 'opacity-45' : ''}`}>
                    {on && s.id !== 'auto' && strategies.length > 1 && (
                      <span className="num absolute right-2 top-2 grid size-4.5 place-items-center rounded-full bg-brand text-[10px] font-bold text-white">{strategies.indexOf(s.id) + 1}</span>
                    )}
                    <div className={`pr-5 text-sm font-semibold ${on ? 'text-brand' : ''}`}>{s.label}</div>
                    <div className="mt-0.5 line-clamp-2 text-[11px] leading-snug text-muted">{s.id === 'auto' ? 'AI picks the best mix of methods for this market' : s.desc}</div>
                  </button>
                );
              })}
            </div>
            {strategies.length > 1 && (
              <p className="mt-2 text-xs text-muted">
                Combining <b className="text-text">{strategyLabel(strategies)}</b>: the AI looks for setups where they agree. #1 leads the analysis.
              </p>
            )}
          </div>
          <div>
            <Label>Market</Label>
            <Chips options={MARKETS} value={market} onChange={setMarket} />
          </div>
          <div>
            <Label hint="Spot can't short · futures use leverage">Spot or futures</Label>
            <TradeTypePicker tradeType={tradeType} setTradeType={setTradeType} leverage={leverage} setLeverage={setLeverage} />
          </div>
          <div>
            <Label hint="Auto reads it from the chart">Timeframe</Label>
            <Chips options={TIMEFRAMES} value={timeframe} onChange={setTimeframe} size="sm" />
          </div>

          <button type="button" onClick={() => setMore((m) => !m)} className="flex w-full items-center justify-between text-sm font-semibold text-muted hover:text-text">
            More options <ChevronDown size={16} className={`transition ${more ? 'rotate-180' : ''}`} />
          </button>
          {more && (
            <div className="fade-up space-y-4">
              <div>
                <Label>Risk style</Label>
                <Chips options={RISKS} value={risk} onChange={setRisk} size="sm" />
              </div>
              <div>
                <Label hint="optional">Symbol</Label>
                <input className={inputCls} value={symbol} onChange={(e) => setSymbol(e.target.value.toUpperCase())} placeholder="e.g. BTCUSDT, XAUUSD, AAPL" />
              </div>
              <div>
                <Label hint="optional">Notes for the AI</Label>
                <textarea rows={2} className={`${inputCls} resize-y`} value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="e.g. NFP news in 2 hours, I only trade London session" />
              </div>
            </div>
          )}
        </Card>

        <Card className="flex items-center gap-3 p-4">
          <span className="grid size-9 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand"><PenLine size={17} /></span>
          <div className="min-w-0 flex-1">
            <div className="text-sm font-semibold">Draw on chart</div>
            <div className="text-xs text-muted">AI marks levels, zones, trendlines, structure and the trade plan on your screenshot</div>
          </div>
          <Toggle checked={draw} onChange={setDraw} label="Draw on chart" />
        </Card>

        {error && (
          <div className="fade-up flex gap-2.5 rounded-xl border border-sell/30 bg-sell/10 p-3.5 text-sm">
            <AlertCircle size={18} className="shrink-0 text-sell" /> <span>{error}</span>
          </div>
        )}

        <button onClick={submit} disabled={!canSubmit}
          className="btn-primary flex w-full items-center justify-center gap-2 rounded-2xl px-5 py-4 text-base font-bold text-white transition hover:brightness-110 disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none">
          {isReview ? <SearchCheck size={20} /> : <Wand2 size={20} />}
          {isReview ? 'Check my analysis' : 'Analyze chart'}
        </button>
        <p className="text-center text-xs text-muted">AI analysis is educational, not financial advice. Always manage your risk.</p>
      </div>
    </div>
  );
}
