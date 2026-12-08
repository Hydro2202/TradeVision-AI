import { useEffect, useState } from 'react';
import { KeyRound, Moon, Sun, SlidersHorizontal, Server, Smartphone, Eye, EyeOff, ExternalLink, PenLine, Lock } from 'lucide-react';
import { Card, CardTitle, Chips, Label, Badge, Toggle, inputCls } from '../components/ui.jsx';
import { getSettings, saveSettings } from '../lib/storage.js';
import { getHealth } from '../lib/api.js';
import { MARKETS, STRATEGIES, RISKS, TRADING_STYLES, MAX_STRATEGIES, toStrategyList, toggleStrategy } from '../lib/options.js';
import PhoneAccess from '../components/PhoneAccess.jsx';
import AccountCard from '../components/AccountCard.jsx';
import TradeTypePicker from '../components/TradeTypePicker.jsx';

export default function Settings({ theme, setTheme, install, session }) {
  const [s, setS] = useState(getSettings());
  const [show, setShow] = useState(false);
  const [health, setHealth] = useState(undefined);
  useEffect(() => { getHealth().then(setHealth); }, []);
  const update = (patch) => { const n = { ...s, ...patch }; setS(n); saveSettings(n); };

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div id="account" className="scroll-mt-24"><AccountCard session={session} health={health} /></div>

      <Card>
        <CardTitle icon={KeyRound} title="Gemini API key" sub="Optional if the server already has a key" />
        <div className="space-y-3 p-5">
          <div className="relative">
            <input type={show ? 'text' : 'password'} className={`${inputCls} pr-11 font-mono`} placeholder="AIza…" value={s.apiKey}
              onChange={(e) => update({ apiKey: e.target.value.trim() })} autoComplete="off" spellCheck={false} />
            <button onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-label="Toggle key visibility">
              {show ? <EyeOff size={17} /> : <Eye size={17} />}
            </button>
          </div>
          <p className="text-xs leading-relaxed text-muted">
            Stored only in this browser and sent to your TradeVision server with each request. Get a free key from{' '}
            <a className="inline-flex items-center gap-0.5 font-medium text-brand" href="https://aistudio.google.com/apikey" target="_blank" rel="noreferrer">
              Google AI Studio <ExternalLink size={11} />
            </a>.
          </p>
        </div>
      </Card>

      <Card>
        <CardTitle icon={Server} title="Server status" />
        <div className="space-y-2 p-5 text-sm">
          {health === undefined && <p className="text-muted">Checking…</p>}
          {health === null && <Badge tone="sell">Server offline</Badge>}
          {health && (
            <>
              <div className="flex justify-between"><span className="text-muted">Connection</span><Badge tone="buy">Online</Badge></div>
              <div className="flex justify-between"><span className="text-muted">Server API key</span>
                <Badge tone={health.serverKey ? 'buy' : s.apiKey ? 'brand' : 'sell'}>{health.serverKey ? 'Configured' : s.apiKey ? 'Using your key' : 'Missing'}</Badge>
              </div>
              <div className="flex justify-between"><span className="text-muted">App password</span>
                <Badge tone={health.passwordRequired ? 'buy' : 'muted'}>{health.passwordRequired ? 'Required' : 'Not set'}</Badge>
              </div>
              <div className="flex justify-between gap-3"><span className="text-muted">Models</span><span className="num text-right text-xs">{health.models.join(' → ')}</span></div>
            </>
          )}
        </div>
      </Card>

      {health?.passwordRequired && (
        <Card>
          <CardTitle icon={Lock} title="App password" sub="This server is protected. Ask the owner for the password." />
          <div className="space-y-2 p-5">
            <input type="password" className={inputCls} placeholder="Password" value={s.appPassword}
              onChange={(e) => update({ appPassword: e.target.value })} autoComplete="current-password" />
            <p className="text-xs text-muted">Stored only in this browser. Needed to create an account; once you are signed in, you don't need it.</p>
          </div>
        </Card>
      )}

      <Card>
        <CardTitle icon={SlidersHorizontal} title="Defaults" sub="Pre-selected every time you analyze" />
        <div className="space-y-4 p-5">
          <div><Label>Trading style</Label><Chips size="sm" options={TRADING_STYLES} value={s.style} onChange={(v) => update({ style: v })} /></div>
          <div><Label hint={`up to ${MAX_STRATEGIES}`}>Strategy</Label><Chips size="sm" options={STRATEGIES} value={toStrategyList(s.strategy)}
            onChange={(v) => update({ strategy: toggleStrategy(s.strategy, v).join(',') })} /></div>
          <div><Label>Market</Label><Chips size="sm" options={MARKETS} value={s.market} onChange={(v) => update({ market: v })} /></div>
          <div><Label>Risk style</Label><Chips size="sm" options={RISKS} value={s.risk} onChange={(v) => update({ risk: v })} /></div>
          <div>
            <Label>Spot or futures</Label>
            <TradeTypePicker compact tradeType={s.tradeType} setTradeType={(v) => update({ tradeType: v })}
              leverage={s.leverage} setLeverage={(v) => update({ leverage: v })} />
          </div>
          <div className="flex items-center gap-3 rounded-xl border border-line p-3">
            <PenLine size={17} className="shrink-0 text-brand" />
            <div className="min-w-0 flex-1">
              <div className="text-sm font-semibold">Draw on chart</div>
              <div className="text-xs text-muted">AI marks levels, zones and the trade plan on your screenshot</div>
            </div>
            <Toggle checked={s.drawOnChart !== false} onChange={(v) => update({ drawOnChart: v })} label="Draw on chart" />
          </div>
        </div>
      </Card>

      <div className="space-y-4">
        {!install.standalone && <PhoneAccess health={health} />}
        <Card>
          <CardTitle icon={theme === 'dark' ? Moon : Sun} title="Appearance" />
          <div className="p-5">
            <Chips options={[{ id: 'dark', label: 'Dark' }, { id: 'light', label: 'Light' }]} value={theme} onChange={setTheme} />
          </div>
        </Card>
        <Card>
          <CardTitle icon={Smartphone} title="Install app" sub="Works like a native app on phone & desktop" />
          <div className="space-y-3 p-5 text-sm">
            {install.standalone ? <Badge tone="buy">Installed — you're using the app</Badge> : install.canInstall ? (
              <button onClick={install.prompt} className="btn-primary rounded-xl px-4 py-2.5 font-semibold text-white">Install TradeVision</button>
            ) : (
              <ul className="space-y-1.5 text-muted">
                <li><b className="text-text">iPhone (Safari):</b> Share → Add to Home Screen</li>
                <li><b className="text-text">Android (Chrome):</b> ⋮ menu → Install app</li>
                <li><b className="text-text">Desktop (Chrome/Edge):</b> install icon in the address bar</li>
              </ul>
            )}
          </div>
        </Card>
      </div>
    </div>
  );
}
