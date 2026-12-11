const { safeFetch, pacedMap } = require('../../lib/safeFetch');

let memCache = { data: null, ts: 0 };
const MEM_TTL = 15 * 60 * 1000;

const YAHOO_HOSTS = [
  ['query1', 'finance', 'yahoo', 'com'].join('.'),
  ['query2', 'finance', 'yahoo', 'com'].join('.'),
];

const REQ_HEADERS = {
  'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/125.0.0.0 Safari/537.36',
  'Accept': 'application/json',
  'Accept-Language': 'en-US,en;q=0.9',
};

const FNO_SET = new Set([
  'RELIANCE','TCS','HDFCBANK','ICICIBANK','BHARTIARTL','SBIN','INFY','LT','ITC','BAJFINANCE',
  'AXISBANK','KOTAKBANK','SUNPHARMA','MARUTI','M&M','TITAN','NTPC','POWERGRID','ONGC','ULTRACEMCO',
  'ADANIPORTS','ADANIENT','BEL','HAL','TRENT','JSWSTEEL','TATASTEEL','HINDALCO','BAJAJ-AUTO','TVSMOTOR',
  'EICHERMOT','CIPLA','DRREDDY','DIVISLAB','LUPIN','HCLTECH','WIPRO','TECHM','DLF','LODHA',
  'INDIGO','CHOLAFIN','SHRIRAMFIN','PFC','RECLTD','IRCTC','SBILIFE','HDFCLIFE','BAJAJFINSV','GRASIM',
  'HINDUNILVR','ASIANPAINT','NESTLEIND','BRITANNIA','TATACONSUM','SIEMENS','ABB','CGPOWER','BHEL','CUMMINSIND',
  'POLYCAB','HAVELLS','DIXON','APOLLOHOSP','MAXHEALTH','BANKBARODA','PNB','CANBK','INDUSINDBK','FEDERALBNK',
  'IDFCFIRSTB','AUBANK','MUTHOOTFIN','HDFCAMC','CDSL','MCX','BSE','VEDL','COALINDIA','JINDALSTEL',
  'GAIL','IOC','BPCL','TATAPOWER','ADANIGREEN','ADANIPOWER','JSWENERGY','IRFC','RVNL','MAZDOCK',
  'COCHINSHIP','BHARATFORG','ASHOKLEY','MOTHERSON','PERSISTENT','COFORGE','LTIM','KPITTECH','NAUKRI','POLICYBZR',
  'DMART','KALYANKJIL','PIIND','SRF','DEEPAKNTR','OBEROIRLTY','GODREJPROP','PRESTIGE','AMBUJACEM','SHREECEM'
]);

