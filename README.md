# TradeVision AI — Chart Analyst

Upload a screenshot of a trading chart and get a complete AI trade plan: bias, entry, stop loss, take profits,
confluences and key levels. You can also have the analysis drawn directly on your chart.

TradeVision works with screenshots from TradingView, MT4/MT5, Binance and other platforms, and covers crypto, forex,
stocks, indices and commodities (gold, oil). It works with the AI you choose (Gemini, ChatGPT, Claude, Grok or any
vision model on OpenRouter) and runs as a web app that you can also
install on your phone or desktop.

> **Disclaimer:** TradeVision is an educational tool, not financial advice. AI can misread charts. Always confirm
> levels on your live chart and manage your risk.

---

## Features

### AI chart analysis
- **Trade signal**: BUY / SELL / WAIT, order type (market, limit, stop), entry price and entry zone
- **Risk management**: stop loss, TP1–TP3, risk:reward ratio and confidence score
- **Context**: chart summary, market structure (trend and phase), directional bias with reasoning
- **Details**: confluences, key levels, a pre-trade checklist, risks to watch and an alternative scenario
- **Multi-timeframe**: upload up to 3 screenshots (e.g. 4H + 1H + 15m). The highest timeframe sets the bias; the lowest refines the entry.

### Strategies
| Strategy | What the AI looks for |
|---|---|
| **AI Auto** | Picks the 2–3 methods that suit the market and chart, explains why, and combines their confluences |
| **SMC** | BOS, CHoCH, order blocks, FVGs, liquidity, premium/discount |
| **ICT** | MSS, OTE (62–79%), PD arrays, killzones, Power of Three / AMD |
| **Liquidity** | Buy-side / sell-side pools (equal highs/lows, old highs/lows, session and previous-day levels), which are swept vs still resting, stop hunts and traps; entries after a sweep + reversal, targeting the opposite pool |
| **Price Action** | Support/resistance, trendlines, chart and candlestick patterns |
| **Supply & Demand** | Fresh vs tested zones, rally-base-drop / drop-base-rally |
| **Wyckoff** | Accumulation/distribution phases, Spring, UTAD, SOS/SOW |
| **Fib & Elliott** | Wave counts, retracements, extensions |
| **Indicators** | EMAs, RSI, MACD, Bollinger, volume, VWAP, divergences |

**Combine strategies:** select up to **3** (e.g. SMC + Liquidity + Fib). The first one you pick leads the analysis.
The AI runs each one, looks for confluence where they agree, lowers confidence (or says WAIT) when they conflict,
and explains in the result what each strategy contributed.

### Trading styles
Tell the AI how you plan to hold the trade. It adapts the timeframes it reads, the stop distance, the targets,
the expected R:R and how long the setup stays valid.

| Style | Holding time | Timeframes |
|---|---|---|
| **Auto** | Picked from the chart's timeframe | — |
| **Scalping** | Seconds to ~30 minutes | 1m–5m entries, 15m–1H context |
| **Day Trading** | Minutes to hours, closed the same day | 5m–15m entries, 1H–4H bias |
| **Swing Trade** | Days to weeks | 1H–4H entries, Daily bias |
| **Position Trade** | Weeks to months | Daily entries, Weekly/Monthly bias |

Set a default style in **Settings**.

Each analysis also takes a **risk style** (conservative, balanced or aggressive), plus an optional symbol and free-text notes.

### Draw on chart (can be switched off)
The AI marks its analysis on your screenshot:
- support and resistance levels
- order block, FVG and supply/demand zones
- trendlines
- BOS and CHoCH labels
- the expected price path
- an entry / stop loss / take profit box, like TradingView's position tool

Each group of drawings has its own on/off button. The chart can be viewed fullscreen or downloaded as a PNG.

Price lines are placed by reading the chart's price axis, so **include the price axis in your screenshot** for the
best accuracy.

