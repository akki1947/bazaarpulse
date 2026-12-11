const { safeFetch, pacedMap } = require('../../lib/safeFetch');
const { ensureMainArticles } = require('./feed');

let memCache = { data: null, ts: 0 };
const MEM_TTL = 15 * 60 * 1000;

const YAHOO_HOSTS = [
  ['query1', 'finance', 'yahoo', 'com'].join('.'),
  ['query2', 'finance', 'yahoo', 'com'].join('.'),
];
const chartUrl = (host, sym) =>
  'https://' + host + '/v8/finance/chart/' + encodeURIComponent(sym) + '?interval=1d&range=6mo';

const FNO_SET = new Set([
  'RELIANCE','TCS','HDFCBANK','ICICIBANK','BHARTIARTL','SBIN','INFY','LT','ITC','BAJFINANCE',
  'AXISBANK','KOTAKBANK','SUNPHARMA','MARUTI','M&M','TITAN','NTPC','POWERGRID','ONGC','ULTRACEMCO',
  'ADANIPORTS','ADANIENT','BEL','HAL','TRENT','JSWSTEEL','TATASTEEL','HINDALCO','BAJAJ-AUTO','TVSMOTOR',
  'EICHERMOT','CIPLA','DRREDDY','DIVISLAB','LUPIN','HCLTECH','WIPRO','TECHM','DLF','LODHA',
  'INDIGO','CHOLAFIN','SHRIRAMFIN','PFC','RECLTD','IRCTC','SBILIFE','HDFCLIFE','BAJAJFINSV','GRASIM',
  'HINDUNILVR','ASIANPAINT','NESTLEIND','BRITANNIA','TATACONSUM','GODREJCP','DABUR','MARICO','COLPAL','PIDILITIND',
  'SIEMENS','ABB','CGPOWER','BHEL','CUMMINSIND','POLYCAB','HAVELLS','VOLTAS','DIXON','ASTRAL',
  'TORNTPHARM','AUROPHARMA','ZYDUSLIFE','ALKEM','APOLLOHOSP','MAXHEALTH','FORTIS','BANKBARODA','PNB','CANBK',
  'UNIONBANK','INDUSINDBK','FEDERALBNK','IDFCFIRSTB','AUBANK','MUTHOOTFIN','SBICARD','HDFCAMC','ICICIGI','CDSL',
  'MCX','BSE','VEDL','COALINDIA','NMDC','SAIL','NATIONALUM','JINDALSTEL','HINDZINC','GAIL',
  'IOC','BPCL','HINDPETRO','PETRONET','IGL','TATAPOWER','ADANIGREEN','ADANIPOWER','JSWENERGY','NHPC',
  'IRFC','RVNL','CONCOR','MAZDOCK','COCHINSHIP','BHARATFORG','ASHOKLEY','MOTHERSON','EXIDEIND','BALKRISIND',
  'MRF','BOSCHLTD','UNOMINDA','SONACOMS','PERSISTENT','COFORGE','MPHASIS','LTIM','KPITTECH','TATAELXSI',
  'OFSS','NAUKRI','POLICYBZR','PAYTM','NYKAA','DMART','JUBLFOOD','UNITDSPR','PAGEIND','KALYANKJIL',
  'PIIND','UPL','SRF','NAVINFLUOR','DEEPAKNTR','COROMANDEL','OBEROIRLTY','GODREJPROP','PRESTIGE','PHOENIXLTD',
  'AMBUJACEM','SHREECEM','DALBHARAT','JKCEMENT','INDUSTOWER','TATACOMM','GMRAIRPORT','KEC','SUZLON','IREDA',
  'HUDCO','NBCC','SJVN','NLCINDIA','MRPL','OIL','FACT','SOLARINDS','BDL','BEML','GRSE','KAYNES','AMBER',
  'BLUESTARCO','APLAPOLLO','KPRMILL','RADICO','GLENMARK','IPCALAB','LAURUSLABS','JBCHEPHARM','AJANTPHARM',
  'NARAYANHRT','KIMS','CHOLAHLDNG','SUNDARMFIN','POONAWALLA','LICHSGFIN','ABCAPITAL','360ONE','ANGELONE',
  'MOTILALOFS','KFINTECH','CAMS','ZENTEC','DATAPATTNS'
]);

