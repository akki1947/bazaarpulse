# BazaarPulse v3.9

Zero-cost live financial, macro, policy, and geopolitical intelligence terminal built for Indian retail investors.

## Project Synopsis

BazaarPulse aggregates real-time market quotes, equity announcements, primary-market IPO pipelines, parliamentary & electoral developments, and geopolitical risk feeds into a single unified terminal with zero paid API keys.

### Core Modules & Architecture

1. **Live Market Ticker Strip (`/api/market`)**
   - Keyless quotes for **NIFTY 50**, **SENSEX**, **NIFTY Bank**, **NIFTY IT**, **S&P 500**, **NASDAQ**, **Gold**, **Crude Brent**, **USD/INR**, **EUR/INR**, **GBP/INR**, and **Bitcoin/Ethereum** via ECB Frankfurter, CoinGecko/Kraken, and Yahoo Finance (`query1`/`query2`) with 10-minute edge caching.
2. **Anti-Block Fetch Shield & Dedicated Vertical Streams (`lib/safeFetch.js`, `pages/api/feed.js`)**
   - Concurrency-limited request pacing with a 7.2-second deadline guard, rotating browser headers, 15-minute automatic host cooldown circuit breaker on `HTTP 429/403` or CAPTCHA responses, stale-if-error cache fallback, and dedicated 45-min CDN-cached vertical streams (`?stream=ipo`, `?stream=corpactions`, `?stream=elections`, `?stream=govt`, `?stream=leaders`, `?stream=border`, `?stream=aiml`, `?stream=research`).
3. **Stock Market Hub (`/stock-market`, `/ipo`)**
   - Unified equity events hub branching into isolated child views for **IPO** (`ONGOING`, `UPCOMING`, `LISTED` + Mainboard/SME/GMP), **Dividends**, **Stock Splits**, and **Bonus Issues**, paired with verified registrar allotment links (**KFinTech**, **MUFG Intime**, **Bigshare**) and exchange portals (**NSE**, **BSE**, **SEBI**).
4. **Macro, Micro & Govt Policy (`/macro`, `/micro`, `/government`)**
   - World Bank Open Data macro indicators, live FII/DII institutional flows, NSE sector sentiment cards, and RBI/SEBI/Budget/Tax regulatory feeds (with `"Retail Impact — What this means for you"` commentary scoped strictly to `/macro` & `/government`).
5. **War Zone & Border Conflicts (`/warzone`)**
   - Dedicated **Border Conflict Flashpoints** (`India-Pakistan LoC`, `India-China LAC`, `India-Myanmar`, `Israel-Lebanon Blue Line`, `Afghanistan-Pakistan Durand Line`), active global wars, UNHCR/OCHA displacement metrics, and non-overlapping `India` / `Border Conflicts` / `Global Wars & Sanctions` streams.
6. **Elections, World Leaders, AI & ML, & Research Reports (`/elections`, `/world-leaders`, `/ai`, `/research`)**
   - Dedicated vertical streams with strict deduplication and newest-first chronological ordering.
7. **Dual-Theme Design System (`styles/globals.css`)**
   - **Dark Mode:** 3-color high-contrast Carbon (`#050505` / `#121212`), Pure White (`#FFFFFF`), and Electric Volt-Lime (`#C6F806`).
   - **Light Mode:** Clean cool-grey dashboard canvas (`#F4F6F9`), crisp white cards (`#FFFFFF`), and Royal Blue (`#2B7FFF`) accents.

## Development Changelog

- **v3.9 (`backup-v39-final` — Current):** Grouped **IPO**, **Dividends**, **Stock Split**, and **Bonus Issue** under the unified **Stock Market** hub (`/stock-market` + `/ipo`) with verified KFinTech/MUFG/Bigshare allotment links; added **Border Conflict Flashpoints** & strict non-overlapping `India` / `Border Conflicts` / `Global Wars` streams to `/warzone`; added dedicated cached streams and newest-first sorting across `/government`, `/world-leaders`, `/ai`, and `/research`; scoped `"Retail Impact"` commentary strictly to `/macro` & `/government`; updated `README.md`.
- **v3.8 (`backup-v38-theme-final`):** Applied 3-color Carbon + Volt-Lime dark theme and Zeiss-inspired cool-grey light theme.
- **v3.7 (`backup-v37-ipo-antiblock-final`):** Added sitewide `lib/safeFetch.js` anti-block shield, fixed `/api/market` & `/api/fiidii` endpoints, upgraded `/ipo`, and sanitized UTF-8 icons sitewide.
- **v3.5 (`backup-v35-govt-final`):** Live World Bank macro integration, FII/DII institutional tracker, and Govt & Policy streams.
- **v2.0 (`backup-v2-original`):** Initial zero-cost Next.js + Tailwind financial news aggregator baseline.

## Disclaimer

Not SEBI registered. Provided strictly for informational and educational purposes only.