### Check My Analysis
Describe your own trade idea, optionally with your drawings visible in the screenshot. The AI forms its own view first,
then reviews yours and returns:
- a verdict (Valid, Partially Valid or Invalid) and a quality score from 0 to 100
- your bias next to the AI's bias
- what you got right, your mistakes ranked by severity, and confluences you missed
- feedback on your entry, stop loss and take profit
- an improved trade plan and coaching tips

### Reads the chart like a professional, and checks the news
- **Trend, chart and candle patterns:** before building a plan, the AI works through the chart the way a seasoned
  professional does: the trend on every visible timeframe (direction, strength, age), chart patterns (head & shoulders,
  double tops/bottoms, triangles, wedges, flags, channels, cup & handle…) as *completed*, *forming* or *failed* with
  their measured-move targets, candlestick patterns at key levels (engulfing, pin bars, doji, morning/evening star,
  inside bars, three soldiers/crows…), candle character (rejection wicks, momentum, ranges) and how price reacted at
  each level. It lists only patterns that are actually visible, in the **Trend & candle patterns** card.
- **Live news check:** the AI uses **web search** to find the latest headlines for the instrument and upcoming
  high-impact events (FOMC, CPI, NFP, earnings, ETF flows, regulation, token unlocks, OPEC…). The **News & events** card
  shows each item with its date, source, impact and bullish/bearish effect, what to do about it, and links to the
  sources. A high-impact event inside the trade's holding time lowers the confidence or turns the signal into WAIT. The
  chat can search the news too. If search isn't available, the card says so instead of making news up.

### Spot or futures, with leverage
Tell the AI how you trade the instrument:

| Trade type | What changes |
|---|---|
| **Not set** | Long and short both allowed, no leverage assumed (the original behaviour) |
| **Spot** | You own the asset, so there are no shorts. A bearish read becomes WAIT with a lower buy zone and where to take profit |
| **Futures** | Long and short, with your **leverage (1x–125x)**. The AI checks that the stop loss is hit well before liquidation and recommends a safer leverage when yours is too high |

For futures the result shows a **Futures · Nx** card: estimated liquidation price, stop distance, % of margin lost at
the stop, ROE at the final target, the maximum safe leverage, the AI's recommended leverage and its advice. The
position-size calculator also shows the margin needed at your leverage. Set a default in **Settings**.

### Confirm the trend with another chart
After an analysis (or a review), upload **one more chart** to confirm it: a lower timeframe for the entry trigger, a
higher timeframe for context, or the same chart a few hours later. The AI compares it with the earlier plan and returns:
- a status: **Confirmed**, **Partially Confirmed**, **Not Confirmed** or **Invalidated**, plus a 0–100 match score
- the earlier bias next to the new chart's bias, what confirms the plan and what conflicts with it, and what changed
- a clear recommendation and an **updated trade plan** (drawn on the new chart)

You can add several confirmation charts; they are saved with the analysis in History.

### Chat with the AI
Every result has a chat box underneath: **ask the AI about this chart**. It sees the screenshot, the full analysis and
any confirmation charts, so you can ask "Why this entry?", "Where do I move my stop to breakeven?" or "Is 20x safe
here?". The conversation is saved with the analysis.

### Accounts: your history on every device
Create an account in **Settings → Account** (username + password) and sign in on your phone, PC or tablet. Your
analyses, confirmation charts, chats and chart screenshots sync to your account, so you can open them on any device.
- Analyses made before you sign in are added to your account.
- History is saved on the device first and synced in the background, so it also works offline; it syncs again when
  you come back online or reopen the app.
- Signing out removes the account's history from that device (it stays in your account).

### More
- **Position-size calculator**: enter account size and risk % to get position size, risk amount and profit at target
- **History**: past analyses with their annotated charts are saved on your device, with search and filters
- **Copy signal**: copies the trade plan as text, ready to share
- **Dark and light themes**, plus paste from clipboard (Ctrl+V), drag-and-drop and camera upload on phones
- **Installable app (PWA)** for Android, iPhone and desktop

---

## Getting started

