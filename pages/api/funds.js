const { safeFetch, pacedMap } = require('../../lib/safeFetch');

let memCache = { data: null, ts: 0 };
const MEM_TTL = 15 * 60 * 1000;

const YF_HOSTS = [
  ['query1', 'finance', 'yahoo', 'com'].join('.'),
  ['query2', 'finance', 'yahoo', 'com'].join('.'),
];
const yfChartUrl = (host, sym) =>
  'https://' + host + '/v8/finance/chart/' + encodeURIComponent(sym) + '?interval=1d&range=1y';

const MF_HOST = ['api', 'mfapi', 'in'].join('.');
const mfSchemeUrl = code => 'https://' + MF_HOST + '/mf/' + code;

const NSE_ETFS = [
  { symbol: 'NIFTYBEES',  name: 'Nippon India ETF Nifty 50 BeES',     category: 'Index',         benchmark: 'NIFTY 50 TRI',     aumCr: 34250 , terPct: 0.04 },
  { symbol: 'BANKBEES',   name: 'Nippon India ETF Nifty Bank BeES',   category: 'Index',         benchmark: 'NIFTY Bank TRI',   aumCr: 7480  , terPct: 0.19 },
  { symbol: 'JUNIORBEES', name: 'Nippon India ETF Nifty Next 50',     category: 'Index',         benchmark: 'NIFTY Next 50',    aumCr: 5920  , terPct: 0.17 },
  { symbol: 'MID150BEES', name: 'Nippon India ETF Nifty Midcap 150',  category: 'Index',         benchmark: 'NIFTY Midcap 150', aumCr: 2340  , terPct: 0.21 },
  { symbol: 'ITBEES',     name: 'Nippon India ETF Nifty IT',          category: 'Sectoral',      benchmark: 'NIFTY IT TRI',     aumCr: 2890  , terPct: 0.22 },
  { symbol: 'PHARMABEES', name: 'Nippon India ETF Nifty Pharma',      category: 'Sectoral',      benchmark: 'NIFTY Pharma TRI', aumCr: 980   , terPct: 0.21 },
  { symbol: 'AUTOBEES',   name: 'Nippon India ETF Nifty Auto',        category: 'Sectoral',      benchmark: 'NIFTY Auto TRI',   aumCr: 640   , terPct: 0.22 },
  { symbol: 'PSUBNKBEES', name: 'Nippon India ETF Nifty PSU Bank',    category: 'Sectoral',      benchmark: 'NIFTY PSU Bank',   aumCr: 2410  , terPct: 0.49 },
  { symbol: 'CPSEETF',    name: 'CPSE ETF (Central PSE Basket)',      category: 'Sectoral',      benchmark: 'NIFTY CPSE TRI',   aumCr: 38600 , terPct: 0.07 },
  { symbol: 'GOLDBEES',   name: 'Nippon India ETF Gold BeES',         category: 'Gold & Silver', benchmark: 'Domestic Gold',    aumCr: 15800 , terPct: 0.79 },
  { symbol: 'SILVERBEES', name: 'Nippon India Silver ETF',            category: 'Gold & Silver', benchmark: 'Domestic Silver',  aumCr: 6150  , terPct: 0.56 },
  { symbol: 'MON100',     name: 'Motilal Oswal Nasdaq 100 ETF',       category: 'Global',        benchmark: 'NASDAQ 100 (INR)', aumCr: 8940  , terPct: 0.58 },
  { symbol: 'MAFANG',     name: 'Mirae Asset NYSE FANG+ ETF',         category: 'Global',        benchmark: 'NYSE FANG+ (INR)', aumCr: 2780  , terPct: 0.66 },
  { symbol: 'LIQUIDBEES', name: 'Nippon India ETF Liquid BeES',       category: 'Liquid',        benchmark: 'Nifty 1D Rate',    aumCr: 12900 , terPct: 0.69 },
];

