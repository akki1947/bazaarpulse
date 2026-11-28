let memCache = { data: null, ts: 0 };
const MEM_TTL = 5 * 60 * 1000;

async function fetchForexFree() {
  const res = await fetch('https://er-api.com', { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error('ER-API ' + res.status);
  const d = await res.json();
  const r = d?.rates || {};
  if (!r.INR) return [];
  const usdInr = r.INR;
  const eurInr = r.EUR ? usdInr / r.EUR : null;
  const gbpInr = r.GBP ? usdInr / r.GBP : null;

  return [
    { name: 'USD/INR', type: 'forex', price: Number(usdInr.toFixed(2)), change: 0, changePct: 0, up: true, source: 'er-api-free' },
    eurInr ? { name: 'EUR/INR', type: 'forex', price: Number(eurInr.toFixed(2)), change: 0, changePct: 0, up: true, source: 'er-api-free' } : null,
    gbpInr ? { name: 'GBP/INR', type: 'forex', price: Number(gbpInr.toFixed(2)), change: 0, changePct: 0, up: true, source: 'er-api-free' } : null,
  ].filter(Boolean);
}

async function fetchMetalsFree() {
  const metals = [
    { sym: 'XAU', name: 'Gold (oz)' },
    { sym: 'XAG', name: 'Silver (oz)' },
  ];
  const out = await Promise.allSettled(
    metals.map(async m => {
      const res = await fetch(`https://gold-api.com{m.sym}`, { signal: AbortSignal.timeout(6000) });
      if (!res.ok) throw new Error('GoldAPI ' + res.status);
      const d = await res.json();
      if (!d?.price) throw new Error('No metal price');
      return {
        name: m.name,
        type: 'commodity',
        price: Number(Number(d.price).toFixed(2)),
        change: 0,
        changePct: 0,
        up: true,
        source: 'gold-api-free',
      };
    })
  );
  return out.filter(r => r.status === 'fulfilled').map(r => r.value);
}

async function fetchCryptoFree() {
  const res = await fetch('https://coincap.io', {
    signal: AbortSignal.timeout(7000),
  });
  if (!res.ok) throw new Error('CoinCap ' + res.status);
  const json = await res.json();
  const list = json?.data || [];
  return list.map(c => {
    const price = Number(c.priceUsd || 0);
    const pct = Number(c.changePercent24Hr || 0);
    return {
      name: c.name,
      type: 'crypto',
      price: Number(price.toFixed(2)),
      change: Number(((price * pct) / 100).toFixed(2)),
      changePct: Number(pct.toFixed(2)),
      up: pct >= 0,
      source: 'coincap-free',
    };
  });
}

async function fetchStooqQuote({ sym, name, type }) {
  const url = `https://stooq.com{encodeURIComponent(sym)}&f=sd2t2ohlcv&h&e=csv`;
  const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error('Stooq ' + res.status);
  const txt = await res.text();
  const lines = txt.trim().split('\n');
  if (lines.length < 2) throw new Error('Stooq empty');
  const cols = lines[1].split(',');
  const open = parseFloat(cols[3]);
  const close = parseFloat(cols[6]);
  if (!close || isNaN(close)) throw new Error('Stooq N/A');
  const change = open ? close - open : 0;
  const changePct = open ? (change / open) * 100 : 0;
  return {
    name,
    type,
    price: Number(close.toFixed(2)),
    change: Number(change.toFixed(2)),
    changePct: Number(changePct.toFixed(2)),
    up: change >= 0,
    source: 'stooq-free',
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
  const stooqItems = [
    { sym: '^nse',  name: 'NIFTY 50',    type: 'index'     },
    { sym: '^bse',  name: 'SENSEX',      type: 'index'     },
    { sym: '^spx',  name: 'S&P 500',     type: 'index'     },
    { sym: '^ndq',  name: 'NASDAQ',      type: 'index'     },
    { sym: 'cb.f',  name: 'Brent Crude', type: 'commodity' },
  ];

  const [stooqRes, forex, metals, crypto] = await Promise.all([
    Promise.allSettled(stooqItems.map(fetchStooqQuote)),
    fetchForexFree().catch(e => { errors.push('forex: ' + e.message); return []; }),
    fetchMetalsFree().catch(e => { errors.push('metals: ' + e.message); return []; }),
    fetchCryptoFree().catch(e => { errors.push('crypto: ' + e.message); return []; }),
  ]);

  const indices = stooqRes
    .filter((r, i) => {
      if (r.status === 'rejected') errors.push(`${stooqItems[i].name}: ${r.reason?.message}`);
      return r.status === 'fulfilled';
    })
    .map(r => r.value);

  const quotes = [...indices, ...forex, ...metals, ...crypto];
  return {
    quotes,
    session: getSession(),
    fetched: new Date().toISOString(),
    meta: { loaded: quotes.length },
  };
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