const NIFTY200_UNIVERSE = [
  ['RELIANCE','Reliance Industries','Energy & Telecom'],['TCS','Tata Consultancy Serv.','IT Services'],
  ['HDFCBANK','HDFC Bank','Banking'],['ICICIBANK','ICICI Bank','Banking'],
  ['BHARTIARTL','Bharti Airtel','Telecom'],['SBIN','State Bank of India','PSU Banking'],
  ['INFY','Infosys','IT Services'],['LT','Larsen & Toubro','Infra & Engg'],
  ['ITC','ITC Ltd','FMCG'],['BAJFINANCE','Bajaj Finance','NBFC'],
  ['AXISBANK','Axis Bank','Banking'],['KOTAKBANK','Kotak Mahindra Bank','Banking'],
  ['SUNPHARMA','Sun Pharmaceutical','Pharma'],['MARUTI','Maruti Suzuki India','Automobiles'],
  ['M&M','Mahindra & Mahindra','Automobiles'],['TITAN','Titan Company','Consumer'],
  ['NTPC','NTPC Ltd','Power'],['POWERGRID','Power Grid Corp','Power'],
  ['ONGC','ONGC Ltd','Oil & Gas'],['ULTRACEMCO','UltraTech Cement','Cement'],
  ['ADANIPORTS','Adani Ports & SEZ','Logistics'],['ADANIENT','Adani Enterprises','Conglomerate'],
  ['BEL','Bharat Electronics','Defence'],['HAL','Hindustan Aeronautics','Defence'],
  ['TRENT','Trent Ltd','Retail'],['JSWSTEEL','JSW Steel','Metals'],
  ['TATASTEEL','Tata Steel','Metals'],['HINDALCO','Hindalco Industries','Metals'],
  ['BAJAJ-AUTO','Bajaj Auto','Automobiles'],['TVSMOTOR','TVS Motor Company','Automobiles'],
  ['EICHERMOT','Eicher Motors','Automobiles'],['CIPLA','Cipla Ltd','Pharma'],
  ['DRREDDY','Dr. Reddy\'s Labs','Pharma'],['DIVISLAB','Divi\'s Laboratories','Pharma'],
  ['LUPIN','Lupin Ltd','Pharma'],['HCLTECH','HCL Technologies','IT Services'],
  ['WIPRO','Wipro Ltd','IT Services'],['TECHM','Tech Mahindra','IT Services'],
  ['DLF','DLF Ltd','Real Estate'],['LODHA','Macrotech Developers','Real Estate'],
  ['INDIGO','InterGlobe Aviation','Aviation'],['CHOLAFIN','Cholamandalam Inv.','NBFC'],
  ['SHRIRAMFIN','Shriram Finance','NBFC'],['PFC','Power Finance Corp','PSU Finance'],
  ['RECLTD','REC Ltd','PSU Finance'],['IRCTC','IRCTC Ltd','Railways'],
  ['SIEMENS','Siemens Ltd','Capital Goods'],['ABB','ABB India','Capital Goods'],
  ['CGPOWER','CG Power & Industrial','Capital Goods'],['BHEL','Bharat Heavy Electricals','Capital Goods'],
  ['POLYCAB','Polycab India','Cables & Wires'],['DIXON','Dixon Technologies','Electronics'],
  ['APOLLOHOSP','Apollo Hospitals','Healthcare'],['MAXHEALTH','Max Healthcare','Healthcare'],
  ['BANKBARODA','Bank of Baroda','PSU Banking'],['PNB','Punjab National Bank','PSU Banking'],
  ['CANBK','Canara Bank','PSU Banking'],['INDUSINDBK','IndusInd Bank','Banking'],
  ['IDFCFIRSTB','IDFC First Bank','Banking'],['AUBANK','AU Small Finance Bank','Banking'],
  ['MUTHOOTFIN','Muthoot Finance','NBFC'],['CDSL','CDSL','Capital Markets'],
  ['MCX','Multi Commodity Exch.','Capital Markets'],['BSE','BSE Ltd','Capital Markets'],
  ['VEDL','Vedanta Ltd','Metals & Mining'],['COALINDIA','Coal India','Mining'],
  ['JINDALSTEL','Jindal Steel & Power','Metals'],['GAIL','GAIL (India)','Gas'],
  ['BPCL','Bharat Petroleum','Oil & Gas'],['TATAPOWER','Tata Power','Power'],
  ['ADANIPOWER','Adani Power','Power'],['JSWENERGY','JSW Energy','Power'],
  ['IRFC','Indian Railway Finance','Railways'],['RVNL','Rail Vikas Nigam','Railways'],
  ['MAZDOCK','Mazagon Dock Ship.','Defence'],['COCHINSHIP','Cochin Shipyard','Defence'],
  ['BHARATFORG','Bharat Forge','Auto Ancillary'],['MOTHERSON','Samvardhana Motherson','Auto Ancillary'],
  ['PERSISTENT','Persistent Systems','IT Services'],['COFORGE','Coforge Ltd','IT Services'],
  ['KPITTECH','KPIT Technologies','IT Services'],['POLICYBZR','PB Fintech','Fintech'],
  ['KALYANKJIL','Kalyan Jewellers','Retail'],['SRF','SRF Ltd','Specialty Chem'],
  ['GODREJPROP','Godrej Properties','Real Estate'],['PRESTIGE','Prestige Estates','Real Estate'],
  ['SUZLON','Suzlon Energy','Renewables'],['IREDA','IREDA','PSU Finance'],
  ['HUDCO','HUDCO','PSU Finance'],['SOLARINDS','Solar Industries','Defence & Chem'],
  ['BDL','Bharat Dynamics','Defence'],['KAYNES','Kaynes Technology','Electronics'],
  ['ANGELONE','Angel One','Capital Markets'],['ZENTEC','Zen Technologies','Defence Tech'],
].map(([symbol, name, sector]) => ({ symbol, name, sector, isFnO: FNO_SET.has(symbol) }));

function computeEma(values, period) {
  if (!Array.isArray(values) || values.length < period) return null;
  const k = 2 / (period + 1);
  let ema = values.slice(0, period).reduce((s, v) => s + v, 0) / period;
  for (let i = period; i < values.length; i++) {
    ema = values.at(i) * k + ema * (1 - k);
  }
  return ema;
}

