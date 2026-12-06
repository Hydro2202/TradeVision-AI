import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { analysisSchema, reviewSchema, withDrawings } from './schemas.js';
import { SYSTEM_INSTRUCTION, analysisPrompt, reviewPrompt, STRATEGIES, TRADING_STYLES } from './prompts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = (k, d = '') => (process.env[k] ?? d).toString().trim();
const PORT = Number(env('PORT')) || 3001;
const HOST = env('HOST', '0.0.0.0');
const SERVER_KEY = env('GEMINI_API_KEY');
const APP_PASSWORD = env('APP_PASSWORD');
const PER_MINUTE = Number(env('RATE_LIMIT_PER_MINUTE')) || 8;
const PER_DAY = Number(env('RATE_LIMIT_PER_DAY')) || 200;

// The first model is preferred; the rest are fallbacks if a model is unavailable or overloaded.
const MODELS = [
  ...(env('GEMINI_MODEL') ? [env('GEMINI_MODEL')] : []),
  'gemini-3.8-flash',
  'gemini-3.6-flash',
  'gemini-3.7-flash',
  'gemini-3.5-flash',
].filter((m, i, a) => m && a.indexOf(m) === i);

const app = express();
app.disable('x-powered-by');
// Set TRUST_PROXY=1 when deployed behind a reverse proxy (Render, Railway, nginx) so rate limits see real IPs.
if (env('TRUST_PROXY')) app.set('trust proxy', Number(env('TRUST_PROXY')) || env('TRUST_PROXY'));

class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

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

// Block other websites from making the browser call this API (would spend the server's Gemini quota).
function sameOrigin(req, _res, next) {
  const origin = req.get('origin');
  if (origin) {
    let host = '';
    try { host = new URL(origin).host; } catch { /* invalid origin */ }
    if (host !== req.get('host')) return next(new HttpError(403, 'Cross-site requests are not allowed.'));
  }
  next();
}

// Simple in-memory rate limit per IP (per minute + per day).
const hits = new Map();
function rateLimit(req, res, next) {
  const ip = req.ip || req.socket.remoteAddress || 'unknown';
  const now = Date.now();
  let h = hits.get(ip);
  if (!h) { h = { recent: [], dayStart: now, day: 0 }; hits.set(ip, h); }
  h.recent = h.recent.filter((t) => now - t < 60_000);
  if (now - h.dayStart > 86_400_000) { h.dayStart = now; h.day = 0; }
  if (h.recent.length >= PER_MINUTE) {
    res.set('Retry-After', String(Math.ceil((60_000 - (now - h.recent[0])) / 1000)));
    return next(new HttpError(429, 'Too many requests. Please wait a minute before analyzing again.'));
  }
  if (h.day >= PER_DAY) return next(new HttpError(429, 'Daily analysis limit reached for this device. Try again tomorrow.'));
  h.recent.push(now);
  h.day += 1;
  next();
}
setInterval(() => {
  const now = Date.now();
  for (const [ip, h] of hits) if (now - h.dayStart > 86_400_000 && !h.recent.some((t) => now - t < 60_000)) hits.delete(ip);
}, 10 * 60_000).unref();

// Optional shared password (APP_PASSWORD in .env) so only people you trust can use your server key.
const sha = (s) => crypto.createHash('sha256').update(String(s)).digest();
const PASSWORD_HASH = APP_PASSWORD ? sha(APP_PASSWORD) : null;
function requirePassword(req, _res, next) {
  if (!PASSWORD_HASH) return next();
  const given = (req.get('x-app-password') || '').slice(0, 200);
  if (!given || !crypto.timingSafeEqual(sha(given), PASSWORD_HASH)) {
    return next(new HttpError(401, 'This TradeVision server is password protected. Enter the app password in Settings.'));
  }
  next();
}

// Check real file signatures, not just the declared MIME type.
function looksLikeImage(buf) {
  if (!buf || buf.length < 12) return false;
  if (buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47) return true; // PNG
  if (buf[0] === 0xff && buf[1] === 0xd8 && buf[2] === 0xff) return true; // JPEG
  if (buf.toString('ascii', 0, 4) === 'RIFF' && buf.toString('ascii', 8, 12) === 'WEBP') return true; // WEBP
  if (buf.toString('ascii', 4, 8) === 'ftyp') return true; // HEIC / HEIF
  return false;
}

const upload = multer({
  storage: multer.memoryStorage(),
  limits: { fileSize: 12 * 1024 * 1024, files: 3, fields: 20, fieldSize: 16 * 1024, parts: 25 },
  fileFilter: (_req, file, cb) =>
    /^image\/(png|jpe?g|webp|heic|heif)$/.test(file.mimetype)
      ? cb(null, true)
      : cb(new HttpError(400, 'Only PNG, JPG, WEBP or HEIC images are allowed.')),
});

// ---------------- Gemini ----------------

function cleanMessage(msg) {
  const m = String(msg).match(/"message"\s*:\s*"([^"]+)"/);
  return (m ? m[1] : String(msg)).slice(0, 220);
}

function friendlyError(err) {
  const status = err?.status || err?.code;
  const msg = String(err?.message || err);
  if (status === 400 && /API key/i.test(msg)) return new HttpError(401, 'The Gemini API key is invalid. Check it in Settings or in the .env file.');
  if (status === 401 || status === 403) return new HttpError(401, 'The Gemini API key was rejected (invalid or missing permissions).');
  if (status === 429) return new HttpError(429, 'Gemini rate limit / quota reached. Wait a minute and try again.');
  if (status === 503 || status === 500) return new HttpError(503, 'Gemini is overloaded right now. Please try again in a moment.');
  if (status === 404) return new HttpError(502, 'None of the configured Gemini models are available for your key. Set GEMINI_MODEL in .env to a current model (e.g. gemini-3.8-flash).');
  if (err instanceof SyntaxError) return new HttpError(502, 'The AI returned an incomplete answer. Please try again.');
  return new HttpError(502, `AI request failed: ${cleanMessage(msg)}`);
}