const DIRECT_MFS = [
  { code: '122639', name: 'Parag Parikh Flexi Cap Fund - Direct Growth',        category: 'Flexi Cap',   amc: 'PPFAS',         aumCr: 88450 , terPct: 0.63 },
  { code: '118989', name: 'HDFC Flexi Cap Fund - Direct Growth',                category: 'Flexi Cap',   amc: 'HDFC MF',       aumCr: 67820 , terPct: 0.74 },
  { code: '120503', name: 'JM Flexicap Fund - Direct Growth',                   category: 'Flexi Cap',   amc: 'JM Financial',  aumCr: 5420  , terPct: 0.51 },
  { code: '118834', name: 'Mirae Asset Large & Midcap Fund - Direct Growth',    category: 'Large & Mid', amc: 'Mirae Asset',   aumCr: 39640 , terPct: 0.54 },
  { code: '120586', name: 'ICICI Prudential Large & Mid Cap - Direct Growth',   category: 'Large & Mid', amc: 'ICICI Pru',     aumCr: 18910 , terPct: 0.78 },
  { code: '127042', name: 'Motilal Oswal Midcap Fund - Direct Growth',          category: 'Mid Cap',     amc: 'Motilal Oswal', aumCr: 26350 , terPct: 0.70 },
  { code: '118968', name: 'HDFC Mid-Cap Opportunities Fund - Direct Growth',    category: 'Mid Cap',     amc: 'HDFC MF',       aumCr: 76900 , terPct: 0.76 },
  { code: '119775', name: 'Kotak Emerging Equity Fund - Direct Growth',         category: 'Mid Cap',     amc: 'Kotak MF',      aumCr: 51480 , terPct: 0.47 },
  { code: '118778', name: 'Nippon India Small Cap Fund - Direct Growth',        category: 'Small Cap',   amc: 'Nippon India',  aumCr: 61840 , terPct: 0.68 },
  { code: '125497', name: 'SBI Small Cap Fund - Direct Growth',                 category: 'Small Cap',   amc: 'SBI MF',        aumCr: 33420 , terPct: 0.72 },
  { code: '130503', name: 'Quant Small Cap Fund - Direct Growth',               category: 'Small Cap',   amc: 'Quant MF',      aumCr: 26910 , terPct: 0.64 },
  { code: '120334', name: 'ICICI Prudential Multi-Asset Fund - Direct Growth',  category: 'Multi-Asset', amc: 'ICICI Pru',     aumCr: 53760 , terPct: 0.66 },
  { code: '120716', name: 'UTI Nifty 50 Index Fund - Direct Growth',            category: 'Index Fund',  amc: 'UTI MF',        aumCr: 21450 , terPct: 0.18 },
  { code: '120684', name: 'HDFC Index Fund - Nifty 50 Plan - Direct Growth',    category: 'Index Fund',  amc: 'HDFC MF',       aumCr: 19380 , terPct: 0.20 },
];

async function fetchEtfQuote(etf) {
  for (const host of YF_HOSTS) {
    try {
      const res = await safeFetch(yfChartUrl(host, etf.symbol + '.NS'), {
        timeout: 5500,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
          'Accept': 'application/json',
        },
      });
      if (!res.ok) continue;
      const json = await res.json();
      const result = json?.chart?.result?.at(0);
      const quote = result?.indicators?.quote?.at(0);
      const rawTs = result?.timestamp || new Array();
      const rawCloses = quote?.close || new Array();
      const rawVols = quote?.volume || new Array();

      const dayMap = new Map();
      for (let i = 0; i < rawCloses.length; i++) {
        const c = rawCloses.at(i);
        if (typeof c !== 'number' || !Number.isFinite(c) || c <= 0) continue;
        const dk = rawTs.at(i)
          ? new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date(rawTs.at(i) * 1000))
          : ('idx-' + i);
        dayMap.set(dk, { c, v: typeof rawVols.at(i) === 'number' ? rawVols.at(i) : 0 });
      }
      const rows = Array.from(dayMap.values());
      if (rows.length < 22) continue;

      const closes = rows.map(r => r.c);
      const vols = rows.map(r => r.v).filter(v => v > 0);
      const ltp = Number(closes.at(-1).toFixed(2));
      const prev = closes.length > 1 ? closes.at(-2) : ltp;
      const dayChgPct = prev > 0 ? Number((((ltp - prev) / prev) * 100).toFixed(2)) : 0;

      const calcRet = barsBack => {
        if (closes.length <= barsBack) return null;
        const base = closes.at(-(barsBack + 1));
        return base > 0 ? Number((((ltp - base) / base) * 100).toFixed(2)) : null;
      };

      const ret1mPct = calcRet(21);
      const ret3mPct = calcRet(63);
      const ret6mPct = calcRet(126);
      const ret1yPct = calcRet(Math.min(248, closes.length - 1));

      const volSlice = vols.slice(-21, -1);
      const avgVol20 = volSlice.length >= 5 ? volSlice.reduce((s, v) => s + v, 0) / volSlice.length : (vols.at(-1) || 0);
      const turnoverCr = Number(((avgVol20 * ltp) / 10000000).toFixed(2));
      const liqTier = turnoverCr >= 15 ? 'HIGH LIQ' : turnoverCr >= 3 ? 'MODERATE' : 'LOW LIQ';

      return {
        symbol: etf.symbol,
        name: etf.name,
        category: etf.category,
        benchmark: etf.benchmark,
        aumCr: etf.aumCr,
        terPct: etf.terPct,
        ltp,
        dayChgPct,
        ret1mPct,
        ret3mPct,
        ret6mPct,
        ret1yPct,
        turnoverCr,
        liqTier,
      };
    } catch {}
  }
  return null;
}

