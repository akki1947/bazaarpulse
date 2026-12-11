const { safeFetch, pacedMap } = require('../../lib/safeFetch');

let memCache = { data: null, ts: 0 };
const MEM_TTL = 15 * 60 * 1000;

const YAHOO_HOSTS = [
  ['query1', 'finance', 'yahoo', 'com'].join('.'),
  ['query2', 'finance', 'yahoo', 'com'].join('.'),
];
const chartUrl = (host, sym) =>
  'https://' + host + '/v8/finance/chart/' + encodeURIComponent(sym) + '?interval=1d&range=6mo';

const FNO_UNIVERSE = [
  { symbol: 'RELIANCE',   name: 'Reliance Industries',    sector: 'Energy & Telecom' },
  { symbol: 'TCS',        name: 'Tata Consultancy Serv.', sector: 'IT Services' },
  { symbol: 'HDFCBANK',   name: 'HDFC Bank',              sector: 'Banking' },
  { symbol: 'ICICIBANK',  name: 'ICICI Bank',             sector: 'Banking' },
  { symbol: 'BHARTIARTL', name: 'Bharti Airtel',          sector: 'Telecom' },
  { symbol: 'SBIN',       name: 'State Bank of India',    sector: 'PSU Banking' },
  { symbol: 'INFY',       name: 'Infosys',                sector: 'IT Services' },
  { symbol: 'LT',         name: 'Larsen & Toubro',        sector: 'Infra & Engg' },
  { symbol: 'ITC',        name: 'ITC Ltd',                sector: 'FMCG' },
  { symbol: 'BAJFINANCE', name: 'Bajaj Finance',          sector: 'NBFC' },
  { symbol: 'AXISBANK',   name: 'Axis Bank',              sector: 'Banking' },
  { symbol: 'KOTAKBANK',  name: 'Kotak Mahindra Bank',    sector: 'Banking' },
  { symbol: 'SUNPHARMA',  name: 'Sun Pharmaceutical',     sector: 'Pharma' },
  { symbol: 'MARUTI',     name: 'Maruti Suzuki India',    sector: 'Automobiles' },
  { symbol: 'M&M',        name: 'Mahindra & Mahindra',    sector: 'Automobiles' },
  { symbol: 'TITAN',      name: 'Titan Company',          sector: 'Consumer' },
  { symbol: 'NTPC',       name: 'NTPC Ltd',               sector: 'Power' },
  { symbol: 'ONGC',       name: 'ONGC Ltd',               sector: 'Oil & Gas' },
  { symbol: 'ADANIPORTS', name: 'Adani Ports & SEZ',      sector: 'Logistics' },
  { symbol: 'BEL',        name: 'Bharat Electronics',     sector: 'Defence' },
  { symbol: 'HAL',        name: 'Hindustan Aeronautics',  sector: 'Defence' },
  { symbol: 'TRENT',      name: 'Trent Ltd',              sector: 'Retail' },
  { symbol: 'JSWSTEEL',   name: 'JSW Steel',              sector: 'Metals' },
  { symbol: 'TATASTEEL',  name: 'Tata Steel',             sector: 'Metals' },
  { symbol: 'HINDALCO',   name: 'Hindalco Industries',    sector: 'Metals' },
  { symbol: 'BAJAJ-AUTO', name: 'Bajaj Auto',             sector: 'Automobiles' },
  { symbol: 'TVSMOTOR',   name: 'TVS Motor Company',      sector: 'Automobiles' },
  { symbol: 'CIPLA',      name: 'Cipla Ltd',              sector: 'Pharma' },
  { symbol: 'DLF',        name: 'DLF Ltd',                sector: 'Real Estate' },
  { symbol: 'INDIGO',     name: 'InterGlobe Aviation',    sector: 'Aviation' },
];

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

