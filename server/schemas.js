// JSON Schemas that force Gemini to return structured, predictable output.
// Prices are strings so the model keeps the exact precision shown on the chart
// (e.g. "1.08452" for forex, "64250.5" for BTC). Empty string = not applicable.

const direction = { type: 'string', enum: ['Bullish', 'Bearish', 'Neutral'] };

const tradePlan = {
  type: 'object',
  properties: {
    action: { type: 'string', enum: ['BUY', 'SELL', 'WAIT'] },
    orderType: {
      type: 'string',
      enum: ['Market', 'Buy Limit', 'Sell Limit', 'Buy Stop', 'Sell Stop', 'None'],
    },
    entry: { type: 'string', description: 'Ideal entry price. Empty if action is WAIT and no pending setup.' },
    entryZoneLow: { type: 'string' },
    entryZoneHigh: { type: 'string' },
    stopLoss: { type: 'string' },
    takeProfits: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          label: { type: 'string', description: 'TP1, TP2, TP3' },
          price: { type: 'string' },
          rationale: { type: 'string' },
        },
        required: ['label', 'price', 'rationale'],
      },
    },
    riskReward: { type: 'string', description: 'e.g. "1:2.5" to the final TP' },
    confidence: { type: 'integer', minimum: 0, maximum: 100 },
    entryTrigger: { type: 'string', description: 'What must happen before entering (confirmation).' },
    invalidation: { type: 'string', description: 'What price action invalidates the idea.' },
    validity: { type: 'string', description: 'How long the setup stays valid, e.g. "next 4-8 H1 candles".' },
  },
  required: [
    'action', 'orderType', 'entry', 'entryZoneLow', 'entryZoneHigh', 'stopLoss',
    'takeProfits', 'riskReward', 'confidence', 'entryTrigger', 'invalidation', 'validity',
  ],
};

const detected = {
  type: 'object',
  properties: {
    symbol: { type: 'string' },
    timeframe: { type: 'string' },
    market: { type: 'string', description: 'Crypto, Forex, Stocks, Indices, Commodities, or Unknown' },
    currentPrice: { type: 'string' },
  },
  required: ['symbol', 'timeframe', 'market', 'currentPrice'],
};

const bias = {
  type: 'object',
  properties: {
    direction,
    strength: { type: 'integer', minimum: 0, maximum: 100 },
    reasoning: { type: 'string' },
  },
  required: ['direction', 'strength', 'reasoning'],
};

export const analysisSchema = {
  type: 'object',
  properties: {
    chartReadable: { type: 'boolean', description: 'false if the image is not a price chart or is too unclear.' },
    readabilityNote: { type: 'string' },
    detected,
    summary: { type: 'string', description: '3-5 sentence plain-language summary of what the chart shows.' },
    marketStructure: {
      type: 'object',
      properties: {
        trend: { type: 'string', enum: ['Uptrend', 'Downtrend', 'Ranging', 'Transitioning'] },
        phase: { type: 'string', description: 'e.g. Accumulation, Expansion, Retracement, Distribution' },
        description: { type: 'string' },
      },
      required: ['trend', 'phase', 'description'],
    },
    bias,
    signal: tradePlan,
    confluences: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          concept: { type: 'string', description: 'e.g. BOS, CHoCH, Order Block, FVG, Liquidity Sweep, OTE, Premium/Discount' },
          detail: { type: 'string' },
          sentiment: direction,
        },
        required: ['concept', 'detail', 'sentiment'],
      },
    },
    keyLevels: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          type: { type: 'string', description: 'Resistance, Support, Order Block, Fair Value Gap, Buy-side Liquidity, Sell-side Liquidity, Equilibrium, etc.' },
          price: { type: 'string', description: 'Single price or range like "1.0840 - 1.0852"' },
          note: { type: 'string' },
        },
        required: ['type', 'price', 'note'],
      },
    },
    strategyNotes: { type: 'string', description: 'How the selected strategy (or each combined strategy, and how they agree) was applied to this chart.' },
    alternativeScenario: { type: 'string', description: 'What happens if the primary idea fails.' },
    checklist: {
      type: 'array',
      items: {
        type: 'object',
        properties: { item: { type: 'string' }, passed: { type: 'boolean' } },
        required: ['item', 'passed'],
      },
    },
    risks: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'chartReadable', 'readabilityNote', 'detected', 'summary', 'marketStructure', 'bias', 'signal',
    'confluences', 'keyLevels', 'strategyNotes', 'alternativeScenario', 'checklist', 'risks',
  ],
};

