export const STRATEGIES = {
  auto: `Choose the 2-3 methodologies that suit THIS market and chart best (SMC, ICT, liquidity, price action, supply & demand,
Wyckoff, Fibonacci, indicators). Consider the market type (crypto, forex, stocks, gold), volatility, whether it is trending or
ranging, and what is visible on the chart. Combine their confluences, and start strategyNotes by naming the methodologies you
chose and why they fit this market.`,
  smc: `Smart Money Concepts (SMC): identify swing highs/lows, Break of Structure (BOS), Change of Character (CHoCH),
order blocks (last opposing candle before displacement), Fair Value Gaps / imbalances, liquidity pools
(equal highs/lows, trendline liquidity), inducement, liquidity sweeps, premium vs discount relative to the dealing range.
Enter from a valid POI in discount (longs) or premium (shorts) after a lower-timeframe CHoCH.`,
  ict: `ICT (Inner Circle Trader): higher-timeframe draw on liquidity, market structure shift (MSS) with displacement,
Fair Value Gaps, Optimal Trade Entry (OTE 62%-79% Fibonacci retracement), breaker and mitigation blocks,
Power of Three / AMD (accumulation-manipulation-distribution), killzones (London/New York) if time axis visible,
Judas swing, buy-side/sell-side liquidity, premium/discount arrays, Silver Bullet if applicable.`,
  liquidity: `Liquidity trading: map WHERE the resting orders (stop losses and breakout orders) sit, then trade the reaction after
price takes them.
Identify and label every liquidity pool on the chart:
- Buy-side liquidity (BSL) above: equal highs (EQH), old/swing highs, previous day/week high, session highs (Asia/London), trendline highs.
- Sell-side liquidity (SSL) below: equal lows (EQL), old/swing lows, previous day/week low, session lows, trendline lows.
- Internal liquidity (inside the range: FVGs, minor swings) vs external liquidity (range highs/lows).
- Which pools are already TAKEN (swept) and which are still RESTING, and which one price is most likely to draw to next.
Setup: wait for a liquidity sweep / stop hunt (wick or close beyond the pool, then quick rejection back inside), confirm with a
CHoCH/MSS or strong displacement in the opposite direction, enter on the retrace (FVG / order block created by the displacement).
Stop loss beyond the sweep wick. Targets = the opposite liquidity pool (internal first, then external).
If no pool has been swept yet, give a WAIT plan that names the pool to watch and the confirmation needed.
Also flag liquidity traps: obvious breakouts into a pool without follow-through, and inducement before the real move.
In keyLevels use type "Buy-side Liquidity" or "Sell-side Liquidity" for the pools and say in the note whether each is
taken (swept) or still resting. When drawing, mark the pools with role "liquidity" (EQH/EQL/Sweep labels where they occurred).`,
  priceaction: 'Classic price action: trend structure (HH/HL, LH/LL), horizontal support/resistance, trendlines, chart patterns (flags, triangles, H&S, double tops/bottoms), candlestick patterns (engulfing, pin bars, inside bars) at key levels.',
  supplydemand: 'Supply & Demand: fresh vs tested zones, drop-base-rally / rally-base-drop, strength of departure, zone freshness, trade from untested zones with trend alignment.',
  wyckoff: 'Wyckoff: identify accumulation or distribution schematic, phases A-E, PS, SC/BC, AR, ST, Spring/UTAD, SOS/SOW, LPS/LPSY, volume confirmation if visible.',
  fibonacci: 'Fibonacci & Elliott: impulse vs corrective waves, retracement levels (38.2/50/61.8/78.6), extension targets (127.2/161.8), confluence with structure.',
  indicators: 'Indicator-based: read any visible indicators (EMAs/SMAs, RSI, MACD, Bollinger, volume, VWAP). Look for crossovers, divergences, overbought/oversold, trend filters. Combine with structure.',
};

