// One interface for every AI provider: Gemini, ChatGPT (OpenAI), Claude (Anthropic), Grok (xAI) and OpenRouter.
// Provider hosts are fixed on purpose: a user-supplied URL would let visitors make this server call internal addresses.
import crypto from 'node:crypto';
import { GoogleGenAI } from '@google/genai';
import Anthropic from '@anthropic-ai/sdk';
import OpenAI from 'openai';
import { HttpError } from './util.js';

const env = (k) => (process.env[k] ?? '').toString().trim();
const TIMEOUT = 10 * 60_000; // a busy model can need more than 5 minutes

// The first model is the default; the others are tried when it is unavailable or overloaded.
export const PROVIDERS = {
  gemini: {
    label: 'Gemini', envKey: 'GEMINI_API_KEY', envModel: 'GEMINI_MODEL',
    models: ['gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.7-flash', 'gemini-3.5-flash'],
    ask: askGemini, list: listGemini,
  },
  openai: {
    label: 'ChatGPT', envKey: 'OPENAI_API_KEY', envModel: 'OPENAI_MODEL',
    models: ['gpt-6.2-sol', 'gpt-6.1-sol'],
    baseURL: 'https://api.openai.com/v1', ask: askResponses, list: listOpenAI,
  },
  claude: {
    label: 'Claude', envKey: 'ANTHROPIC_API_KEY', envModel: 'ANTHROPIC_MODEL',
    models: ['claude-opus-5-5'],
    ask: askClaude, list: listClaude,
  },
  grok: {
    label: 'Grok', envKey: 'XAI_API_KEY', envModel: 'XAI_MODEL',
    models: ['grok-4.7', 'grok-4.6'],
    baseURL: 'https://api.x.ai/v1', ask: askResponses, list: listOpenAI,
  },
  openrouter: {
    label: 'OpenRouter', envKey: 'OPENROUTER_API_KEY', envModel: 'OPENROUTER_MODEL',
    models: ['google/gemini-3.8-flash', 'google/gemini-3.6-flash'],
    baseURL: 'https://openrouter.ai/api/v1', ask: askOpenRouter, list: listOpenRouter,
  },
};

const known = (id) => Object.hasOwn(PROVIDERS, id);
const serverKey = (id) => env(PROVIDERS[id].envKey);
const unique = (list) => [...new Set(list.filter(Boolean))];
const serverModels = (id) => unique([env(PROVIDERS[id].envModel), ...PROVIDERS[id].models]);

// The server's own provider: AI_PROVIDER, or the first one with a key in .env.
export const DEFAULT_PROVIDER = known(env('AI_PROVIDER').toLowerCase())
  ? env('AI_PROVIDER').toLowerCase()
  : Object.keys(PROVIDERS).find(serverKey) || 'gemini';

export const providerStatus = () => Object.entries(PROVIDERS).map(([id, p]) => ({
  id, label: p.label, serverKey: Boolean(serverKey(id)), defaultModel: p.models[0],
}));
export const defaultModels = () => serverModels(DEFAULT_PROVIDER);

// Which provider, key and models a request uses. A custom model is only allowed with the user's own key,
// so visitors cannot pick an expensive model on the server owner's account.
export function resolveAI({ provider, key, model }) {
  const id = known(provider) ? provider : DEFAULT_PROVIDER;
  const { label, envKey, models } = PROVIDERS[id];
  if (key) return { provider: id, apiKey: key, models: model ? [model] : models, ownKey: true };
  if (serverKey(id)) return { provider: id, apiKey: serverKey(id), models: serverModels(id), ownKey: false };
  throw new HttpError(401, `No ${label} API key. Paste your key in Settings → AI provider, or add ${envKey} to the server's environment.`);
}

// ---------------- Errors ----------------

