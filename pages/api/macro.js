const xml2js = require('xml2js');

let cache = { data: null, ts: 0 };
const TTL = 6 * 60 * 60 * 1000; // 6 hours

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

async function fetchRssMetric(query, regex, formatFn) {
  const rssUrl = ['https:/', '://google.com', 'rss', 'search?q=' + encodeURIComponent(query) + '&hl=en-IN&gl=IN&ceid=IN:en'].join('/');
  const res = await fetch(rssUrl, {
    signal: AbortSignal.timeout(8000),
    headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' },
  });
  if (!res.ok) return null;
  const xml = await res.text();
  const parsed = await xml2js.parseStringPromise(xml, { explicitArray: false, strict: false });
  const rawItems = parsed?.RSS?.CHANNEL?.ITEM || parsed?.rss?.channel?.item || [];
  const items = Array.isArray(rawItems) ? rawItems : [rawItems];

  for (const item of items.slice(0, 10)) {
    const title = String(item?.TITLE?._ || item?.TITLE || item?.title?._ || item?.title || '');
    const pub = String(item?.PUBDATE || item?.pubDate || '');
    const m = title.match(regex);
    if (m) {
      const d = pub ? new Date(pub) : new Date();
      const period = isNaN(d.getTime()) ? 'Latest' : d.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
      const parts = title.split(' - ');
      const source = parts.length > 1 ? parts.at(-1).trim() : 'Live RSS';
      return {
        value: formatFn(m),
        period,
        source,
      };
    }
  }
  return null;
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
  res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=43200');

  const now = Date.now();
  if (req.query.refresh !== '1' && cache.data && now - cache.ts < TTL) {
    return res.json({ ok: true, cached: true, ...cache.data });
  }

  const [gdp, cpi, reserves, repoLive, wpiLive, iipLive, gstLive, usdInr] = await Promise.all([
    fetchWorldBankIndicator('NY.GDP.MKTP.KD.ZG').catch(() => null),
    fetchWorldBankIndicator('FP.CPI.TOTL.ZG').catch(() => null),
    fetchWorldBankIndicator('FI.RES.TOTL.CD').catch(() => null),
    fetchRssMetric(
      'RBI repo rate percent MPC',
      /repo rate[^0-9]{0,25}(\d+\.\d+)\s*%/i,
      m => m.at(1) + '%'
    ).catch(() => null),
    fetchRssMetric(
      'India WPI wholesale inflation percent MoSPI',
      /(?:wpi|wholesale inflation)[^0-9-]{0,25}(-?\d+\.\d+)\s*%/i,
      m => m.at(1) + '%'
    ).catch(() => null),
    fetchRssMetric(
      'India IIP industrial output growth percent MoSPI',
      /(?:iip|industrial output|industrial production)[^0-9-]{0,25}(-?\d+\.\d+)\s*%/i,
      m => m.at(1) + '%'
    ).catch(() => null),
    fetchRssMetric(
      'India GST collection lakh crore',
      /(?:₹|rs\.?)\s*(\d+\.\d+)\s*(?:lakh\s*crore|l\s*cr)/i,
      m => '₹' + m.at(1) + 'L Cr'
    ).catch(() => null),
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

  if (repoLive) {
    liveOverrides['repo-rate'] = {
      value: repoLive.value,
      prev: 'RBI Policy Rate',
      period: repoLive.period,
      trend: 'flat',
      source: repoLive.source,
    };
  }

  if (wpiLive) {
    liveOverrides.wpi = {
      value: wpiLive.value,
      prev: 'Wholesale YoY',
      period: wpiLive.period,
      trend: parseFloat(wpiLive.value) <= 4 ? 'down' : 'up',
      source: wpiLive.source,
    };
  }

  if (iipLive) {
    liveOverrides.iip = {
      value: iipLive.value,
      prev: 'Industrial YoY',
      period: iipLive.period,
      trend: parseFloat(iipLive.value) >= 3 ? 'up' : 'down',
      source: iipLive.source,
    };
  }

  if (gstLive) {
    liveOverrides.gst = {
      value: gstLive.value,
      prev: 'Monthly Gross GST',
      period: gstLive.period,
      trend: 'up',
      source: gstLive.source,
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