export const MARKETS = [
  { id: '', label: 'Auto' },
  { id: 'Crypto', label: 'Crypto' },
  { id: 'Forex', label: 'Forex' },
  { id: 'Stocks', label: 'Stocks' },
  { id: 'Indices', label: 'Indices' },
  { id: 'Commodities', label: 'Gold & Oil' },
];

export const STRATEGIES = [
  { id: 'auto', label: 'AI Auto', desc: 'Best-fit mix of methods' },
  { id: 'smc', label: 'SMC', desc: 'BOS, CHoCH, order blocks, FVG, liquidity' },
  { id: 'ict', label: 'ICT', desc: 'OTE, MSS, PD arrays, killzones, AMD' },
  { id: 'liquidity', label: 'Liquidity', desc: 'BSL / SSL pools, sweeps, stop hunts' },
  { id: 'priceaction', label: 'Price Action', desc: 'S/R, trendlines, patterns, candles' },
  { id: 'supplydemand', label: 'Supply & Demand', desc: 'Fresh zones, RBD / DBR' },
  { id: 'wyckoff', label: 'Wyckoff', desc: 'Accumulation / distribution phases' },
  { id: 'fibonacci', label: 'Fib & Elliott', desc: 'Waves, retracements, extensions' },
  { id: 'indicators', label: 'Indicators', desc: 'EMA, RSI, MACD, volume' },
];

export const TIMEFRAMES = ['', '1m', '5m', '15m', '30m', '1H', '4H', '1D', '1W'];

export const RISKS = [
  { id: 'conservative', label: 'Conservative' },
  { id: 'balanced', label: 'Balanced' },
  { id: 'aggressive', label: 'Aggressive' },
];

export const TRADING_STYLES = [
  { id: 'auto', label: 'Auto', desc: 'AI picks from the timeframe' },
  { id: 'scalping', label: 'Scalping', desc: 'Minutes · 1m-5m entries' },
  { id: 'daytrading', label: 'Day Trading', desc: 'Hours · closed same day' },
  { id: 'swing', label: 'Swing Trade', desc: 'Days to weeks · 4H-1D' },
  { id: 'position', label: 'Position Trade', desc: 'Weeks to months · 1D-1W' },
];

export const styleLabel = (id) => TRADING_STYLES.find((s) => s.id === id)?.label;

export const MAX_STRATEGIES = 3;

// Strategies are stored as a list (or a comma-separated string, e.g. "smc,liquidity"; older saves hold one id).
export function toStrategyList(v) {
  const ids = (Array.isArray(v) ? v : String(v || '').split(','))
    .map((s) => s.trim())
    .filter((id, i, a) => id && a.indexOf(id) === i && STRATEGIES.some((s) => s.id === id));
  return !ids.length || ids.includes('auto') ? ['auto'] : ids.slice(0, MAX_STRATEGIES);
}

// Toggle one strategy in a selection. "AI Auto" is exclusive; at most MAX_STRATEGIES can be combined.
export function toggleStrategy(list, id) {
  const cur = toStrategyList(list).filter((s) => s !== 'auto');
  if (id === 'auto') return ['auto'];
  if (cur.includes(id)) return cur.length > 1 ? cur.filter((s) => s !== id) : ['auto'];
  return cur.length < MAX_STRATEGIES ? [...cur, id] : cur;
}

export const strategyLabel = (v) => toStrategyList(v)
  .map((id) => STRATEGIES.find((s) => s.id === id)?.label)
  .join(' + ');

export const TRADE_TYPES = [
  { id: 'auto', label: 'Not set', desc: 'Long or short, no leverage assumed' },
  { id: 'spot', label: 'Spot', desc: 'Buy and hold the asset · no shorts, no leverage' },
  { id: 'futures', label: 'Futures', desc: 'Long or short with leverage · liquidation risk' },
];
export const LEVERAGE_PRESETS = [2, 3, 5, 10, 20, 50, 100];
export const MAX_LEVERAGE = 125;
export const clampLeverage = (v) => Math.min(MAX_LEVERAGE, Math.max(1, Math.round(Number(v) || 1)));

// "Spot", "Futures 20x", or '' when not set.
export function tradeTypeLabel(input = {}) {
  if (input.tradeType === 'spot') return 'Spot';
  if (input.tradeType === 'futures') return `Futures ${input.leverage || 1}x`;
  return '';
}

// AI providers. `prefix` recognizes a pasted key, `keysUrl` is where to create one.
export const AI_PROVIDERS = [
  { id: 'gemini', label: 'Gemini', company: 'Google', prefix: /^(AIza|AQ\.)/, hint: 'AIza…', keysUrl: 'https://aistudio.google.com/apikey', note: 'Has a free plan.' },
  { id: 'openai', label: 'ChatGPT', company: 'OpenAI', prefix: /^sk-(?!ant-|or-)/, hint: 'sk-…', keysUrl: 'https://platform.openai.com/api-keys', note: 'Paid per use. A ChatGPT Plus subscription does not include API access.' },
  { id: 'claude', label: 'Claude', company: 'Anthropic', prefix: /^sk-ant-/, hint: 'sk-ant-…', keysUrl: 'https://platform.claude.com/settings/keys', note: 'Paid per use. A Claude Pro subscription does not include API access.' },
  { id: 'grok', label: 'Grok', company: 'xAI', prefix: /^xai-/, hint: 'xai-…', keysUrl: 'https://console.x.ai', note: 'Paid per use.' },
  { id: 'openrouter', label: 'OpenRouter', company: 'hundreds of models', prefix: /^sk-or-/, hint: 'sk-or-…', keysUrl: 'https://openrouter.ai/settings/keys', note: 'One key for hundreds of AI models (Llama, Qwen, Mistral and more). Choose one that accepts images.' },
];
export const providerLabel = (id) => AI_PROVIDERS.find((p) => p.id === id)?.label || 'AI';
export const detectProvider = (key) => AI_PROVIDERS.find((p) => p.prefix.test(key))?.id;
