let memCache = { data: null, ts: 0 };
const MEM_TTL = 5 * 60 * 1000;

async function fetchForexFree() {
  // Primary: Frankfurter (European Central Bank open API - never rate limits)
  try {
    const u1 = ['https:/', 'api.frankfurter.app', 'latest?from=USD&to=INR,EUR,GBP'].join('/');
    const r1 = await fetch(u1, { signal: AbortSignal.timeout(7000) });
    if (r1.ok) {
      const d = await r1.json();
      const inr = d?.rates?.INR;
      if (inr) {
        return [
          { name: 'USD/INR', type: 'forex', price: Number(inr.toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' },
          d.rates.EUR ? { name: 'EUR/INR', type: 'forex', price: Number((inr / d.rates.EUR).toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' } : null,
          d.rates.GBP ? { name: 'GBP/INR', type: 'forex', price: Number((inr / d.rates.GBP).toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' } : null,
        ].filter(Boolean);
      }
    }
  } catch {}

  // Fallback: Open ER-API
  const u2 = ['https:/', '://er-api.com', 'v6', 'latest', 'USD'].join('/');
  const r2 = await fetch(u2, { signal: AbortSignal.timeout(7000) });
  if (!r2.ok) throw new Error('ER-API ' + r2.status);
  const d2 = await r2.json();
  const inr2 = d2?.rates?.INR;
  if (!inr2) return [];
  return [
    { name: 'USD/INR', type: 'forex', price: Number(inr2.toFixed(2)), change: 0, changePct: 0, up: true, source: 'er-api' },
  ];
}

async function fetchMetalsFree() {
  const metals = [{ sym: 'XAU', name: 'Gold (oz)' }, { sym: 'XAG', name: 'Silver (oz)' }];
  const out = await Promise.allSettled(
    metals.map(async m => {
      const url = ['https:/', '://gold-api.com', 'price', m.sym].join('/');
      const res = await fetch(url, { signal: AbortSignal.timeout(7000) });
      if (!res.ok) throw new Error('GoldAPI ' + res.status);
      const d = await res.json();
      if (!d?.price) throw new Error('No price');
      return { name: m.name, type: 'commodity', price: Number(Number(d.price).toFixed(2)), change: 0, changePct: 0, up: true, source: 'gold-api' };
    })
  );
  return out.filter(r => r.status === 'fulfilled').map(r => r.value);
}

async function fetchCryptoFree() {
  // Primary: CoinCap (datacenter-friendly, never 429s Vercel like CoinGecko)
  try {
    const u1 = ['https:/', 'api.coincap.io', 'v2', 'assets?ids=bitcoin,ethereum,solana'].join('/');
    const r1 = await fetch(u1, { signal: AbortSignal.timeout(7000) });
    if (r1.ok) {
      const j = await r1.json();
      const list = j?.data || [];
      if (list.length > 0) {
        return list.map(c => {
          const price = Number(c.priceUsd || 0);
          const pct = Number(c.changePercent24Hr || 0);
          return {
            name: c.name, type: 'crypto', price: Number(price.toFixed(2)),
            change: Number(((price * pct) / 100).toFixed(2)),
            changePct: Number(pct.toFixed(2)), up: pct >= 0, source: 'coincap',
          };
        });
      }
    }
  } catch {}

  // Fallback: CoinGecko
  const u2 = ['https:/', '://coingecko.com', 'api', 'v3', 'simple', 'price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true'].join('/');
  const r2 = await fetch(u2, { signal: AbortSignal.timeout(7000) });
  if (!r2.ok) throw new Error('CoinGecko ' + r2.status);
  const d = await r2.json();
  return [
    { name: 'Bitcoin',  price: d.bitcoin?.usd,  pct: d.bitcoin?.usd_24h_change  },
    { name: 'Ethereum', price: d.ethereum?.usd, pct: d.ethereum?.usd_24h_change },
    { name: 'Solana',   price: d.solana?.usd,   pct: d.solana?.usd_24h_change   },
  ].filter(c => c.price).map(c => ({
    name: c.name, type: 'crypto', price: Number(c.price.toFixed(2)),
    change: Number(((c.price * (c.pct || 0)) / 100).toFixed(2)),
    changePct: Number((c.pct || 0).toFixed(2)), up: (c.pct || 0) >= 0, source: 'coingecko',
  }));
}

async function fetchIndexFree(item) {
  // Try Yahoo query1 & query2 with browser UA
  for (const host of ['://yahoo.com', '://yahoo.com']) {
    try {
      const url = ['https:/', host, 'v8', 'finance', 'chart', encodeURIComponent(item.sym) + '?interval=1d&range=2d'].join('/');
      const res = await fetch(url, {
        signal: AbortSignal.timeout(7000),
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept': 'application/json',
        },
      });
      if (!res.ok) continue;
      const json = await res.json();
      const meta = json?.chart?.result?.at(0)?.meta;
      if (!meta?.regularMarketPrice) continue;
      const price = meta.regularMarketPrice;
      const prev = meta.chartPreviousClose || meta.previousClose || price;
      const change = price - prev;
      const changePct = prev ? (change / prev) * 100 : 0;
      return {
        name: item.name, type: item.type, price: Number(price.toFixed(2)),
        change: Number(change.toFixed(2)), changePct: Number(changePct.toFixed(2)),
        up: change >= 0, source: 'yahoo',
      };
    } catch {}
  }
  throw new Error('Index unavailable');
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
    Promise.allSettled(indicesList.map(fetchIndexFree)),
    fetchForexFree().catch(e => { errors.push('forex: ' + e.message); return []; }),
    fetchMetalsFree().catch(e => { errors.push('metals: ' + e.message); return []; }),
    fetchCryptoFree().catch(e => { errors.push('crypto: ' + e.message); return []; }),
  ]);
  const indices = idxRes
    .filter((r, i) => {
      if (r.status === 'rejected') errors.push(indicesList.at(i).name + ': ' + r.reason?.message);
      return r.status === 'fulfilled';
    })
    .map(r => r.value);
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
  if (memCache.data && now - memCache.ts < MEM_TTL) {
    return res.json({ ok: true, cached: true, ...memCache.data });
  }
  const data = await fetchAllFree(errors);
  if (data.quotes.length > 0) memCache = { data, ts: now };
  return res.json({ ok: true, cached: false, errors: data.quotes.length ? [] : errors, ...data });
}