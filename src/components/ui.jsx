export function Card({ className = '', children, ...p }) {
  return (
    <div className={`rounded-2xl border border-line bg-surface shadow-sm shadow-black/[0.03] dark:shadow-black/30 ${className}`} {...p}>
      {children}
    </div>
  );
}

export function CardTitle({ icon: Icon, title, right, sub }) {
  return (
    <div className="flex items-start justify-between gap-3 px-5 pt-5">
      <div className="flex items-center gap-2.5 min-w-0">
        {Icon && (
          <span className="grid size-8 shrink-0 place-items-center rounded-lg bg-brand/10 text-brand">
            <Icon size={16} />
          </span>
        )}
        <div className="min-w-0">
          <h3 className="font-semibold leading-tight">{title}</h3>
          {sub && <p className="text-xs text-muted mt-0.5">{sub}</p>}
        </div>
      </div>
      {right}
    </div>
  );
}

const TONES = {
  buy: 'bg-buy/12 text-buy ring-buy/25',
  sell: 'bg-sell/12 text-sell ring-sell/25',
  wait: 'bg-wait/12 text-wait ring-wait/25',
  brand: 'bg-brand/12 text-brand ring-brand/25',
  muted: 'bg-surface-2 text-muted ring-line',
};

export function Badge({ tone = 'muted', className = '', children }) {
  return (
    <span className={`inline-flex items-center gap-1 rounded-full px-2.5 py-0.5 text-xs font-semibold ring-1 ring-inset ${TONES[tone]} ${className}`}>
      {children}
    </span>
  );
}

export const toneFor = (v = '') => {
  const s = String(v).toLowerCase();
  if (/buy|bull|uptrend|valid$|^valid/.test(s) && !/invalid/.test(s)) return 'buy';
  if (/sell|bear|downtrend|invalid/.test(s)) return 'sell';
  if (/wait|neutral|rang|partial|transition/.test(s)) return 'wait';
  return 'muted';
};

export function Chips({ options, value, onChange, size = 'md' }) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const id = typeof o === 'string' ? o : o.id;
        const label = typeof o === 'string' ? (o || 'Auto') : o.label;
        const active = Array.isArray(value) ? value.includes(id) : value === id;
        return (
          <button
            key={id || 'auto'}
            type="button"
            onClick={() => onChange(id)}
            title={o.desc}
            className={`rounded-xl border font-medium transition ${size === 'sm' ? 'px-2.5 py-1 text-xs' : 'px-3.5 py-2 text-sm'} ${
              active
                ? 'border-brand bg-brand/10 text-brand'
                : 'border-line bg-surface-2/60 text-muted hover:text-text hover:border-muted/40'
            }`}
          >
            {label}
          </button>
        );
      })}
    </div>
  );
}

export function Label({ children, hint }) {
  return (
    <div className="mb-2 flex items-baseline justify-between">
      <span className="text-sm font-semibold">{children}</span>
      {hint && <span className="text-xs text-muted">{hint}</span>}
    </div>
  );
}

export const inputCls =
  'w-full rounded-xl border border-line bg-surface-2/60 px-3.5 py-2.5 outline-none transition placeholder:text-muted/70 focus:border-brand focus:ring-4 focus:ring-brand/15';

export function Meter({ value = 0, tone = 'brand' }) {
  const color = { buy: 'bg-buy', sell: 'bg-sell', wait: 'bg-wait', brand: 'bg-brand', muted: 'bg-muted' }[tone];
  return (
    <div className="h-2 w-full overflow-hidden rounded-full bg-surface-2">
      <div className={`h-full rounded-full ${color} transition-all duration-700`} style={{ width: `${Math.max(0, Math.min(100, value))}%` }} />
    </div>
  );
}

export function Ring({ value = 0, tone = 'brand', size = 64, label }) {
  const r = 26, c = 2 * Math.PI * r;
  const stroke = { buy: 'var(--buy)', sell: 'var(--sell)', wait: 'var(--wait)', brand: 'var(--brand)', muted: 'var(--muted)' }[tone];
  return (
    <div className="relative grid place-items-center" style={{ width: size, height: size }}>
      <svg viewBox="0 0 64 64" className="-rotate-90" width={size} height={size}>
        <circle cx="32" cy="32" r={r} fill="none" stroke="var(--surface-2)" strokeWidth="6" />
        <circle cx="32" cy="32" r={r} fill="none" stroke={stroke} strokeWidth="6" strokeLinecap="round"
          strokeDasharray={c} strokeDashoffset={c * (1 - Math.min(100, Math.max(0, value)) / 100)}
          style={{ transition: 'stroke-dashoffset .8s ease' }} />
      </svg>
      <div className="absolute text-center leading-none">
        <div className="num text-sm font-bold">{value}</div>
        {label && <div className="text-[9px] uppercase tracking-wide text-muted mt-0.5">{label}</div>}
      </div>
    </div>
  );
}

export function BulletList({ items = [], tone = 'muted', icon: Icon }) {
  if (!items.length) return <p className="text-sm text-muted">None noted.</p>;
  const color = { buy: 'text-buy', sell: 'text-sell', wait: 'text-wait', brand: 'text-brand', muted: 'text-muted' }[tone];
  return (
    <ul className="space-y-2">
      {items.map((t, i) => (
        <li key={i} className="flex gap-2.5 text-sm leading-relaxed">
          {Icon ? <Icon size={16} className={`mt-0.5 shrink-0 ${color}`} /> : <span className={`mt-2 size-1.5 shrink-0 rounded-full bg-current ${color}`} />}
          <span>{t}</span>
        </li>
      ))}
    </ul>
  );
}

export function Toggle({ checked, onChange, label, size = 'md' }) {
  const big = size === 'md';
  return (
    <button type="button" role="switch" aria-checked={checked} aria-label={label} title={label} onClick={() => onChange(!checked)}
      className={`relative inline-flex shrink-0 items-center rounded-full transition ${big ? 'h-6 w-11' : 'h-5 w-9'} ${checked ? 'bg-brand' : 'bg-line'}`}>
      <span className={`inline-block rounded-full bg-white shadow transition ${big ? 'size-5' : 'size-4'} ${checked ? (big ? 'translate-x-5.5' : 'translate-x-4.5') : 'translate-x-0.5'}`} />
    </button>
  );
}
