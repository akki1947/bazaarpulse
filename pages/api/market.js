import { get } from '@vercel/edge-config';

// 100% FREE, KEYLESS public Yahoo Finance symbols (Indian Indices + Global + Forex + Commodities)
const YAHOO_SYMBOLS = [
  { symbol: '^NSEI',    name: 'NIFTY 50',    type: 'index'     },
  { symbol: '^BSESN',   name: 'SENSEX',      type: 'index'     },
  { symbol: '^NSEBANK', name: 'NIFTY Bank',  type: 'index'     },
  { symbol: 'INR=X',    name: 'USD/INR',     type: 'forex'     },
  { symbol: 'EURINR=X', name: 'EUR/INR',     type: 'forex'     },
  { symbol: 'GC=F',     name: 'Gold',        type: 'commodity' },
  { symbol: 'BZ=F',     name: 'Brent Crude', type: 'commodity' },
  { symbol: '^GSPC',    name: 'S&P 500',     type: 'index'     },
  { symbol: '^IXIC',    name: 'NASDAQ',      type: 'index'     },
];

let memCache = { data: null, ts: 0 };
const MEM_TTL = 5 * 60 * 1000; // 5 minutes

async function fetchYahooQuote(item) {
  const url = `https://yahoo.com{encodeURIComponent(item.symbol)}?interval=1d&range=2d`;
  const res = await fetch(url, {
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64)' },
  });
  if (!res.ok) throw new Error(`Yahoo ${res.status} ${item.symbol}`);
  const json = await res.json();
  const meta = json?.chart?.result?.[0]?.meta;
  if (!meta?.regularMarketPrice) throw new Error(`No price ${item.symbol}`);

  const price = meta.regularMarketPrice;
  const prevClose = meta.chartPreviousClose || meta.previousClose || price;
  const change = price - prevClose;
  const changePct = prevClose ? (change / prevClose) * 100 : 0;

  return {
    name: item.name,
    type: item.type,
    price: Number(price.toFixed(item.type === 'forex' ? 4 : 2)),
    change: Number(change.toFixed(2)),
    changePct: Number(changePct.toFixed(2)),
    up: change >= 0,
    source: 'yahoo-free',
  };
}

async function fetchCrypto() {
  const url = 'https://coingecko.com';
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error('CoinGecko HTTP ' + res.status);
  const d = await res.json();
  return [
    { name: 'Bitcoin',  price: d.bitcoin?.usd,  changePct: d.bitcoin?.usd_24h_change  },
    { name: 'Ethereum', price: d.ethereum?.usd, changePct: d.ethereum?.usd_24h_change },
    { name: 'Solana',   price: d.solana?.usd,   changePct: d.solana?.usd_24h_change   },
  ]
    .filter(c => c.price)
    .map(c => ({
      name: c.name,
      type: 'crypto',
      price: c.price,
      change: Number(((c.price * (c.changePct || 0)) / 100).toFixed(2)),
      changePct: Number((c.changePct || 0).toFixed(2)),
      up: (c.changePct || 0) >= 0,
      source: 'coingecko-free',
    }));
}

function getSession() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const wd = now.getDay();
  if (wd === 0 || wd === 6) return 'weekend';
  const m = now.getHours() * 60 + now.getMinutes();
  if (m >= 540 && m < 555) return 'pre-open';
  if (m >= 555 && m < 780) return 'morning';
  if (m >= 780 && m < 930) return 'afternoon';
  return 'closed';
}

async function fetchAllFree() {
  const [yahooRes, cryptoData] = await Promise.all([
    Promise.allSettled(YAHOO_SYMBOLS.map(fetchYahooQuote)),
    fetchCrypto().catch(() => []),
  ]);

  const quotes = yahooRes
    .filter(r => r.status === 'fulfilled')
    .map(r => r.value);

  const all = [...quotes, ...cryptoData];
  return {
    quotes: all,
    session: getSession(),
    fetched: new Date().toISOString(),
    meta: { total: YAHOO_SYMBOLS.length + 3, loaded: all.length },
  };
}

async function writeEdge(data) {
  const id = process.env.EDGE_CONFIG_ID;
  const token = process.env.VERCEL_API_TOKEN;
  if (!id || !token) return;
  await fetch(`https://vercel.com{id}/items`, {
    method: 'PATCH',
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ items: [{ operation: 'upsert', key: 'market', value: data }] }),
  });
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');

  const now = Date.now();

  if (req.query.refresh === '1') {
    try {
      const data = await fetchAllFree();
      memCache = { data, ts: now };
      try { await writeEdge(data); } catch {}
      return res.json({ ok: true, refreshed: true, ...data });
    } catch (e) {
      return res.status(500).json({ ok: false, error: e.message });
    }
  }

  // 1. Check in-memory cache first (zero external calls)
  if (memCache.data && now - memCache.ts < MEM_TTL) {
    return res.json({ ok: true, cached: true, ...memCache.data });
  }

  // 2. Check Vercel Edge Config if configured
  try {
    const cached = await get('market');
    if (cached?.quotes?.length) {
      const age = Math.round((now - new Date(cached.fetched).getTime()) / 1000);
      if (age < 600) {
        memCache = { data: cached, ts: now };
        return res.json({ ok: true, cached: true, age, ...cached });
      }
    }
  } catch {}

  // 3. Fetch fresh free quotes
  try {
    const data = await fetchAllFree();
    if (data.quotes.length > 0) {
      memCache = { data, ts: now };
      try { await writeEdge(data); } catch {}
    }
    return res.json({ ok: true, cached: false, age: 0, ...data });
  } catch (e) {
    if (memCache.data) return res.json({ ok: true, stale: true, ...memCache.data });
    return res.status(500).json({ ok: false, error: e.message, quotes: [] });
  }
}