export const reviewSchema = {
  type: 'object',
  properties: {
    chartReadable: { type: 'boolean' },
    readabilityNote: { type: 'string' },
    detected,
    summary: { type: 'string', description: 'Short summary of the chart and of the trader idea.' },
    verdict: { type: 'string', enum: ['Valid', 'Partially Valid', 'Invalid'] },
    score: { type: 'integer', minimum: 0, maximum: 100, description: 'Quality score of the trader analysis.' },
    traderBias: direction,
    aiBias: bias,
    agreement: { type: 'string', description: 'Where the AI agrees/disagrees with the trader, in plain words.' },
    correctPoints: { type: 'array', items: { type: 'string' } },
    mistakes: {
      type: 'array',
      items: {
        type: 'object',
        properties: {
          issue: { type: 'string' },
          explanation: { type: 'string' },
          severity: { type: 'string', enum: ['Low', 'Medium', 'High'] },
        },
        required: ['issue', 'explanation', 'severity'],
      },
    },
    missedConfluences: { type: 'array', items: { type: 'string' } },
    entryReview: { type: 'string' },
    stopLossReview: { type: 'string' },
    takeProfitReview: { type: 'string' },
    improvedPlan: tradePlan,
    coachingTips: { type: 'array', items: { type: 'string' } },
  },
  required: [
    'chartReadable', 'readabilityNote', 'detected', 'summary', 'verdict', 'score', 'traderBias', 'aiBias',
    'agreement', 'correctPoints', 'mistakes', 'missedConfluences', 'entryReview', 'stopLossReview',
    'takeProfitReview', 'improvedPlan', 'coachingTips',
  ],
};

// ---- Chart drawings (overlay annotations) ----
// Uses Gemini's native spatial formats (normalized 0-1000): box_2d = [ymin, xmin, ymax, xmax], point = [y, x].
// Horizontal things (levels, zones, entry/SL/TP) are re-projected from prices via the price-axis
// calibration on the client, which is much more accurate than raw coordinates.
const box = (description) => ({ type: 'array', items: { type: 'integer' }, description: description + ' Format [ymin, xmin, ymax, xmax], normalized 0-1000.' });
const point = (description) => ({ type: 'array', items: { type: 'integer' }, description: description + ' Format [y, x], normalized 0-1000.' });

export const drawingsSchema = {
  type: 'object',
  description: 'Annotations for screenshot #1 only.',
  properties: {
    axisTicks: {
      type: 'array',
      description: '5 price labels printed on the vertical price axis, spread from the top to the bottom of the axis.',
      items: {
        type: 'object',
        properties: {
          price: { type: 'string', description: 'Exact label text, e.g. "0.3450"' },
          box_2d: box('Bounding box of the label text.'),
        },
        required: ['price', 'box_2d'],
      },
    },
    lastCandle: box('Bounding box of the newest (right-most) candle.'),
    items: {
      type: 'array',
      description: 'Up to 12 of the most useful drawings for a trader. Do not draw the entry/SL/TP: the app draws those from the signal.',
      items: {
        type: 'object',
        properties: {
          kind: { type: 'string', enum: ['level', 'zone', 'trendline', 'label', 'arrow'] },
          role: { type: 'string', enum: ['support', 'resistance', 'bullish', 'bearish', 'liquidity', 'neutral'] },
          label: { type: 'string', description: 'Very short text, e.g. "Resistance", "Bullish OB", "FVG", "CHoCH", "BOS", "BSL", "Sweep".' },
          price: { type: 'string', description: 'level: its price. zone: top price. Otherwise "".' },
          price2: { type: 'string', description: 'zone: bottom price. Otherwise "".' },
          p1: point('Start point.'),
          p2: point('End point.'),
        },
        required: ['kind', 'role', 'label', 'price', 'price2', 'p1', 'p2'],
      },
    },
  },
  required: ['axisTicks', 'lastCandle', 'items'],
};

export const withDrawings = (schema) => ({
  ...schema,
  properties: { ...schema.properties, drawings: drawingsSchema },
  required: [...schema.required, 'drawings'],
});

