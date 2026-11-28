let memCache = { data: null, ts: 0 };
const MEM_TTL = 5 * 60 * 1000;

async function fetchForexFree() {
  const host = '://er-api.com';
  const path = '/v6/latest/USD';
  const res = await fetch(`https://${host}${path}`, { signal: AbortSignal.timeout(7000) });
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
  const host = '://coingecko.com';
  const path = '/api/v3/simple/price?ids=bitcoin,ethereum,solana&vs_currencies=usd&include_24hr_change=true';
  const res = await fetch(`https://${host}${path}`, { signal: AbortSignal.timeout(7000) });
  if (!res.ok) throw new Error('CoinGecko ' + res.status);
  const d = await res.json();
  return [
    { name: 'Bitcoin',  price: d.bitcoin?.usd,  pct: d.bitcoin?.usd_24h_change  },
    { name: 'Ethereum', price: d.ethereum?.usd, pct: d.ethereum?.usd_24h_change },
    { name: 'Solana',   price: d.solana?.usd,   pct: d.solana?.usd_24h_change   },
  ]
    .filter(c => c.price)
    .map(c => ({
      name: c.name,
      type: 'crypto',
      price: Number(c.price.toFixed(2)),
      change: Number(((c.price * (c.pct || 0)) / 100).toFixed(2)),
      changePct: Number((c.pct || 0).toFixed(2)),
      up: (c.pct || 0) >= 0,
      source: 'coingecko-free',
    }));
}

async function fetchYahooFree(item) {
  const host = '://yahoo.com';
  const path = `/v8/finance/chart/${encodeURIComponent(item.sym)}?interval=1d&range=2d`;
  const res = await fetch(`https://${host}${path}`, {
    signal: AbortSignal.timeout(7000),
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36' },
  });
  if (!res.ok) throw new Error('Yahoo ' + res.status);
  const json = await res.json();
  const meta = json?.chart?.result?.[0]?.meta;
  if (!meta?.regularMarketPrice) throw new Error('No Yahoo price');
  const price = meta.regularMarketPrice;
  const prev = meta.chartPreviousClose || meta.previousClose || price;
  const change = price - prev;
  const changePct = prev ? (change / prev) * 100 : 0;
  return {
    name: item.name,
    type: item.type,
    price: Number(price.toFixed(2)),
    change: Number(change.toFixed(2)),
    changePct: Number(changePct.toFixed(2)),
    up: change >= 0,
    source: 'yahoo-free',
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
  const indicesList = [
    { sym: '^NSEI',    name: 'NIFTY 50',    type: 'index'     },
    { sym: '^BSESN',   name: 'SENSEX',      type: 'index'     },
    { sym: '^NSEBANK', name: 'NIFTY Bank',  type: 'index'     },
    { sym: '^GSPC',    name: 'S&P 500',     type: 'index'     },
    { sym: '^IXIC',    name: 'NASDAQ',      type: 'index'     },
    { sym: 'BZ=F',     name: 'Brent Crude', type: 'commodity' },
  ];

  const [idxRes, forex, metals, crypto] = await Promise.all([
    Promise.allSettled(indicesList.map(fetchYahooFree)),
    fetchForexFree().catch(e => { errors.push('forex: ' + e.message); return []; }),
    fetchMetalsFree().catch(e => { errors.push('metals: ' + e.message); return []; }),
    fetchCryptoFree().catch(e => { errors.push('crypto: ' + e.message); return []; }),
  ]);

  const indices = idxRes
    .filter((r, i) => {
      if (r.status === 'rejected') errors.push(`${indicesList[i].name}: ${r.reason?.message}`);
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
