import { useState } from 'react';
import { UserRound, LogOut, RefreshCw, Cloud, AlertCircle, Eye, EyeOff } from 'lucide-react';
import { Card, CardTitle, Badge, inputCls } from './ui.jsx';
import { login, register, logout, syncHistory } from '../lib/account.js';
import { getHistory } from '../lib/storage.js';

export default function AccountCard({ session, health }) {
  const [tab, setTab] = useState('login');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [show, setShow] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');

  const run = async (fn) => {
    setBusy(true); setError(''); setInfo('');
    try { await fn(); } catch (e) { setError(e.message); } finally { setBusy(false); }
  };

  if (session) {
    return (
      <Card>
        <CardTitle icon={UserRound} title="Account" sub="Your history is saved to your account and available on every device"
          right={<Badge tone="buy"><Cloud size={12} /> Synced</Badge>} />
        <div className="space-y-3 p-5">
          <div className="flex items-center gap-3 rounded-xl border border-line bg-surface-2/50 p-3">
            <span className="grid size-10 place-items-center rounded-full bg-brand/12 text-base font-bold uppercase text-brand">{session.username[0]}</span>
            <div className="min-w-0">
              <div className="truncate font-semibold">{session.username}</div>
              <div className="text-xs text-muted">{getHistory().length} analyses</div>
            </div>
          </div>
          {error && <p className="text-sm text-sell">{error}</p>}
          {info && <p className="text-sm text-buy">{info}</p>}
          <div className="flex flex-wrap gap-2">
            <button disabled={busy} onClick={() => run(async () => { await syncHistory(); setInfo('History is up to date.'); })}
              className="inline-flex items-center gap-2 rounded-xl border border-line px-3.5 py-2 text-sm font-medium hover:border-brand/50">
              <RefreshCw size={15} className={busy ? 'animate-spin' : ''} /> Sync now
            </button>
            <button disabled={busy} onClick={() => { if (confirm('Sign out? Your history stays in your account but is removed from this device.')) run(logout); }}
              className="inline-flex items-center gap-2 rounded-xl border border-line px-3.5 py-2 text-sm font-medium text-muted hover:border-sell/50 hover:text-sell">
              <LogOut size={15} /> Sign out
            </button>
          </div>
        </div>
      </Card>
    );
  }

  const local = getHistory().length;
  const submit = (e) => {
    e.preventDefault();
    run(() => (tab === 'login' ? login(username, password) : register(username, password)));
  };

  return (
    <Card>
      <CardTitle icon={UserRound} title="Account" sub="Sign in to keep your trade history on your phone, PC and any other device" />
      <form onSubmit={submit} className="space-y-3 p-5">
        <div className="grid grid-cols-2 gap-1 rounded-xl bg-surface-2 p-1">
          {[['login', 'Sign in'], ['register', 'Create account']].map(([id, label]) => (
            <button key={id} type="button" onClick={() => { setTab(id); setError(''); }}
              className={`rounded-lg py-1.5 text-sm font-semibold transition ${tab === id ? 'bg-surface text-text shadow-sm' : 'text-muted'}`}>
              {label}
            </button>
          ))}
        </div>
        <input className={inputCls} placeholder="Username" value={username} onChange={(e) => setUsername(e.target.value)}
          autoComplete="username" autoCapitalize="none" spellCheck={false} maxLength={32} required />
        <div className="relative">
          <input type={show ? 'text' : 'password'} className={`${inputCls} pr-11`} placeholder={tab === 'register' ? 'Password (8+ characters)' : 'Password'}
            value={password} onChange={(e) => setPassword(e.target.value)} autoComplete={tab === 'register' ? 'new-password' : 'current-password'}
            minLength={tab === 'register' ? 8 : undefined} maxLength={200} required />
          <button type="button" onClick={() => setShow((v) => !v)} className="absolute right-3 top-1/2 -translate-y-1/2 text-muted" aria-label="Toggle password visibility">
            {show ? <EyeOff size={17} /> : <Eye size={17} />}
          </button>
        </div>
        {tab === 'register' && health?.passwordRequired && (
          <p className="text-xs text-wait">This server is password protected: enter the app password below first, then create your account.</p>
        )}
        {error && <p className="flex items-start gap-2 text-sm text-sell"><AlertCircle size={16} className="mt-0.5 shrink-0" /> {error}</p>}
        <button type="submit" disabled={busy} className="btn-primary w-full rounded-xl px-4 py-2.5 text-sm font-bold text-white disabled:opacity-60">
          {busy ? 'Please wait…' : tab === 'login' ? 'Sign in' : 'Create account'}
        </button>
        {local > 0 && <p className="text-xs text-muted">The {local} {local === 1 ? 'analysis' : 'analyses'} on this device will be added to your account.</p>}
        <p className="text-xs text-muted">Your account lives on this TradeVision server. There is no email reset, so keep your password safe.</p>
      </form>
    </Card>
  );
}
