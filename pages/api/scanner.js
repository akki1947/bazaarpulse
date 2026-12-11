const { safeFetch, pacedMap } = require('../../lib/safeFetch');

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
  'TORNTPHARM','AUROPHARMA','ZYDUSLIFE','ALKEM','BIOCON','APOLLOHOSP','MAXHEALTH','FORTIS','LALPATHLAB','SYNGENE',
  'BANKBARODA','PNB','CANBK','UNIONBANK','INDUSINDBK','FEDERALBNK','IDFCFIRSTB','AUBANK','BANDHANBNK','RBLBANK',
  'MUTHOOTFIN','MANAPPURAM','SBICARD','HDFCAMC','ICICIGI','ICICIPRULI','MFSL','CDSL','MCX','BSE',
  'VEDL','COALINDIA','NMDC','SAIL','NATIONALUM','JINDALSTEL','HINDZINC','GAIL','IOC','BPCL',
  'HINDPETRO','PETRONET','IGL','MGL','TATAPOWER','ADANIGREEN','ADANIPOWER','JSWENERGY','NHPC','SJVN',
  'IRFC','RVNL','CONCOR','MAZDOCK','COCHINSHIP','BHARATFORG','ASHOKLEY','MOTHERSON','EXIDEIND','AMARAJABAT',
  'BALKRISIND','MRF','APOLLOTYRE','BOSCHLTD','UNOMINDA','SONACOMS','PERSISTENT','COFORGE','MPHASIS','LTIM',
  'LTTS','KPITTECH','TATAELXSI','OFSS','NAUKRI','ZOMATO','POLICYBZR','PAYTM','NYKAA','DMART',
  'JUBLFOOD','DEVYANI','UNITDSPR','UBL','MCDOWELL-N','PAGEIND','ABFRL','BATAINDIA','KALYANKJIL','PIIND',
  'UPL','SRF','NAVINFLUOR','DEEPAKNTR','TATACHEM','CHAMBLFERT','COROMANDEL','ATUL','AARTIIND','OBEROIRLTY',
  'GODREJPROP','PRESTIGE','PHOENIXLTD','BRIGADE','AMBUJACEM','ACC','SHREECEM','DALBHARAT','RAMCOCEM','JKCEMENT',
  'IDEA','INDUSTOWER','TATACOMM','PVRINOX','SUNTV','ZEEL','GMRAIRPORT','IRB','NCC','KEC'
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
async function runScanner() {
const niftySeries = await fetchSeries('^NSEI');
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
const deadline = Date.now() + 7800;
let scannedCount = 0;
const scanned = await pacedMap(NIFTY200_UNIVERSE, async stock => {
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
const volRatio = avgVol20 > 0 ? Number((refVol / avgVol20).toFixed(2)) : 1;
const close5Ago = closes.length >= 6 ? closes.at(-6) : closes.at(0);
const ret5dPct = close5Ago > 0 ? Number((((ltp - close5Ago) / close5Ago) * 100).toFixed(2)) : 0;
const close20Ago = closes.length >= 21 ? closes.at(-21) : closes.at(0);
const stock20dPct = close20Ago > 0 ? ((ltp - close20Ago) / close20Ago) * 100 : 0;
const rs20d = Number((stock20dPct - nifty20dPct).toFixed(2));
const close60Ago = closes.length >= 61 ? closes.at(-61) : closes.at(0);
const stock60dPct = close60Ago > 0 ? ((ltp - close60Ago) / close60Ago) * 100 : 0;
const rs60d = Number((stock60dPct - nifty60dPct).toFixed(2));
const setups = new Array();
// 1. BREAKOUT: Within 3.5% of 6M high, volume >= 1.35x, RSI(14) 55-78, ADX(14) >= 18
if (
distFromHighPct <= 3.5 &&
volRatio >= 1.35 &&
dayChgPct >= 0 &&
(rsi14 === null || (rsi14 >= 54 && rsi14 <= 79)) &&
(adx14 === null || adx14 >= 18)
) {
setups.push('breakout');
}
// 2. PULLBACK: Uptrend above 50-DMA, within -2.2% to +1.8% of 20-EMA, controlled volume (<= 1.15x), RSI(14) 42-62
if (
ema20 && sma50 &&
ltp >= sma50 &&
distFrom20EmaPct !== null && distFrom20EmaPct >= -2.2 && distFrom20EmaPct <= 1.8 &&
volRatio <= 1.15 &&
(rsi14 === null || (rsi14 >= 42 && rsi14 <= 63))
) {
setups.push('pullback');
}
// 3. SWING (Momentum burst): 5D return >= +2.8%, above 10-EMA & 20-EMA, strong close (CLV >= 65%), RSI(14) 54-77
if (
ema10 && ema20 &&
ltp > ema10 && ltp > ema20 &&
ret5dPct >= 2.8 &&
clvPct >= 65 &&
(rsi14 === null || (rsi14 >= 54 && rsi14 <= 77))
) {
setups.push('swing');
}
// 4. POSITIONAL (Multi-week trend leader): Golden alignment (Price > 50-DMA > 100-DMA), 60D RS >= +5%, ADX >= 20
if (
sma50 && sma100 &&
ltp > sma50 &&
sma50 >= sma100 * 0.99 &&
rs60d >= 5.0 &&
distFromHighPct <= 8.5 &&
(adx14 === null || adx14 >= 20)
) {
setups.push('positional');
}
// Strictly return ONLY stocks qualified for at least one primary setup
if (setups.length === 0) return null;
// Map qualified setups into Trading Approach Horizons (strictly among qualified setups)
const horizons = new Array();
// Short-term trade (2-10 days): Breakout or Swing momentum with clean range/volume
if ((setups.includes('breakout') || setups.includes('swing')) && (volRatio >= 1.15 || clvPct >= 68)) {
horizons.push('shortterm');
}
// Swing trade (2-6 weeks): Breakout, Pullback, or Swing in healthy trend & non-extreme RSI
if ((setups.includes('breakout') || setups.includes('pullback') || setups.includes('swing')) && (!sma50 || ltp >= sma50) && (rsi14 === null || rsi14 <= 75)) {
horizons.push('swing2to6w');
}
// Long-term investment (6-12 months): Positional trend leader with strong 60D RS & non-overbought RSI
if (setups.includes('positional') && rs60d >= 6.0 && (rsi14 === null || rsi14 <= 75)) {
horizons.push('longterm');
}
return {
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
};
}, 18, 35);
const hits = scanned
.filter(r => r.status === 'fulfilled' && r.value && r.value.setups.length > 0)
.map(r => r.value)
.sort((a, b) =>
(b.setups.includes('breakout') ? 1 : 0) - (a.setups.includes('breakout') ? 1 : 0) ||
b.rsVsNifty - a.rsVsNifty ||
b.volRatio - a.volRatio
);
return {
universeSize: NIFTY200_UNIVERSE.length,
scannedCount,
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