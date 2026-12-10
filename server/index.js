import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { analysisSchema, reviewSchema, confirmSchema, withDrawings, withFutures, withInsights } from './schemas.js';
import {
  SYSTEM_INSTRUCTION, analysisPrompt, reviewPrompt, confirmPrompt, chatSystem, STRATEGIES, TRADING_STYLES, TRADE_TYPES,
} from './prompts.js';
import { runAI, resolveAI, listModels, providerStatus, defaultModels, DEFAULT_PROVIDER, PROVIDERS } from './ai.js';
import { HttpError, imageMime, looksLikeImage, clean, makeLimiter } from './util.js';
import { createAccounts } from './accounts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = (k, d = '') => (process.env[k] ?? d).toString().trim();
const PORT = Number(env('PORT')) || 3001;
const HOST = env('HOST', '0.0.0.0');
const APP_PASSWORD = env('APP_PASSWORD');
const PER_MINUTE = Number(env('RATE_LIMIT_PER_MINUTE')) || 8;
const PER_DAY = Number(env('RATE_LIMIT_PER_DAY')) || 200;
// Let the AI check live news with web search (set NEWS_SEARCH=0 to turn it off).
const NEWS_SEARCH = !/^(0|false|off|no)$/i.test(env('NEWS_SEARCH'));
const DATA_DIR = path.resolve(env('DATA_DIR') || path.join(__dirname, '..', 'data'));

const app = express();
app.disable('x-powered-by');
// Set TRUST_PROXY=1 when deployed behind a reverse proxy (Render, Railway, nginx) so rate limits see real IPs.
if (env('TRUST_PROXY')) app.set('trust proxy', Number(env('TRUST_PROXY')) || env('TRUST_PROXY'));

// ---------------- Security ----------------

const CSP = [
  "default-src 'self'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline' https://fonts.googleapis.com",
  "font-src 'self' https://fonts.gstatic.com",
  "img-src 'self' data: blob:",
  "connect-src 'self' https://fonts.googleapis.com https://fonts.gstatic.com",
  "manifest-src 'self'",
  "worker-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'self'",
  "frame-ancestors 'none'",
].join('; ');

app.use((req, res, next) => {
  res.set({
    'Content-Security-Policy': CSP,
    'X-Content-Type-Options': 'nosniff',
    'X-Frame-Options': 'DENY',
    'Referrer-Policy': 'no-referrer',
    'Permissions-Policy': 'geolocation=(), microphone=(), payment=(), usb=()',
    'Cross-Origin-Opener-Policy': 'same-origin',
    'Cross-Origin-Resource-Policy': 'same-origin',
  });
  if (req.secure) res.set('Strict-Transport-Security', 'max-age=15552000; includeSubDomains');
  if (req.path.startsWith('/api/')) res.set('Cache-Control', 'no-store');
  next();
});

// Block other websites from making the browser call this API (would spend the server's AI quota).
function sameOrigin(req, _res, next) {
  const origin = req.get('origin');
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch { /* invalid origin */ }
    if (host !== req.get('host')) return next(new HttpError(403, 'Cross-site requests are not allowed.'));
  }
  next();
}

// In-memory rate limits per IP: chart analyses, chat messages and sign-in attempts.
const rateLimit = makeLimiter({ perMinute: PER_MINUTE, perDay: PER_DAY, message: 'Too many requests. Please wait a minute before analyzing again.' });
const chatLimit = makeLimiter({ perMinute: 15, perDay: 500, message: 'You are sending messages too fast. Please wait a moment.' });
const modelsLimit = makeLimiter({ perMinute: 10, perDay: 300 });
const authLimiter = makeLimiter({ perMinute: 10, perDay: 200, message: 'Too many sign-in attempts. Please wait a minute.' });

// Optional shared password (APP_PASSWORD in .env) so only people you trust can use your server key.
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const PASSWORD_HASH = APP_PASSWORD ? sha(APP_PASSWORD) : null;
function appPasswordOk(req) {
  if (!PASSWORD_HASH) return true;
  const given = (req.get('x-app-password') || '').slice(0, 200);
  return Boolean(given) && crypto.timingSafeEqual(sha(given), PASSWORD_HASH);
}
// Signed-in users already gave the app password when they created their account.
function requirePassword(req, _res, next) {
  if (req.user || appPasswordOk(req)) return next();
  next(new HttpError(401, 'This TradeVision server is password protected. Sign in, or enter the app password in Settings.'));
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 3, fields: 20, fieldSize: 256 * 1024, parts: 25 },
  fileFilter: (_req, file, cb) =>
    /^image\/(png|jpe?g|webp|heic|heif)$/.test(file.mimetype)
      ? cb(null, true)
      : cb(new HttpError(400, 'Only PNG, JPG, WEBP or HEIC images are allowed.')),
});

// ---------------- Accounts ----------------
// Accounts and synced history live in DATA_DIR/tradevision.db (SQLite).
const accounts = createAccounts({ dataDir: DATA_DIR, sameOrigin, authLimiter, appPasswordOk });
app.use('/api', accounts.authenticate);
app.use('/api', accounts.router);

