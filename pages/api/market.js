let memCache = { data: null, ts: 0 };
const MEM_TTL = 5 * 60 * 1000;
const u = (h, p) => 'https:/' + '/' + h + p;

async function fetchForexFree() {
  const res = await fetch(u('api.frankfurter.app', '/latest?from=USD&to=INR,EUR,GBP'), { signal: AbortSignal.timeout(7000) });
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

async function fetchMetalsFree() {
  const metals = [{ sym: 'XAU', name: 'Gold (oz)' }, { sym: 'XAG', name: 'Silver (oz)' }];
  const out = await Promise.allSettled(metals.map(async m => {
    const res = await fetch(u('://gold-api.com', '/price/' + m.sym), { signal: AbortSignal.timeout(7000) });
    if (!res.ok) throw new Error('GoldAPI ' + res.status);
    const d = await res.json();
    if (!d?.price) throw new Error('No price');
    return { name: m.name, type: 'commodity', price: Number(Number(d.price).toFixed(2)), change: 0, changePct: 0, up: true, source: 'gold-api' };
  }));
  return out.filter(r => r.status === 'fulfilled').map(r => r.value);
}

async function fetchKrakenCrypto() {
  const res = await fetch(u('api.kraken.com', '/0/public/Ticker?pair=XBTUSD,ETHUSD,SOLUSD'), { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error('Kraken ' + res.status);
  const json = await res.json();
  const r = json?.result || {};
  const map = [{ key: 'XXBTZUSD', name: 'Bitcoin' }, { key: 'XETHZUSD', name: 'Ethereum' }, { key: 'SOLUSD', name: 'Solana' }];
  return map.filter(m => r[m.key]?.c?.at(0)).map(m => {
    const price = parseFloat(r[m.key].c.at(0));
    const open = parseFloat(r[m.key].o || price);
    const change = price - open;
    const pct = open ? (change / open) * 100 : 0;
    return { name: m.name, type: 'crypto', price: Number(price.toFixed(2)), change: Number(change.toFixed(2)), changePct: Number(pct.toFixed(2)), up: change >= 0, source: 'kraken-free' };
  });
}

async function fetchYahooChart(item) {
  const res = await fetch(u('://yahoo.com', '/v8/finance/chart/' + encodeURIComponent(item.sym) + '?interval=1d&range=2d'), {
    signal: AbortSignal.timeout(7000),
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
  });
  if (!res.ok) throw new Error('Yahoo ' + res.status);
  const json = await res.json();
  const meta = json?.chart?.result?.at(0)?.meta;
  if (!meta?.regularMarketPrice) throw new Error('No price');
  const price = meta.regularMarketPrice;
  const prev = meta.chartPreviousClose || meta.previousClose || price;
  const change = price - prev;
  const pct = prev ? (change / prev) * 100 : 0;
  return { name: item.name, type: item.type, price: Number(price.toFixed(2)), change: Number(change.toFixed(2)), changePct: Number(pct.toFixed(2)), up: change >= 0, source: 'yahoo-free' };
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
  const indicesList = [
    { sym: '^NSEI',    name: 'NIFTY 50',    type: 'index'     },
    { sym: '^BSESN',   name: 'SENSEX',      type: 'index'     },
    { sym: '^NSEBANK', name: 'NIFTY Bank',  type: 'index'     },
    { sym: '^GSPC',    name: 'S&P 500',     type: 'index'     },
    { sym: '^IXIC',    name: 'NASDAQ',      type: 'index'     },
    { sym: 'BZ=F',     name: 'Brent Crude', type: 'commodity' },
  ];
  const [idxRes, forex, metals, crypto] = await Promise.all([
    Promise.allSettled(indicesList.map(fetchYahooChart)),
    fetchForexFree().catch(e => { errors.push('forex: ' + e.message); return []; }),
    fetchMetalsFree().catch(e => { errors.push('metals: ' + e.message); return []; }),
    fetchKrakenCrypto().catch(e => { errors.push('crypto: ' + e.message); return []; }),
  ]);
  const indices = idxRes.filter((r, i) => { if (r.status === 'rejected') errors.push(indicesList.at(i).name + ': ' + r.reason?.message); return r.status === 'fulfilled'; }).map(r => r.value);
  const quotes = [...indices, ...forex, ...metals, ...crypto];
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
  if (memCache.data && now - memCache.ts < MEM_TTL) return res.json({ ok: true, cached: true, ...memCache.data });
  const data = await fetchAllFree(errors);
  if (data.quotes.length > 0) memCache = { data, ts: now };
  return res.json({ ok: true, cached: false, errors: data.quotes.length ? [] : errors, ...data });
}