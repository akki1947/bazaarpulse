# BazaarPulse v3.27 -- Developer & Maintainer Handbook

Zero-cost live financial, macro, policy, and geopolitical intelligence terminal built for Indian retail investors and traders.

---

## 1. Core Architecture & Stack
- **Framework:** Next.js 16 (Pages Router, Turbopack), React (`React.createElement` architecture), SWR client caching, and Incremental Static Regeneration (`ISR`).
- **Data Sources:** 100% zero-cost public RSS feeds, Google News topic/query feeds, Yahoo Finance chart endpoints (`query1`/`query2` dual-host fallback), Frankfurter FX, Gold-API, Kraken crypto, UNHCR / UN OCHA ReliefWeb, and official statutory portals (NSE, BSE, SEBI, RBI, MoSPI, ECI, MEA, PMO, IndiaAI).
- **ISR & PWA Offline Resilience (`pages/index.js`, `public/sw.js`, `public/manifest.json`, `Layout.jsx`):**
  - Homepage pre-renders live headlines on frame 1 via `getStaticProps` (`revalidate: 180`) with zero cold-start loading flash.
  - Standalone home-screen installable PWA with vector app icon (`public/icon.svg`), App Shell Service Worker pre-caching, Network-First + Offline Cache fallback for `/api/*` endpoints, and post-mount `localStorage` SWR persistence.

---

## 2. Completed Milestones (Phases 1 - 15)
- **Top Chrome, Footer Telemetry & Market Ticker (`Topbar.jsx`, `TickerStrip.jsx`, `NavBar.jsx`, `Layout.jsx`, `IndiaPopWidget.jsx`):**
  - Streamlined Topbar with `Cmd+K` / `Ctrl+K` command search, instant dropdown feedback, `Enter` archive filtering, full-width mobile search dropdown, IST live clock, and `NSE/BSE OPEN/CLOSED` pill.
  - Static per-ticker light-shaded quote cards (`NIFTY 50`, `SENSEX`, `Dow Jones`, `S&P 500`, `NASDAQ`, sector indices, FX, metals, crypto) with tiny SVG directional arrows and pause/resume control.
  - Navigation ordered as `News`, `Macro`, `Startups`, `Stock Market`, `Elections`, `Govt & Policy`, `World Leaders`, `War Zone`, `AI & ML`, `Reports`, `Utilities`, `Knowledge`.
  - Live India & World population telemetry pill placed in the site footer alongside the visitor counter.
- **News Briefing (`/`) & Stock Market Hub (`/stock-market`):**
  - ISR-backed executive briefing with 60-Second Top 5 Digest and `localStorage` Reading List; unified NSE/BSE IPOs, Corporate Catalysts (`CatalystDrawer`), Stock Calls, Corporate Actions, Superstar Investors, Trading Calendar, and Watchlist.
- **Macro Economy (`/macro`):**
  - Live `USD/INR`, `India VIX`, and NSE FII/DII official link strip, noise-filtered macro stream, India Policy Benchmarks, and RBI MPC calendar.
- **Zero-Duplication Domain Hubs (`/micro`, `/elections`, `/government`, `/world-leaders`, `/warzone`, `/ai`):**
  - Mutually exclusive top pillar cards, orthogonal sub-filter chips, and non-duplicative right-rail widgets across Startups, Elections, Govt & Policy, World Leaders, War Zone, and AI & ML.
- **Reports & Editorials (`/research`), Utilities (`/utilities`), & Knowledge Base (`/knowledge`):**
  - Dedicated 13-report **India Official Reports** directory (`RBI`, `MoSPI/NSO`, `Ministry of Finance`, `NITI Aayog`, `FSI`, `NCRB`), 9 FY 2026-27 financial calculators with direct `?tool=` deep-linking from Investor Academy modules, and searchable 35+ term glossary.

---

- **Privacy-Safe Visitor Telemetry & Email Digest (/api/visitors, /api/visitor-digest, vercel.json):**
  - Tracks daily, 7-day rolling, and monthly unique visitors (salted SHA-256 hash, zero raw IP storage), pageviews, countries, cities, and browsers via Upstash Redis, with automated daily/weekly/monthly HTML reports via Resend.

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