function computeSma(values, period) {
  if (!Array.isArray(values) || values.length < period) return null;
  const slice = values.slice(-period);
  return slice.reduce((s, v) => s + v, 0) / period;
}

function computeRsi(closes, period = 14) {
  if (!Array.isArray(closes) || closes.length <= period) return null;
  let gains = 0;
  let losses = 0;
  for (let i = 1; i <= period; i++) {
    const diff = closes.at(i) - closes.at(i - 1);
    if (diff >= 0) gains += diff;
    else losses -= diff;
  }
  let avgGain = gains / period;
  let avgLoss = losses / period;
  for (let i = period + 1; i < closes.length; i++) {
    const diff = closes.at(i) - closes.at(i - 1);
    const g = diff > 0 ? diff : 0;
    const l = diff < 0 ? -diff : 0;
    avgGain = (avgGain * (period - 1) + g) / period;
    avgLoss = (avgLoss * (period - 1) + l) / period;
  }
  if (avgLoss === 0) return 100;
  const rs = avgGain / avgLoss;
  return Number((100 - 100 / (1 + rs)).toFixed(1));
}

function computeAdx(highs, lows, closes, period = 14) {
  if (!Array.isArray(closes) || closes.length < period * 2) return null;
  const trList = new Array();
  const plusDm = new Array();
  const minusDm = new Array();
  for (let i = 1; i < closes.length; i++) {
    const upMove = highs.at(i) - highs.at(i - 1);
    const downMove = lows.at(i - 1) - lows.at(i);
    plusDm.push(upMove > downMove && upMove > 0 ? upMove : 0);
    minusDm.push(downMove > upMove && downMove > 0 ? downMove : 0);
    const tr = Math.max(
      highs.at(i) - lows.at(i),
      Math.abs(highs.at(i) - closes.at(i - 1)),
      Math.abs(lows.at(i) - closes.at(i - 1))
    );
    trList.push(tr);
  }
  let trSmooth = trList.slice(0, period).reduce((s, v) => s + v, 0);
  let pSmooth = plusDm.slice(0, period).reduce((s, v) => s + v, 0);
  let mSmooth = minusDm.slice(0, period).reduce((s, v) => s + v, 0);
  const dxVals = new Array();
  for (let i = period; i < trList.length; i++) {
    trSmooth = trSmooth - trSmooth / period + trList.at(i);
    pSmooth = pSmooth - pSmooth / period + plusDm.at(i);
    mSmooth = mSmooth - mSmooth / period + minusDm.at(i);
    const pDi = trSmooth > 0 ? (pSmooth / trSmooth) * 100 : 0;
    const mDi = trSmooth > 0 ? (mSmooth / trSmooth) * 100 : 0;
    const sumDi = pDi + mDi;
    dxVals.push(sumDi > 0 ? (Math.abs(pDi - mDi) / sumDi) * 100 : 0);
  }
  if (dxVals.length < period) return null;
  let adx = dxVals.slice(0, period).reduce((s, v) => s + v, 0) / period;
  for (let i = period; i < dxVals.length; i++) {
    adx = (adx * (period - 1) + dxVals.at(i)) / period;
  }
  return Number(adx.toFixed(1));
}

function computeBbWidthPct(closes, period = 20) {
  if (!Array.isArray(closes) || closes.length < period) return null;
  const slice = closes.slice(-period);
  const mean = slice.reduce((s, v) => s + v, 0) / period;
  if (mean <= 0) return null;
  const variance = slice.reduce((s, v) => s + Math.pow(v - mean, 2), 0) / period;
  const stdDev = Math.sqrt(variance);
  return Number((((4 * stdDev) / mean) * 100).toFixed(2));
}

function computeAtrPct(highs, lows, closes, period = 14) {
  if (!Array.isArray(closes) || closes.length < period + 1) return null;
  const trs = new Array();
  for (let i = 1; i < closes.length; i++) {
    const h = highs.at(i);
    const l = lows.at(i);
    const pc = closes.at(i - 1);
    const tr = Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc));
    trs.push(tr);
  }
  const recent = trs.slice(-period);
  const atr = recent.reduce((s, v) => s + v, 0) / recent.length;
  const lastClose = closes.at(-1);
  return lastClose > 0 ? Number(((atr / lastClose) * 100).toFixed(2)) : null;
}