### Requirements
- [Node.js](https://nodejs.org) 22.13 or newer (uses the built-in SQLite module)
- An API key for one AI provider: Gemini (free plan at [Google AI Studio](https://aistudio.google.com/apikey)),
  OpenAI, Anthropic, xAI or OpenRouter

### Install and run
```bash
git clone https://github.com/<your-username>/TradeVision.git
cd TradeVision
npm install
cp .env.example .env        # on Windows: copy .env.example .env
```

Open `.env` and add your key:
```env
GEMINI_API_KEY=your-key-here
```

Then build and start:
```bash
npm run build
npm start
```

Open **http://localhost:3001**.

**On Windows**, you can instead double-click **`Start TradeVision.bat`**. It installs, builds, starts the server and
opens your browser. Keep the terminal window open while you use the app; closing it stops the server.

### Development mode
```bash
npm run dev
```
This runs the API with auto-restart and the UI with hot reload at **http://localhost:5173**.

---

## Configuration (`.env`)

| Variable | Default | Description |
|---|---|---|
| `GEMINI_API_KEY`, `OPENAI_API_KEY`, `ANTHROPIC_API_KEY`, `XAI_API_KEY`, `OPENROUTER_API_KEY` | — | Server keys. One is enough. Users can also choose a provider and enter their own key in **Settings → AI provider**. |
| `AI_PROVIDER` | first one with a key | The server's default AI: `gemini`, `openai`, `claude`, `grok` or `openrouter` |
| `GEMINI_MODEL`, `OPENAI_MODEL`, `ANTHROPIC_MODEL`, `XAI_MODEL`, `OPENROUTER_MODEL` | — | Preferred model for the server key. If it is unavailable or busy, the app falls back to the models listed in `server/ai.js`. |
| `PORT` | `3001` | Server port |
| `HOST` | `0.0.0.0` | `0.0.0.0` = reachable from other devices on your Wi-Fi; `127.0.0.1` = this computer only |
| `APP_PASSWORD` | — | If set, users must enter this password in **Settings** before they can analyze |
| `RATE_LIMIT_PER_MINUTE` | `8` | Max analyses per minute per IP address |
| `RATE_LIMIT_PER_DAY` | `200` | Max analyses per day per IP address |
| `TRUST_PROXY` | — | Set to `1` when deployed behind a reverse proxy (Render, Railway, nginx) |
| `NEWS_SEARCH` | on | Set to `0` to stop the AI from checking live news with web search (providers may bill searches separately) |
| `DATA_DIR` | `./data` | Folder for the accounts database (`tradevision.db`, SQLite). Must be on a disk that survives restarts |

Restart the server after changing `.env`.

---

## Using it on your phone

- **Same Wi-Fi:** start the server on your computer, then open **Settings → Open on your phone** and scan the QR code
  with your phone's camera. The server also prints the phone address when it starts
  (`On your phone (same Wi-Fi): http://<your-PC-IP>:3001`). On iPhone you can then tap Share → *Add to Home Screen*.
  Settings are stored separately on each device; **sign in to the same account** to see the same history everywhere.
- **Install as an app:** the site must be served over **HTTPS**. Deploy it to a Node host such as Render, Railway,
  Fly.io or a VPS:
  - build command: `npm install && npm run build`
  - start command: `npm start`
  - environment variables: `GEMINI_API_KEY` (or another provider's key), `APP_PASSWORD` and `TRUST_PROXY=1`

  Then on **Android (Chrome)**, open the ⋮ menu → *Install app*. On **iPhone (Safari)**, tap Share → *Add to Home Screen*.

  > **Accounts need a persistent disk.** Accounts and synced history live in a SQLite file in `DATA_DIR`. Hosts with a
  > temporary filesystem (for example **Render's free plan**, which resets on every deploy and restart) will lose
  > them. Attach a persistent disk and set `DATA_DIR` to its path (see the commented lines in `render.yaml`), or run the
  > server on your own PC / VPS.

---

## Security

- **App password:** set `APP_PASSWORD` whenever other people can reach the server, so they can't use up your
  AI quota. The server compares passwords in constant time, so response timing doesn't leak them.
- **Accounts:** passwords are hashed with scrypt (random salt per user). Sign-in uses random session tokens (60 days);
  the server stores only their SHA-256 hash. Each user can only read and change their own history. Creating an
  account requires the app password when `APP_PASSWORD` is set; signed-in users don't need to enter it again.
- **Rate limiting:** limits analyses, chat messages and sign-in attempts per minute and per day for each IP address.
- **Cross-site blocking:** other websites can't make a visitor's browser call your API.
- **Security headers:** a strict Content-Security-Policy, no embedding in frames, `nosniff`, `no-referrer`.
- **Upload validation:** files are checked by their real contents (PNG, JPEG, WEBP, HEIC), not just their name.
  Files are limited to 12 MB, and text fields have length limits.
- **No secrets in the browser bundle:** server API keys stay on the server. A key typed in Settings is stored only
  in that browser.
- **Your `.env` file is never committed** (it's listed in `.gitignore`).

---

## How it works

```
Browser (React PWA)                          Server (Node + Express)                AI provider
─────────────────────                        ───────────────────────                ─────────────
Upload screenshot(s) ──► resize to ≤2400px ──► POST /api/analyze ─────────────────► Vision model
                                              • security checks                    returns JSON that
                                              • builds the strategy prompt         follows a strict
                                              • JSON schema for the response ◄──── schema
Result page ◄──────────────────────────────── trade plan + drawings
• SVG overlay drawn from price-axis calibration
• history saved in localStorage + IndexedDB
```

- The AI must reply in a strict **JSON schema**, so every analysis has the same structure.
- Prices are kept as text, so they keep the instrument's precision (e.g. `1.08452`, `0.30785`).
- **For drawings**, the AI reads several price-axis labels with their positions. The app fits a straight line through
  them to convert any price into a position on the image, then places levels, zones and the entry/SL/TP box by price.

---

## Project structure

```
TradeVision/
├── server/
│   ├── index.js          Express API (analyze / review / confirm, chat), security
│   ├── ai.js             AI providers (Gemini, ChatGPT, Claude, Grok, OpenRouter) with model fallback
│   ├── accounts.js       Accounts, sessions and synced history (SQLite via node:sqlite)
│   ├── prompts.js        Strategy, trade type / leverage and chat instructions
│   ├── schemas.js        JSON schemas for analysis, review, confirmation, futures and drawings
│   └── util.js           Errors, upload validation, rate limiter
├── src/
│   ├── App.jsx           Layout, navigation, theme, install prompt
│   ├── pages/            Workspace (Analyze / Check Mine), History, Settings
│   ├── components/       ChartAnnotator, TradePlan, LeverageCard, FollowUps (confirmations + chat), AccountCard, UI kit
│   └── lib/              API client, account sync, image resize, local storage, IndexedDB image store
├── public/               PWA manifest, service worker, icons, theme script
├── .env.example          Configuration template
└── Start TradeVision.bat One-click start on Windows
```

### Scripts
| Command | Description |
|---|---|
| `npm run dev` | API + UI with hot reload (port 5173) |
| `npm run build` | Build the production app into `dist/` |
| `npm start` | Start the server (port 3001), serving the built app |
| `npm run icons` | Regenerate PWA icons from `public/icons/icon.svg` |

### Tech stack
React 19 · Vite 7 · Tailwind CSS 4 · lucide-react · Node.js · Express 5 · Multer · Google Gen AI SDK

---

## Troubleshooting

| Problem | Fix |
|---|---|
| "No … API key" | Paste a key in **Settings → AI provider**, or add it to `.env` and **restart** the server |
| "has no usable model" | In **Settings → AI provider**, press **Test key** and choose a listed model that accepts images |
| "no credit left" | Add credit in the provider's billing page. ChatGPT Plus and Claude Pro subscriptions do not include API use |
| "… is overloaded" | Temporary on the provider's side. Wait a minute, or switch to another provider |
| "Password protected" | Enter the server's `APP_PASSWORD` in **Settings** |
| Drawings are slightly off | Use a clear, full-screen screenshot that includes the price axis |
| App doesn't update after a change | Run `npm run build`, restart, then hard-refresh with Ctrl+F5 |