function messageOf(err) {
  const msg = String(err?.error?.error?.message || err?.error?.message || err?.message || err);
  const m = msg.match(/"message"\s*:\s*"([^"]+)"/);
  return (m ? m[1] : msg).slice(0, 220);
}
const badKey = (err) => err?.status === 401 || (err?.status === 400 && /api[ _-]?key|unauthorized|authentication/i.test(messageOf(err)));
const noCredit = (err) => err?.status === 402 || err?.code === 'insufficient_quota' || /credit balance|insufficient (credit|fund|balance)|used all available credits/i.test(messageOf(err));

function friendlyError(err, label, model) {
  if (err instanceof HttpError) return err;
  if (err instanceof SyntaxError) return new HttpError(502, `${label} returned an incomplete answer. Please try again.`);
  const status = Number(err?.status) || 0;
  const msg = messageOf(err);
  if (noCredit(err)) return new HttpError(402, `${label}: no credit left on this API key. Check the billing page of your ${label} account.`);
  if (badKey(err)) return new HttpError(401, `The ${label} API key is not valid. Check it in Settings → AI provider.`);
  if (status === 403) return new HttpError(403, `${label} refused this request: the API key may not have access to ${model || 'this feature'}.`);
  if (status === 404) return new HttpError(400, `${label} has no usable model "${model}" for this key (it must accept images). Choose another model in Settings → AI provider.`);
  if (status === 429) return new HttpError(429, `${label} rate limit or quota reached. Wait a minute and try again, or check your ${label} plan.`);
  if (status >= 500) return new HttpError(503, `${label} is overloaded right now. Please try again in a moment.`);
  if (/timed? ?out|abort/i.test(msg)) return new HttpError(504, `${label} took too long to answer. Please try again.`);
  return new HttpError(502, `${label} request failed: ${msg}`);
}

// ---------------- Structured output helpers ----------------

// Strict JSON-schema subset that OpenAI, xAI and Claude accept: closed objects, no number limits.
export function strictSchema(s) {
  const { minimum, maximum, ...out } = s;
  if (minimum != null) out.description = `${out.description || ''} From ${minimum} to ${maximum}.`.trim();
  if (out.properties) {
    out.properties = Object.fromEntries(Object.entries(out.properties).map(([k, v]) => [k, strictSchema(v)]));
    out.additionalProperties = false;
  }
  if (out.items) out.items = strictSchema(out.items);
  return out;
}

// The JSON object in a reply, even when the model wraps it in ``` fences or adds a sentence around it.
function parseJson(text) {
  try { return JSON.parse(text); } catch { /* look for the object below */ }
  const a = text.indexOf('{'), b = text.lastIndexOf('}');
  if (a < 0 || b <= a) throw new SyntaxError('No JSON in the answer');
  return JSON.parse(text.slice(a, b + 1));
}

// Models without strict JSON can skip fields or change letter case. Fill gaps with neutral values
// so the result page always gets the shape it expects.
const NEUTRAL = ['WAIT', 'None', 'Neutral', 'Not Confirmed', 'Partially Valid', 'Ranging', 'Forming', 'Low'];
function conform(v, s) {
  if (s.enum) {
    return s.enum.find((e) => e.toLowerCase() === String(v).toLowerCase())
      ?? s.enum.find((e) => NEUTRAL.includes(e)) ?? s.enum[0];
  }
  if (s.type === 'object') {
    const o = v && typeof v === 'object' && !Array.isArray(v) ? v : {};
    return Object.fromEntries(Object.entries(s.properties).map(([k, p]) => [k, conform(o[k], p)]));
  }
  if (s.type === 'array') return Array.isArray(v) ? v.map((x) => conform(x, s.items)) : [];
  if (s.type === 'integer') return Math.min(s.maximum ?? Infinity, Math.max(s.minimum ?? -Infinity, Math.round(Number(v)) || 0));
  if (s.type === 'boolean') return v === true || v === 'true';
  return v == null ? '' : String(v);
}