// How the trader intends to hold the trade. Shapes timeframes, stop/target distance and how long the plan stays valid.
export const TRADING_STYLES = {
  auto: `Not specified: infer the most suitable style from the chart timeframe (1m-15m scalping, 15m-1H day trading,
4H-1D swing, 1D-1W position) and state which style your plan is built for in strategyNotes.`,
  scalping: `SCALPING (hold: seconds to ~30 minutes; execution 1m-5m, context 15m-1H).
Use micro structure and the nearest liquidity: tight stop just beyond the most recent micro swing / entry candle, quick targets
at the closest liquidity pools, session highs/lows or FVG fills. Realistic R:R about 1:1.5-1:3. Prefer the most liquid
sessions (London / New York open) and warn about spread, slippage and high-impact news. Only trade in the direction of the
15m-1H flow unless a clear sweep + CHoCH is visible. "validity" must be in minutes / a few candles.`,
  daytrading: `DAY TRADING (hold: minutes to hours, closed before the session/day ends; execution 5m-15m, bias 1H-4H).
Use the 1H/4H bias, prior day high/low, session ranges (Asia/London/NY), opening range and intraday liquidity.
Stops beyond intraday swing points; targets at intraday liquidity or prior day levels, achievable within the same day.
Typical R:R 1:2-1:3. No overnight holding. "validity" must be within the current trading session.`,
  swing: `SWING TRADING (hold: several days to a few weeks; execution 1H-4H, bias Daily, context Weekly).
Use daily/4H market structure, higher-timeframe order blocks / supply & demand, weekly levels and major liquidity.
Stops beyond the daily/4H swing (wider, so mention reducing position size); targets at HTF liquidity and structure,
R:R 1:2-1:5. Ignore lower-timeframe noise. Mention overnight/weekend gap and swap risk. "validity" in days.`,
  position: `POSITION TRADING (hold: weeks to months; execution Daily, bias Weekly/Monthly).
Focus on the major trend, weekly/monthly structure and key HTF zones; patient entries at major discount/premium areas.
Wide stops beyond major structure with small position size; targets at major HTF liquidity, R:R 1:3 or more.
Briefly note that fundamentals/macro should confirm the technical view. "validity" in weeks.`,
};

// Spot vs futures (perpetuals). Futures also carry the trader's leverage.
export const TRADE_TYPES = {
  auto: () => `Trade type: not specified. Long and short setups are both allowed; do not assume leverage.`,
  spot: () => `Trade type: SPOT. The trader buys and owns the asset: no leverage, and they CANNOT short.
- Only BUY setups are executable. orderType must be Market, Buy Limit, Buy Stop or None.
- If your read is bearish, do NOT give a SELL signal: set action=WAIT, name the lower buy zone (discount / demand / liquidity)
  where a spot buy would make sense, and in entryTrigger say what would confirm it. Mention in risks where a spot holder
  should consider taking profit or reducing the position.
- Stops can be a little wider than on futures (no liquidation), but they must still be structural.`,
  futures: (lev) => {
    const move = (100 / lev).toFixed(lev >= 20 ? 2 : 1);
    return `Trade type: FUTURES / PERPETUAL CONTRACTS with ${lev}x leverage (assume isolated margin). Long (BUY) and short (SELL) are both allowed.
- At ${lev}x the position is liquidated after roughly a ${move}% move against the entry (a little less after fees and
  maintenance margin). The stop loss MUST trigger well before the liquidation price.
- Loss on margin at the stop = stop distance % x ${lev}. If that exceeds ~60% of the margin, or the liquidation price sits
  between the entry and the stop, the leverage is too high for this setup: say so clearly in futures.advice and recommend
  a lower leverage. Never tighten the stop unnaturally just to fit the leverage.
- Fill "futures": the estimated liquidation price for the entry at ${lev}x, the maximum leverage that keeps the liquidation
  safely beyond the stop, the leverage you recommend for this setup, and short practical advice (position size vs leverage,
  funding fees on perpetuals if the hold is longer than a few hours, wick / stop-hunt risk near liquidation clusters).
- Remember that leverage changes the risk per trade only through position size: advise risking a fixed % of the account.`;
  },
};
const tradeTypeLine = (f) => (TRADE_TYPES[f.tradeType] || TRADE_TYPES.auto)(f.leverage || 1);

const RISK = {
  conservative: 'Conservative: require strong confluence, minimum 1:2 R:R, tighter criteria; prefer WAIT when unclear.',
  balanced: 'Balanced: require solid confluence, minimum ~1:2 R:R.',
  aggressive: 'Aggressive: accept earlier entries with fewer confirmations, still demand a logical stop loss.',
};

