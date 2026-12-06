import { useEffect, useState } from 'react';
import { LineChart, SearchCheck, History as HistoryIcon, Settings as SettingsIcon, Moon, Sun, Download } from 'lucide-react';
import Workspace from './pages/Workspace.jsx';
import History from './pages/History.jsx';
import Settings from './pages/Settings.jsx';
import { getHistory } from './lib/storage.js';

const NAV = [
  { id: 'analyze', label: 'Analyze', icon: LineChart, title: 'AI Chart Analysis', sub: 'Upload a screenshot — get bias, entry, stop loss and take profit.' },
  { id: 'review', label: 'Check Mine', icon: SearchCheck, title: 'Check My Analysis', sub: 'Share your own idea — the AI audits it and shows its own bias.' },
  { id: 'history', label: 'History', icon: HistoryIcon, title: 'History', sub: 'Your saved analyses on this device.' },
  { id: 'settings', label: 'Settings', icon: SettingsIcon, title: 'Settings', sub: 'API key, defaults, appearance and install.' },
];

function useInstall() {
  const [evt, setEvt] = useState(null);
  const standalone = typeof window !== 'undefined' && (window.matchMedia('(display-mode: standalone)').matches || navigator.standalone);
  useEffect(() => {
    const h = (e) => { e.preventDefault(); setEvt(e); };
    window.addEventListener('beforeinstallprompt', h);
    window.addEventListener('appinstalled', () => setEvt(null));
    return () => window.removeEventListener('beforeinstallprompt', h);
  }, []);
  return { canInstall: Boolean(evt), standalone, prompt: async () => { await evt?.prompt(); setEvt(null); } };
}

export default function App() {
  const [tab, setTab] = useState(() => (location.hash.slice(1) && NAV.some((n) => n.id === location.hash.slice(1)) ? location.hash.slice(1) : 'analyze'));
  const [theme, setThemeState] = useState(() => (document.documentElement.classList.contains('dark') ? 'dark' : 'light'));
  const [history, setHistory] = useState(getHistory);
  const install = useInstall();

  const setTheme = (t) => {
    setThemeState(t);
    document.documentElement.classList.toggle('dark', t === 'dark');
    document.querySelector('meta[name=theme-color]')?.setAttribute('content', t === 'dark' ? '#0b1020' : '#f4f6fb');
    try { localStorage.setItem('tv-theme', t); } catch { /* ignore */ }
  };
  const go = (id) => { setTab(id); window.scrollTo({ top: 0 }); if (location.hash !== `#${id}`) location.hash = id; };
  useEffect(() => {
    const h = () => { const id = location.hash.slice(1); if (NAV.some((n) => n.id === id)) setTab(id); };
    window.addEventListener('hashchange', h);
    return () => window.removeEventListener('hashchange', h);
  }, []);

  const page = NAV.find((n) => n.id === tab);

  return (
    <div className="min-h-dvh md:flex">
      {/* Desktop sidebar */}
      <aside className="sticky top-0 hidden h-dvh w-64 shrink-0 flex-col border-r border-line bg-surface/70 p-4 backdrop-blur md:flex">
        <Brand />
        <nav className="mt-8 space-y-1">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => go(n.id)}
              className={`flex w-full items-center gap-3 rounded-xl px-3 py-2.5 text-sm font-medium transition ${tab === n.id ? 'bg-brand/10 text-brand' : 'text-muted hover:bg-surface-2 hover:text-text'}`}>
              <n.icon size={18} /> {n.label === 'Check Mine' ? 'Check My Analysis' : n.label}
              {n.id === 'history' && history.length > 0 && <span className="num ml-auto rounded-md bg-surface-2 px-1.5 text-xs text-muted">{history.length}</span>}
            </button>
          ))}
        </nav>
        <div className="mt-auto space-y-3">
          {install.canInstall && (
            <button onClick={install.prompt} className="flex w-full items-center gap-2 rounded-xl border border-line px-3 py-2.5 text-sm font-medium hover:border-brand/50">
              <Download size={16} /> Install app
            </button>
          )}
          <div className="rounded-xl bg-gradient-to-br from-brand/12 to-brand-2/10 p-3.5 text-xs leading-relaxed text-muted">
            <b className="text-text">Strategies:</b> SMC · ICT · Liquidity · Price Action · Supply & Demand · Wyckoff · Fibonacci · Indicators
          </div>
        </div>
      </aside>

      <div className="min-w-0 flex-1">
        {/* Top bar */}
        <header className="sticky top-0 z-30 border-b border-line bg-bg/80 backdrop-blur-lg" style={{ paddingTop: 'env(safe-area-inset-top)' }}>
          <div className="mx-auto flex h-14 max-w-6xl items-center justify-between gap-3 px-4 md:h-16 md:px-8">
            <div className="md:hidden"><Brand compact /></div>
            <div className="hidden min-w-0 md:block">
              <h1 className="truncate text-lg font-bold">{page.title}</h1>
            </div>
            <div className="flex items-center gap-2">
              {install.canInstall && (
                <button onClick={install.prompt} className="rounded-xl border border-line p-2 md:hidden" aria-label="Install app"><Download size={18} /></button>
              )}
              <button onClick={() => setTheme(theme === 'dark' ? 'light' : 'dark')} className="rounded-xl border border-line bg-surface p-2 text-muted hover:text-text" aria-label="Toggle theme">
                {theme === 'dark' ? <Sun size={18} /> : <Moon size={18} />}
              </button>
            </div>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 pb-28 pt-5 md:px-8 md:pb-12 md:pt-6">
          <div className="mb-5">
            <h2 className="text-2xl font-extrabold tracking-tight md:hidden">{page.title}</h2>
            <p className="text-sm text-muted">{page.sub}</p>
          </div>
          {/* Keep both workspaces mounted so switching tabs doesn't lose uploads / results */}
          <div hidden={tab !== 'analyze'}><Workspace mode="analyze" active={tab === 'analyze'} onSaved={setHistory} /></div>
          <div hidden={tab !== 'review'}><Workspace mode="review" active={tab === 'review'} onSaved={setHistory} /></div>
          {tab === 'history' && <History items={history} setItems={setHistory} goAnalyze={() => go('analyze')} />}
          {tab === 'settings' && <Settings theme={theme} setTheme={setTheme} install={install} />}
        </main>
      </div>

      {/* Mobile bottom navigation */}
      <nav className="pb-safe fixed inset-x-0 bottom-0 z-40 border-t border-line bg-surface/90 backdrop-blur-lg md:hidden">
        <div className="grid grid-cols-4">
          {NAV.map((n) => (
            <button key={n.id} onClick={() => go(n.id)} className={`flex flex-col items-center gap-1 py-2.5 text-[11px] font-medium ${tab === n.id ? 'text-brand' : 'text-muted'}`}>
              <span className={`grid h-7 w-12 place-items-center rounded-full transition ${tab === n.id ? 'bg-brand/12' : ''}`}><n.icon size={20} /></span>
              {n.label}
            </button>
          ))}
        </div>
      </nav>
    </div>
  );
}

function Brand({ compact }) {
  return (
    <div className="flex items-center gap-2.5">
      <img src="/icons/icon.svg" alt="" className={compact ? 'size-8' : 'size-9'} />
      <div className="leading-tight">
        <div className="font-extrabold tracking-tight">Trade<span className="gradient-text">Vision</span></div>
        {!compact && <div className="text-[11px] text-muted">AI chart analyst</div>}
      </div>
    </div>
  );
}