const PLAN_KEYS = ['signal', 'improvedPlan', 'updatedPlan'];
export function toResult(text, schema) {
  const raw = parseJson(text);
  const plan = PLAN_KEYS.find((k) => schema.properties[k]);
  if (plan && !raw?.[plan]?.action) throw new SyntaxError('The answer has no trade plan');
  return conform(raw, schema);
}

// ---------------- Running a request ----------------

const NO_SEARCH_JSON = '\n(Live web search is unavailable for this request: set news.checked=false, leave news.items empty, and do not invent news.)';
const NO_SEARCH_CHAT = '\n(Live web search is unavailable right now: if asked about news, say you cannot check it at the moment and never invent headlines.)';
const addToLast = (messages, text) => messages.map((m, i) => (i === messages.length - 1 ? { ...m, text: m.text + text } : m));

// Gemini keys without search quota skip search for a while instead of failing every request first (per key).
const searchPaused = new Map();

/**
 * messages: [{ role: 'user' | 'model', text, images?: [{ mime, data (base64) }] }]
 * With a schema the answer is an object ({ data }); without one it is plain text ({ text }).
 */
export async function runAI({ ai, messages, system, schema, search, temperature }) {
  const { label, ask, baseURL } = PROVIDERS[ai.provider];
  const id = crypto.createHash('sha256').update(`${ai.provider}:${ai.apiKey}`).digest('hex');
  for (const [k, until] of searchPaused) if (until < Date.now()) searchPaused.delete(k);

  let lastErr, lastModel;
  for (const model of ai.models) {
    lastModel = model;
    // Start with everything on, then switch off what this model or key does not support.
    let useSearch = Boolean(search) && !searchPaused.has(id);
    let strict = Boolean(schema);
    for (;;) {
      let msgs = messages;
      if (search && !useSearch) msgs = addToLast(msgs, schema ? NO_SEARCH_JSON : NO_SEARCH_CHAT);
      if (schema && !strict) msgs = addToLast(msgs, `\n\nReply with ONLY one JSON object (no markdown) that follows this JSON schema:\n${JSON.stringify(schema)}`);
      try {
        const { text, sources = [], fix } = await ask({
          apiKey: ai.apiKey, baseURL, model, messages: msgs, system, search: useSearch, temperature, schema, strict,
        });
        if (!text?.trim()) throw new HttpError(502, `${label} returned an empty answer (it may have been blocked). Please try again.`);
        if (!schema) return { model, text: text.trim(), sources: cleanSources(sources) };
        const data = toResult(text, schema);
        fix?.(data);
        return { model, data, sources: cleanSources(sources) };
      } catch (err) {
        lastErr = err;
        if (err instanceof HttpError || badKey(err) || noCredit(err)) break;
        const { status } = err;
        const msg = messageOf(err);
        if (useSearch && status === 429 && ai.provider === 'gemini') {
          searchPaused.set(id, Date.now() + 15 * 60_000);
          useSearch = false;
        } else if ((status === 400 || status === 422) && (strict || useSearch)) {
          if (useSearch && (!strict || /search|tool|plugin|grounding/i.test(msg))) useSearch = false; else strict = false;
        } else break;
        console.warn(`[ai] ${ai.provider}/${model}: ${status} ${msg.slice(0, 120)} -> retrying (search ${useSearch ? 'on' : 'off'}, strict JSON ${strict ? 'on' : 'off'})`);
      }
    }
    // Try the next model only when this one is missing, temporarily down or (Gemini, where each model has its own quota) used up.
    const retryable = [404, 500, 502, 503, 529, ...(ai.provider === 'gemini' ? [429] : [])];
    if (lastErr instanceof HttpError || !retryable.includes(lastErr?.status)) break;
    console.warn(`[ai] ${ai.provider}/${model} failed (${lastErr.status}): ${messageOf(lastErr).slice(0, 120)}`);
  }
  throw friendlyError(lastErr, label, lastModel);
}

