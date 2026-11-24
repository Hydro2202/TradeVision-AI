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

export const strategyLabel = (id) => STRATEGIES.find((s) => s.id === id)?.label || 'AI Auto';
