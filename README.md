# BazaarPulse v3.9

Zero-cost live financial, macro, policy, and geopolitical intelligence terminal built for Indian retail investors.

## Project Synopsis

BazaarPulse aggregates real-time market quotes, equity announcements, primary-market IPO pipelines, brokerage & trading stock calls, India startup & VC funding feeds, parliamentary & electoral developments, and geopolitical risk feeds into a single unified terminal with zero paid API keys.

### Core Modules & Architecture

1. **Live Market Ticker Strip (`/api/market`)**
   - Keyless quotes for **NIFTY 50**, **SENSEX**, **NIFTY Bank**, **NIFTY IT**, **S&P 500**, **NASDAQ**, **Gold**, **Crude Brent**, **USD/INR**, **EUR/INR**, **GBP/INR**, and **Bitcoin/Ethereum** via ECB Frankfurter, CoinGecko/Kraken, and Yahoo Finance (`query1`/`query2`) with 10-minute edge caching.
2. **Anti-Block Fetch Shield & Dedicated Vertical Streams (`lib/safeFetch.js`, `pages/api/feed.js`)**
   - Concurrency-limited request pacing with a 7.2-second deadline guard, rotating browser headers, 15-minute automatic host cooldown circuit breaker on `HTTP 429/403` or CAPTCHA responses, stale-if-error cache fallback, secret-key protection on manual `?refresh=1` cache bypasses, and dedicated 45-min CDN-cached vertical streams (`?stream=ipo`, `?stream=corpactions`, `?stream=startups`, `?stream=elections`, `?stream=govt`, `?stream=leaders`, `?stream=border`, `?stream=aiml`, `?stream=research`).
3. **Context-Aware AI Sentiment Engine & Category Trending Board (`lib/scorer.js`, `components/ui/TrendingBoard.jsx`)**
   - Compound financial phrase and inverse-macro sentiment scoring (`BULLISH`, `BEARISH`, `NEUTRAL`) powering the home-page **AI Sentiment Pulse** (`Market Mood Regime` + top bullish/bearish drivers) alongside category-scoped high-velocity **Trending Boards** across **News**, **Macro**, **Micro**, **Govt & Policy**, **World Leaders**, and **AI & ML**.
4. **Micro Economy & India Startups Hub (`/micro`, `/startups`)**
   - Unified micro-economy terminal branching into **Sector & Corporate Pulse** (8 sector momentum cards with Bull/Bear bars, Net Sentiment scores, `BULLISH / BEARISH / NEUTRAL` outlook pills, and buzzing `$TICKER` filters) and **India-Dedicated Startups & Funding** (`All`, `Seed`, `Unicorns & M&A`, `VC Funds` + verified India ecosystem portals).
5. **Stock Market Hub (`/stock-market`, `/ipo`)**
   - Unified equity events hub with zero-table, date-sorted (`newest-first`) feeds across **IPO** (`All IPO`, `Mainboard`, `SME`, `Allotment & Listing`), **Stock Calls** (`All Calls`, `Buy`, `Sell`, `Investing`, `Trading`), **Dividends** (`All Dividends`, `Interim`, `Final & Special`, `Record / Ex-Date`), **Stock Split**, and **Bonus Issue**, paired with verified registrar allotment links (**KFinTech**, **MUFG Intime**, **Bigshare**) and exchange portals (**NSE**, **BSE**, **SEBI**).
6. **Macro, Govt Policy & Mobile-First Navigation (`/macro`, `/government`, `components/layout/NavBar.jsx`)**
   - World Bank Open Data macro indicators, live FII/DII institutional flows, RBI/SEBI/Budget/Tax regulatory feeds, unified sticky header chrome, and 1-tap mobile `Sections` drawer.
7. **War Zone & Risk Monitor (`/warzone`)**
   - Highlighted in the primary navigation bar and structured by **War Zone Intensity Tiers** (**Major Wars**, **Extreme / High Conflict**, **Turbulent / Minor Conflicts**) and **Risk Zones** with dynamic counters, UNHCR/OCHA displacement metrics, and strict title-filtered, non-overlapping `India`, `Border Conflicts`, `Strait of Hormuz`, `Bab al-Mandeb`, and `Global Wars & Sanctions` streams.
8. **Elections, World Leaders, AI & ML, Utilities, Reports & Knowledge (`/elections`, `/world-leaders`, `/ai`, `/utilities`, `/research`, `/knowledge`)**
   - Dedicated vertical streams with strict deduplication and newest-first chronological ordering, mobile swipeable sub-tabs + quick leader selector on **World Leaders**, **Reports** (`/research`) focused on global public-discourse & household impact intelligence, and **Knowledge** positioned as the closing reference tab.
9. **Dual-Theme Design System (`styles/globals.css`)**
   - **Dark Mode:** 3-color high-contrast Carbon (`#050505` / `#121212`), Pure White (`#FFFFFF`), and Electric Volt-Lime (`#C6F806`).
   - **Light Mode:** Clean cool-grey dashboard canvas (`#F4F6F9`), crisp white cards (`#FFFFFF`), and Royal Blue (`#2B7FFF`) accents.

## Development Changelog

- **v3.9 (`backup-v39-final` — Current):** Added India-dedicated **Startups & Funding** (`All`, `Seed`, `Unicorns & M&A`, `VC Funds`) nested inside `/micro` alongside revamped **Sector & Corporate Pulse** (`BULLISH / BEARISH / NEUTRAL` cards + momentum bars); upgraded `lib/scorer.js` sentiment engine and home-page **AI Sentiment Pulse**; added category-scoped **Trending Board** across 6 core pages; added separate **Strait of Hormuz** and **Bab al-Mandeb** categories in `/warzone`; redesigned `/stock-market` into clean date-sorted feeds; unified mobile sticky chrome with 1-tap `Sections` drawer; updated `README.md`.
- **v3.8 (`backup-v38-theme-final`):** Applied 3-color Carbon + Volt-Lime dark theme and Zeiss-inspired cool-grey light theme.
- **v3.7 (`backup-v37-ipo-antiblock-final`):** Added sitewide `lib/safeFetch.js` anti-block shield, fixed `/api/market` & `/api/fiidii` endpoints, upgraded `/ipo`, and sanitized UTF-8 icons sitewide.
- **v3.5 (`backup-v35-govt-final`):** Live World Bank macro integration, FII/DII institutional tracker, and Govt & Policy streams.
- **v2.0 (`backup-v2-original`):** Initial zero-cost Next.js + Tailwind financial news aggregator baseline.

## Disclaimer

Not SEBI registered. Provided strictly for informational and educational purposes only.