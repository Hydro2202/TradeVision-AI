import { Fragment, useEffect, useRef, useState } from 'react';
import { ScanSearch, AlertCircle, Loader2, MessageCircle, Send, Sparkles, Trash2, User } from 'lucide-react';
import { Card, CardTitle, inputCls } from './ui.jsx';
import UploadZone from './UploadZone.jsx';
import ConfirmResult from './ConfirmResult.jsx';
import { analyzeChart, askChat } from '../lib/api.js';
import { saveEntry, loadImage } from '../lib/account.js';
import { putImage, deleteImage } from '../lib/imagestore.js';
import { getSettings } from '../lib/storage.js';
import { entryContext } from '../lib/useStoredImage.js';
import { Sources } from './Insights.jsx';

// Everything that happens after an analysis: confirmation charts and the chat with the AI.
// `entry` is a saved history entry; changes are saved (and synced) and reported through onChange.
export default function FollowUps({ entry, onChange, active = true }) {
  const ref = useRef(entry);
  useEffect(() => { ref.current = entry; }, [entry]);
  const commit = (update, newImageKeys = []) => {
    const next = saveEntry(update(ref.current), newImageKeys);
    ref.current = next;
    onChange?.(next);
    return next;
  };

  return (
    <div className="space-y-4">
      <Confirmations entry={entry} commit={commit} active={active} />
      <ChatBox entry={entry} entryRef={ref} commit={commit} />
    </div>
  );
}

// ---------------- Confirmation charts ----------------

function Confirmations({ entry, commit, active }) {
  const [images, setImages] = useState([]);
  const [note, setNote] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');
  const abortRef = useRef(null);
  const list = entry.confirmations || [];

  async function submit() {
    if (!images.length) return setError('Upload the chart you want to confirm with first.');
    setError('');
    setLoading(true);
    abortRef.current = new AbortController();
    try {
      const input = entry.input || {};
      const data = await analyzeChart({
        images,
        signal: abortRef.current.signal,
        fields: {
          mode: 'confirm',
          market: input.market,
          symbol: entry.result?.detected?.symbol || input.symbol,
          timeframe: '',
          strategy: input.strategy,
          style: input.style,
          risk: input.risk,
          tradeType: input.tradeType,
          leverage: input.leverage,
          notes: note,
          draw: getSettings().drawOnChart !== false ? '1' : '0',
          previous: entryContext(entry),
        },
      });
      const conf = {
        id: `c${Date.now().toString(36)}`, at: Date.now(), model: data.model, input: data.input, result: data.result,
        thumb: images[0].thumb, note: note.trim(),
      };
      const key = `${entry.id}.${conf.id}`;
      await putImage(key, images[0].file);
      commit((e) => ({ ...e, confirmations: [...(e.confirmations || []), conf] }), [key]);
      setImages([]);
      setNote('');
    } catch (e) {
      if (e.name !== 'AbortError') setError(e.message);
    } finally {
      setLoading(false);
    }
  }

  const remove = (conf) => {
    if (!confirm('Remove this confirmation chart?')) return;
    deleteImage(`${entry.id}.${conf.id}`);
    commit((e) => ({ ...e, confirmations: (e.confirmations || []).filter((c) => c.id !== conf.id) }));
  };

  return (
    <>
      {list.map((c, i) => <ConfirmResult key={c.id} entryId={entry.id} conf={c} index={i} onDelete={() => remove(c)} />)}

      <Card>
        <CardTitle icon={ScanSearch} title={list.length ? 'Confirm again with another chart' : 'Confirm the trend with another chart'}
          sub="Upload a lower timeframe (entry confirmation), a higher timeframe, or the same chart later. The AI checks it against this plan." />
        <div className="space-y-3 p-5">
          {loading ? (
            <div className="flex items-center justify-between gap-3 rounded-xl border border-brand/30 bg-brand/5 p-4 text-sm">
              <span className="flex items-center gap-2.5"><Loader2 size={18} className="animate-spin text-brand" /> Comparing the new chart with the plan… (20-60 s)</span>
              <button type="button" onClick={() => abortRef.current?.abort()} className="font-medium text-muted hover:text-sell">Cancel</button>
            </div>
          ) : (
            <>
              <UploadZone images={images} setImages={setImages} onError={setError} active={active} max={1} title="Drop the confirmation chart here" />
              <input className={inputCls} value={note} onChange={(e) => setNote(e.target.value)} maxLength={500}
                placeholder="Optional: e.g. 15m chart, 2 hours later, price just swept the low" />
              {error && (
                <div className="flex gap-2.5 rounded-xl border border-sell/30 bg-sell/10 p-3 text-sm">
                  <AlertCircle size={18} className="shrink-0 text-sell" /> <span>{error}</span>
                </div>
              )}
              <button type="button" onClick={submit} disabled={!images.length}
                className="btn-primary flex w-full items-center justify-center gap-2 rounded-xl px-4 py-3 text-sm font-bold text-white disabled:cursor-not-allowed disabled:opacity-45 disabled:shadow-none">
                <ScanSearch size={17} /> Check confirmation
              </button>
            </>
          )}
        </div>
      </Card>
    </>
  );
}

