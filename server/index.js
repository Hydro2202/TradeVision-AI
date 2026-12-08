import 'dotenv/config';
import express from 'express';
import multer from 'multer';
import path from 'node:path';
import fs from 'node:fs';
import crypto from 'node:crypto';
import os from 'node:os';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';
import { analysisSchema, reviewSchema, confirmSchema, withDrawings, withFutures, withInsights } from './schemas.js';
import {
  SYSTEM_INSTRUCTION, analysisPrompt, reviewPrompt, confirmPrompt, chatSystem, STRATEGIES, TRADING_STYLES, TRADE_TYPES,
} from './prompts.js';
import { HttpError, looksLikeImage, clean, makeLimiter } from './util.js';
import { createAccounts } from './accounts.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const env = (k, d = '') => (process.env[k] ?? d).toString().trim();
const PORT = Number(env('PORT')) || 3001;
const HOST = env('HOST', '0.0.0.0');
const SERVER_KEY = env('GEMINI_API_KEY');
const APP_PASSWORD = env('APP_PASSWORD');
const PER_MINUTE = Number(env('RATE_LIMIT_PER_MINUTE')) || 8;
const PER_DAY = Number(env('RATE_LIMIT_PER_DAY')) || 200;
// Let the AI check live news with Google Search (set NEWS_SEARCH=0 to turn it off).
const NEWS_SEARCH = !/^(0|false|off|no)$/i.test(env('NEWS_SEARCH'));
const DATA_DIR = path.resolve(env('DATA_DIR') || path.join(__dirname, '..', 'data'));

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

// In-memory rate limits per IP: chart analyses, chat messages and sign-in attempts.
const rateLimit = makeLimiter({ perMinute: PER_MINUTE, perDay: PER_DAY, message: 'Too many requests. Please wait a minute before analyzing again.' });
const chatLimit = makeLimiter({ perMinute: 15, perDay: 500, message: 'You are sending messages too fast. Please wait a moment.' });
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
  limits: { fileSize: 12 * 1024 * 1024, files: 3, fields: 20, fieldSize: 96 * 1024, parts: 25 },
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

const imagePart = (f) => ({ inlineData: { mimeType: f.mimetype, data: f.buffer.toString('base64') } });