// ---- Confirmation chart: a new screenshot compared with an earlier analysis ----
export const confirmSchema = {
  type: 'object',
  properties: {
    chartReadable: { type: 'boolean' },
    readabilityNote: { type: 'string' },
    detected,
    status: { type: 'string', enum: ['Confirmed', 'Partially Confirmed', 'Not Confirmed', 'Invalidated'] },
    score: { type: 'integer', minimum: 0, maximum: 100, description: 'How strongly the new chart confirms the earlier plan.' },
    summary: { type: 'string', description: '2-4 sentences: what the new chart shows and how it relates to the earlier plan.' },
    previousBias: direction,
    newBias: bias,
    trendAlignment: { type: 'string', description: 'How the trend on the new chart lines up with the earlier one (timeframes, structure).' },
    confirmations: { type: 'array', items: { type: 'string' }, description: 'What on the new chart supports the plan.' },
    conflicts: { type: 'array', items: { type: 'string' }, description: 'What on the new chart argues against the plan.' },
    whatChanged: { type: 'string', description: 'What price did / what changed since the earlier analysis.' },
    recommendation: { type: 'string', description: 'What the trader should do now, in one or two sentences.' },
    updatedPlan: tradePlan,
  },
  required: [
    'chartReadable', 'readabilityNote', 'detected', 'status', 'score', 'summary', 'previousBias', 'newBias',
    'trendAlignment', 'confirmations', 'conflicts', 'whatChanged', 'recommendation', 'updatedPlan',
  ],
};

// ---- Futures / leverage details (only when the trader trades futures) ----
export const futuresSchema = {
  type: 'object',
  description: 'Leverage risk for the trade plan at the leverage the trader chose.',
  properties: {
    liquidationPrice: { type: 'string', description: 'Estimated liquidation price for the entry at the chosen leverage (isolated margin). "" if no trade.' },
    maxSafeLeverage: { type: 'string', description: 'Highest leverage that keeps liquidation safely beyond the stop loss, e.g. "15x".' },
    recommendedLeverage: { type: 'string', description: 'Leverage you recommend for this setup, e.g. "5x".' },
    leverageOk: { type: 'boolean', description: 'false if the chosen leverage is too high for this stop distance.' },
    advice: { type: 'string', description: '2-4 sentences of practical leverage / margin / funding advice for this setup.' },
  },
  required: ['liquidationPrice', 'maxSafeLeverage', 'recommendedLeverage', 'leverageOk', 'advice'],
};

export const withFutures = (schema) => ({
  ...schema,
  properties: { ...schema.properties, futures: futuresSchema },
  required: [...schema.required, 'futures'],
});

// ---- Professional pattern reading + news check (added to every mode) ----
export const patternsSchema = {
  type: 'array',
  description: 'Trend, chart and candlestick patterns clearly visible on the chart (most important first, max 8).',
  items: {
    type: 'object',
    properties: {
      category: { type: 'string', enum: ['Trend', 'Chart pattern', 'Candlestick', 'Price reaction', 'Momentum'] },
      name: { type: 'string', description: 'e.g. "Bull flag", "Bearish engulfing", "Higher highs & higher lows", "Double bottom"' },
      status: { type: 'string', enum: ['Completed', 'Forming', 'Failed'] },
      location: { type: 'string', description: 'Where on the chart, in plain words, with prices when possible.' },
      implication: { type: 'string', description: 'What it means for the trade (and measured-move target if any).' },
      sentiment: direction,
    },
    required: ['category', 'name', 'status', 'location', 'implication', 'sentiment'],
  },
};

export const newsSchema = {
  type: 'object',
  description: 'Recent news and upcoming events for this instrument, from Google Search.',
  properties: {
    checked: { type: 'boolean', description: 'true only if you actually searched the web for this instrument.' },
    summary: { type: 'string', description: '1-3 sentences: the news backdrop and how it affects this setup.' },
    sentiment: direction,
    items: {
      type: 'array',
      description: 'Up to 6 relevant headlines or scheduled events. Only items found in search results.',
      items: {
        type: 'object',
        properties: {
          title: { type: 'string' },
          date: { type: 'string', description: 'Date or time of the news / event, e.g. "2026-12-10 14:30 UTC" or "2 days ago".' },
          source: { type: 'string', description: 'Publisher name.' },
          kind: { type: 'string', enum: ['Headline', 'Scheduled event'] },
          impact: { type: 'string', enum: ['High', 'Medium', 'Low'] },
          sentiment: direction,
        },
        required: ['title', 'date', 'source', 'kind', 'impact', 'sentiment'],
      },
    },
    tradeImpact: { type: 'string', description: 'What the trader should do about the news (e.g. wait until after CPI, reduce size).' },
  },
  required: ['checked', 'summary', 'sentiment', 'items', 'tradeImpact'],
};

export const withInsights = (schema) => ({
  ...schema,
  properties: { ...schema.properties, patterns: patternsSchema, news: newsSchema },
  required: [...schema.required, 'patterns', 'news'],
});