// ---------------- Chat ----------------

function suggestions(entry) {
  const input = entry.input || {};
  const action = (entry.mode === 'review' ? entry.result?.improvedPlan : entry.result?.signal)?.action;
  const list = [
    action === 'WAIT' ? 'What exactly should I wait for before entering?' : 'Why did you choose this entry?',
    'Where should I move my stop to breakeven?',
    'What would invalidate this setup?',
    'Is there any news or event I should watch?',
  ];
  if (input.tradeType === 'futures') list.splice(1, 0, `Is ${input.leverage || 1}x leverage safe for this setup?`);
  else if (input.tradeType === 'spot') list.splice(1, 0, 'Where should I take profit on my spot position?');
  list.push('Explain this analysis like I am a beginner');
  return list;
}

function ChatBox({ entry, entryRef, commit }) {
  const [text, setText] = useState('');
  const [pending, setPending] = useState(null); // the question waiting for an answer
  const [error, setError] = useState('');
  const listRef = useRef(null);
  const chat = entry.chat || [];

  useEffect(() => {
    const el = listRef.current;
    if (el) el.scrollTop = el.scrollHeight;
  }, [chat.length, pending]);

  async function send(q) {
    const question = q.trim();
    if (!question || pending) return;
    setError('');
    setText('');
    const userMsg = { role: 'user', text: question, at: Date.now() };
    setPending(userMsg);
    try {
      const cur = entryRef.current;
      const lastConf = (cur.confirmations || []).at(-1);
      const images = await Promise.all([loadImage(cur.id), lastConf ? loadImage(`${cur.id}.${lastConf.id}`) : null]);
      const { reply, sources } = await askChat({ context: entryContext(cur), messages: [...(cur.chat || []), userMsg], images });
      commit((e) => ({ ...e, chat: [...(e.chat || []), userMsg, { role: 'model', text: reply, sources: sources || [], at: Date.now() }] }));
    } catch (e) {
      setError(e.message);
      setText(question);
    } finally {
      setPending(null);
    }
  }

  const clear = () => { if (confirm('Clear this conversation?')) commit((e) => ({ ...e, chat: [] })); };
  const shown = pending ? [...chat, pending] : chat;

  return (
    <Card>
      <CardTitle icon={MessageCircle} title="Ask the AI about this chart" sub="Questions about the plan, risk, leverage or the concepts used"
        right={chat.length > 0 && (
          <button type="button" onClick={clear} className="inline-flex items-center gap-1 text-xs font-medium text-muted hover:text-sell">
            <Trash2 size={13} /> Clear
          </button>
        )} />
      <div className="space-y-3 p-5 pt-4">
        {shown.length > 0 && (
          <div ref={listRef} className="max-h-[28rem] space-y-3 overflow-y-auto rounded-xl border border-line bg-surface-2/40 p-3">
            {shown.map((m, i) => <Bubble key={`${m.at}-${i}`} msg={m} />)}
            {pending && (
              <div className="flex items-center gap-2 text-sm text-muted">
                <Loader2 size={15} className="animate-spin text-brand" /> Thinking…
              </div>
            )}
          </div>
        )}

        {!chat.length && !pending && (
          <div className="flex flex-wrap gap-2">
            {suggestions(entry).map((s) => (
              <button key={s} type="button" onClick={() => send(s)}
                className="rounded-full border border-line bg-surface-2/60 px-3 py-1.5 text-left text-xs font-medium text-muted hover:border-brand/50 hover:text-text">
                {s}
              </button>
            ))}
          </div>
        )}

        {error && (
          <div className="flex gap-2.5 rounded-xl border border-sell/30 bg-sell/10 p-3 text-sm">
            <AlertCircle size={18} className="shrink-0 text-sell" /> <span>{error}</span>
          </div>
        )}

        <form className="flex items-end gap-2" onSubmit={(e) => { e.preventDefault(); send(text); }}>
          <textarea rows={1} value={text} onChange={(e) => setText(e.target.value)} maxLength={2000}
            onKeyDown={(e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); send(text); } }}
            placeholder="Ask anything about this trade, or about the latest news…" className={`${inputCls} max-h-40 min-h-11 resize-y`} />
          <button type="submit" disabled={!text.trim() || Boolean(pending)} aria-label="Send"
            className="btn-primary grid size-11 shrink-0 place-items-center rounded-xl text-white disabled:opacity-45 disabled:shadow-none">
            <Send size={17} />
          </button>
        </form>
        <p className="text-[11px] text-muted">The AI sees the chart and this analysis. Educational only, not financial advice.</p>
      </div>
    </Card>
  );
}