// ---------------- Routes ----------------

// Private Wi-Fi / LAN IPv4 addresses of this computer, so phones on the same network can open the app.
const PRIVATE_IP = /^(10\.|192\.168\.|172\.(1[6-9]|2\d|3[01])\.)/;
function lanAddresses() {
  if (HOST === '127.0.0.1' || HOST === 'localhost') return [];
  return Object.values(os.networkInterfaces()).flat()
    .filter((a) => a && a.family === 'IPv4' && !a.internal && PRIVATE_IP.test(a.address))
    .map((a) => a.address);
}

app.get('/api/health', (_req, res) => {
  res.json({
    ok: true, passwordRequired: Boolean(PASSWORD_HASH), accounts: true,
    provider: DEFAULT_PROVIDER, providers: providerStatus(), models: defaultModels(),
    lanAddresses: lanAddresses(),
  });
});

const RISKS = new Set(['conservative', 'balanced', 'aggressive']);
const MODES = new Set(['analyze', 'review', 'confirm']);
// "smc,liquidity" -> ['smc', 'liquidity']: 1-3 known strategies; "auto" (or nothing valid) means AI Auto.
function parseStrategies(v) {
  const ids = String(v ?? '').slice(0, 200).split(',').map((s) => s.trim())
    .filter((id, i, a) => id && a.indexOf(id) === i && Object.hasOwn(STRATEGIES, id));
  return !ids.length || ids.includes('auto') ? ['auto'] : ids.slice(0, 3);
}
const parseLeverage = (v) => Math.min(125, Math.max(1, Math.round(Number(v) || 1)));

// The AI chosen in Settings (provider, own key, model), or the server's default.
function aiFor(req) {
  const model = clean(req.get('x-ai-model'), 120).trim();
  if (model && !/^[\w.:/@~-]+$/.test(model)) throw new HttpError(400, 'That model name is not valid. Check it in Settings → AI provider.');
  return resolveAI({ provider: clean(req.get('x-ai-provider'), 20).trim(), key: clean(req.get('x-ai-key'), 400).trim(), model });
}

function toAIImage(buf, ai) {
  const mime = imageMime(buf);
  if (!mime) throw new HttpError(400, 'One of the files is not a valid image.');
  if (mime === 'image/heic' && ai.provider !== 'gemini') throw new HttpError(400, `${PROVIDERS[ai.provider].label} cannot read HEIC photos. Upload a PNG or JPG.`);
  return { mime, data: buf.toString('base64') };
}

// Models available for the user's own key ("Test key" in Settings).
app.post('/api/models', sameOrigin, modelsLimit, requirePassword, async (req, res, next) => {
  try {
    const ai = aiFor(req);
    if (!ai.ownKey) throw new HttpError(400, 'Paste your API key first.');
    res.json({ provider: ai.provider, models: await listModels(ai) });
  } catch (err) { next(err); }
});

// mode: analyze (new trade plan) · review (check the trader's own idea) · confirm (compare a new chart with an earlier analysis)
app.post('/api/analyze', sameOrigin, rateLimit, requirePassword, upload.array('images', 3), async (req, res, next) => {
  try {
    const ai = aiFor(req);
    const images = req.files || [];
    if (!images.length) throw new HttpError(400, 'Please upload at least one chart screenshot.');
    const pictures = images.map((f) => toAIImage(f.buffer, ai));

    const b = req.body || {};
    const mode = MODES.has(b.mode) ? b.mode : 'analyze';
    const tradeType = Object.hasOwn(TRADE_TYPES, b.tradeType) ? b.tradeType : 'auto';
    const fields = {
      market: clean(b.market, 40),
      symbol: clean(b.symbol, 40),
      timeframe: clean(b.timeframe, 20),
      strategy: parseStrategies(b.strategy).join(','),
      risk: RISKS.has(b.risk) ? b.risk : 'balanced',
      style: Object.hasOwn(TRADING_STYLES, b.style) ? b.style : 'auto',
      tradeType,
      leverage: tradeType === 'futures' ? parseLeverage(b.leverage) : 1,
      notes: clean(b.notes, 1500),
      userAnalysis: clean(b.userAnalysis, 6000),
      previous: clean(b.previous, 60000),
      draw: b.draw === '1',
      imageCount: images.length,
    };
    if (mode === 'review' && fields.userAnalysis.trim().length < 10) {
      throw new HttpError(400, 'Please describe your analysis (at least a sentence) so the AI can review it.');
    }
    if (mode === 'confirm' && fields.previous.trim().length < 20) {
      throw new HttpError(400, 'The earlier analysis is missing, so the new chart cannot be compared with it.');
    }

    const prompt = { analyze: analysisPrompt, review: reviewPrompt, confirm: confirmPrompt }[mode](fields);
    let schema = withInsights({ analyze: analysisSchema, review: reviewSchema, confirm: confirmSchema }[mode]);
    if (tradeType === 'futures') schema = withFutures(schema);
    if (fields.draw) schema = withDrawings(schema);

    const started = Date.now();
    const { model, data, sources } = await runAI({
      ai,
      schema,
      system: SYSTEM_INSTRUCTION,
      search: NEWS_SEARCH,
      temperature: 0.3,
      messages: [{ role: 'user', text: prompt, images: pictures }],
    });
    const { previous: _previous, ...input } = fields;
    data.newsSources = sources;
    res.json({ mode, model, ms: Date.now() - started, input, result: data });
  } catch (err) {
    next(err);
  }
});