// Web pages the AI used for its news check (from Google Search grounding).
function sourcesOf(resp) {
  const chunks = resp?.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  const seen = new Set();
  return chunks.map((c) => c?.web).filter((w) => w?.uri && /^https:\/\//.test(w.uri) && !seen.has(w.uri) && seen.add(w.uri))
    .slice(0, 8).map((w) => ({ title: String(w.title || w.domain || 'Source').slice(0, 120), url: w.uri }));
}

// Appended to the request when live search is not available, so the AI does not make news up.
const NO_SEARCH_JSON = '\n(Live web search is unavailable for this request: set news.checked=false, leave news.items empty, and do not invent news.)';
const NO_SEARCH_CHAT = '\n(Live web search is unavailable right now: if asked about news, say you cannot check it at the moment and never invent headlines.)';
const withNoSearchNote = (contents, json) => contents.map((c, i) => (
  i === contents.length - 1 ? { ...c, parts: [...c.parts, { text: json ? NO_SEARCH_JSON : NO_SEARCH_CHAT }] } : c));

// With a schema the answer is parsed JSON ({ data }); without one it is plain text ({ text }).
// search=true lets the AI use Google Search (news check); if a model refuses tools, it is retried without search.
// When the key has no Google Search quota left, skip search for a while instead of failing every request.
let searchPausedUntil = 0;

async function runGemini({ apiKey, contents, schema, system = SYSTEM_INSTRUCTION, temperature = 0.3, search = NEWS_SEARCH }) {
  const wantedSearch = search;
  if (search && Date.now() < searchPausedUntil) search = false;
  const ai = new GoogleGenAI({ apiKey });
  let lastErr;
  for (const model of MODELS) {
    for (const useSearch of search ? [true, false] : [false]) {
      try {
        const resp = await ai.models.generateContent({
          model,
          contents: wantedSearch && !useSearch ? withNoSearchNote(contents, Boolean(schema)) : contents,
          config: {
            systemInstruction: system,
            temperature,
            ...(useSearch ? { tools: [{ googleSearch: {} }] } : {}),
            ...(schema ? { responseMimeType: 'application/json', responseJsonSchema: schema } : {}),
          },
        });
        const text = resp.text;
        if (!text) throw new HttpError(502, 'The AI returned an empty response (it may have been blocked). Try another screenshot.');
        const sources = useSearch ? sourcesOf(resp) : [];
        return schema ? { model, sources, data: JSON.parse(text) } : { model, sources, text: text.trim() };
      } catch (err) {
        // The model (or the key's plan) does not support search together with this request: try again without it.
        if (useSearch && err?.status === 400 && /tool|search|grounding|not supported|response_mime_type|responseJsonSchema/i.test(err.message)) {
          console.warn(`[gemini] ${model}: search not available (${cleanMessage(err.message).slice(0, 100)}) -> retrying without news search`);
          continue;
        }
        // No Google Search quota left on this key: pause news search for 15 minutes and answer without it.
        if (useSearch && err?.status === 429) {
          searchPausedUntil = Date.now() + 15 * 60_000;
          search = false;
          console.warn(`[gemini] ${model}: Google Search quota exceeded -> news check paused for 15 min`);
          continue;
        }
        lastErr = err;
        break;
      }
    }
    // This model failed. Try the next one when it is missing, unsupported or temporarily overloaded.
    const status = lastErr?.status;
    if (status === 404 || status === 500 || status === 503 || (status === 400 && /model|not supported|responseJsonSchema/i.test(lastErr.message))) {
      console.warn(`[gemini] ${model} failed (${status}): ${cleanMessage(lastErr.message).slice(0, 120)} -> trying next model`);
      continue;
    }
    throw lastErr instanceof HttpError ? lastErr : friendlyError(lastErr);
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
    ok: true, serverKey: Boolean(SERVER_KEY), passwordRequired: Boolean(PASSWORD_HASH), models: MODELS, accounts: true,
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

function apiKeyFor(req) {
  const apiKey = clean(req.get('x-gemini-key'), 200).trim() || SERVER_KEY;
  if (!apiKey) throw new HttpError(401, 'No Gemini API key configured. Add GEMINI_API_KEY to the .env file or paste your key in Settings.');
  return apiKey;
}

// mode: analyze (new trade plan) · review (check the trader's own idea) · confirm (compare a new chart with an earlier analysis)
app.post('/api/analyze', sameOrigin, rateLimit, requirePassword, upload.array('images', 3), async (req, res, next) => {
  try {
    const apiKey = apiKeyFor(req);
    const images = req.files || [];
    if (!images.length) throw new HttpError(400, 'Please upload at least one chart screenshot.');
    if (!images.every((f) => looksLikeImage(f.buffer))) throw new HttpError(400, 'One of the files is not a valid image.');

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
    const { model, data, sources } = await runGemini({
      apiKey,
      schema,
      contents: [{ role: 'user', parts: [...images.map(imagePart), { text: prompt }] }],
    });
    const { previous: _previous, ...input } = fields;
    if (data && typeof data === 'object') data.newsSources = sources;
    res.json({ mode, model, ms: Date.now() - started, input, result: data });
  } catch (err) {
    next(err);
  }
});

// Follow-up questions about an analysis. The client sends the analysis as context, the chat so far,
// and the chart screenshot(s) so the AI can look at the chart again.
app.post('/api/chat', sameOrigin, chatLimit, requirePassword, upload.array('images', 2), async (req, res, next) => {
  try {
    const apiKey = apiKeyFor(req);
    const images = (req.files || []).filter((f) => looksLikeImage(f.buffer));
    const b = req.body || {};
    let messages;
    try { messages = JSON.parse(String(b.messages || '[]')); } catch { messages = null; }
    if (!Array.isArray(messages)) throw new HttpError(400, 'Invalid chat messages.');
    messages = messages.slice(-24)
      .map((m) => ({ role: m?.role === 'model' ? 'model' : 'user', text: clean(m?.text, 4000).trim() }))
      .filter((m) => m.text);
    while (messages.length && messages[0].role !== 'user') messages.shift();
    if (!messages.length || messages.at(-1).role !== 'user') throw new HttpError(400, 'Type a question first.');

    const contents = messages.map((m, i) => ({
      role: m.role,
      parts: [...(i === 0 ? images.map(imagePart) : []), { text: m.text }],
    }));
    const { model, text, sources } = await runGemini({
      apiKey,
      contents,
      system: chatSystem(clean(b.context, 60000)),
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
  console.log(`  News check (Google Search): ${NEWS_SEARCH ? 'ON' : 'off'}`);
  console.log(`  Accounts database: ${path.join(DATA_DIR, 'tradevision.db')}`);
  if (SERVER_KEY && !PASSWORD_HASH && HOST !== '127.0.0.1') {
    console.log('  Tip: set APP_PASSWORD in .env so other devices on your network cannot use your Gemini key.');
  }
  console.log('');
});