function cleanSources(list) {
  const seen = new Set();
  return list.filter((s) => URL.canParse(s?.url) && s.url.startsWith('https://') && !seen.has(s.url) && seen.add(s.url)).slice(0, 8)
    .map((s) => ({ url: s.url, title: String(s.title || new URL(s.url).hostname.replace(/^www\./, '')).slice(0, 120) }));
}

// Model names this key can use (also proves that the key works).
export async function listModels({ provider, apiKey }) {
  const { label, list, baseURL } = PROVIDERS[provider];
  try {
    return unique(await list({ apiKey, baseURL })).slice(0, 400);
  } catch (err) { throw friendlyError(err, label, ''); }
}

// ---------------- Gemini ----------------

async function askGemini({ apiKey, model, messages, system, search, temperature, schema, strict }) {
  const resp = await new GoogleGenAI({ apiKey, httpOptions: { timeout: TIMEOUT } }).models.generateContent({
    model,
    contents: messages.map((m) => ({
      role: m.role,
      parts: [...(m.images || []).map((i) => ({ inlineData: { mimeType: i.mime, data: i.data } })), { text: m.text }],
    })),
    config: {
      systemInstruction: system,
      temperature,
      ...(search ? { tools: [{ googleSearch: {} }] } : {}),
      ...(strict ? { responseMimeType: 'application/json', responseJsonSchema: schema } : {}),
    },
  });
  const chunks = resp.candidates?.[0]?.groundingMetadata?.groundingChunks || [];
  return { text: resp.text, sources: chunks.map((c) => ({ url: c?.web?.uri, title: c?.web?.title })) };
}