const UNIVERSE = [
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
  ['SBILIFE','SBI Life Insurance','Insurance'],['HDFCLIFE','HDFC Life Insurance','Insurance'],
  ['BAJAJFINSV','Bajaj Finserv','Financials'],['GRASIM','Grasim Industries','Diversified'],
  ['HINDUNILVR','Hindustan Unilever','FMCG'],['ASIANPAINT','Asian Paints','Consumer'],
  ['NESTLEIND','Nestle India','FMCG'],['BRITANNIA','Britannia Industries','FMCG'],
  ['TATACONSUM','Tata Consumer Prod.','FMCG'],['GODREJCP','Godrej Consumer','FMCG'],
  ['DABUR','Dabur India','FMCG'],['MARICO','Marico Ltd','FMCG'],
  ['COLPAL','Colgate-Palmolive','FMCG'],['PIDILITIND','Pidilite Industries','Chemicals'],
  ['SIEMENS','Siemens Ltd','Capital Goods'],['ABB','ABB India','Capital Goods'],
  ['CGPOWER','CG Power & Industrial','Capital Goods'],['BHEL','Bharat Heavy Electricals','Capital Goods'],
  ['CUMMINSIND','Cummins India','Capital Goods'],['POLYCAB','Polycab India','Cables & Wires'],
  ['HAVELLS','Havells India','Consumer Durables'],['VOLTAS','Voltas Ltd','Consumer Durables'],
  ['DIXON','Dixon Technologies','Electronics'],['ASTRAL','Astral Ltd','Building Materials'],
  ['TORNTPHARM','Torrent Pharma','Pharma'],['AUROPHARMA','Aurobindo Pharma','Pharma'],
  ['ZYDUSLIFE','Zydus Lifesciences','Pharma'],['ALKEM','Alkem Laboratories','Pharma'],
  ['APOLLOHOSP','Apollo Hospitals','Healthcare'],['MAXHEALTH','Max Healthcare','Healthcare'],
  ['FORTIS','Fortis Healthcare','Healthcare'],['BANKBARODA','Bank of Baroda','PSU Banking'],
  ['PNB','Punjab National Bank','PSU Banking'],['CANBK','Canara Bank','PSU Banking'],
  ['UNIONBANK','Union Bank of India','PSU Banking'],['INDUSINDBK','IndusInd Bank','Banking'],
  ['FEDERALBNK','Federal Bank','Banking'],['IDFCFIRSTB','IDFC First Bank','Banking'],
  ['AUBANK','AU Small Finance Bank','Banking'],['MUTHOOTFIN','Muthoot Finance','NBFC'],
  ['SBICARD','SBI Cards','Financials'],['HDFCAMC','HDFC AMC','Asset Mgmt'],
  ['ICICIGI','ICICI Lombard GI','Insurance'],['CDSL','CDSL','Capital Markets'],
  ['MCX','Multi Commodity Exch.','Capital Markets'],['BSE','BSE Ltd','Capital Markets'],
  ['VEDL','Vedanta Ltd','Metals & Mining'],['COALINDIA','Coal India','Mining'],
  ['NMDC','NMDC Ltd','Mining'],['SAIL','Steel Authority of India','Metals'],
  ['NATIONALUM','National Aluminium','Metals'],['JINDALSTEL','Jindal Steel & Power','Metals'],
  ['HINDZINC','Hindustan Zinc','Metals'],['GAIL','GAIL (India)','Gas'],
  ['IOC','Indian Oil Corp','Oil & Gas'],['BPCL','Bharat Petroleum','Oil & Gas'],
  ['HINDPETRO','Hindustan Petroleum','Oil & Gas'],['PETRONET','Petronet LNG','Gas'],
  ['IGL','Indraprastha Gas','Gas'],['TATAPOWER','Tata Power','Power'],
  ['ADANIGREEN','Adani Green Energy','Renewables'],['ADANIPOWER','Adani Power','Power'],
  ['JSWENERGY','JSW Energy','Power'],['NHPC','NHPC Ltd','Power'],
  ['IRFC','Indian Railway Finance','Railways'],['RVNL','Rail Vikas Nigam','Railways'],
  ['CONCOR','Container Corp','Logistics'],['MAZDOCK','Mazagon Dock Ship.','Defence'],
  ['COCHINSHIP','Cochin Shipyard','Defence'],['BHARATFORG','Bharat Forge','Auto Ancillary'],
  ['ASHOKLEY','Ashok Leyland','Automobiles'],['MOTHERSON','Samvardhana Motherson','Auto Ancillary'],
  ['EXIDEIND','Exide Industries','Auto Ancillary'],['BALKRISIND','Balkrishna Industries','Tyres'],
  ['MRF','MRF Ltd','Tyres'],['BOSCHLTD','Bosch Ltd','Auto Ancillary'],
  ['UNOMINDA','Uno Minda','Auto Ancillary'],['SONACOMS','Sona BLW Precision','Auto Ancillary'],
  ['PERSISTENT','Persistent Systems','IT Services'],['COFORGE','Coforge Ltd','IT Services'],
  ['MPHASIS','Mphasis Ltd','IT Services'],['LTIM','LTIMindtree','IT Services'],
  ['KPITTECH','KPIT Technologies','IT Services'],['TATAELXSI','Tata Elxsi','IT Services'],
  ['OFSS','Oracle Financial Serv.','IT Services'],['NAUKRI','Info Edge (India)','Internet'],
  ['POLICYBZR','PB Fintech','Fintech'],['PAYTM','One 97 Communications','Fintech'],
  ['NYKAA','FSN E-Commerce','Consumer Tech'],['DMART','Avenue Supermarts','Retail'],
  ['JUBLFOOD','Jubilant FoodWorks','QSR'],['UNITDSPR','United Spirits','Beverages'],
  ['PAGEIND','Page Industries','Apparel'],['KALYANKJIL','Kalyan Jewellers','Retail'],
  ['PIIND','PI Industries','Agrochemicals'],['UPL','UPL Ltd','Agrochemicals'],
  ['SRF','SRF Ltd','Specialty Chem'],['NAVINFLUOR','Navin Fluorine','Specialty Chem'],
  ['DEEPAKNTR','Deepak Nitrite','Specialty Chem'],['COROMANDEL','Coromandel Intl.','Fertilizers'],
  ['OBEROIRLTY','Oberoi Realty','Real Estate'],['GODREJPROP','Godrej Properties','Real Estate'],
  ['PRESTIGE','Prestige Estates','Real Estate'],['PHOENIXLTD','Phoenix Mills','Real Estate'],
  ['AMBUJACEM','Ambuja Cements','Cement'],['SHREECEM','Shree Cement','Cement'],
  ['DALBHARAT','Dalmia Bharat','Cement'],['JKCEMENT','JK Cement','Cement'],
  ['INDUSTOWER','Indus Towers','Telecom Infra'],['TATACOMM','Tata Communications','Telecom'],
  ['GMRAIRPORT','GMR Airports','Infra'],['KEC','KEC International','Infra & Engg'],
  ['SUZLON','Suzlon Energy','Renewables'],['IREDA','IREDA','PSU Finance'],
  ['HUDCO','HUDCO','PSU Finance'],['NBCC','NBCC (India)','Infra'],
  ['SJVN','SJVN Ltd','Power'],['NLCINDIA','NLC India','Power'],
  ['MRPL','MRPL','Oil & Gas'],['OIL','Oil India','Oil & Gas'],
  ['FACT','Fertilizers & Chem.','Fertilizers'],['SOLARINDS','Solar Industries','Defence & Chem'],
  ['BDL','Bharat Dynamics','Defence'],['BEML','BEML Ltd','Defence & Rail'],
  ['GRSE','Garden Reach Ship.','Defence'],['KAYNES','Kaynes Technology','Electronics'],
['AMBER','Amber Enterprises','Electronics'],['BLUESTARCO','Blue Star','Consumer Durables'],
['APLAPOLLO','APL Apollo Tubes','Metals'],['KPRMILL','K.P.R. Mill','Textiles'],
['RADICO','Radico Khaitan','Beverages'],['GLENMARK','Glenmark Pharma','Pharma'],
['IPCALAB','Ipca Laboratories','Pharma'],['LAURUSLABS','Laurus Labs','Pharma'],
['JBCHEPHARM','JB Chemicals','Pharma'],['AJANTPHARM','Ajanta Pharma','Pharma'],
['NARAYANHRT','Narayana Hrudayalaya','Healthcare'],['KIMS','Krishna Inst. Medical','Healthcare'],
['CHOLAHLDNG','Cholamandalam Fin.','Financials'],['SUNDARMFIN','Sundaram Finance','NBFC'],
['POONAWALLA','Poonawalla Fincorp','NBFC'],['LICHSGFIN','LIC Housing Finance','Housing Fin'],
['ABCAPITAL','Aditya Birla Capital','Financials'],['360ONE','360 ONE WAM','Wealth Mgmt'],
['ANGELONE','Angel One','Capital Markets'],['MOTILALOFS','Motilal Oswal Fin.','Capital Markets'],
['KFINTECH','KFin Technologies','Capital Markets'],['CAMS','CAMS','Capital Markets'],
['ZENTEC','Zen Technologies','Defence Tech'],['DATAPATTNS','Data Patterns','Defence Tech'],
].map(([symbol, name, sector]) => ({ symbol, name, sector, isFnO: FNO_SET.has(symbol) }));
const POS_CATALYST_RX = /\b(order win|bags order|wins order|contract win|net profit jumps|profit surges|profit rises|revenue grows|margin expansion|upgrade|upgrades|outperform|accumulate|buy rating|raises target|stake buy|bulk deal|block deal|acquires|acquisition|joint venture|capex|expansion|usfda approval|dividend|bonus issue|stock split)\b/i;
const NEG_CATALYST_RX = /\b(downgrade|downgrades|underperform|sell rating|cuts target|profit falls|profit drops|profit plunges|loss widens|sebi notice|penalty|fraud|default|usfda warning|import alert|resigns|cfo quits)\b/i;
function buildFundamentalMap(articles) {
const map = new Map();
if (!Array.isArray(articles)) return map;
for (const a of articles) {
const tickers = Array.isArray(a.tickers) ? a.tickers : new Array();
if (tickers.length === 0) continue;
const text = (a.title || '') + ' ' + (a.desc || '');
const isPos = a.sentiment === 'BULLISH' || POS_CATALYST_RX.test(text);
const isNeg = a.sentiment === 'BEARISH' || NEG_CATALYST_RX.test(text);
for (const rawTk of tickers) {
const tk = String(rawTk || '').toUpperCase().replace(/[^A-Z0-9&-]/g, '');
if (!tk) continue;
const cur = map.get(tk) || { pos: 0, neg: 0, total: 0, topTag: null };
cur.total += 1;
if (isPos) {
cur.pos += 1;
if (!cur.topTag) {
if (/order|contract/i.test(text)) cur.topTag = 'Order Win';
else if (/profit|revenue|margin|q[1-4]/i.test(text)) cur.topTag = 'Earnings Momentum';
else if (/upgrade|buy|outperform|target/i.test(text)) cur.topTag = 'Brokerage Upgrade';
else if (/bulk deal|block deal|stake/i.test(text)) cur.topTag = 'Institutional Flow';
else cur.topTag = 'Bullish Catalyst';
}
}
if (isNeg) {
cur.neg += 1;
if (!cur.topTag) cur.topTag = 'Risk / Downgrade';
}
map.set(tk, cur);
}
}
return map;
}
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
function computeAtrPct(highs, lows, closes, period = 14) {
if (!Array.isArray(closes) || closes.length < period + 1) return null;
const trs = new Array();
for (let i = 1; i < closes.length; i++) {
const h = highs.at(i);
const l = lows.at(i);
const pc = closes.at(i - 1);
trs.push(Math.max(h - l, Math.abs(h - pc), Math.abs(l - pc)));
}
const recent = trs.slice(-period);
const atr = recent.reduce((s, v) => s + v, 0) / recent.length;
const lastClose = closes.at(-1);
return lastClose > 0 ? Number(((atr / lastClose) * 100).toFixed(2)) : null;
}
function computeRsi(closes, period = 14) {
if (!Array.isArray(closes) || closes.length < period + 2) return null;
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
const g = diff >= 0 ? diff : 0;
const l = diff < 0 ? -diff : 0;
avgGain = (avgGain * (period - 1) + g) / period;
avgLoss = (avgLoss * (period - 1) + l) / period;
}
if (avgLoss === 0) return 100;
const rs = avgGain / avgLoss;
return Number((100 - 100 / (1 + rs)).toFixed(1));
}
function computeUpDownVolRatio(closes, vols, lookback = 20) {
if (!Array.isArray(closes) || !Array.isArray(vols) || closes.length < lookback + 2) return 1;
let upVol = 0;
let downVol = 0;
const end = closes.length - 1;
const start = Math.max(1, end - lookback);
for (let i = start; i <= end; i++) {
const v = vols.at(i) || 0;
if (closes.at(i) >= closes.at(i - 1)) upVol += v;
else downVol += v;
}
if (downVol <= 0) return upVol > 0 ? 2.5 : 1;
return Number((upVol / downVol).toFixed(2));
}
async function fetchSeries(yahooSym) {
for (const host of YAHOO_HOSTS) {
try {
const res = await safeFetch(chartUrl(host, yahooSym), {
timeout: 4500,
headers: {
'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
'Accept': 'application/json',
},
});
if (!res.ok) continue;
const json = await res.json();
const result = json?.chart?.result?.at(0);
const quote = result?.indicators?.quote?.at(0);
const rawCloses = quote?.close || new Array();
const rawHighs = quote?.high || new Array();
const rawLows = quote?.low || new Array();
const rawVols = quote?.volume || new Array();
if (!Array.isArray(rawCloses) || rawCloses.length < 35) continue;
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
if (closes.length < 35) continue;
return { closes, highs, lows, vols, meta: result?.meta || {} };
} catch {}
}
return null;
}
const SECTOR_INDICES = [
  { sym: '^CNXAUTO',     name: 'NIFTY Auto' },
  { sym: '^NSEBANK',     name: 'NIFTY Bank' },
  { sym: '^CNXPSUBANK',  name: 'NIFTY PSU Bank' },
  { sym: '^CNXIT',       name: 'NIFTY IT' },
  { sym: '^CNXPHARMA',   name: 'NIFTY Pharma' },
  { sym: '^CNXMETAL',    name: 'NIFTY Metal' },
  { sym: '^CNXENERGY',   name: 'NIFTY Energy' },
  { sym: '^CNXFMCG',     name: 'NIFTY FMCG' },
  { sym: '^CNXREALTY',   name: 'NIFTY Realty' },
];

