# BazaarPulse v3.19 -- Developer & Maintainer Handbook

Zero-cost live financial, macro, policy, and geopolitical intelligence terminal built for Indian retail investors and traders.

---

## 1. Core Architecture & Stack
- **Framework:** Next.js 16 (Pages Router, Turbopack), React (`React.createElement` architecture), SWR client caching.
- **Data Sources:** 100% zero-cost public RSS feeds, Google News topic/query feeds, Yahoo Finance chart endpoints (`query1`/`query2`), and official statutory portals (NSE, BSE, SEBI, RBI, MoSPI, ECI, MEA, PMO, IndiaAI).
- **Caching & Performance:** In-memory TTL caches paired with Vercel CDN `Cache-Control: public, s-maxage=..., stale-while-revalidate=...` headers and `lib/safeFetch.js` deadline guards.

---

## 2. Completed Milestones (Phases 1 - 12)
- **Top Chrome & Market Telemetry (`Topbar.jsx`, `TickerStrip.jsx`, `NavBar.jsx`, `IndiaPopWidget.jsx`):**
  - Command search bar (`Cmd+K` / `Ctrl+K`) with inline SVG icons, IST market-hours status pill, gradient-framed live India & World population telemetry, and floating card-style market ticker strip with pause/play control.
- **Stock Market Hub (`/stock-market`):**
  - Unified NSE/BSE IPOs, Corporate Catalysts (`CatalystDrawer`), Stock Calls, Corporate Actions, Superstar Investors, Trading Calendar, and `localStorage`-backed Watchlist.
- **Macro Economy (`/macro`):**
  - Live `USD/INR`, `India VIX`, and NSE FII/DII official link strip, noise-filtered macro stream, India Policy Benchmarks, and RBI MPC calendar.
- **Startups & Venture Capital (`/micro`):**
  - Indian startup funding, Seed/Series deals, Unicorns/M&A, Hub & VC Velocity leaderboard, and official DPIIT/SIDBI portals.
- **Elections (`/elections`):**
  - Mutually exclusive pillars (`All Elections`, `State & Bypolls`, `Parliament & ECI`, `Global Elections`), pillar-specific sub-chips, India Parliament strength, and official ECI portals.
- **World Leaders (`/world-leaders`):**
  - Mutually exclusive domain pillars (`All Statements`, `India & Asia`, `Central Banks & Fin`, `US & Global Leaders`), orthogonal format chips, and Active Voice Velocity sidebar.
- **AI & ML (`/ai`):**
  - Mutually exclusive pillars (`Frontier LLMs`, `Chips & Compute`, `IndiaAI & Sovereign`, `Indian IT & Cloud`, `AI Policy & Safety`), layer chips, AI & Chip Velocity leaderboard, and Sovereign AI portals.
- **Reports & Editorials (`/research`):**
  - Mutually exclusive pillars (`Editorials & Commentary`, `Critical World Reports`, `India Official Reports`, `Household & Citizen Impact`), featuring a dedicated 13-report **India Official Reports** directory (Quarterly/Periodic & Annual/Biennial reports from RBI, MoSPI/NSO, Ministry of Finance, NITI Aayog, FSI, and NCRB).

---

## 3. Coding & Design Protocols
1. **Zero Paid APIs & Zero Database Dependencies:** All endpoints operate statelessly with CDN caching and static JSON datasets (`data/`).
2. **No Duplicate Navigation:** Top pillar cards, contextual sub-chips, and right-rail widgets must serve distinct, non-overlapping roles.
3. **Full `https://` Portal Links & Neutral Attribution:** Official portals must use explicit `https://` URLs; civic and market data must remain strictly informational (`Not SEBI registered`).

---

## 4. Local Development
```bash
npm install
npm run dev
npm run build
```