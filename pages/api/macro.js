let cache = { data: null, ts: 0 };
const TTL = 72 * 60 * 60 * 1000;

async function fetchWorldBankIndicator(indicator) {
  const url = ['https:/', 'api.worldbank.org', 'v2', 'country', 'IND', 'indicator', `${indicator}?format=json&mrv=2`].join('/');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('WB ' + res.status);
  const json = await res.json();
  const rows = Array.isArray(json) && Array.isArray(json.at(1)) ? json.at(1) : [];
  const valid = rows.filter(r => r && r.value !== null && r.value !== undefined);
  if (valid.length === 0) return null;
  const latest = valid.at(0);
  const prev = valid.at(1) || latest;
  return {
    value: Number(latest.value),
    prevValue: Number(prev.value),
    year: latest.date,
    prevYear: prev.date,
  };
}

async function fetchFredYoY(seriesId) {
  const url = ['https:/', 'fred.stlouisfed.org', 'graph', 'fredgraph.csv?id=' + seriesId].join('/');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('FRED ' + res.status);
  const csv = await res.text();
  const lines = csv.trim().split('\n').slice(1).map(l => l.split(',')).filter(p => p.length >= 2 && p.at(1) !== '.');
  if (lines.length < 14) return null;
  const latest = lines.at(-1);
  const prevMonth = lines.at(-2);
  const yearAgo = lines.at(-13);
  const prevYearAgo = lines.at(-14);
  const latestVal = parseFloat(latest.at(1));
  const yearAgoVal = parseFloat(yearAgo.at(1));
  const prevVal = parseFloat(prevMonth.at(1));
  const prevYearAgoVal = parseFloat(prevYearAgo.at(1));
  if (!yearAgoVal || !prevYearAgoVal) return null;
  const yoy = ((latestVal - yearAgoVal) / yearAgoVal) * 100;
  const prevYoy = ((prevVal - prevYearAgoVal) / prevYearAgoVal) * 100;
  return { yoy, prevYoy, date: latest.at(0) };
}

async function fetchFredLatest(seriesId) {
  const url = ['https:/', 'fred.stlouisfed.org', 'graph', 'fredgraph.csv?id=' + seriesId].join('/');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('FRED ' + res.status);
  const csv = await res.text();
  const lines = csv.trim().split('\n').slice(1).map(l => l.split(',')).filter(p => p.length >= 2 && p.at(1) !== '.');
  if (lines.length < 2) return null;
  const latest = lines.at(-1);
  const prev = lines.at(-2);
  return { val: parseFloat(latest.at(1)), prevVal: parseFloat(prev.at(1)), date: latest.at(0) };
}

async function fetchLiveInr() {
  const url = ['https:/', '://er-api.com', 'v6', 'latest', 'USD'].join('/');
  const res = await fetch(url, { signal: AbortSignal.timeout(6000) });
  if (!res.ok) return null;
  const d = await res.json();
  return d?.rates?.INR ? Number(d.rates.INR).toFixed(2) : null;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=259200, stale-while-revalidate=604800');

  const now = Date.now();
  if (req.query.refresh !== '1' && cache.data && now - cache.ts < TTL) {
    return res.json({ ok: true, cached: true, ...cache.data });
  }

  const [gdp, cpi, reserves, wpi, iip, repo, usdInr] = await Promise.all([
    fetchWorldBankIndicator('NY.GDP.MKTP.KD.ZG').catch(() => null),
    fetchWorldBankIndicator('FP.CPI.TOTL.ZG').catch(() => null),
    fetchWorldBankIndicator('FI.RES.TOTL.CD').catch(() => null),
    fetchFredYoY('WPIATT01INM661N').catch(() => null),
    fetchFredYoY('INDPROINDMISMEI').catch(() => null),
    fetchFredLatest('IRSTCI01INM156N').catch(() => null),
    fetchLiveInr().catch(() => null),
  ]);

  const liveOverrides = {};

  if (gdp) {
    liveOverrides.gdp = {
      value: gdp.value.toFixed(1) + '%',
      prev: gdp.prevValue.toFixed(1) + '% (' + gdp.prevYear + ')',
      period: 'FY ' + gdp.year,
      trend: gdp.value >= gdp.prevValue ? 'up' : 'down',
      source: 'World Bank / MoSPI',
    };
  }

  if (cpi) {
    liveOverrides.cpi = {
      value: cpi.value.toFixed(2) + '%',
      prev: cpi.prevValue.toFixed(2) + '% (' + cpi.prevYear + ')',
      period: 'Annual ' + cpi.year,
      trend: cpi.value <= cpi.prevValue ? 'down' : 'up',
      status: cpi.value <= 6 ? 'normal' : 'warning',
      source: 'World Bank / MoSPI',
    };
  }

  if (wpi) {
    liveOverrides.wpi = {
      value: wpi.yoy.toFixed(2) + '%',
      prev: wpi.prevYoy.toFixed(2) + '% prev',
      period: wpi.date.slice(0, 7),
      trend: wpi.yoy <= wpi.prevYoy ? 'down' : 'up',
      status: wpi.yoy <= 5 ? 'normal' : 'warning',
      source: 'FRED / DPIIT',
    };
  }

  if (iip) {
    liveOverrides.iip = {
      value: iip.yoy.toFixed(1) + '%',
      prev: iip.prevYoy.toFixed(1) + '% prev',
      period: iip.date.slice(0, 7),
      trend: iip.yoy >= iip.prevYoy ? 'up' : 'down',
      status: iip.yoy >= 3 ? 'normal' : 'warning',
      source: 'FRED / MoSPI',
    };
  }

  if (repo) {
    liveOverrides['repo-rate'] = {
      value: repo.val.toFixed(2) + '%',
      prev: repo.prevVal.toFixed(2) + '% prev',
      period: repo.date.slice(0, 7),
      trend: repo.val < repo.prevVal ? 'down' : repo.val > repo.prevVal ? 'up' : 'flat',
      source: 'FRED / RBI Rate',
    };
  }

  if (reserves) {
    const billions = (reserves.value / 1e9).toFixed(1);
    const prevBillions = (reserves.prevValue / 1e9).toFixed(1);
    liveOverrides['forex-reserve'] = {
      value: '$' + billions + 'B',
      prev: '$' + prevBillions + 'B' + (usdInr ? ' · ₹' + usdInr + '/USD' : ''),
      period: 'Live / ' + reserves.year,
      trend: reserves.value >= reserves.prevValue ? 'up' : 'down',
      source: 'World Bank / RBI',
    };
  }

  const data = { liveOverrides, usdInr, updatedAt: new Date().toISOString() };
  if (Object.keys(liveOverrides).length > 0) {
    cache = { data, ts: now };
  }

  return res.json({ ok: true, cached: false, ...data });
}