async function computeSectorRotation(niftyCloses) {
  if (!Array.isArray(niftyCloses) || niftyCloses.length < 32) return new Array();
  const nNow = niftyCloses.at(-1);
  const n10 = niftyCloses.at(-11);
  const n30 = niftyCloses.at(-31);
  const nifty10d = n10 > 0 ? ((nNow - n10) / n10) * 100 : 0;
  const nifty30d = n30 > 0 ? ((nNow - n30) / n30) * 100 : 0;

  const resList = await pacedMap(SECTOR_INDICES, async sec => {
    const s = await fetchSeries(sec.sym);
    if (!s || s.closes.length < 32) return null;
    const cNow = s.closes.at(-1);
    const c10 = s.closes.at(-11);
    const c30 = s.closes.at(-31);
    const s10d = c10 > 0 ? ((cNow - c10) / c10) * 100 : 0;
    const s30d = c30 > 0 ? ((cNow - c30) / c30) * 100 : 0;
    const rsMom10d = Number((s10d - nifty10d).toFixed(2));
    const rsTrend30d = Number((s30d - nifty30d).toFixed(2));

    let quadrant = 'LAGGING';
    if (rsTrend30d >= 0 && rsMom10d >= 0) quadrant = 'LEADING';
    else if (rsTrend30d < 0 && rsMom10d >= 0) quadrant = 'IMPROVING';
    else if (rsTrend30d >= 0 && rsMom10d < 0) quadrant = 'WEAKENING';

    return {
      name: sec.name,
      rsMom10d,
      rsTrend30d,
      quadrant,
    };
  }, 5, 80);

  return resList
    .filter(r => r.status === 'fulfilled' && r.value)
    .map(r => r.value)
    .sort((a, b) => b.rsMom10d - a.rsMom10d);
}