// How a top professional reads price, candle by candle. Used by every analysis, review and confirmation.
export const PRO_READING = `Before any plan, work through the chart in this order:
   a) TREND on every visible timeframe: direction (HH/HL = up, LH/LL = down, overlapping swings = range), strength (impulse size vs
      pullback size, steep or flattening slope), age (early, mature or exhausted) and where price sits in the current leg.
   b) CHART PATTERNS that are actually visible: head & shoulders / inverse H&S, double/triple tops and bottoms, ascending /
      descending / symmetrical triangles, rising / falling wedges, bull / bear flags and pennants, channels, rectangles / ranges,
      cup & handle, rounding tops/bottoms, broadening formations. State whether each is COMPLETED (broke out, with the break
      level) or still FORMING, and its measured-move target when it is a classic pattern.
   c) CANDLESTICKS, especially the last 3-10 candles and those at key levels: engulfing, pin bar / hammer / shooting star,
      inverted hammer / hanging man, doji (indecision), morning / evening star, inside bar, outside bar, marubozu, tweezer tops /
      bottoms, three white soldiers / three black crows, harami. Judge candle CHARACTER too: body size vs wicks (rejection),
      momentum and displacement, closes relative to the level, shrinking or expanding ranges, and volume if it is shown.
   d) KEY LEVELS and how price reacted at them (clean rejections, wicks through, acceptance above/below, retests).
   e) MOMENTUM and divergence when indicators are visible.
   Only report patterns that are clearly visible on the screenshot, give their location in plain words (e.g. "last 3 candles at
   the 1.0850 resistance"), and never invent a pattern to support a bias. A pattern against the higher-timeframe trend must
   lower the confidence. Report what you found in "patterns".`;

// News awareness. The server enables Google Search, so the AI can check real, recent headlines.
export const NEWS_RULES = `NEWS AND EVENTS: technicals can be overridden by news. When the symbol or market is known, use Google Search to
   check what is happening right now:
   - the latest headlines for the instrument from roughly the last 7 days;
   - scheduled high-impact events in the trade's validity window: central-bank decisions (FOMC, ECB, BoE, BoJ), CPI, NFP, PMI,
     GDP for forex, indices and gold; earnings, guidance and splits for stocks; ETF flows, regulation, exchange or security
     incidents, token unlocks and major upgrades for crypto; OPEC and inventories for oil.
   Summarize them in "news" with the date of each item, its impact (High / Medium / Low) and whether it is bullish or bearish
   for this instrument. A high-impact event inside the trade's holding time must be listed in the risks and lower the
   confidence (or turn the signal into WAIT until after the event for scalps and day trades). If the news strongly contradicts
   the chart, say so. Only report news you actually found in search results, with the source name; if you cannot search, or
   find nothing relevant, set news.checked=false or say "no major news found". NEVER invent headlines, dates or numbers.`;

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
   but use correct terminology (briefly explained) for advanced traders.
8. Read the chart like the best professional traders of all time: patient, objective, structure first, and never forcing a trade.
   ${PRO_READING}
9. ${NEWS_RULES}`;

const STRATEGY_NAMES = {
  smc: 'SMC', ict: 'ICT', liquidity: 'Liquidity', priceaction: 'Price Action', supplydemand: 'Supply & Demand',
  wyckoff: 'Wyckoff', fibonacci: 'Fibonacci & Elliott', indicators: 'Indicators',
};

// One strategy, or a combination of 2-3 that the trader chose (e.g. "smc,liquidity").
function methodologyBlock(strategy) {
  const ids = String(strategy || 'auto').split(',').filter((id) => Object.hasOwn(STRATEGIES, id));
  if (ids.length <= 1) return `Methodology: ${STRATEGIES[ids[0]] || STRATEGIES.auto}`;
  const names = ids.map((id) => STRATEGY_NAMES[id] || id);
  return `Methodologies: the trader COMBINES ${names.length} strategies: ${names.join(' + ')}. ${names[0]} is the primary framework.
${ids.map((id, i) => `${i + 1}. ${STRATEGIES[id]}`).join('\n')}
How to combine them:
- Run each methodology on the chart, then look for CONFLUENCE: the best entries are where they point to the same zone and direction
  (for example a liquidity sweep into an SMC order block that sits at a Fibonacci OTE level).
