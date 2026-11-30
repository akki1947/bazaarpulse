const { safeFetch, pacedMap } = require('../../lib/safeFetch');

let cache = { data: null, ts: 0 };
const TTL = 6 * 60 * 60 * 1000;
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

const RX_ITEM = new RegExp('<' + 'item>[\\s\\S]*?<' + '/item>', 'gi');
const RX_TITLE = new RegExp('<' + 'title>([\\s\\S]*?)<' + '/title>', 'i');
const RX_DESC = new RegExp('<' + 'description>([\\s\\S]*?)<' + '/description>', 'i');
const RX_PUB = new RegExp('<' + 'pubDate>([\\s\\S]*?)<' + '/pubDate>', 'i');
const RX_CDATA = new RegExp('<!\\[CDATA\\[|\\]\\]>', 'g');
const RX_TAGS = new RegExp('<[^>]+>', 'g');

async function fetchWorldBankIndicator(indicator) {
  const url = PROTO + 'api.worldbank.org/v2/country/IND/indicator/' + indicator + '?format=json&mrv=2';
  const res = await safeFetch(url, { timeout: 8000 });
  if (!res.ok) throw new Error('WB ' + res.status);
  const json = await res.json();
  const rows = Array.isArray(json) && Array.isArray(json.at(1)) ? json.at(1) : [];
  const valid = rows.filter(r => r && r.value !== null && r.value !== undefined);
  if (valid.length === 0) return null;
  const latest = valid.at(0);
  const prev = valid.at(1) || latest;
  return { value: Number(latest.value), prevValue: Number(prev.value), year: latest.date, prevYear: prev.date };
}

async function fetchEconRssItems() {
  const urls = [
    { src: 'LiveMint', url: PROTO + W3 + '://livemint.com' },
    { src: 'Economic Times', url: PROTO + '://indiatimes.com' },
    { src: 'Financial Express', url: PROTO + W3 + '://financialexpress.com' },
  ];
  const results = await pacedMap(urls, async u => {
    const res = await safeFetch(u.url, { timeout: 7000 });
    if (!res.ok) return [];
    const xml = await res.text();
    const blocks = xml.match(RX_ITEM) || [];
    return blocks.map(b => {
      const t = (RX_TITLE.exec(b)?.at(1) || '').replace(RX_CDATA, '').replace(RX_TAGS, ' ').trim();
      const d = (RX_DESC.exec(b)?.at(1) || '').replace(RX_CDATA, '').replace(RX_TAGS, ' ').trim();
      const p = (RX_PUB.exec(b)?.at(1) || '').trim();
      return { title: t, desc: d, pub: p, source: u.src };
    });
  }, 2, 300);
  return results.filter(r => r.status === 'fulfilled').flatMap(r => r.value);
}

function scanItems(items, topicRegex, numRegex, fmtFn) {
  for (const it of items) {
    const text = it.title + ' ' + it.desc;
    if (!topicRegex.test(text)) continue;
    const m = numRegex.exec(text);
    if (m) {
      const dt = it.pub ? new Date(it.pub) : new Date();
      const period = isNaN(dt.getTime()) ? 'Latest' : dt.toLocaleString('en-IN', { month: 'short', year: 'numeric' });
      return { value: fmtFn(m), period, source: it.source };
    }
  }
  return null;
}

