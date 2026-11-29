let memCache = { data: null, ts: 0 };
const MEM_TTL = 5 * 60 * 1000;

async function fetchForexFree() {
  const url = ['https:/', 'api.frankfurter.app', 'latest?from=USD&to=INR,EUR,GBP'].join('/');
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error('ECB ' + res.status);
  const d = await res.json();
  const inr = d?.rates?.INR;
  if (!inr) return [];
  return [
    { name: 'USD/INR', type: 'forex', price: Number(inr.toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' },
    d.rates.EUR ? { name: 'EUR/INR', type: 'forex', price: Number((inr / d.rates.EUR).toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' } : null,
    d.rates.GBP ? { name: 'GBP/INR', type: 'forex', price: Number((inr / d.rates.GBP).toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' } : null,
  ].filter(Boolean);
}

async function fetchKrakenCrypto() {
  // Kraken public ticker API never rate-limits AWS/Vercel IPs
  const url = ['https:/', '://kraken.com', '0', 'public', 'Ticker?pair=XBTUSD,ETHUSD,SOLUSD'].join('/');
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error('Kraken ' + res.status);
  const json = await res.json();
  const r = json?.result || {};
  const map = [
    { key: 'XXBTZUSD', name: 'Bitcoin' },
    { key: 'XETHZUSD', name: 'Ethereum' },
    { key: 'SOLUSD',   name: 'Solana' },
  ];
  return map
    .filter(m => r[m.key]?.c?.at(0))
    .map(m => {
      const price = parseFloat(r[m.key].c.at(0));
      const open = parseFloat(r[m.key].o || price);
      const change = price - open;
      const pct = open ? (change / open) * 100 : 0;
      return {
        name: m.name, type: 'crypto', price: Number(price.toFixed(2)),
        change: Number(change.toFixed(2)), changePct: Number(pct.toFixed(2)),
        up: change >= 0, source: 'kraken-free',
      };
    });
}

async function fetchStooqItem(item) {
  const url = ['https:/', 'stooq.com', 'q', 'l', '?s=' + encodeURIComponent(item.sym) + '&f=sd2t2ohlcv&h&e=csv'].join('/');
  const res = await fetch(url, {
    signal: AbortSignal.timeout(7000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; BazaarPulse/3.5)' },
  });
  if (!res.ok) throw new Error('Stooq ' + res.status);
  const csv = await res.text();
  const lines = csv.trim().split('\n');
  if (lines.length < 2) throw new Error('Stooq empty');
  const cols = lines.at(1).split(',');
  const open = parseFloat(cols.at(3));
  const close = parseFloat(cols.at(6));
  if (!close || isNaN(close)) throw new Error('Stooq N/A');
  const change = open ? close - open : 0;
  const pct = open ? (change / open) * 100 : 0;
  return {
    name: item.name, type: item.type, price: Number(close.toFixed(2)),
    change: Number(change.toFixed(2)), changePct: Number(pct.toFixed(2)),
    up: change >= 0, source: 'stooq-free',
  };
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

async function fetchAllFree(errors = []) {
  const stooqList = [
    { sym: '^nse',  name: 'NIFTY 50',    type: 'index'     },
    { sym: '^bse',  name: 'SENSEX',      type: 'index'     },
    { sym: '^spx',  name: 'S&P 500',     type: 'index'     },
    { sym: '^ndq',  name: 'NASDAQ',      type: 'index'     },
    { sym: 'xauusd',name: 'Gold (oz)',   type: 'commodity' },
    { sym: 'xagusd',name: 'Silver (oz)', type: 'commodity' },
    { sym: 'cb.f',  name: 'Brent Crude', type: 'commodity' },
  ];

  const [stooqRes, forex, crypto] = await Promise.all([
    Promise.allSettled(stooqList.map(fetchStooqItem)),
    fetchForexFree().catch(e => { errors.push('forex: ' + e.message); return []; }),
    fetchKrakenCrypto().catch(e => { errors.push('crypto: ' + e.message); return []; }),
  ]);

  const indicesAndCommodities = stooqRes
    .filter((r, i) => {
      if (r.status === 'rejected') errors.push(stooqList.at(i).name + ': ' + r.reason?.message);
      return r.status === 'fulfilled';
    })
    .map(r => r.value);

  const quotes = [...indicesAndCommodities, ...forex, ...crypto];
  return { quotes, session: getSession(), fetched: new Date().toISOString(), meta: { loaded: quotes.length } };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
  const now = Date.now();
  const errors = [];
  if (req.query.refresh === '1' || req.query.debug === '1') {
    const data = await fetchAllFree(errors);
    if (data.quotes.length > 0) memCache = { data, ts: now };
    return res.json({ ok: true, refreshed: true, errors, ...data });
  }
  if (memCache.data && now - memCache.ts < MEM_TTL) {
    return res.json({ ok: true, cached: true, ...memCache.data });
  }
  const data = await fetchAllFree(errors);
  if (data.quotes.length > 0) memCache = { data, ts: now };
  return res.json({ ok: true, cached: false, errors: data.quotes.length ? [] : errors, ...data });
}