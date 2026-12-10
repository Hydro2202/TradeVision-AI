import { useState } from 'react';
import { Bot, Eye, EyeOff, ExternalLink, AlertCircle, CheckCircle2, Loader2 } from 'lucide-react';
import { Card, CardTitle, Chips, Label, inputCls } from './ui.jsx';
import { AI_PROVIDERS, detectProvider, providerLabel } from '../lib/options.js';
import { currentAI } from '../lib/storage.js';
import { fetchModels } from '../lib/api.js';

// Choose which AI analyzes the charts: the server's own, or any supported provider with your own key.
export default function AIProviderCard({ settings, update, health }) {
  const [show, setShow] = useState(false);
  const [test, setTest] = useState({}); // { busy } | { error } | { models }
  const { provider, key, model } = currentAI(settings);
  const p = AI_PROVIDERS.find((x) => x.id === provider);
  const server = health?.providers?.find((x) => x.id === provider);
  const hasServerAI = health?.providers?.some((x) => x.id === health.provider && x.serverKey);

  const choose = (id) => { setTest({}); update({ provider: id }); };
  const setKey = (value) => {
    const k = value.replace(/[^\x21-\x7e]/g, ''); // keys are plain ASCII; drops spaces and line breaks from pasting
    // A key pasted under the wrong provider moves to the right one.
    const id = detectProvider(k) || provider;
    setTest({});
    update({ provider: id, apiKeys: { ...settings.apiKeys, ...(id !== provider ? { [provider]: '' } : {}), [id]: k } });
  };
  const setModel = (v) => update({ aiModels: { ...settings.aiModels, [provider]: v.trim() } });
  const runTest = async () => {
    setTest({ busy: true });
    try { setTest({ models: await fetchModels() }); } catch (e) { setTest({ error: e.message }); }
  };

  return (
    <Card>
      <CardTitle icon={Bot} title="AI provider" sub="Use Gemini, ChatGPT, Claude, Grok or any other model with your own key" />
      <div className="space-y-4 p-5">
        <Chips options={[{ id: '', label: 'Server default' }, ...AI_PROVIDERS]} value={provider} onChange={choose} />

        {!p && (
          <p className={`text-sm ${health && !hasServerAI ? 'text-wait' : 'text-muted'}`}>
            {!health ? 'Uses the AI set up on this server.'
              : hasServerAI ? `Uses this server's ${providerLabel(health.provider)}. No key needed.`
                : 'This server has no AI key. Choose a provider above and paste your own key.'}
          </p>
        )}

        {p && (
          <>
            <div>
              <Label hint={server?.serverKey ? 'optional: the server has one' : p.company}>{p.label} API key</Label>
              <div className="relative">
                <input type={show ? 'text' : 'password'} className={`${inputCls} pr-11 font-mono`} placeholder={p.hint} value={key}
                  onChange={(e) => setKey(e.target.value)} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label={`${p.label} API key`} />
                <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-label="Toggle key visibility">
                  {show ? <EyeOff size={17} /> : <Eye size={17} />}
                </button>
              </div>
              <p className="mt-2 text-xs leading-relaxed text-muted">
                {p.note}{' '}
                <a className="inline-flex items-center gap-0.5 font-medium text-brand" href={p.keysUrl} target="_blank" rel="noreferrer">
                  Get a key <ExternalLink size={11} />
                </a>
              </p>
            </div>

            {key && (
              <div>
                <Label hint="optional">Model</Label>
                <div className="flex gap-2">
                  <input className={`${inputCls} font-mono`} list="ai-models" value={model} onChange={(e) => setModel(e.target.value)}
                    placeholder={server?.defaultModel || 'Default'} autoComplete="off" autoCapitalize="none" spellCheck={false} aria-label="Model" />
                  <datalist id="ai-models">{(test.models || []).map((m) => <option key={m} value={m} />)}</datalist>
                  <button type="button" onClick={runTest} disabled={test.busy}
                    className="inline-flex shrink-0 items-center gap-2 rounded-xl border border-line px-3.5 text-sm font-medium hover:border-brand/50 disabled:opacity-60">
                    {test.busy && <Loader2 size={15} className="animate-spin" />} Test key
                  </button>
                </div>
                {test.error && <p className="mt-2 flex items-start gap-2 text-sm text-sell"><AlertCircle size={16} className="mt-0.5 shrink-0" /> {test.error}</p>}
                {test.models && (
                  <p className="mt-2 flex items-start gap-2 text-sm text-buy">
                    <CheckCircle2 size={16} className="mt-0.5 shrink-0" /> The key works. {test.models.length} models are available: click the model box to pick one, or leave it empty.
                  </p>
                )}
                {test.models && model && !test.models.includes(model) && <p className="mt-1 text-sm text-wait">"{model}" is not in this key's model list. Check the name.</p>}
              </div>
            )}
            <p className="text-xs text-muted">Your key is stored only in this browser and sent to this TradeVision server with each request. It is not saved to your account.</p>
          </>
        )}
      </div>
    </Card>
  );
}
