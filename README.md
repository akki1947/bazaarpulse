# BazaarPulse v3.22 -- Developer & Maintainer Handbook

Zero-cost live financial, macro, policy, and geopolitical intelligence terminal built for Indian retail investors and traders.

---

## 1. Core Architecture & Stack
- **Framework:** Next.js 16 (Pages Router, Turbopack), React (`React.createElement` architecture), SWR client caching.
- **Data Sources:** 100% zero-cost public RSS feeds, Google News topic/query feeds, Yahoo Finance chart endpoints (`query1`/`query2` dual-host fallback), Frankfurter FX, Gold-API, Kraken crypto, and official statutory portals (NSE, BSE, SEBI, RBI, MoSPI, ECI, MEA, PMO, IndiaAI).
- **PWA & Offline Resilience (`public/sw.js`, `public/manifest.json`, `Layout.jsx`):**
  - Standalone home-screen installable PWA with vector app icon (`public/icon.svg`).
  - Service Worker pre-caches core App Shell routes and Next.js static assets for instant startup, with Network-First + Offline Cache fallback for `/api/*` endpoints and post-mount `localStorage` SWR persistence.

---

## 2. Completed Milestones (Phases 1 - 14)
- **Top Chrome, Footer Telemetry & Market Ticker (`Topbar.jsx`, `TickerStrip.jsx`, `NavBar.jsx`, `Layout.jsx`, `IndiaPopWidget.jsx`):**
  - Streamlined Topbar with `Cmd+K` / `Ctrl+K` command search, instant dropdown feedback, `Enter` archive filtering, full-width mobile search dropdown, IST live clock, and `NSE/BSE OPEN/CLOSED` pill.
  - Static per-ticker light-shaded quote cards (`NIFTY 50`, `SENSEX`, `Dow Jones`, `S&P 500`, `NASDAQ`, sector indices, FX, metals, crypto) with tiny SVG directional arrows and pause/resume toggle.
  - Navigation ordered cleanly as `News`, `Macro`, `Startups`, `Stock Market`, `Elections`, `Govt & Policy`, `World Leaders`, `War Zone`, `AI & ML`, `Reports`, `Utilities`, `Knowledge`.
  - Live India & World population telemetry pill placed in the site footer alongside the visitor counter.
- **Stock Market Hub (`/stock-market`):**
  - Unified NSE/BSE IPOs, Corporate Catalysts (`CatalystDrawer`), Stock Calls, Corporate Actions, Superstar Investors, Trading Calendar, and `localStorage`-backed Watchlist.
- **Macro Economy (`/macro`):**
  - Live `USD/INR`, `India VIX`, and NSE FII/DII official link strip, noise-filtered macro stream, India Policy Benchmarks, and RBI MPC calendar.
- **Startups (`/micro`), Elections (`/elections`), Govt & Policy (`/government`), World Leaders (`/world-leaders`), & AI & ML (`/ai`):**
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