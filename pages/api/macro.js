let cache = { data: null, ts: 0 };
const TTL = 72 * 60 * 60 * 1000; // 6 hours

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

  const [gdp, cpi, reserves, usdInr] = await Promise.all([
    fetchWorldBankIndicator('NY.GDP.MKTP.KD.ZG').catch(() => null),
    fetchWorldBankIndicator('FP.CPI.TOTL.ZG').catch(() => null),
    fetchWorldBankIndicator('FI.RES.TOTL.CD').catch(() => null),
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

  const data = {
    liveOverrides,
    usdInr,
    updatedAt: new Date().toISOString(),
  };

  if (Object.keys(liveOverrides).length > 0) {
    cache = { data, ts: now };
  }

  return res.json({ ok: true, cached: false, ...data });
}