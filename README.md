# BazaarPulse v3.9 — Developer & Maintainer Handbook

Zero-cost live financial, macro, policy, and geopolitical intelligence terminal built for Indian retail investors.

## 1. Project Vision & Core Principles
- **Zero Paid APIs:** Runs 100% on free public RSS feeds, ECB Frankfurter, CoinGecko/Kraken, World Bank Open Data, and Yahoo Finance (`query1`/`query2`) with CDN edge caching (`s-maxage=1800` to `2700`).
- **Retail-First Signal Over Noise:** Strips entertainment, sports, and clickbait; applies compound financial sentiment scoring (`BULLISH`, `BEARISH`, `NEUTRAL`) and surfaces `"Retail Impact — What this means for you"` commentary strictly on `/macro` and `/government`.
- **Date-Sorted Feeds Over Fragile Tables:** Dynamic news categories (`Stock Market`, `Micro`, `Reports & Editorials`, `World Leaders`, `AI & ML`) render strictly filtered, deduplicated, newest-first (`pub` descending) `ArticleCard` streams instead of regex-parsed tables.
- **India-Centric Lens:** Dedicated tracking for NSE/BSE equities, SEBI/RBI/Union Budget policy, India-only Startups & VC funding, and Indian border/maritime chokepoint security.

## 2. Repository Architecture & Data Flows
bazaarpulse/
├── components/ (layout & ui components)
├── data/ (categories.json, rssSources.json)
├── lib/ (safeFetch.js anti-block shield, scorer.js sentiment/tickers)
├── pages/ (api streams, home, macro, micro, stock-market, government, and specialty routes)
└── styles/ (globals.css 3-color Carbon/Volt-Lime dark & Zeiss cool-grey light theme)

Data Pipeline Flow

1. Ingestion: Fetches RSS feeds with concurrency pacing, a 7.2s deadline guard, rotating User-Agents, and a 15-min host cooldown circuit breaker (lib/safeFetch.js + pages/api/feed.js).
2. Scoring & Classification: Cleans titles, filters noise, and assigns categories, severity levels, tickers, and compound sentiment via lib/scorer.js.
3. Client Deduplication & Trending: Merges and deduplicates feeds by title key, extracting top surging stories into <TrendingBoard /> via components/ui/TrendingBoard.jsx.

3. Strict Engineering Protocols & Coding Rules

1. UTF-8 Without BOM & Pure ASCII Escapes: Write files using New-Object System.Text.UTF8Encoding($false) and use \uXXXX Unicode escapes instead of raw symbols.
2. JSX Safety in PowerShell: Prefer React.createElement or careful tag escaping in generated components.
3. 12-Tab Navbar Ceiling: Limit components/layout/NavBar.jsx to 12 primary tabs by nesting sub-domains rather than adding more tabs.
4. Direct https:// Portal URLs: Use complete static 'https://...' strings in portal arrays.
5. Local Verification Before Commit: Run npm run build locally and inspect the browser before committing and syncing repositories.
## 4. Completed Milestones (Phases 1–8)
Summary of completed architecture and modules from Phases 1 through 8. For full milestone details, refer to the documentation blocks.

## 5. Pending Roadmap & Fine-Tuning Backlog
Upcoming work including fine-tuning, Phase 9 (Personal Watchlist), Phase 10 (Economic Calendar), and Phase 11 (PWA Offline Cache).

## 6. Quick-Start Local Setup
1. Install dependencies: `npm install`
2. Configure optional `.env.local`
3. Run dev server: `npm run dev`
4. Verify production build: `npm run build`

## Disclaimer
Not SEBI registered. Informational and educational purposes only.