# BazaarPulse v3.9 -- Developer & Maintainer Handbook

Zero-cost live financial, macro, policy, and geopolitical intelligence terminal built for Indian retail investors and traders.

## 1. Project Vision & Core Principles
- **Zero Paid APIs:** Runs 100% on free public RSS feeds, ECB Frankfurter, CoinGecko/Kraken, World Bank Open Data, and Yahoo Finance (query1/query2) with CDN edge caching.
- **Retail-First Signal Over Noise:** Strips entertainment, sports, and clickbait; applies compound financial sentiment scoring (BULLISH, BEARISH, NEUTRAL) via lib/scorer.js and surfaces Retail Impact commentary strictly on /macro and /government.
- **Clean Domain Separation (Zero Duplicate Noise):**
  - **News Briefing (/):** Strictly India-focused economy, ministries, corporate deals, banking, tech/AI, and headline-strict SEBI updates, with stock-price/trading noise excluded and world stories isolated inside the Global tab.
  - **Stock Market (/stock-market):** Dedicated streams for Catalysts (Earnings & Margins, Order Wins & Capex, M&A & Block Deals, USFDA, Ratings), Stock Calls, Corp Actions, IPO, Economic & Earnings Calendar, FII/DII & Block Deals, Superstar Investors, and Personal Watchlist.
- **Mobile & Tablet First:** Responsive layout grids, touch-friendly filter pills, horizontal table scrolling, and iOS input auto-zoom prevention across desktop, tablet, and mobile viewports.

## 2. Repository Architecture & Data Flows
- components/layout/ (Layout.js, NavBar.js, TopBar.js)
- components/ui/ (ArticleCard.js, CatalystDrawer.js, CatalystFilterStrip.js, TrendingBoard.jsx)
- data/ (categories.json, nseBseTickers.json, portals.json, rssSources.json, sources.json)
- lib/ (safeFetch.js anti-block shield, scorer.js sentiment/tickers, watchlist.js)
- pages/api/ (feed.js, catalyst.js, catalysts-feed.js, calendar.js, flows.js, market.js, tickers.js)
- pages/ (index.js, stock-market.js, macro.js, micro.js, government.js, aiml.js, elections.js, warzone.js, utilities.js, knowledge.js, research.js)
- styles/ (globals.css dark & light theme + mobile/tablet responsive breakpoints)

### Data Pipeline Flow
1. **Ingestion:** Fetches RSS feeds with concurrency pacing, a 7.2s deadline guard, rotating User-Agents, and a 15-min host cooldown circuit breaker (lib/safeFetch.js + pages/api/feed.js + pages/api/catalysts-feed.js).
2. **Scoring & Classification:** Cleans titles, filters noise, extracts NSE/BSE tickers, and assigns categories, severity levels, and compound sentiment via lib/scorer.js.
3. **Instant Stock Catalyst Lookup (pages/api/catalyst.js + CatalystDrawer.js):** Fetches live LTP, intraday change vs. prior session close, 20-day volume spike ratio, and categorized 30-day company catalyst timelines when any ticker is clicked.

## 3. Strict Engineering Protocols & Coding Rules
1. **UTF-8 Without BOM & Pure ASCII Escapes:** Write files using UTF-8 without BOM and use Unicode escapes instead of raw symbols.
2. **JSX Safety:** Prefer React.createElement or clean JSX escaping in generated components.
3. **12-Tab Navbar Ceiling:** Limit components/layout/NavBar.js to 12 primary tabs by nesting sub-domains.
4. **Direct HTTPS Portal URLs:** Use complete static https:// strings in portal arrays.
5. **Local Verification Before Commit:** Run npm run build locally before committing and syncing repositories.

## 4. Completed Milestones (Phases 1--10)
- **Phases 1--8:** Core newsroom, Macro/Micro hubs, Govt/Budget/Policy stream, AI & ML, Elections, War Zone, Knowledge Base, Utilities calculators, and anti-block RSS/Yahoo Finance ingestion.
- **Phase 9 (Personal Watchlist & Superstar Tracker):** LocalStorage-synced NSE/BSE Watchlist with master ticker autocomplete (/api/tickers) and Superstar Investor bulk/block deal tracking (/api/flows).
- **Phase 10 (Economic Calendar, Catalyst Intelligence & Mobile Revamp):**
  - Live Macro & Corporate Earnings Calendar (/api/calendar).
  - Dedicated /api/catalysts-feed & CatalystFilterStrip with separate Earnings & Margins, Order Wins & Capex, M&A & Block Deals, USFDA, Ratings, and Bullish/Bearish impact filters.
  - Instant ticker Catalyst Brief drawer (/api/catalyst) with live LTP, intraday % move, and 20-day volume spike detection.
  - Decluttered India-first News Briefing (/), 60-Second Executive Digest, Reading List, headline-strict SEBI category, and full mobile/tablet responsive breakpoints.

## 5. Pending Roadmap & Fine-Tuning Backlog
- **Phase 11 (PWA & Offline Cache):** Service worker caching for instant mobile startup and offline reading list access.
- **Phase 12 (Pre-Market Audio & WhatsApp Digest):** Hands-free browser speech synthesis briefing and 1-click formatted share card.

## 6. Quick-Start Local Setup
1. Install dependencies: npm install
2. Configure optional .env.local
3. Run dev server: npm run dev
4. Verify production build: npm run build

## Disclaimer
Not SEBI registered. Informational and educational purposes only.