async function listGemini({ apiKey }) {
  const out = [];
  for await (const m of await new GoogleGenAI({ apiKey }).models.list()) {
    const id = String(m.name || '').replace(/^models\//, '');
    if (id.startsWith('gemini') && m.supportedActions?.includes('generateContent')
      && !/image|banana|tts|audio|live|embedding|robotics|computer/.test(id)) out.push(id);
  }
  return out;
}

// ---------------- OpenAI + xAI (Responses API) ----------------

const openaiClient = (apiKey, baseURL) => new OpenAI({ apiKey, baseURL, organization: null, project: null, timeout: TIMEOUT, maxRetries: 1 });
const dataUrl = (i) => `data:${i.mime};base64,${i.data}`;

async function askResponses({ apiKey, baseURL, model, messages, system, search, schema, strict }) {
  const resp = await openaiClient(apiKey, baseURL).responses.create({
    model,
    store: false,
    input: [
      { role: 'system', content: system },
      ...messages.map((m) => (m.role === 'model' ? { role: 'assistant', content: m.text } : {
        role: 'user',
        content: [...(m.images || []).map((i) => ({ type: 'input_image', image_url: dataUrl(i), detail: 'high' })), { type: 'input_text', text: m.text }],
      })),
    ],
    ...(search ? { tools: [{ type: 'web_search' }], include: ['web_search_call.action.sources'] } : {}),
    ...(strict ? { text: { format: { type: 'json_schema', name: 'chart_analysis', strict: true, schema: strictSchema(schema) } } } : {}),
  });
  const output = resp.output || [];
  const cited = output.flatMap((o) => o.content || []).flatMap((c) => c.annotations || []).filter((a) => a.type === 'url_citation');
  const visited = output.filter((o) => o.type === 'web_search_call').flatMap((o) => o.action?.sources || []);
  return { text: resp.output_text, sources: [...cited, ...visited] };
}

async function listOpenAI({ apiKey, baseURL }) {
  const out = [];
  for await (const m of openaiClient(apiKey, baseURL).models.list()) out.push(m);
  return out.sort((a, b) => (b.created || 0) - (a.created || 0)).map((m) => m.id)
    .filter((id) => /^(gpt-|o\d|chatgpt|grok)/.test(id) && !/audio|realtime|image|imagine|video|tts|transcribe|voice|embed|search|instruct|gpt-3/.test(id));
}

// ---------------- OpenRouter (Chat Completions) ----------------

async function askOpenRouter({ apiKey, baseURL, model, messages, system, search, schema, strict }) {
  const resp = await openaiClient(apiKey, baseURL).chat.completions.create({
    model,
    messages: [
      { role: 'system', content: system },
      ...messages.map((m) => (m.role === 'model' ? { role: 'assistant', content: m.text } : {
        role: 'user',
        content: [{ type: 'text', text: m.text }, ...(m.images || []).map((i) => ({ type: 'image_url', image_url: { url: dataUrl(i) } }))],
      })),
    ],
    ...(search ? { plugins: [{ id: 'web', max_results: 5 }] } : {}),
    ...(strict ? { response_format: { type: 'json_schema', json_schema: { name: 'chart_analysis', strict: true, schema: strictSchema(schema) } } } : {}),
  });
  // OpenRouter can report a provider failure inside a 200 response.
  if (resp.error) throw Object.assign(new Error(resp.error.message), { status: Number(resp.error.code) || 502 });
  const msg = resp.choices?.[0]?.message;
  return { text: msg?.content, sources: (msg?.annotations || []).map((a) => a.url_citation) };
}

async function listOpenRouter({ apiKey, baseURL }) {
  const get = async (path) => {
    const r = await fetch(baseURL + path, { headers: { Authorization: `Bearer ${apiKey}` }, signal: AbortSignal.timeout(20_000) });
    if (!r.ok) throw Object.assign(new Error(`HTTP ${r.status}`), { status: r.status });
    return r.json();
  };
  await get('/key'); // the model list is public, so check the key separately
  const { data } = await get('/models');
  return data.filter((m) => m.architecture?.input_modalities?.includes('image') && m.architecture?.output_modalities?.includes('text') && !m.id.endsWith(':batch'))
    .sort((a, b) => b.created - a.created).map((m) => m.id);
}

// ---------------- Claude ----------------

const claudeClient = (apiKey) => new Anthropic({ apiKey, authToken: null, timeout: TIMEOUT, maxRetries: 1 });

async function askClaude({ apiKey, model, messages, system, search, schema, strict }) {
  const client = claudeClient(apiKey);
  const older = /-4-[0-5]\b/.test(model); // no effort setting, basic web search only
  const px = schema?.properties.drawings ? pixelCoordinates(messages, model) : null;
  const reword = (s) => (px ? s.replace(/normalized 0-1000( image coordinates)?/g, px.wording) : s);
  const convo = messages.map((m) => ({
    role: m.role === 'model' ? 'assistant' : 'user',
    content: [
      ...(m.images || []).map((i) => ({ type: 'image', source: { type: 'base64', media_type: i.mime, data: i.data } })),
      { type: 'text', text: reword(m.text) },
    ],
  }));
  const output = {
    ...(older ? {} : { effort: schema ? 'medium' : 'low' }),
    ...(strict ? { format: { type: 'json_schema', schema: JSON.parse(reword(JSON.stringify(strictSchema(schema)))) } } : {}),
  };
  // If a safety filter declines a request by mistake, the API answers with another Claude model instead.
  const fallback = /^claude-(opus-5|sonnet-5-5|fable-5)/.test(model)
    ? { betas: ['server-side-fallback-2026-07-01'], fallbacks: 'default' } : {};

  const blocks = [];
  let container;
  let paused = true;
  for (let turn = 0; paused && turn < 6; turn++) {
    const resp = await client.beta.messages.stream({
      model,
      max_tokens: 32000,
      system,
      messages: convo,
      output_config: output,
      ...fallback,
      ...(container ? { container } : {}),
      ...(search ? { tools: [{ type: older ? 'web_search_20250305' : 'web_search_20260318', name: 'web_search', max_uses: 4 }] } : {}),
    }).finalMessage();
    if (resp.stop_reason === 'refusal') throw new HttpError(502, 'Claude declined to answer this request. Try again or choose another model.');
    if (resp.stop_reason === 'max_tokens' && schema) throw new SyntaxError('Answer was cut off');
    blocks.push(...resp.content);
    container = resp.container?.id || container;
    paused = resp.stop_reason === 'pause_turn'; // a long web search: send it back so it can continue
    convo.push({ role: 'assistant', content: resp.content });
  }

  // The answer is the text after the last search; earlier text is commentary such as "Let me check the news".
  const lastTool = blocks.findLastIndex((b) => /tool/.test(b.type));
  const text = blocks.slice(lastTool + 1).filter((b) => b.type === 'text').map((b) => b.text).join('');
  const cited = blocks.flatMap((b) => b.citations || []);
  const found = blocks.filter((b) => b.type === 'web_search_tool_result' && Array.isArray(b.content)).flatMap((b) => b.content);
  return { text, sources: [...cited, ...found], fix: px?.toNormalized };
}

async function listClaude({ apiKey }) {
  const out = [];
  for await (const m of claudeClient(apiKey).models.list()) out.push(m.id);
  return out;
}

// Claude places points best in pixels of the image as it sees it (large images are scaled down first),
// so ask for pixels and convert back to the 0-1000 scale the app draws with.
export function pixelCoordinates(messages, model) {
  const img = messages.flatMap((m) => m.images || [])[0];
  const size = img && imageSize(Buffer.from(img.data, 'base64'));
  if (!size) return null;
  const [w, h] = /-4-[0-6]\b/.test(model) ? claudeSize(...size, 1568, 1568) : claudeSize(...size, 2576, 4784);
  const scale = (p) => p.map((v, i) => Math.round(Math.min(1000, Math.max(0, (v / (i % 2 ? w : h)) * 1000)))); // [y, x, y, x]
  return {
    wording: `absolute pixel coordinates of screenshot #1 (${w} wide x ${h} high, origin top left)`,
    toNormalized: ({ drawings: d }) => {
      d.axisTicks.forEach((t) => { t.box_2d = scale(t.box_2d); });
      d.lastCandle = scale(d.lastCandle);
      d.items.forEach((t) => { t.p1 = scale(t.p1); t.p2 = scale(t.p2); });
    },
  };
}

// The size Claude scales an image down to.
function claudeSize(w, h, maxEdge, maxTokens) {
  const fits = (a, b) => Math.ceil(a / 28) * 28 <= maxEdge && Math.ceil(b / 28) * 28 <= maxEdge && Math.ceil(a / 28) * Math.ceil(b / 28) <= maxTokens;
  if (fits(w, h)) return [w, h];
  if (h > w) return claudeSize(h, w, maxEdge, maxTokens).reverse();
  let lo = 1, hi = w;
  while (lo + 1 < hi) {
    const mid = Math.floor((lo + hi) / 2);
    if (fits(mid, Math.max(Math.round((mid * h) / w), 1))) lo = mid; else hi = mid;
  }
  return [lo, Math.max(Math.round((lo * h) / w), 1)];
}

// [width, height] of a PNG or JPEG (the app always uploads JPEG), or null.
export function imageSize(b) {
  if (b.length > 24 && b.readUInt32BE(0) === 0x89504e47) return [b.readUInt32BE(16), b.readUInt32BE(20)];
  if (b[0] !== 0xff || b[1] !== 0xd8) return null;
  for (let i = 2; i + 9 < b.length;) {
    if (b[i] !== 0xff) return null;
    const marker = b[i + 1];
    if (marker === 0xff) { i += 1; continue; }
    if (marker >= 0xc0 && marker <= 0xcf && ![0xc4, 0xc8, 0xcc].includes(marker)) return [b.readUInt16BE(i + 7), b.readUInt16BE(i + 5)];
    i += 2 + b.readUInt16BE(i + 2);
  }
  return null;
}
