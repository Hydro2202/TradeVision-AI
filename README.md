# TradeVision AI — Chart Analyst

Upload a screenshot of a trading chart and get a complete AI trade plan: bias, entry, stop loss, take profits,
confluences and key levels. You can also have the analysis drawn directly on your chart.

TradeVision works with screenshots from TradingView, MT4/MT5, Binance and other platforms, and covers crypto, forex,
stocks, indices and commodities (gold, oil). It is powered by Google Gemini and runs as a web app that you can also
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

### More
- **Position-size calculator**: enter account size and risk % to get position size, risk amount and profit at target
- **History**: past analyses with their annotated charts are saved on your device, with search and filters
- **Copy signal**: copies the trade plan as text, ready to share
- **Dark and light themes**, plus paste from clipboard (Ctrl+V), drag-and-drop and camera upload on phones
- **Installable app (PWA)** for Android, iPhone and desktop

---

## Getting started

### Requirements
- [Node.js](https://nodejs.org) 20 or newer
- A Gemini API key, free from [Google AI Studio](https://aistudio.google.com/apikey)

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
| `GEMINI_API_KEY` | — | Your Gemini key. Users can also enter their own key in **Settings**. |
| `GEMINI_MODEL` | — | Preferred model. If it is unavailable or busy, the app falls back to `gemini-3.8-flash` → `gemini-3.6-flash` → `gemini-3.7-flash` → `gemini-3.5-flash`. |
| `PORT` | `3001` | Server port |
| `HOST` | `0.0.0.0` | `0.0.0.0` = reachable from other devices on your Wi-Fi; `127.0.0.1` = this computer only |
| `APP_PASSWORD` | — | If set, users must enter this password in **Settings** before they can analyze |
| `RATE_LIMIT_PER_MINUTE` | `8` | Max analyses per minute per IP address |
| `RATE_LIMIT_PER_DAY` | `200` | Max analyses per day per IP address |
| `TRUST_PROXY` | — | Set to `1` when deployed behind a reverse proxy (Render, Railway, nginx) |

Restart the server after changing `.env`.

---

## Using it on your phone

- **Same Wi-Fi:** start the server on your computer, then open **Settings → Open on your phone** and scan the QR code
  with your phone's camera. The server also prints the phone address when it starts
  (`On your phone (same Wi-Fi): http://<your-PC-IP>:3001`). On iPhone you can then tap Share → *Add to Home Screen*.
  Your history and settings are stored separately on each device.
- **Install as an app:** the site must be served over **HTTPS**. Deploy it to a Node host such as Render, Railway,
  Fly.io or a VPS:
  - build command: `npm install && npm run build`
  - start command: `npm start`
  - environment variables: `GEMINI_API_KEY`, `APP_PASSWORD` and `TRUST_PROXY=1`

  Then on **Android (Chrome)**, open the ⋮ menu → *Install app*. On **iPhone (Safari)**, tap Share → *Add to Home Screen*.

---

## Security

- **App password:** set `APP_PASSWORD` whenever other people can reach the server, so they can't use up your
  Gemini quota. The server compares passwords in constant time, so response timing doesn't leak them.
- **Rate limiting:** limits analyses per minute and per day for each IP address.
- **Cross-site blocking:** other websites can't make a visitor's browser call your API.
- **Security headers:** a strict Content-Security-Policy, no embedding in frames, `nosniff`, `no-referrer`.
- **Upload validation:** files are checked by their real contents (PNG, JPEG, WEBP, HEIC), not just their name.
  Files are limited to 12 MB, and text fields have length limits.
- **No secrets in the browser bundle:** the Gemini key stays on the server. A key typed in Settings is stored only
  in that browser.
- **Your `.env` file is never committed** (it's listed in `.gitignore`).

---

## How it works

```
Browser (React PWA)                          Server (Node + Express)                Google Gemini
─────────────────────                        ───────────────────────                ─────────────
Upload screenshot(s) ──► resize to ≤2400px ──► POST /api/analyze ─────────────────► Vision model
                                              • security checks                    returns JSON that
                                              • builds the strategy prompt         follows a strict
                                              • JSON schema for the response ◄──── schema
Result page ◄──────────────────────────────── trade plan + drawings
• SVG overlay drawn from price-axis calibration
• history saved in localStorage + IndexedDB
```

- Gemini must reply in a strict **JSON schema**, so every analysis has the same structure.
- Prices are kept as text, so they keep the instrument's precision (e.g. `1.08452`, `0.30785`).
- **For drawings**, the AI reads several price-axis labels with their positions. The app fits a straight line through
  them to convert any price into a position on the image, then places levels, zones and the entry/SL/TP box by price.

---

## Project structure

```
TradeVision/
├── server/
│   ├── index.js          Express API, security, Gemini calls with model fallback
│   ├── prompts.js        Strategy definitions and AI instructions
│   └── schemas.js        JSON schemas for analysis, review and drawings
├── src/
│   ├── App.jsx           Layout, navigation, theme, install prompt
│   ├── pages/            Workspace (Analyze / Check Mine), History, Settings
│   ├── components/       ChartAnnotator, TradePlan, PriceLadder, PositionCalc, results, UI kit
│   └── lib/              API client, image resize, local storage, IndexedDB image store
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
| "No Gemini API key configured" | Add `GEMINI_API_KEY` to `.env` and **restart** the server |
| "Model is no longer available" / 404 | Set `GEMINI_MODEL` to a current model your key supports |
| "Gemini is overloaded" | Temporary on Google's side. Wait a minute and try again |
| "Password protected" | Enter the server's `APP_PASSWORD` in **Settings** |
| Drawings are slightly off | Use a clear, full-screen screenshot that includes the price axis |
| App doesn't update after a change | Run `npm run build`, restart, then hard-refresh with Ctrl+F5 |