async function runGemini({ apiKey, prompt, images, schema }) {
  const ai = new GoogleGenAI({ apiKey });
  const parts = [
    ...images.map((f) => ({ inlineData: { mimeType: f.mimetype, data: f.buffer.toString('base64') } })),
    { text: prompt },
  ];
  let lastErr;
  for (const model of MODELS) {
    try {
      const resp = await ai.models.generateContent({
        model,
        contents: [{ role: 'user', parts }],
        config: {
          systemInstruction: SYSTEM_INSTRUCTION,
          responseMimeType: 'application/json',
          responseJsonSchema: schema,
          temperature: 0.3,
        },
      });
      const text = resp.text;
      if (!text) throw new HttpError(502, 'The AI returned an empty response (it may have been blocked). Try another screenshot.');
      return { model, data: JSON.parse(text) };
    } catch (err) {
      lastErr = err;
      const status = err?.status;
      // Try the next model when this one is missing, unsupported or temporarily overloaded.
      if (status === 404 || status === 500 || status === 503 || (status === 400 && /model|not supported|responseJsonSchema/i.test(err.message))) {
        console.warn(`[gemini] ${model} failed (${status}): ${cleanMessage(err.message).slice(0, 120)} -> trying next model`);
        continue;
      }
      throw err instanceof HttpError ? err : friendlyError(err);
    }
  }
  throw friendlyError(lastErr);
}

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
    ok: true, serverKey: Boolean(SERVER_KEY), passwordRequired: Boolean(PASSWORD_HASH), models: MODELS,
    lanAddresses: lanAddresses(),
  });
});

const RISKS = new Set(['conservative', 'balanced', 'aggressive']);
// "smc,liquidity" -> ['smc', 'liquidity']: 1-3 known strategies; "auto" (or nothing valid) means AI Auto.
function parseStrategies(v) {
  const ids = String(v ?? '').slice(0, 200).split(',').map((s) => s.trim())
    .filter((id, i, a) => id && a.indexOf(id) === i && Object.hasOwn(STRATEGIES, id));
  return !ids.length || ids.includes('auto') ? ['auto'] : ids.slice(0, 3);
}
const clean = (v, n) => String(v ?? '').replace(/[\u0000-\u0008\u000b\u000c\u000e-\u001f]/g, '').slice(0, n);

app.post('/api/analyze', sameOrigin, rateLimit, requirePassword, upload.array('images', 3), async (req, res, next) => {
  try {
    const apiKey = clean(req.get('x-gemini-key'), 200).trim() || SERVER_KEY;
    if (!apiKey) throw new HttpError(401, 'No Gemini API key configured. Add GEMINI_API_KEY to the .env file or paste your key in Settings.');
    const images = req.files || [];
    if (!images.length) throw new HttpError(400, 'Please upload at least one chart screenshot.');
    if (!images.every((f) => looksLikeImage(f.buffer))) throw new HttpError(400, 'One of the files is not a valid image.');

    const b = req.body || {};
    const mode = b.mode === 'review' ? 'review' : 'analyze';
    const fields = {
      market: clean(b.market, 40),
      symbol: clean(b.symbol, 40),
      timeframe: clean(b.timeframe, 20),
      strategy: parseStrategies(b.strategy).join(','),
      risk: RISKS.has(b.risk) ? b.risk : 'balanced',
      style: Object.hasOwn(TRADING_STYLES, b.style) ? b.style : 'auto',
      notes: clean(b.notes, 1500),
      userAnalysis: clean(b.userAnalysis, 6000),
      draw: b.draw === '1',
      imageCount: images.length,
    };
    if (mode === 'review' && fields.userAnalysis.trim().length < 10) {
      throw new HttpError(400, 'Please describe your analysis (at least a sentence) so the AI can review it.');
    }

    const base = mode === 'review' ? reviewSchema : analysisSchema;
    const started = Date.now();
    const { model, data } = await runGemini({
      apiKey,
      images,
      prompt: mode === 'review' ? reviewPrompt(fields) : analysisPrompt(fields),
      schema: fields.draw ? withDrawings(base) : base,
    });
    res.json({ mode, model, ms: Date.now() - started, input: fields, result: data });
  } catch (err) {
    next(err);
  }
});

app.all(/^\/api\//, (_req, _res, next) => next(new HttpError(404, 'Not found')));

// Errors: never leak stack traces.
app.use((err, _req, res, _next) => {
  const e = err instanceof HttpError ? err
    : err instanceof multer.MulterError ? new HttpError(400, err.code === 'LIMIT_FILE_SIZE' ? 'Image is too large (max 12 MB).' : 'Invalid upload.')
    : friendlyError(err);
  if (e.status >= 500 || e.status === 429) console.error('[api]', e.status, e.message);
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
  console.log(`  Gemini key: ${SERVER_KEY ? 'loaded from .env' : 'NOT SET (users can add their own in Settings)'}`);
  console.log(`  Models: ${MODELS.join(' -> ')}`);
  console.log(`  Rate limit: ${PER_MINUTE}/min, ${PER_DAY}/day per IP · Password: ${PASSWORD_HASH ? 'ON' : 'off'}`);
  if (SERVER_KEY && !PASSWORD_HASH && HOST !== '127.0.0.1') {
    console.log('  Tip: set APP_PASSWORD in .env so other devices on your network cannot use your Gemini key.');
  }
  console.log('');
});