async function fetchSeries(yahooSym) {
  for (const host of YAHOO_HOSTS) {
    try {
      const res = await safeFetch(chartUrl(host, yahooSym), {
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
      const rawCloses = quote?.close || new Array();
      const rawHighs = quote?.high || new Array();
      const rawVols = quote?.volume || new Array();
      if (!Array.isArray(rawCloses) || rawCloses.length < 30) continue;

      const closes = new Array();
      const highs = new Array();
      const vols = new Array();
      for (let i = 0; i < rawCloses.length; i++) {
        const c = rawCloses.at(i);
        if (typeof c === 'number' && Number.isFinite(c) && c > 0) {
          closes.push(c);
          highs.push(typeof rawHighs.at(i) === 'number' ? rawHighs.at(i) : c);
          vols.push(typeof rawVols.at(i) === 'number' ? rawVols.at(i) : 0);
        }
      }
      if (closes.length < 30) continue;
      return { closes, highs, vols, meta: result?.meta || {} };
    } catch {}
  }
  return null;
}

async function runScanner() {
  const niftySeries = await fetchSeries('^NSEI');
  let nifty20dPct = 0;
  if (niftySeries && niftySeries.closes.length >= 21) {
    const nNow = niftySeries.closes.at(-1);
    const n20 = niftySeries.closes.at(-21);
    if (n20 > 0) nifty20dPct = ((nNow - n20) / n20) * 100;
  }

  const deadline = Date.now() + 8000;
  const scanned = await pacedMap(FNO_UNIVERSE, async stock => {
    if (Date.now() > deadline) return null;
    const series = await fetchSeries(stock.symbol + '.NS');
    if (!series) return null;

    const { closes, highs, vols, meta } = series;
    const ltp = Number((meta?.regularMarketPrice || closes.at(-1)).toFixed(2));
    const prevClose = closes.length > 1 ? closes.at(-2) : ltp;
    const dayChgPct = prevClose > 0 ? Number((((ltp - prevClose) / prevClose) * 100).toFixed(2)) : 0;

    const swingHigh = Math.max(...highs, meta?.fiftyTwoWeekHigh || 0);
    const distFromHighPct = swingHigh > 0 ? Number((((swingHigh - ltp) / swingHigh) * 100).toFixed(2)) : 99;

    const ema20 = computeEma(closes, 20);
    const sma50 = computeSma(closes, 50) || computeSma(closes, 30);
    const distFrom20EmaPct = ema20 && ema20 > 0 ? Number((((ltp - ema20) / ema20) * 100).toFixed(2)) : null;

    const validVols = vols.filter(v => v > 0);
    const istNow = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const istMins = istNow.getHours() * 60 + istNow.getMinutes();
    const isMarketOpenIst = istNow.getDay() >= 1 && istNow.getDay() <= 5 && istMins >= 555 && istMins < 935;
    const refVol = isMarketOpenIst && validVols.length >= 2 ? (validVols.at(-2) || 0) : (validVols.at(-1) || 0);
    const baselineEnd = isMarketOpenIst ? -2 : -1;
    const baselineSlice = validVols.slice(baselineEnd - 20, baselineEnd);
    const avgVol20 = baselineSlice.length >= 6
      ? baselineSlice.reduce((s, v) => s + v, 0) / baselineSlice.length
      : 0;
    const volRatio = avgVol20 > 0 ? Number((refVol / avgVol20).toFixed(2)) : 1;

    const close20Ago = closes.length >= 21 ? closes.at(-21) : closes.at(0);
    const stock20dPct = close20Ago > 0 ? ((ltp - close20Ago) / close20Ago) * 100 : 0;
    const rsVsNifty = Number((stock20dPct - nifty20dPct).toFixed(2));

    const setups = new Array();
    if (distFromHighPct <= 4.5 && (volRatio >= 1.15 || dayChgPct >= 0.4)) {
      setups.push('breakout52w');
    }
    if (ema20 && sma50 && ltp >= sma50 * 0.98 && distFrom20EmaPct !== null && distFrom20EmaPct >= -2.5 && distFrom20EmaPct <= 2.5) {
      setups.push('pullback20ema');
    }
    if (rsVsNifty >= 2.0 && (!sma50 || ltp >= sma50 * 0.97)) {
      setups.push('rsleader');
    }

    return {
      symbol: stock.symbol,
      name: stock.name,
      sector: stock.sector,
      ltp,
      dayChgPct,
      high52w: Number(swingHigh.toFixed(2)),
      distFrom52wPct: distFromHighPct,
      ema20: ema20 ? Number(ema20.toFixed(2)) : null,
      distFrom20EmaPct,
      volRatio,
      rsVsNifty,
      setups,
    };
  }, 10, 60);

  const hits = scanned
    .filter(r => r.status === 'fulfilled' && r.value && r.value.setups.length > 0)
    .map(r => r.value)
    .sort((a, b) => (b.setups.includes('breakout52w') ? 1 : 0) - (a.setups.includes('breakout52w') ? 1 : 0) || b.rsVsNifty - a.rsVsNifty || b.volRatio - a.volRatio);

  return {
    universeSize: FNO_UNIVERSE.length,
    nifty20dPct: Number(nifty20dPct.toFixed(2)),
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