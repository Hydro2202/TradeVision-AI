import { useEffect, useState } from 'react';
import { QrCode, Copy, Check } from 'lucide-react';
import QRCode from 'qrcode';
import { Card, CardTitle } from './ui.jsx';

const isLocalHost = (h) => h === 'localhost' || h === '127.0.0.1' || h === '[::1]';

// Address a phone on the same Wi-Fi can open. If this page is already opened through a
// network address or a domain, that address is shared as is.
function phoneUrls(lanAddresses = []) {
  const { protocol, hostname, port, origin } = window.location;
  if (!isLocalHost(hostname)) return [origin];
  return lanAddresses.map((ip) => `${protocol}//${ip}${port ? `:${port}` : ''}`);
}

export default function PhoneAccess({ health }) {
  const urls = phoneUrls(health?.lanAddresses);
  const [pick, setPick] = useState(0);
  const url = urls[pick] || urls[0];
  const [qr, setQr] = useState('');
  const [copied, setCopied] = useState(false);

  useEffect(() => {
    if (!url) { setQr(''); return; }
    QRCode.toDataURL(url, { margin: 1, width: 360, color: { dark: '#0b1020', light: '#ffffff' } }).then(setQr).catch(() => setQr(''));
  }, [url]);

  const copy = async () => {
    try { await navigator.clipboard.writeText(url); setCopied(true); setTimeout(() => setCopied(false), 1500); } catch { /* ignore */ }
  };

  return (
    <Card>
      <CardTitle icon={QrCode} title="Open on your phone" sub="Scan with your phone camera" />
      <div className="p-5">
        {health === undefined ? <p className="text-sm text-muted">Checking…</p> : !url ? (
          <p className="text-sm leading-relaxed text-muted">
            No Wi-Fi address found. Connect this computer to Wi-Fi, and make sure <code>HOST</code> in <code>.env</code> is <code>0.0.0.0</code>.
          </p>
        ) : (
          <div className="flex flex-col items-center gap-4 sm:flex-row sm:items-start">
            {qr && <img src={qr} alt={`QR code for ${url}`} className="size-40 shrink-0 rounded-xl bg-white p-2" />}
            <div className="min-w-0 flex-1 space-y-3 text-sm">
              <div className="flex items-center gap-2">
                <code className="num min-w-0 flex-1 truncate rounded-lg bg-surface-2 px-3 py-2 text-xs">{url}</code>
                <button onClick={copy} className="rounded-lg border border-line p-2 text-muted hover:text-text" aria-label="Copy link">
                  {copied ? <Check size={15} className="text-buy" /> : <Copy size={15} />}
                </button>
              </div>
              {urls.length > 1 && (
                <select value={pick} onChange={(e) => setPick(Number(e.target.value))} className="w-full rounded-lg border border-line bg-surface-2 px-2 py-1.5 text-xs">
                  {urls.map((u, i) => <option key={u} value={i}>{u}</option>)}
                </select>
              )}
              <ul className="space-y-1.5 text-xs leading-relaxed text-muted">
                <li>1. Your phone must be on the <b className="text-text">same Wi-Fi</b> as this computer (a phone hotspot that this computer uses works too).</li>
                <li>2. Keep the TradeVision server running on this computer.</li>
                <li>3. Then add it to your home screen to use it like an app.</li>
              </ul>
            </div>
          </div>
        )}
      </div>
    </Card>
  );
}