async function runCombinationalClassifier() {
const [niftySeries, vixSeries, articles] = await Promise.all([
    fetchSeries('^INDIAVIX'),
fetchSeries('^NSEI'),
Promise.race([
ensureMainArticles().catch(() => new Array()),
new Promise(resolve => setTimeout(() => resolve(new Array()), 2500)),
]),
]);
const fundMap = buildFundamentalMap(articles);
  let indiaVix = null;
  if (vixSeries && vixSeries.closes.length > 0) {
    const vp = Number((vixSeries.meta?.regularMarketPrice || vixSeries.closes.at(-1)).toFixed(2));
    const vPrev = vixSeries.closes.length > 1 ? vixSeries.closes.at(-2) : vp;
    indiaVix = { price: vp, changePct: vPrev > 0 ? Number((((vp - vPrev) / vPrev) * 100).toFixed(2)) : 0 };
  }
let nifty20dPct = 0;
let nifty60dPct = 0;
if (niftySeries && niftySeries.closes.length >= 21) {
const nNow = niftySeries.closes.at(-1);
const n20 = niftySeries.closes.at(-21);
if (n20 > 0) nifty20dPct = ((nNow - n20) / n20) * 100;
const n60 = niftySeries.closes.length >= 61 ? niftySeries.closes.at(-61) : niftySeries.closes.at(0);
if (n60 > 0) nifty60dPct = ((nNow - n60) / n60) * 100;
}
const istNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
const istMins = istNow.getHours() * 60 + istNow.getMinutes();
const isMarketOpenIst = istNow.getDay() >= 1 && istNow.getDay() <= 5 && istMins >= 555 && istMins < 935;
const deadline = Date.now() + 7600;
let scannedCount = 0;
  let above20Count = 0;
  let above50Count = 0;
  let above100Count = 0;
  let advCount = 0;
  let decCount = 0;
const scanned = await pacedMap(UNIVERSE.slice(0, 72), async stock => {
if (Date.now() > deadline) return null;
const series = await fetchSeries(stock.symbol + '.NS');
if (!series) return null;
scannedCount++;
const { closes, highs, lows, vols, meta } = series;
const ltp = Number((meta?.regularMarketPrice || closes.at(-1)).toFixed(2));
const prevClose = closes.length > 1 ? closes.at(-2) : ltp;
const dayChgPct = prevClose > 0 ? Number((((ltp - prevClose) / prevClose) * 100).toFixed(2)) : 0;
const swingHigh = Math.max(...highs, meta?.fiftyTwoWeekHigh || 0);
const distFromHighPct = swingHigh > 0 ? Number((((swingHigh - ltp) / swingHigh) * 100).toFixed(2)) : 99;
const ema10 = computeEma(closes, 10);
const ema20 = computeEma(closes, 20);
const sma50 = computeSma(closes, 50) || computeSma(closes, 35);
const sma100 = computeSma(closes, 100) || sma50;
    if (dayChgPct >= 0) advCount++; else decCount++;
    if (ema20 && ltp > ema20) above20Count++;
    if (sma50 && ltp > sma50) above50Count++;
    if (sma100 && ltp > sma100) above100Count++;
const atrPct = computeAtrPct(highs, lows, closes, 14);
const atr10 = computeAtrPct(highs, lows, closes, 10);
const atr30 = computeAtrPct(highs, lows, closes, 30);
const squeezeRatio = atr10 && atr30 && atr30 > 0 ? Number((atr10 / atr30).toFixed(2)) : 1;
const isSqueeze = squeezeRatio <= 0.86;
const rsi14 = computeRsi(closes, 14);
const upDownVolRatio = computeUpDownVolRatio(closes, vols, 20);
const distFrom20EmaPct = ema20 && ema20 > 0 ? Number((((ltp - ema20) / ema20) * 100).toFixed(2)) : null;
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
const volRatio = avgVol20 > 0 ? Number((refVol / avgVol20).toFixed(2)) : 1;
const turnoverCr = avgVol20 > 0 ? Math.round((avgVol20 * ltp) / 10000000) : 0;
if (turnoverCr > 0 && turnoverCr < 25) return null;
const close5Ago = closes.length >= 6 ? closes.at(-6) : closes.at(0);
const ret5dPct = close5Ago > 0 ? Number((((ltp - close5Ago) / close5Ago) * 100).toFixed(2)) : 0;
const close20Ago = closes.length >= 21 ? closes.at(-21) : closes.at(0);
const stock20dPct = close20Ago > 0 ? ((ltp - close20Ago) / close20Ago) * 100 : 0;
const rs20d = Number((stock20dPct - nifty20dPct).toFixed(2));
const close60Ago = closes.length >= 61 ? closes.at(-61) : closes.at(0);
const stock60dPct = close60Ago > 0 ? ((ltp - close60Ago) / close60Ago) * 100 : 0;
const rs60d = Number((stock60dPct - nifty60dPct).toFixed(2));
const fund = fundMap.get(stock.symbol) || { pos: 0, neg: 0, total: 0, topTag: null };
const fundNetScore = Math.max(-15, Math.min(25, fund.pos * 10 - fund.neg * 12 + Math.min(5, fund.total * 2)));
let techScore = 0;
if (rs20d > 0) techScore += Math.min(20, Math.round(rs20d * 1.9));
if (rs60d > 0) techScore += Math.min(16, Math.round(rs60d * 0.9));
if (volRatio >= 1.0) techScore += Math.min(15, Math.round((volRatio - 1) * 16));
else if (volRatio < 0.85) techScore -= Math.round((0.85 - volRatio) * 20);
if (upDownVolRatio >= 1.15) techScore += Math.min(12, Math.round((upDownVolRatio - 1) * 14));
else if (upDownVolRatio < 0.9) techScore -= 6;
if (isSqueeze) techScore += 6;
if (clvPct >= 60) techScore += Math.round((clvPct - 50) * 0.16);
if (rsi14 !== null && rsi14 > 78) techScore -= 8;
const compositeScore = Math.max(10, Math.min(99, techScore + fundNetScore));
const groups = new Array();
if (distFromHighPct <= 3.5 && volRatio >= 1.35 && dayChgPct >= 0 && (rsi14 === null || (rsi14 >= 55 && rsi14 <= 79)) && upDownVolRatio >= 1.1 && fund.neg === 0) {
groups.push('breakout');
}
if (ema20 && sma50 && ltp >= sma50 && distFrom20EmaPct !== null && distFrom20EmaPct >= -2.2 && distFrom20EmaPct <= 1.8 && volRatio <= 1.15 && (rsi14 === null || (rsi14 >= 40 && rsi14 <= 58)) && fund.neg === 0) {
groups.push('pullback');
}
if (ema10 && ema20 && ltp > ema10 && ltp > ema20 && ret5dPct >= 2.8 && clvPct >= 65 && volRatio >= 0.90 && (rsi14 === null || (rsi14 >= 54 && rsi14 <= 78)) && fund.neg === 0) {
groups.push('swing');
}
if (sma50 && sma100 && ltp > sma50 && sma50 >= sma100 * 0.99 && rs60d >= 5.0 && distFromHighPct <= 9.0 && (rsi14 === null || rsi14 >= 52) && upDownVolRatio >= 1.15 && fund.neg === 0) {
groups.push('positional');
}
if (groups.length === 0) return null;
const fundStatus = fund.pos > 0 && fund.neg === 0
? (fund.topTag || 'Bullish Catalyst')
: fund.neg > 0
? 'Caution / Negative News'
: fund.total > 0
? 'Active News Flow'
: 'Pure Technical Setup';
return {
symbol: stock.symbol,
name: stock.name,
sector: stock.sector,
isFnO: stock.isFnO,
ltp,
dayChgPct,
distFrom52wPct: distFromHighPct,
distFrom20EmaPct,
atrPct,
squeezeRatio,
isSqueeze,
rsi14,
upDownVolRatio,
turnoverCr,
clvPct,
ret5dPct,
volRatio,
rs20d,
rs60d,
fundStatus,
fundPosCount: fund.pos,
fundNewsCount: fund.total,
compositeScore,
groups,
};
}, 8, 120);
const items = scanned
.filter(r => r.status === 'fulfilled' && r.value)
.map(r => r.value)
.sort((a, b) => b.compositeScore - a.compositeScore || b.rs20d - a.rs20d);
return {
universeSize: UNIVERSE.length,
scannedCount,
nifty20dPct: Number(nifty20dPct.toFixed(2)),
nifty60dPct: Number(nifty60dPct.toFixed(2)),
count: items.length,
items,
generatedAt: new Date().toISOString(),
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
const data = await runCombinationalClassifier();
if (data.items.length > 0) {
memCache = { data, ts: now };
}
return res.json({ ok: true, cached: false, ...(data.items.length > 0 ? data : (memCache.data || data)) });
} catch (e) {
if (memCache.data) {
return res.json({ ok: true, cached: true, stale: true, ...memCache.data });
}
return res.status(500).json({ ok: false, error: e.message, items: new Array() });
}
}