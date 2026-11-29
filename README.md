# BazaarPulse v3.5

Zero-cost live financial intelligence terminal for Indian retail investors.

## Zero-Cost Live Architecture
- **Live Market Strip (`/api/market`)**: Keyless Yahoo Finance, Open Exchange Rates, Gold-API, and CoinGecko quotes (5-min CDN cache).
- **Live News & AI Engine (`/api/feed`)**: 15 unblocked Indian & global financial RSS feeds with zero-cost NSE stock-ticker extraction (`$RELIANCE`, `$TCS`, `$INFY`, etc.) and Bullish/Bearish sentiment scoring (20-min CDN cache).
- **Live Macro & Policy (`/macro`, `/government`, `/micro`, `/ai`)**: Auto-updating World Bank Open Data indicators + live feed-driven sector and regulatory streams (72-hour structural cache).
- **Live Humanitarian & War Zone Tracker (`/warzone`, `/api/humanitarian`)**: Auto-updating UNHCR displacement figures and UN OCHA ReliefWeb dispatches.
- **Knowledge & Utilities (`/knowledge`, `/utilities`)**: Evergreen investor guides and client-side SIP, FD, Brokerage, EMI, and Lump Sum calculators.

Not SEBI registered. Informational purposes only.