// Follow-up questions about an analysis: { context, messages: [{ role, text }], images: [base64] }.
// Plain JSON, not a file upload: some browsers (Safari) cut off uploads of screenshots read back from browser storage.
app.post('/api/chat', sameOrigin, chatLimit, requirePassword, express.json({ limit: '24mb' }), async (req, res, next) => {
  try {
    const ai = aiFor(req);
    const b = req.body || {};
    if (!Array.isArray(b.messages)) throw new HttpError(400, 'The app was updated. Reload the page and send your question again.');
    const messages = b.messages.slice(-24)
      .map((m) => ({ role: m?.role === 'model' ? 'model' : 'user', text: clean(m?.text, 4000).trim() }))
      .filter((m) => m.text);
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length || messages.at(-1).role !== 'user') throw new HttpError(400, 'Type a question first.');
    // A screenshot that cannot be read is skipped: the analysis text is still enough to answer.
    messages[0].images = (Array.isArray(b.images) ? b.images : []).slice(0, 2)
      .map((d) => Buffer.from(String(d), 'base64')).filter(looksLikeImage).map((buf) => toAIImage(buf, ai));

    const { model, text, sources } = await runAI({
      ai,
      messages,
      system: chatSystem(clean(b.context, 60000)),
      search: NEWS_SEARCH,
      temperature: 0.5,
    });
    res.json({ model, reply: text.slice(0, 8000), sources });
  } catch (err) {
    next(err);
  }
});

app.all(/^\/api\//, (_req, _res, next) => next(new HttpError(404, 'Not found')));

// Errors: never leak stack traces.
app.use((err, _req, res, _next) => {
  const e = err instanceof HttpError ? err
    : err instanceof multer.MulterError ? new HttpError(400, err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (max 12 MB).' : 'Invalid upload.')
    : err?.type === 'entity.too.large' ? new HttpError(413, 'This request is too large.')
    : err?.type === 'entity.parse.failed' ? new HttpError(400, 'Invalid request.')
    : /end of form|multipart|boundary|request (aborted|closed)/i.test(err?.message) ? new HttpError(400, 'The upload was interrupted. Check your connection and try again.')
    : new HttpError(500, 'Something went wrong on the server. Please try again.');
  if (e.status >= 500 || e.status === 429) console.error('[api]', e.status, err instanceof HttpError ? e.message : err);
  res.status(e.status || 500).json({ error: e.message });
});

// Serve the built PWA in production
const dist = path.resolve(__dirname, '..', 'dist');
if (fs.existsSync(dist)) {
  app.use(express.static(dist, {
    dotfiles: 'ignore',
    setHeaders: (res, file) => {
      if (file.endsWith('sw.js') || file.endsWith('.html')) res.setHeader('Cache-Control', 'no-cache');
    },
  }));
  app.get(/^\/(?!api\/).*/, (_req, res) => res.sendFile(path.join(dist, 'index.html')));
}

app.listen(PORT, HOST, (err) => {
  // Express 5 passes listen errors (e.g. port already in use) to this callback instead of throwing.
  if (err) {
    console.error(`\n  Could not start TradeVision API on ${HOST}:${PORT}: ${err.code || err.message}`);
    if (err.code === 'EADDRINUSE') console.error(`  Port ${PORT} is used by another program. Set a different PORT in .env.`);
    process.exit(1);
  }
  console.log(`\n  TradeVision API running on http://localhost:${PORT}`);
  if (fs.existsSync(dist)) {
    for (const ip of lanAddresses()) console.log(`  On your phone (same Wi-Fi): http://${ip}:${PORT}`);
  }
  const withKey = providerStatus().filter((x) => x.serverKey);
  console.log(`  AI keys: ${withKey.map((x) => x.label).join(', ') || 'NONE (users can add their own in Settings)'}`);
  console.log(`  Default AI: ${PROVIDERS[DEFAULT_PROVIDER].label} (${defaultModels().join(' -> ')})`);
  console.log(`  Rate limit: ${PER_MINUTE}/min, ${PER_DAY}/day per IP · Password: ${PASSWORD_HASH ? 'ON' : 'off'}`);
  console.log(`  News check (web search): ${NEWS_SEARCH ? 'ON' : 'off'}`);
  console.log(`  Accounts database: ${path.join(DATA_DIR, 'tradevision.db')}`);
  if (withKey.length && !PASSWORD_HASH && HOST !== '127.0.0.1') {
    console.log('  Tip: set APP_PASSWORD in .env so other devices on your network cannot use your AI key.');
  }
  console.log('');
});