async function fetchSparkBatch(yahooSyms) {
const joined = yahooSyms.map(s => encodeURIComponent(s)).join(',');
for (const host of YAHOO_HOSTS) {
try {
const url = 'https://' + host + '/v7/finance/spark?symbols=' + joined + '&range=6mo&interval=1d';
const res = await safeFetch(url, { timeout: 5500, headers: REQ_HEADERS });
if (!res.ok) continue;
const json = await res.json();
const map = new Map();
// Handle both spark.result array and object map formats
const resArr = json?.spark?.result;
if (Array.isArray(resArr)) {
for (const item of resArr) {
const sym = item?.symbol;
const raw = item?.response?.at(0)?.indicators?.quote?.at(0)?.close || item?.close || new Array();
const closes = raw.filter(v => typeof v === 'number' && Number.isFinite(v) && v > 0);
if (sym && closes.length >= 25) map.set(sym, closes);
}
} else if (json && typeof json === 'object') {
for (const [sym, val] of Object.entries(json)) {
const raw = val?.close || val?.response?.at(0)?.indicators?.quote?.at(0)?.close || new Array();
const closes = raw.filter(v => typeof v === 'number' && Number.isFinite(v) && v > 0);
if (closes.length >= 25) map.set(sym, closes);
}
}
if (map.size > 0) return map;
} catch {}
}
return new Map();
}
async function fetchChartDetail(yahooSym) {
for (const host of YAHOO_HOSTS) {
try {
const url = 'https://' + host + '/v8/finance/chart/' + encodeURIComponent(yahooSym) + '?interval=1d&range=6mo';
const res = await safeFetch(url, { timeout: 4500, headers: REQ_HEADERS });
if (!res.ok) continue;
const json = await res.json();
const result = json?.chart?.result?.at(0);
const quote = result?.indicators?.quote?.at(0);
const rawCloses = quote?.close || new Array();
const rawHighs = quote?.high || new Array();
const rawLows = quote?.low || new Array();
const rawVols = quote?.volume || new Array();
if (!Array.isArray(rawCloses) || rawCloses.length < 25) continue;
const closes = new Array();
const highs = new Array();
const lows = new Array();
const vols = new Array();
for (let i = 0; i < rawCloses.length; i++) {
const c = rawCloses.at(i);
if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
closes.push(c);
highs.push(typeof rawHighs.at(i) === 'number' ? rawHighs.at(i) : c);
lows.push(typeof rawLows.at(i) === 'number' ? rawLows.at(i) : c);
vols.push(typeof rawVols.at(i) === 'number' ? rawVols.at(i) : 0);
}
}
if (closes.length < 25) continue;
return { closes, highs, lows, vols, meta: result?.meta || {} };
} catch {}
}
return null;
}
async function runScanner() {
// 1. Batch fetch NIFTY 50 + all 94 universe closes in 5 Spark calls (20 symbols per call)
const chunks = new Array();
const allSyms = ['^NSEI', ...NIFTY200_UNIVERSE.map(s => s.symbol + '.NS')];
for (let i = 0; i < allSyms.length; i += 20) {
chunks.push(allSyms.slice(i, i + 20));
}
const batchMaps = await Promise.all(chunks.map(ch => fetchSparkBatch(ch)));
const closeMap = new Map();
for (const m of batchMaps) {
for (const [k, v] of m.entries()) closeMap.set(k, v);
}
// Fallback if Spark returned empty: fetch top 35 via chart directly
let niftyCloses = closeMap.get('^NSEI');
if (!niftyCloses) {
const nChart = await fetchChartDetail('^NSEI');
if (nChart) niftyCloses = nChart.closes;
}
let nifty20dPct = 0;
let nifty60dPct = 0;
if (niftyCloses && niftyCloses.length >= 21) {
const nNow = niftyCloses.at(-1);
const n20 = niftyCloses.at(-21);
if (n20 > 0) nifty20dPct = ((nNow - n20) / n20) * 100;
const n60 = niftyCloses.length >= 61 ? niftyCloses.at(-61) : niftyCloses.at(0);
if (n60 > 0) nifty60dPct = ((nNow - n60) / n60) * 100;
}
// Pre-screen candidates using batch closes
const candidates = new Array();
for (const stock of NIFTY200_UNIVERSE) {
const closes = closeMap.get(stock.symbol + '.NS');
if (!closes || closes.length < 25) continue;
const ltp = closes.at(-1);
const swingHigh = Math.max(...closes);
const distFromHigh = swingHigh > 0 ? ((swingHigh - ltp) / swingHigh) * 100 : 99;
const ema20 = computeEma(closes, 20);
const sma50 = computeSma(closes, 50) || computeSma(closes, 30);
const distEma = ema20 ? ((ltp - ema20) / ema20) * 100 : 99;
const c20 = closes.length >= 21 ? closes.at(-21) : closes.at(0);
const rs20 = c20 > 0 ? ((ltp - c20) / c20) * 100 - nifty20dPct : 0;
if (distFromHigh <= 5.0 || (sma50 && ltp >= sma50 * 0.985 && Math.abs(distEma) <= 3.0) || rs20 >= 2.5) {
candidates.push({ stock, sparkCloses: closes });
}
}
// If batch Spark was empty, probe top 32 liquid stocks directly via chart
const targetList = candidates.length > 0
? candidates.slice(0, 32)
: NIFTY200_UNIVERSE.slice(0, 32).map(stock => ({ stock, sparkCloses: null }));
const istNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
const istMins = istNow.getHours() * 60 + istNow.getMinutes();
const isMarketOpenIst = istNow.getDay() >= 1 && istNow.getDay() <= 5 && istMins >= 555 && istMins < 935;
const deadline = Date.now() + 7500;
const detailed = await pacedMap(targetList, async ({ stock, sparkCloses }) => {
if (Date.now() > deadline) {
if (!sparkCloses) return null;
return { stock, closes: sparkCloses, highs: sparkCloses, lows: sparkCloses, vols: new Array(), meta: {} };
}
const chart = await fetchChartDetail(stock.symbol + '.NS');
if (chart) return { stock, ...chart };
if (sparkCloses) return { stock, closes: sparkCloses, highs: sparkCloses, lows: sparkCloses, vols: new Array(), meta: {} };
return null;
}, 6, 80);
const hits = new Array();
for (const r of detailed) {
if (r.status !== 'fulfilled' || !r.value) continue;
const { stock, closes, highs, lows, vols, meta } = r.value;
const ltp = Number((meta?.regularMarketPrice || closes.at(-1)).toFixed(2));
const prevClose = closes.length > 1 ? closes.at(-2) : ltp;
const dayChgPct = prevClose > 0 ? Number((((ltp - prevClose) / prevClose) * 100).toFixed(2)) : 0;
const swingHigh = Math.max(...highs, meta?.fiftyTwoWeekHigh || 0);
const distFromHighPct = swingHigh > 0 ? Number((((swingHigh - ltp) / swingHigh) * 100).toFixed(2)) : 99;
const ema10 = computeEma(closes, 10);
const ema20 = computeEma(closes, 20);
const sma50 = computeSma(closes, 50) || computeSma(closes, 30);
const sma100 = computeSma(closes, 100) || sma50;
const atrPct = computeAtrPct(highs, lows, closes, 14);
const rsi14 = computeRsi(closes, 14);
const adx14 = computeAdx(highs, lows, closes, 14);
const bbWidthPct = computeBbWidthPct(closes, 20);
const distFrom20EmaPct = ema20 && ema20 > 0 ? Number((((ltp - ema20) / ema20) * 100).toFixed(2)) : null;
const distFrom50DmaPct = sma50 && sma50 > 0 ? Number((((ltp - sma50) / sma50) * 100).toFixed(2)) : null;
const lastHigh = highs.at(-1) || ltp;
const lastLow = lows.at(-1) || ltp;
const clvPct = lastHigh > lastLow ? Math.round(((ltp - lastLow) / (lastHigh - lastLow)) * 100) : 50;
const validVols = vols.filter(v => v > 0);
const refVol = isMarketOpenIst && validVols.length >= 2 ? (validVols.at(-2) || 0) : (validVols.at(-1) || 0);
const baselineEnd = isMarketOpenIst ? -2 : -1;
const baselineSlice = validVols.slice(baselineEnd - 20, baselineEnd);
const avgVol20 = baselineSlice.length >= 6
? baselineSlice.reduce((s, v) => s + v, 0) / baselineSlice.length
: 0;
const volRatio = avgVol20 > 0 ? Number((refVol / avgVol20).toFixed(2)) : 1.0;
const close5Ago = closes.length >= 6 ? closes.at(-6) : closes.at(0);
const ret5dPct = close5Ago > 0 ? Number((((ltp - close5Ago) / close5Ago) * 100).toFixed(2)) : 0;
const close20Ago = closes.length >= 21 ? closes.at(-21) : closes.at(0);
const stock20dPct = close20Ago > 0 ? ((ltp - close20Ago) / close20Ago) * 100 : 0;
const rs20d = Number((stock20dPct - nifty20dPct).toFixed(2));
const close60Ago = closes.length >= 61 ? closes.at(-61) : closes.at(0);
const stock60dPct = close60Ago > 0 ? ((ltp - close60Ago) / close60Ago) * 100 : 0;
const rs60d = Number((stock60dPct - nifty60dPct).toFixed(2));
const setups = new Array();
if (
distFromHighPct <= 4.0 &&
(volRatio >= 1.25 || dayChgPct >= 0.4) &&
(rsi14 === null || (rsi14 >= 52 && rsi14 <= 80))
) {
setups.push('breakout');
}
if (
ema20 && sma50 &&
ltp >= sma50 * 0.99 &&
distFrom20EmaPct !== null && distFrom20EmaPct >= -2.5 && distFrom20EmaPct <= 2.0 &&
volRatio <= 1.25 &&
(rsi14 === null || (rsi14 >= 40 && rsi14 <= 64))
) {
setups.push('pullback');
}
if (
ema10 && ema20 &&
ltp > ema10 && ltp > ema20 &&
ret5dPct >= 2.2 &&
clvPct >= 55 &&
(rsi14 === null || (rsi14 >= 52 && rsi14 <= 78))
) {
setups.push('swing');
}
if (
sma50 && sma100 &&
ltp > sma50 &&
sma50 >= sma100 * 0.985 &&
rs60d >= 3.5 &&
distFromHighPct <= 9.5
) {
setups.push('positional');
}
if (setups.length === 0) continue;
const horizons = new Array();
if ((setups.includes('breakout') || setups.includes('swing')) && (volRatio >= 1.1 || clvPct >= 60)) {
horizons.push('shortterm');
}
if ((setups.includes('breakout') || setups.includes('pullback') || setups.includes('swing')) && (!sma50 || ltp >= sma50 * 0.99) && (rsi14 === null || rsi14 <= 76)) {
horizons.push('swing2to6w');
}
if (setups.includes('positional') && rs60d >= 4.5 && (rsi14 === null || rsi14 <= 76)) {
horizons.push('longterm');
}
hits.push({
symbol: stock.symbol,
name: stock.name,
sector: stock.sector,
isFnO: stock.isFnO,
ltp,
dayChgPct,
high52w: Number(swingHigh.toFixed(2)),
distFrom52wPct: distFromHighPct,
ema20: ema20 ? Number(ema20.toFixed(2)) : null,
distFrom20EmaPct,
distFrom50DmaPct,
atrPct,
rsi14,
adx14,
bbWidthPct,
clvPct,
ret5dPct,
volRatio,
rsVsNifty: rs20d,
rs60d,
setups,
horizons,
});
}
hits.sort((a, b) =>
(b.setups.includes('breakout') ? 1 : 0) - (a.setups.includes('breakout') ? 1 : 0) ||
b.rsVsNifty - a.rsVsNifty ||
b.volRatio - a.volRatio
);
return {
universeSize: NIFTY200_UNIVERSE.length,
scannedCount: closeMap.size > 0 ? closeMap.size : hits.length,
nifty20dPct: Number(nifty20dPct.toFixed(2)),
nifty60dPct: Number(nifty60dPct.toFixed(2)),
count: hits.length,
results: hits,
scannedAt: new Date().toISOString(),
};
}
export default async function handler(req, res) {
res.setHeader('Access-Control-Allow-Origin', '*');
res.setHeader('Cache-Control', 'public, s-maxage=900, stale-while-revalidate=1800');
const now = Date.now();
if (req.query.refresh !== '1' && memCache.data && now - memCache.ts < MEM_TTL) {
return res.json({ ok: true, cached: true, ...memCache.data });
}
try {
const data = await runScanner();
if (data.results.length > 0) {
memCache = { data, ts: now };
}
return res.json({ ok: true, cached: false, ...(data.results.length > 0 ? data : (memCache.data || data)) });
} catch (e) {
if (memCache.data) {
return res.json({ ok: true, cached: true, stale: true, ...memCache.data });
}
return res.status(500).json({ ok: false, error: e.message, results: new Array() });
}
}