- Use each for what it does best (e.g. structure/bias, liquidity targets, entry timing, confirmation) and say which role each played.
- If they conflict, say so honestly, lower the confidence, and prefer WAIT or the setup where at least two agree.
- List the agreeing factors in confluences, naming the methodology for each.
- In strategyNotes, give a short paragraph per methodology (what it shows on this chart), then how they combine into the plan.`;
}

function contextBlock(f) {
  const lines = [
    `Today's date: ${new Date().toISOString().slice(0, 10)} (use it to judge how recent news is and which events are upcoming).`,
    `Market: ${f.market || 'Auto-detect'}`,
    `Symbol: ${f.symbol || 'Auto-detect from chart'}`,
    `Timeframe: ${f.timeframe || 'Auto-detect from chart'}`,
    methodologyBlock(f.strategy),
    `Risk profile: ${RISK[f.risk] || RISK.balanced}`,
    `Trading style: ${TRADING_STYLES[f.style] || TRADING_STYLES.auto}`,
    tradeTypeLine(f),
  ];
  if (f.style && f.style !== 'auto') {
    lines.push(`Build the entire plan (entry precision, stop distance, targets, R:R and validity) for this trading style.
If the screenshot timeframe does not suit this style, still adapt the plan to the style, and say in risks which timeframe
the trader should check for better precision.`);
  }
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
an alternative scenario, a pre-trade checklist (5-7 items, passed true/false), the main risks, the trend / chart / candlestick
patterns you found (patterns) and the news check (news).${f.draw ? DRAWING_INSTRUCTIONS : ""}`;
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
an improved trade plan (it may be WAIT), practical coaching tips, the patterns you found (patterns, and say if the trader
missed or misread one) and the news check (news). If the chart contains the trader's drawings, evaluate them too.${f.draw ? DRAWING_INSTRUCTIONS : ""}`;
}

export function confirmPrompt(f) {
  return `The trader already has an analysis of this market (below). Before acting, they uploaded a NEW chart screenshot to confirm
the trend. It may be another timeframe (a lower timeframe for entry confirmation or a higher one for trend context) or the
same chart some time later.

${contextBlock(f)}

=== EARLIER ANALYSIS ===
${f.previous}
=== END ===

First read the new chart on its own (structure, bias, what price did since the earlier analysis if it is the same timeframe),
then compare it with the earlier analysis and decide:
- "Confirmed": same direction, structure intact, and the entry trigger has happened or is clearly forming.
- "Partially Confirmed": direction agrees, but the trigger has not happened yet or signals are mixed.
- "Not Confirmed": no confirmation, or the new chart conflicts with the plan: the trader should wait.
- "Invalidated": the invalidation level broke or structure flipped against the plan.
Score how strongly the new chart confirms the plan (0-100). List what confirms it and what conflicts with it, what changed,
and give a clear recommendation of what to do now. Then give an updated trade plan: keep, adjust or cancel (WAIT) the earlier
levels. Prices must be consistent with the new chart's price axis. Also report the trend / chart / candlestick patterns on
the new chart (patterns) and check the news again (news): an event since the earlier analysis can change everything.${f.draw ? DRAWING_INSTRUCTIONS : ''}`;
}

// System instruction for follow-up chat questions about one analysis.
export function chatSystem(context) {
  return `You are TradeVision, a friendly expert trading coach. The trader is looking at an analysis you produced for the attached
chart screenshot(s). The analysis (JSON, including the trader's settings, any confirmation charts and their results) is below.
Answer their follow-up questions about this chart, the trade plan, risk management, position size, leverage, spot vs futures,
the strategies used and trading concepts in general.

Rules:
- Be concise: usually under 180 words. Use short paragraphs or "- " bullet points and **bold** for key prices and terms.
  No tables and no headings.
- Base price levels on the chart and the analysis. Do not invent new precise prices you cannot justify from the chart; if you
  suggest an adjustment, explain the structural reason.
- If the trader trades spot, remember they cannot short. If they trade futures, keep liquidation and leverage risk in mind.
- For news, upcoming events, fundamentals or anything the chart does not show, use Google Search and name the source and date.
  If you cannot find it, say so honestly; never invent headlines or numbers.
- Never promise profit. When they ask about size or leverage, remind them to risk a small fixed % of the account.
- If the question is unrelated to trading, answer briefly and steer back to the chart.

=== ANALYSIS ===
${context || '(no analysis context was provided)'}
=== END ===`;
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
