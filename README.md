# BazaarPulse v3.21 -- Developer & Maintainer Handbook

Zero-cost live financial, macro, policy, and geopolitical intelligence terminal built for Indian retail investors and traders.

---

## 1. Core Architecture & Stack
- **Framework:** Next.js 16 (Pages Router, Turbopack), React (`React.createElement` architecture), SWR client caching.
- **Data Sources:** 100% zero-cost public RSS feeds, Google News topic/query feeds, Yahoo Finance chart endpoints (`query1`/`query2`), and official statutory portals (NSE, BSE, SEBI, RBI, MoSPI, ECI, MEA, PMO, IndiaAI).
- **PWA & Offline Resilience (`public/sw.js`, `public/manifest.json`, `Layout.jsx`):**
  - Standalone home-screen installable PWA with vector app icon (`public/icon.svg`).
  - Service Worker pre-caches core App Shell routes and Next.js static assets for instant startup, with Network-First + Offline Cache fallback for `/api/*` endpoints and `localStorage` SWR persistence.

---

## 2. Completed Milestones (Phases 1 - 13)
- **Top Chrome & Mobile Responsive Layout (`Topbar.jsx`, `TickerStrip.jsx`, `NavBar.jsx`, `IndiaPopWidget.jsx`, `styles/globals.css`):**
  - Command search bar (`Cmd+K` / `Ctrl+K`) with instant dropdown feedback, `Enter` archive search, full-width mobile search dropdown, and clean mobile topbar (hiding desktop population telemetry on viewports `<= 960px`).
  - Card-style market ticker strip with color-coded left status spines and pause/resume control.
- **Stock Market Hub (`/stock-market`):**
  - Unified NSE/BSE IPOs, Corporate Catalysts (`CatalystDrawer`), Stock Calls, Corporate Actions, Superstar Investors, Trading Calendar, and `localStorage`-backed Watchlist.
- **Macro Economy (`/macro`):**
  - Live `USD/INR`, `India VIX`, and NSE FII/DII official link strip, noise-filtered macro stream, India Policy Benchmarks, and RBI MPC calendar.
- **Startups & Venture Capital (`/micro`):**
  - Indian startup funding, Seed/Series deals, Unicorns/M&A, Hub & VC Velocity leaderboard, and official DPIIT/SIDBI portals.
- **Elections (`/elections`), World Leaders (`/world-leaders`), Govt & Policy (`/government`), & AI & ML (`/ai`):**
  - Mutually exclusive top pillar cards, orthogonal sub-filter chips, and non-duplicative right-rail widgets.
- **Reports & Editorials (`/research`):**
  - Mutually exclusive pillars (`Editorials & Commentary`, `Critical World Reports`, `India Official Reports`, `Household & Citizen Impact`) featuring a dedicated 13-report **India Official Reports** directory.

---

## 3. Coding & Design Protocols
1. **Zero Paid APIs & Zero Database Dependencies:** All endpoints operate statelessly with CDN caching and static JSON datasets (`data/`).
2. **No Duplicate Navigation:** Top pillar cards, contextual sub-chips, and right-rail widgets serve distinct, non-overlapping roles.
3. **Full `https://` Portal Links & Neutral Attribution:** Official portals use explicit `https://` URLs; civic and market data remain strictly informational (`Not SEBI registered`).

---

## 4. Local Development
```bash
npm install
npm run dev
npm run build
```