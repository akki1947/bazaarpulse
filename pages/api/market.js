const { safeFetch, pacedMap } = require('../../lib/safeFetch');

let memCache = { data: null, ts: 0 };
const MEM_TTL = 10 * 60 * 1000;

const ECB_HOST = ['api', 'frankfurter', 'app'].join('.');
const GOLD_HOST = ['api', 'gold-api', 'com'].join('.');
const KRAKEN_HOST = ['api', 'kraken', 'com'].join('.');
const YAHOO_HOSTS = [
  ['query1', 'finance', 'yahoo', 'com'].join('.'),
  ['query2', 'finance', 'yahoo', 'com'].join('.'),
];
const u = (h, p) => 'https://' + h + p;

async function fetchForexFree() {
  const res = await safeFetch(u(ECB_HOST, '/latest?from=USD&to=INR,EUR,GBP'), { timeout: 6500 });
  if (!res.ok) throw new Error('ECB ' + res.status);
  const d = await res.json();
  const inr = d?.rates?.INR;
  if (!inr) return new Array();
  return [
    { name: 'USD/INR', type: 'forex', price: Number(inr.toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' },
    d.rates.EUR ? { name: 'EUR/INR', type: 'forex', price: Number((inr / d.rates.EUR).toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' } : null,
    d.rates.GBP ? { name: 'GBP/INR', type: 'forex', price: Number((inr / d.rates.GBP).toFixed(2)), change: 0, changePct: 0, up: true, source: 'ecb-free' } : null,
  ].filter(Boolean);
}

async function fetchMetalsFree() {
  const metals = [{ sym: 'XAU', name: 'Gold (oz)' }, { sym: 'XAG', name: 'Silver (oz)' }];
  const out = await pacedMap(metals, async m => {
    const res = await safeFetch(u(GOLD_HOST, '/price/' + m.sym), { timeout: 6500 });
    if (!res.ok) throw new Error('GoldAPI ' + res.status);
    const d = await res.json();
    if (!d?.price) throw new Error('No price');
    return { name: m.name, type: 'commodity', price: Number(Number(d.price).toFixed(2)), change: 0, changePct: 0, up: true, source: 'gold-api' };
  }, 2, 200);
  return out.filter(r => r.status === 'fulfilled').map(r => r.value);
}

async function fetchKrakenCrypto() {
  const res = await safeFetch(u(KRAKEN_HOST, '/0/public/Ticker?pair=XBTUSD,ETHUSD,SOLUSD'), { timeout: 6500 });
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
  let lastErr = new Error('Yahoo unavailable');
  for (const host of YAHOO_HOSTS) {
    try {
      const res = await safeFetch(u(host, '/v8/finance/chart/' + encodeURIComponent(item.sym) + '?interval=1d&range=5d'), {
        timeout: 6000,
        headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36', 'Accept': 'application/json' },
      });
      if (!res.ok) {
        lastErr = new Error('Yahoo ' + res.status);
        continue;
      }
      const json = await res.json();
      const result = json?.chart?.result?.at(0);
      const meta = result?.meta;
      const closes = (result?.indicators?.quote?.at(0)?.close || new Array()).filter(v => typeof v === 'number');
      const price = meta?.regularMarketPrice || closes.at(-1);
      if (!price) {
        lastErr = new Error('No price');
        continue;
      }
      const prev = meta?.previousClose || meta?.chartPreviousClose || (closes.length > 1 ? closes.at(-2) : price);
      const change = price - prev;
      const pct = prev ? (change / prev) * 100 : 0;
      return { name: item.name, type: item.type, price: Number(price.toFixed(2)), change: Number(change.toFixed(2)), changePct: Number(pct.toFixed(2)), up: change >= 0, source: 'yahoo-free' };
    } catch (e) {
      lastErr = e;
    }
  }
  throw lastErr;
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

async function fetchAllFree(errors = new Array()) {
  const indicesList = [
    { sym: '^NSEI',      name: 'NIFTY 50',     type: 'index'      },
    { sym: '^BSESN',     name: 'SENSEX',       type: 'index'      },
    { sym: '^DJI',       name: 'Dow Jones',    type: 'index'      },
    { sym: '^GSPC',      name: 'S&P 500',      type: 'index'      },
    { sym: '^IXIC',      name: 'NASDAQ',       type: 'index'      },
    { sym: '^NSEBANK',   name: 'NIFTY Bank',   type: 'index'      },
    { sym: '^INDIAVIX',  name: 'India VIX',    type: 'volatility' },
    { sym: '^CNXIT',      name: 'NIFTY IT',     type: 'sector'     },
    { sym: '^CNXAUTO',    name: 'NIFTY Auto',   type: 'sector'     },
    { sym: '^CNXPHARMA',  name: 'NIFTY Pharma', type: 'sector'     },
    { sym: '^CNXFMCG',    name: 'NIFTY FMCG',   type: 'sector'     },
    { sym: '^CNXMETAL',   name: 'NIFTY Metal',  type: 'sector'     },
    { sym: '^CNXENERGY',  name: 'NIFTY Energy', type: 'sector'     },
    { sym: '^CNXREALTY',  name: 'NIFTY Realty', type: 'sector'     },
    { sym: '^CNXPSUBANK', name: 'NIFTY PSU Bk', type: 'sector'     },
    { sym: 'BZ=F',       name: 'Crude Brent',  type: 'commodity'  },
  ];
  const [idxRes, forex, metals, crypto] = await Promise.all([
    pacedMap(indicesList, fetchYahooChart, 4, 150),
    fetchForexFree().catch(e => { errors.push('forex: ' + e.message); return new Array(); }),
    fetchMetalsFree().catch(e => { errors.push('metals: ' + e.message); return new Array(); }),
    fetchKrakenCrypto().catch(e => { errors.push('crypto: ' + e.message); return new Array(); }),
  ]);
  const indices = idxRes.filter((r, i) => {
    if (r.status === 'rejected') errors.push(indicesList.at(i).name + ': ' + r.reason?.message);
    return r.status === 'fulfilled';
  }).map(r => r.value);

  const quotes = [...indices, ...forex, ...metals, ...crypto];
  return { quotes, session: getSession(), fetched: new Date().toISOString(), meta: { loaded: quotes.length } };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1800');
  const now = Date.now();
  const errors = new Array();
  if (req.query.refresh === '1' || req.query.debug === '1') {
    const data = await fetchAllFree(errors);
    if (data.quotes.length > 0) memCache = { data, ts: now };
    return res.json({ ok: true, refreshed: true, errors, ...(data.quotes.length ? data : (memCache.data || data)) });
  }
  if (memCache.data && now - memCache.ts < MEM_TTL) return res.json({ ok: true, cached: true, ...memCache.data });
  const data = await fetchAllFree(errors);
  if (data.quotes.length > 0) memCache = { data, ts: now };
  const payload = data.quotes.length > 0 ? data : (memCache.data || data);
  return res.json({ ok: true, cached: false, errors: payload.quotes.length ? new Array() : errors, ...payload });
}