function findNavAtDaysAgo(navList, daysAgo) {
  if (!Array.isArray(navList) || navList.length === 0) return null;
  const targetMs = Date.now() - daysAgo * 86400 * 1000;
  for (const entry of navList) {
    const parts = String(entry.date || '').split('-');
    if (parts.length !== 3) continue;
    const ms = Date.UTC(Number(parts.at(2)), Number(parts.at(1)) - 1, Number(parts.at(0)));
    if (ms <= targetMs) {
      const val = parseFloat(entry.nav);
      return Number.isFinite(val) && val > 0 ? val : null;
    }
  }
  const oldest = parseFloat(navList.at(-1)?.nav);
  return Number.isFinite(oldest) && oldest > 0 ? oldest : null;
}

async function fetchMfScheme(mf) {
  try {
    const res = await safeFetch(mfSchemeUrl(mf.code), {
      timeout: 5500,
      headers: { Accept: 'application/json' },
    });
    if (!res.ok) return null;
    const json = await res.json();
    const list = Array.isArray(json?.data) ? json.data : new Array();
    if (list.length < 20) return null;

    const latestNav = parseFloat(list.at(0)?.nav);
    const prevNav = parseFloat(list.at(1)?.nav);
    if (!Number.isFinite(latestNav) || latestNav <= 0) return null;

    const dayChgPct = Number.isFinite(prevNav) && prevNav > 0
      ? Number((((latestNav - prevNav) / prevNav) * 100).toFixed(2))
      : 0;

    const calcRet = past => (past && past > 0 ? Number((((latestNav - past) / past) * 100).toFixed(2)) : null);

    return {
      code: mf.code,
      name: mf.name,
      category: mf.category,
      amc: mf.amc,
      aumCr: mf.aumCr,
      terPct: mf.terPct,
      nav: Number(latestNav.toFixed(2)),
      navDate: list.at(0)?.date || '--',
      dayChgPct,
      ret1mPct: calcRet(findNavAtDaysAgo(list, 30)),
      ret3mPct: calcRet(findNavAtDaysAgo(list, 91)),
      ret6mPct: calcRet(findNavAtDaysAgo(list, 182)),
      ret1yPct: calcRet(findNavAtDaysAgo(list, 365)),
    };
  } catch {
    return null;
  }
}

async function buildFundsSnapshot() {
  const [etfRes, mfRes] = await Promise.all([
    pacedMap(NSE_ETFS, fetchEtfQuote, 5, 120),
    pacedMap(DIRECT_MFS, fetchMfScheme, 5, 120),
  ]);

  const etfs = etfRes
    .filter(r => r.status === 'fulfilled' && r.value)
    .map(r => r.value)
    .sort((a, b) => b.aumCr - a.aumCr);

  const mutualFunds = mfRes
    .filter(r => r.status === 'fulfilled' && r.value)
    .map(r => r.value)
    .sort((a, b) => (b.ret1yPct ?? -999) - (a.ret1yPct ?? -999));

  return {
    etfCount: etfs.length,
    mfCount: mutualFunds.length,
    etfs,
mutualFunds,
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
const data = await buildFundsSnapshot();
if (data.etfs.length > 0 || data.mutualFunds.length > 0) {
memCache = { data, ts: now };
}
return res.json({ ok: true, cached: false, ...(data.etfs.length > 0 || data.mutualFunds.length > 0 ? data : (memCache.data || data)) });
} catch (e) {
if (memCache.data) {
return res.json({ ok: true, cached: true, stale: true, ...memCache.data });
}
return res.status(500).json({ ok: false, error: e.message, etfs: new Array(), mutualFunds: new Array() });
}
}