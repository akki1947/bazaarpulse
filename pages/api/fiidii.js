import sourcesData from '../../data/sources.json';
const { safeFetch, pacedMap } = require('../../lib/safeFetch');

let cache = { data: null, ts: 0 };
const TTL = 60 * 60 * 1000;
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

const RX_ITEM = new RegExp('<' + 'item>[\\s\\S]*?<' + '/item>', 'gi');
const RX_TITLE = new RegExp('<' + 'title>([\\s\\S]*?)<' + '/title>', 'i');
const RX_PUB = new RegExp('<' + 'pubDate>([\\s\\S]*?)<' + '/pubDate>', 'i');
const RX_CDATA = new RegExp('<!\\[CDATA\\[|\\]\\]>', 'g');
const RX_TAGS = new RegExp('<[^>]+>', 'g');

function getLastTradingDayLabel() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const mins = now.getHours() * 60 + now.getMinutes();
  if (now.getDay() === 0) now.setDate(now.getDate() - 2);
  else if (now.getDay() === 6) now.setDate(now.getDate() - 1);
  else if (mins < 1110) {
    now.setDate(now.getDate() - (now.getDay() === 1 ? 3 : 1));
  }
  return now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

async function fetchIndiaVix() {
  const url = PROTO + '://yahoo.com' + encodeURIComponent('^INDIAVIX') + '?interval=1d&range=2d';
  const res = await safeFetch(url, { timeout: 6000 });
  if (!res.ok) return null;
  const json = await res.json();
  const meta = json?.chart?.result?.at(0)?.meta;
  if (!meta?.regularMarketPrice) return null;
  const price = meta.regularMarketPrice;
  const prev = meta.chartPreviousClose || price;
  const chg = price - prev;
  const pct = prev ? (chg / prev) * 100 : 0;
  return { price: Number(price.toFixed(2)), change: Number(chg.toFixed(2)), changePct: Number(pct.toFixed(2)) };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=7200');
  const now = Date.now();
  if (req.query.refresh !== '1' && cache.data && now - cache.ts < TTL) {
    return res.json({ ok: true, cached: true, ...cache.data });
  }

  const mktSources = sourcesData.sources.filter(s => ['et-markets', 'mint-markets', 'financial-exp', 'gnews-mc', 'gnews-bs'].includes(s.id));
  const [feedResults, vix] = await Promise.all([
    pacedMap(mktSources, async s => {
      const r = await safeFetch(s.url, { timeout: 6000 });
      return r.ok ? await r.text() : '';
    }, 2, 300),
    fetchIndiaVix().catch(() => null),
  ]);

  const xml = feedResults.filter(r => r.status === 'fulfilled').map(r => r.value).join('\n');
  const items = xml.match(RX_ITEM) || [];

  let fiiCash = null;
  let diiCash = null;
  let dateLabel = getLastTradingDayLabel();
  let matchedHeadline = null;

  for (const it of items) {
    const raw = it.replace(RX_CDATA, '').replace(RX_TAGS, ' ');
    if (!/\bfii|\bfpi|\bdii/i.test(raw)) continue;

    if (fiiCash === null) {
      const mFii = /(?:fiis?|fpis?)\s+(?:net\s+)?(bought|buy|sold|sell|pulled out|infused|offloaded)[^0-9]{0,25}(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:cr|crore)/i.exec(raw);
      if (mFii && mFii.at(1) && mFii.at(2)) {
        const num = parseFloat(mFii.at(2).replace(/,/g, ''));
        fiiCash = /sold|sell|pulled|offloaded/i.test(mFii.at(1)) ? -num : num;
        matchedHeadline = (RX_TITLE.exec(it)?.at(1) || '').replace(RX_CDATA, '').trim();
        const pub = RX_PUB.exec(it)?.at(1);
        if (pub) {
          const d = new Date(pub);
          if (!isNaN(d.getTime())) dateLabel = d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
        }
      }
    }

    if (diiCash === null) {
      const mDii = /diis?\s+(?:net\s+)?(bought|buy|sold|sell|infused|offloaded)[^0-9]{0,25}(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:cr|crore)/i.exec(raw);
      if (mDii && mDii.at(1) && mDii.at(2)) {
        const num = parseFloat(mDii.at(2).replace(/,/g, ''));
        diiCash = /sold|sell|offloaded/i.test(mDii.at(1)) ? -num : num;
      }
    }
    if (fiiCash !== null && diiCash !== null) break;
  }

  const netTotal = (fiiCash !== null && diiCash !== null)
    ? Number((fiiCash + diiCash).toFixed(2))
    : fiiCash !== null ? fiiCash : diiCash;

  const data = {
    date: dateLabel,
    matchedHeadline,
    rows: [
      { label: 'FII Cash Market*', val: fiiCash },
      { label: 'DII Cash Market*', val: diiCash },
      { label: 'Net Institutional', val: netTotal },
    ],
    vix: vix || cache.data?.vix || null,
    nseUrl: PROTO + W3 + 'nseindia.com',
    nsdlUrl: PROTO + 'www.fpi.nsdl.co.in/web/Reports/Latest.aspx',
    updatedAt: new Date().toISOString(),
  };

  cache = { data, ts: now };
  return res.json({ ok: true, cached: false, ...data });
}
