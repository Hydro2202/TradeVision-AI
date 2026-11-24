export const STRATEGIES = {
  auto: 'Choose the most fitting methodology for this chart (SMC/ICT, price action, supply & demand, indicators) and combine confluences.',
  smc: `Smart Money Concepts (SMC): identify swing highs/lows, Break of Structure (BOS), Change of Character (CHoCH),
order blocks (last opposing candle before displacement), Fair Value Gaps / imbalances, liquidity pools
(equal highs/lows, trendline liquidity), inducement, liquidity sweeps, premium vs discount relative to the dealing range.
Enter from a valid POI in discount (longs) or premium (shorts) after a lower-timeframe CHoCH.`,
  ict: `ICT (Inner Circle Trader): higher-timeframe draw on liquidity, market structure shift (MSS) with displacement,
Fair Value Gaps, Optimal Trade Entry (OTE 62%-79% Fibonacci retracement), breaker and mitigation blocks,
Power of Three / AMD (accumulation-manipulation-distribution), killzones (London/New York) if time axis visible,
Judas swing, buy-side/sell-side liquidity, premium/discount arrays, Silver Bullet if applicable.`,
  priceaction: 'Classic price action: trend structure (HH/HL, LH/LL), horizontal support/resistance, trendlines, chart patterns (flags, triangles, H&S, double tops/bottoms), candlestick patterns (engulfing, pin bars, inside bars) at key levels.',
  supplydemand: 'Supply & Demand: fresh vs tested zones, drop-base-rally / rally-base-drop, strength of departure, zone freshness, trade from untested zones with trend alignment.',
  wyckoff: 'Wyckoff: identify accumulation or distribution schematic, phases A-E, PS, SC/BC, AR, ST, Spring/UTAD, SOS/SOW, LPS/LPSY, volume confirmation if visible.',
  fibonacci: 'Fibonacci & Elliott: impulse vs corrective waves, retracement levels (38.2/50/61.8/78.6), extension targets (127.2/161.8), confluence with structure.',
  indicators: 'Indicator-based: read any visible indicators (EMAs/SMAs, RSI, MACD, Bollinger, volume, VWAP). Look for crossovers, divergences, overbought/oversold, trend filters. Combine with structure.',
};

const RISK = {
  conservative: 'Conservative: require strong confluence, minimum 1:2 R:R, tighter criteria; prefer WAIT when unclear.',
  balanced: 'Balanced: require solid confluence, minimum ~1:2 R:R.',
  aggressive: 'Aggressive: accept earlier entries with fewer confirmations, still demand a logical stop loss.',
};

export const SYSTEM_INSTRUCTION = `You are TradeVision, an elite institutional-grade technical analyst and trading coach with deep expertise in
Smart Money Concepts, ICT, price action, Wyckoff, supply & demand and indicators across crypto, forex, stocks, indices and commodities.

Rules you always follow:
1. Read the chart carefully: the price axis on the right, the time axis, symbol/timeframe labels, candles, drawings and indicators.
   Use ONLY prices that are consistent with the visible price axis. Match the decimal precision of the instrument.
2. Never invent precision you cannot see. If the axis is unreadable, estimate from gridlines and say so in readabilityNote.
3. If the image is not a trading chart, set chartReadable=false, action=WAIT, and explain briefly.
4. A stop loss must sit beyond a logical structural point (swing, order block edge, liquidity), never arbitrary.
   For BUY: stopLoss < entry < TP1 < TP2 < TP3. For SELL: stopLoss > entry > TP1 > TP2 > TP3.
5. If there is no high-probability setup, choose action=WAIT and describe the condition that would create a trade (entryTrigger),
   you may still provide a pending plan (limit order) if a clear POI exists.
6. Give 1-3 take profits targeting logical liquidity / structure. Compute the risk-reward to the final TP.
7. Be honest about confidence. Never promise profit. Write in clear, friendly, professional English that a beginner can follow,
   but use correct terminology (briefly explained) for advanced traders.`;

function contextBlock(f) {
  const lines = [
    `Market: ${f.market || 'Auto-detect'}`,
    `Symbol: ${f.symbol || 'Auto-detect from chart'}`,
    `Timeframe: ${f.timeframe || 'Auto-detect from chart'}`,
    `Methodology: ${STRATEGIES[f.strategy] || STRATEGIES.auto}`,
    `Risk profile: ${RISK[f.risk] || RISK.balanced}`,
  ];
  if (f.imageCount > 1) {
    lines.push(`There are ${f.imageCount} screenshots (likely multiple timeframes). Use the highest timeframe for bias and the lowest for entry refinement.`);
  }
  if (f.notes) lines.push(`Extra notes from the trader: ${f.notes}`);
  return lines.join('\n');
}

export function analysisPrompt(f) {
  return `Analyze the attached chart screenshot(s) and produce a complete trade plan.

${contextBlock(f)}

Deliver: a plain-language summary, market structure, directional bias, the trade signal (BUY/SELL/WAIT with order type,
entry, entry zone, stop loss, take profits, R:R, confidence), confluences found, key levels, how the methodology applied,
an alternative scenario, a pre-trade checklist (5-7 items, passed true/false) and the main risks.${f.draw ? DRAWING_INSTRUCTIONS : ""}`;
}

export function reviewPrompt(f) {
  return `A trader has shared their own technical analysis of the attached chart. Act as an objective senior mentor.
First form your OWN independent read of the chart, then audit the trader's analysis against it.

${contextBlock(f)}

=== TRADER'S ANALYSIS ===
${f.userAnalysis}
=== END ===

Deliver: verdict (Valid / Partially Valid / Invalid), a 0-100 quality score, the trader's bias vs your own bias with reasoning,
what they got right, mistakes (with severity), confluences they missed, a review of their entry, stop loss and take profit,
an improved trade plan (it may be WAIT), and practical coaching tips. If the chart contains the trader's drawings, evaluate them too.${f.draw ? DRAWING_INSTRUCTIONS : ""}`;
}

export const DRAWING_INSTRUCTIONS = `
ALSO fill "drawings" so the app can draw your analysis on screenshot #1 and guide the trader visually.
Use normalized 0-1000 image coordinates: points are [y, x], boxes are box_2d [ymin, xmin, ymax, xmax]. Be precise.
- axisTicks: detect 5 price labels on the price axis, from near the top to near the bottom; exact text + box_2d of each label.
- lastCandle: box_2d of the newest candle.
- items (max 12, only what matters for this setup):
  * kind "level": key support/resistance or liquidity (equal highs/lows). price = the level; p1 = first touch, p2 = same y at the right edge of the candles.
  * kind "zone": order block, FVG, supply/demand zone. price = top, price2 = bottom; p1 = [top y, x of origin candle], p2 = [bottom y, x where the zone ends or right edge of candles].
  * kind "trendline": connect REAL swing points price touched: p1 = first touch, p2 = last touch (may extend slightly right).
  * kind "label": structure events at the exact candles: BOS, CHoCH, MSS, Sweep, EQH, EQL, HH, HL, LH, LL. For BOS/CHoCH: p1 = the broken swing point, p2 = [same y, x of the breaking candle]. Otherwise p2 = p1.
  * kind "arrow": expected price path from the newest candle (p1) toward the target (p2).
- role: support/bullish (green), resistance/bearish (red), liquidity (amber), neutral (blue).
- Do NOT draw entry, stop loss or take profit lines: the app draws them from the signal. Use "" for unused prices.`;