function Bubble({ msg }) {
  const mine = msg.role === 'user';
  return (
    <div className={`flex gap-2 ${mine ? 'flex-row-reverse' : ''}`}>
      <span className={`grid size-7 shrink-0 place-items-center rounded-full ${mine ? 'bg-surface-2 text-muted' : 'bg-brand/12 text-brand'}`}>
        {mine ? <User size={14} /> : <Sparkles size={14} />}
      </span>
      <div className={`max-w-[85%] rounded-2xl px-3.5 py-2.5 text-sm leading-relaxed ${mine ? 'bg-brand text-white' : 'border border-line bg-surface'}`}>
        {mine ? <p className="whitespace-pre-wrap">{msg.text}</p> : <><RichText text={msg.text} />{msg.sources?.length > 0 && <div className="mt-2"><Sources sources={msg.sources} /></div>}</>}
      </div>
    </div>
  );
}

// Minimal formatting for AI replies: paragraphs, "- " bullets and **bold**.
function RichText({ text }) {
  const blocks = [];
  for (const line of String(text).split('\n')) {
    const bullet = /^\s*[-*•]\s+(.*)/.exec(line);
    const last = blocks.at(-1);
    if (bullet) {
      if (last?.type === 'ul') last.items.push(bullet[1]); else blocks.push({ type: 'ul', items: [bullet[1]] });
    } else if (line.trim()) {
      blocks.push({ type: 'p', text: line.replace(/^#+\s*/, '') });
    }
  }
  return (
    <div className="space-y-2">
      {blocks.map((b, i) => (b.type === 'ul' ? (
        <ul key={i} className="list-disc space-y-1 pl-5">{b.items.map((t, j) => <li key={j}><Inline text={t} /></li>)}</ul>
      ) : <p key={i}><Inline text={b.text} /></p>))}
    </div>
  );
}

function Inline({ text }) {
  return String(text).split(/(\*\*[^*]+\*\*)/g).map((part, i) => (
    /^\*\*[^*]+\*\*$/.test(part) ? <b key={i}>{part.slice(2, -2)}</b> : <Fragment key={i}>{part}</Fragment>
  ));
}