async function fetchLiveInr() {
  const res = await safeFetch(PROTO + 'api.frankfurter.app/latest?from=USD&to=INR', { timeout: 6000 });
  if (!res.ok) return null;
  const d = await res.json();
  return d?.rates?.INR ? Number(d.rates.INR).toFixed(2) : null;
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=7200');
  const now = Date.now();
  if (req.query.refresh !== '1' && cache.data && now - cache.ts < TTL) return res.json({ ok: true, cached: true, ...cache.data });

  const [gdp, cpi, reserves, econItems, usdInr] = await Promise.all([
    fetchWorldBankIndicator('NY.GDP.MKTP.KD.ZG').catch(() => null),
    fetchWorldBankIndicator('FP.CPI.TOTL.ZG').catch(() => null),
    fetchWorldBankIndicator('FI.RES.TOTL.CD').catch(() => null),
    fetchEconRssItems().catch(() => []),
    fetchLiveInr().catch(() => null),
  ]);

  const repoLive = scanItems(econItems, /\brbi\b|repo rate|monetary policy|mpc/i, /(?:repo rate|policy rate|at|to)\s*(\d+\.\d+)\s*%/i, m => m.at(1) + '%');
  const wpiLive  = scanItems(econItems, /\bwpi\b|wholesale inflation|wholesale price/i, /(-?\d+\.\d+)\s*%/i, m => m.at(1) + '%');
  const iipLive  = scanItems(econItems, /\biip\b|industrial output|industrial production|pmi/i, /(-?\d+\.\d+)\s*%/i, m => m.at(1) + '%');
  const gstLive  = scanItems(econItems, /\bgst\b|goods and services tax/i, /(?:₹|rs\.?)\s*(\d+\.\d+)\s*(?:lakh\s*crore|l\s*cr|trillion)/i, m => '₹' + m.at(1) + 'L Cr');
  const fisLive  = scanItems(econItems, /fiscal deficit/i, /(\d+\.\d+)\s*%/i, m => m.at(1) + '%');

  const liveOverrides = { ...(cache.data?.liveOverrides || {}) };
  if (gdp) liveOverrides.gdp = { value: gdp.value.toFixed(1) + '%', prev: gdp.prevValue.toFixed(1) + '% (' + gdp.prevYear + ')', period: 'FY ' + gdp.year, trend: gdp.value >= gdp.prevValue ? 'up' : 'down', source: 'World Bank / MoSPI' };
if (cpi) liveOverrides.cpi = { value: cpi.value.toFixed(2) + '%', prev: cpi.prevValue.toFixed(2) + '% (' + cpi.prevYear + ')', period: 'Annual ' + cpi.year, trend: cpi.value <= cpi.prevValue ? 'down' : 'up', status: cpi.value <= 6 ? 'normal' : 'warning', source: 'World Bank / MoSPI' };
if (repoLive) liveOverrides['repo-rate'] = { value: repoLive.value, prev: 'RBI Policy Rate', period: repoLive.period, trend: 'flat', source: repoLive.source };
if (wpiLive)  liveOverrides.wpi = { value: wpiLive.value, prev: 'Wholesale YoY', period: wpiLive.period, trend: parseFloat(wpiLive.value) <= 4 ? 'down' : 'up', source: wpiLive.source };
if (iipLive)  liveOverrides.iip = { value: iipLive.value, prev: 'Industrial YoY', period: iipLive.period, trend: parseFloat(iipLive.value) >= 3 ? 'up' : 'down', source: iipLive.source };
if (gstLive)  liveOverrides.gst = { value: gstLive.value, prev: 'Monthly Gross GST', period: gstLive.period, trend: 'up', source: gstLive.source };
if (fisLive)  liveOverrides['fiscal-deficit'] = { value: fisLive.value, prev: 'Centre Target', period: fisLive.period, trend: 'down', source: fisLive.source };
if (reserves) {
const billions = (reserves.value / 1e9).toFixed(1);
const prevBillions = (reserves.prevValue / 1e9).toFixed(1);
liveOverrides['forex-reserve'] = { value: '$' + billions + 'B', prev: '$' + prevBillions + 'B' + (usdInr ? ' · ₹' + usdInr + '/USD' : ''), period: 'Live / ' + reserves.year, trend: reserves.value >= reserves.prevValue ? 'up' : 'down', source: 'World Bank / RBI' };
}
const data = { liveOverrides, usdInr: usdInr || cache.data?.usdInr || null, scannedArticles: econItems.length, updatedAt: new Date().toISOString() };
if (Object.keys(liveOverrides).length > 0) cache = { data, ts: now };
return res.json({ ok: true, cached: false, ...data });
}
