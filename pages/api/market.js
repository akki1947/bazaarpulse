const { safeFetch, pacedMap } = require('../../lib/safeFetch');
const YF_HOSTS = [
['query1', 'finance', 'yahoo', 'com'].join('.'),
['query2', 'finance', 'yahoo', 'com'].join('.'),
];
const yfUrl = (host, path) => 'https://' + host + path;
let memCache = { data: null, ts: 0 };
const MEM_TTL = 10 * 60 * 1000;
async function fetchYahooChart(item) {
for (const host of YF_HOSTS) {
try {
const res = await safeFetch(yfUrl(host, '/v8/finance/chart/' + encodeURIComponent(item.sym) + '?interval=1d&range=2mo'), {
timeout: 6000,
headers: {
'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
'Accept': 'application/json',
},
});
if (!res.ok) continue;
const json = await res.json();
const result = json?.chart?.result?.at(0);
const meta = result?.meta;
const closes = (result?.indicators?.quote?.at(0)?.close || new Array()).filter(v => typeof v === 'number');
const price = meta?.regularMarketPrice || closes.at(-1);
if (!price) continue;
const prev = closes.length > 1 ? closes.at(-2) : (meta?.previousClose || meta?.chartPreviousClose || price);
const change = price - prev;
const pct = prev ? (change / prev) * 100 : 0;
const c10 = closes.length >= 11 ? closes.at(-11) : closes.at(0);
const c30 = closes.length >= 31 ? closes.at(-31) : closes.at(0);
const ret10d = c10 > 0 ? Number((((price - c10) / c10) * 100).toFixed(2)) : 0;
const ret30d = c30 > 0 ? Number((((price - c30) / c30) * 100).toFixed(2)) : 0;
return {
sym: item.sym,
name: item.name,
type: item.type,
price: Number(price.toFixed(2)),
change: Number(change.toFixed(2)),
changePct: Number(pct.toFixed(2)),
ret10d,
ret30d,
};
} catch {}
}
return null;
}
async function fetchCrypto() {
const out = new Array();
try {
const res = await safeFetch('https://kraken.com', { timeout: 6000 });
if (res.ok) {
const json = await res.json();
const r = json?.result || {};
const btc = r.XXBTZUSD || r.XBTUSD;
const eth = r.XETHZUSD || r.ETHUSD;
if (btc) {
const last = parseFloat(btc.c?.at(0) || 0);
const open = parseFloat(btc.o || last);
const chg = last - open;
out.push({ sym: 'BTC-USD', name: 'Bitcoin', type: 'crypto', price: Number(last.toFixed(2)), change: Number(chg.toFixed(2)), changePct: open ? Number(((chg / open) * 100).toFixed(2)) : 0, ret10d: 0, ret30d: 0 });
}
if (eth) {
const last = parseFloat(eth.c?.at(0) || 0);
const open = parseFloat(eth.o || last);
const chg = last - open;
out.push({ sym: 'ETH-USD', name: 'Ethereum', type: 'crypto', price: Number(last.toFixed(2)), change: Number(chg.toFixed(2)), changePct: open ? Number(((chg / open) * 100).toFixed(2)) : 0, ret10d: 0, ret30d: 0 });
}
}
} catch {}
return out;
}
async function fetchFxAndMetals() {
const out = new Array();
try {
const res = await safeFetch('https://frankfurter.app', { timeout: 5000 });
if (res.ok) {
const json = await res.json();
const rates = json?.rates || {};
if (rates.INR) out.push({ sym: 'USDINR', name: 'USD / INR', type: 'fx', price: Number(rates.INR.toFixed(2)), change: 0, changePct: 0, ret10d: 0, ret30d: 0 });
if (rates.EUR) out.push({ sym: 'EURUSD', name: 'EUR / USD', type: 'fx', price: Number((1 / rates.EUR).toFixed(4)), change: 0, changePct: 0, ret10d: 0, ret30d: 0 });
if (rates.AED && rates.INR) out.push({ sym: 'AEDINR', name: 'AED / INR', type: 'fx', price: Number((rates.INR / rates.AED).toFixed(2)), change: 0, changePct: 0, ret10d: 0, ret30d: 0 });
}
} catch {}
try {
const gRes = await safeFetch('https://gold-api.com', { timeout: 5000 });
if (gRes.ok) {
const g = await gRes.json();
if (g?.price) out.push({ sym: 'XAU', name: 'Gold (oz)', type: 'commodity', price: Number(Number(g.price).toFixed(2)), change: 0, changePct: 0, ret10d: 0, ret30d: 0 });
}
} catch {}
return out;
}
async function buildMarketSnapshot() {
const YAHOO_ITEMS = [
{ sym: '^NSEI',      name: 'NIFTY 50',     type: 'index'      },
{ sym: '^BSESN',     name: 'SENSEX',       type: 'index'      },
{ sym: '^NSEBANK',   name: 'NIFTY Bank',   type: 'index'      },
{ sym: '^CNXIT',     name: 'NIFTY IT',     type: 'sector'     },
{ sym: '^CNXAUTO',   name: 'NIFTY Auto',   type: 'sector'     },
{ sym: '^CNXPHARMA', name: 'NIFTY Pharma', type: 'sector'     },
{ sym: '^CNXFMCG',   name: 'NIFTY FMCG',   type: 'sector'     },
{ sym: '^CNXMETAL',  name: 'NIFTY Metal',  type: 'sector'     },
{ sym: '^CNXENERGY', name: 'NIFTY Energy', type: 'sector'     },
{ sym: '^CNXREALTY', name: 'NIFTY Realty', type: 'sector'     },
{ sym: '^CNXPSUBANK',name: 'NIFTY PSU Bk', type: 'sector'     },
  { sym: '^CNXMEDIA',  name: 'NIFTY Media',  type: 'sector'     },
  { sym: '^CNXINFRA',  name: 'NIFTY Infra',  type: 'sector'     },
  { sym: '^CNXCMDT',   name: 'NIFTY Cmdty',  type: 'sector'     },
  { sym: '^CNXCPSE',   name: 'NIFTY CPSE',   type: 'sector'     },
  { sym: '^CNXPSE',    name: 'NIFTY PSE',    type: 'sector'     },
  { sym: '^CNXMNC',    name: 'NIFTY MNC',    type: 'sector'     },
{ sym: '^DJI',       name: 'Dow Jones',    type: 'global_idx' },
{ sym: '^GSPC',      name: 'S&P 500',      type: 'global_idx' },
{ sym: '^IXIC',      name: 'NASDAQ',       type: 'global_idx' },
{ sym: 'BZ=F',       name: 'Brent Crude',  type: 'commodity'  },
];
const [yahooResults, cryptoResults, fxMetals] = await Promise.all([
pacedMap(YAHOO_ITEMS, fetchYahooChart, 4, 150),
fetchCrypto(),
fetchFxAndMetals(),
]);
const quotes = yahooResults
.filter(r => r.status === 'fulfilled' && r.value)
.map(r => r.value)
.concat(fxMetals, cryptoResults);
const nifty = quotes.find(q => q.name === 'NIFTY 50') || { ret10d: 0, ret30d: 0 };
const secs = quotes.filter(q => /^NIFTY\s+(Bank|IT|Auto|Pharma|FMCG|Metal|Energy|Realty|PSU Bk|Media|Infra|Cmdty|CPSE|PSE|MNC)$/i.test(String(q.name || '')));
const sectorRotation = secs.map(s => {
const rs10 = Number(((s.ret10d || 0) - (nifty.ret10d || 0)).toFixed(2));
const rs30 = Number(((s.ret30d || 0) - (nifty.ret30d || 0)).toFixed(2));
const quadrant = rs30 >= 0 && rs10 >= 0
? 'Leading'
: rs30 < 0 && rs10 >= 0
? 'Improving'
: rs30 >= 0 && rs10 < 0
? 'Weakening'
: 'Lagging';
return { name: s.name, price: s.price, dayPct: s.changePct, rs10, rs30, quadrant };
}).sort((a, b) => b.rs10 - a.rs10);
return { quotes, sectorRotation, fetched: new Date().toISOString() };
}
export default async function handler(req, res) {
res.setHeader('Access-Control-Allow-Origin', '*');
res.setHeader('Cache-Control', 'public, s-maxage=300, stale-while-revalidate=600');
const now = Date.now();
if (req.query.refresh !== '1' && memCache.data && now - memCache.ts < MEM_TTL) {
return res.json({ ok: true, cached: true, ...memCache.data });
}
const data = await buildMarketSnapshot();
if (data.quotes.length > 0) {
memCache = { data, ts: now };
}
return res.json({ ok: true, cached: false, ...(data.quotes.length > 0 ? data : (memCache.data || data)) });
}