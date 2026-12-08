import sourcesData from '../../data/sources.json';
const xml2js = require('xml2js');
const { safeFetch, pacedMap } = require('../../lib/safeFetch');
const { extractTickers } = require('../../lib/scorer');

let cache = { data: null, ts: 0 };
const TTL = 30 * 60 * 1000;
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');
const YF_HOST = ['query1', 'finance', 'yahoo', 'com'].join('.');
const GNEWS_SEARCH = PROTO + ['news', 'google', 'com'].join('.') + SL + 'rss' + SL + 'search?q=';
const GNEWS_SUFFIX = '&hl=en-IN&gl=IN&ceid=IN:en';

const RX_ITEM = new RegExp('<' + 'item>[\\s\\S]*?<' + '/item>', 'gi');
const RX_TITLE = new RegExp('<' + 'title>([\\s\\S]*?)<' + '/title>', 'i');
const RX_LINK = new RegExp('<' + 'link>([\\s\\S]*?)<' + '/link>', 'i');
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
  const url = PROTO + YF_HOST + '/v8/finance/chart/' + encodeURIComponent('^INDIAVIX') + '?interval=1d&range=2d';
  const res = await safeFetch(url, { timeout: 5000 });
  if (!res.ok) return null;
  const json = await res.json();
  const meta = json?.chart?.result?.at(0)?.meta;
  if (!meta?.regularMarketPrice) return null;
  const price = meta.regularMarketPrice;
  const prev = meta.previousClose || meta.chartPreviousClose || price;
  const chg = price - prev;
  const pct = prev ? (chg / prev) * 100 : 0;
  return { price: Number(price.toFixed(2)), change: Number(chg.toFixed(2)), changePct: Number(pct.toFixed(2)) };
}

async function fetchGnewsItems(query, sourceLabel) {
  const url = GNEWS_SEARCH + encodeURIComponent(query) + GNEWS_SUFFIX;
  const res = await safeFetch(url, { timeout: 5000 });
  if (!res.ok) return new Array();
  const xml = await res.text();
  if (!xml || xml.length < 100) return new Array();
  try {
    const parsed = await xml2js.parseStringPromise(xml, { explicitArray: false, strict: false, normalize: true });
    const channel = parsed?.RSS?.CHANNEL || parsed?.rss?.channel || {};
    const rawItems = channel.ITEM || channel.item || new Array();
    const items = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : new Array());
    const out = new Array();
    const seen = new Set();
    for (const item of items.slice(0, 18)) {
      const tNode = item.TITLE || item.title;
      const lNode = item.LINK || item.link || '';
      const pNode = item.PUBDATE || item.pubDate || '';
      const rawTitle = String(tNode?._ || tNode || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const title = rawTitle.replace(/\s+-\s+[^-]+$/, '').trim();
      const link = typeof lNode === 'object' ? (lNode?.$?.HREF || lNode?.$?.href || lNode?._ || '') : String(lNode);
      if (!title || title.length < 14) continue;
      const k = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 44);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      const pubObj = pNode ? new Date(String(pNode)) : new Date();
      const pub = Number.isNaN(pubObj.getTime()) ? new Date().toISOString() : pubObj.toISOString();
      out.push({
        id: 'flow-' + k.slice(0, 24),
        title,
        link: link.trim(),
        pub,
        source: sourceLabel,
        category: 'markets',
        severity: 'MAJOR',
        sentiment: 'NEUTRAL',
        tickers: extractTickers(title, ''),
      });
    }
    return out;
  } catch {
    return new Array();
  }
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
  const now = Date.now();
  if (req.query.refresh !== '1' && cache.data && now - cache.ts < TTL) {
    return res.json({ ok: true, cached: true, ...cache.data });
  }

  const mktSources = sourcesData.sources.filter(s => ['et-markets', 'mint-markets', 'financial-exp', 'gnews-mc', 'gnews-bs'].includes(s.id));
  const [feedResults, vix, blockDeals, superstarDeals] = await Promise.all([
    pacedMap(mktSources, async s => {
      const r = await safeFetch(s.url, { timeout: 5500 });
      return r.ok ? await r.text() : '';
    }, 3, 180),
    fetchIndiaVix().catch(() => null),
    fetchGnewsItems('("block deal" OR "block deals" OR "bulk deal" OR "bulk deals") (NSE OR BSE OR shares) India when:7d', 'NSE/BSE Block & Bulk Deals'),
    fetchGnewsItems('(Kacholia OR Kedia OR Damani OR "Mukul Agrawal" OR "Dolly Khanna" OR Jhunjhunwala OR Abakkus OR "Quant MF" OR "SBI MF" OR "HDFC MF" OR "Nippon India MF") (buys OR sells OR stake OR shares) India when:14d', 'Superstar & MF Filings'),
  ]);

  const xml = feedResults.filter(r => r.status === 'fulfilled').map(r => r.value).join('\n');
  const items = xml.match(RX_ITEM) || new Array();

  let fiiCash = null;
  let diiCash = null;
  let dateLabel = getLastTradingDayLabel();
  let matchedHeadline = null;
  const fiiDiiReports = new Array();
  const seenRep = new Set();

  for (const it of items) {
    const raw = it.replace(RX_CDATA, '').replace(RX_TAGS, ' ');
    if (!/\bfii|\bfpi|\bdii/i.test(raw)) continue;

    const itemTitle = (RX_TITLE.exec(it)?.at(1) || '').replace(RX_CDATA, '').replace(RX_TAGS, ' ').replace(/\s+/g, ' ').trim();
    const itemLink = (RX_LINK.exec(it)?.at(1) || '').replace(RX_CDATA, '').trim();
    const pub = RX_PUB.exec(it)?.at(1);
    const dObj = pub ? new Date(pub) : new Date();
    const pubIso = !isNaN(dObj.getTime()) ? dObj.toISOString() : new Date().toISOString();

    let rowFii = null;
    let rowDii = null;
    const mFii = /(?:fiis?|fpis?)\s+(?:net\s+)?(bought|buy|sold|sell|pulled out|infused|offloaded)[^0-9]{0,25}(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:cr|crore)/i.exec(raw);
    if (mFii && mFii.at(1) && mFii.at(2)) {
      const num = parseFloat(mFii.at(2).replace(/,/g, ''));
      rowFii = /sold|sell|pulled|offloaded/i.test(mFii.at(1)) ? -num : num;
      if (fiiCash === null) {
        fiiCash = rowFii;
        matchedHeadline = itemTitle;
        if (!isNaN(dObj.getTime())) dateLabel = dObj.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
      }
    }

    const mDii = /diis?\s+(?:net\s+)?(bought|buy|sold|sell|infused|offloaded)[^0-9]{0,25}(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:cr|crore)/i.exec(raw);
    if (mDii && mDii.at(1) && mDii.at(2)) {
      const num = parseFloat(mDii.at(2).replace(/,/g, ''));
      rowDii = /sold|sell|offloaded/i.test(mDii.at(1)) ? -num : num;
      if (diiCash === null) diiCash = rowDii;
    }

    const repKey = itemTitle.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 42);
    if (repKey && !seenRep.has(repKey) && fiiDiiReports.length < 8) {
      seenRep.add(repKey);
      fiiDiiReports.push({
        id: 'fiidii-' + repKey.slice(0, 20),
        title: itemTitle,
        link: itemLink,
        pub: pubIso,
        source: 'Institutional Flow Wire',
        fiiNet: rowFii,
        diiNet: rowDii,
      });
    }
  }

  const netTotal = (fiiCash !== null && diiCash !== null)
    ? Number((fiiCash + diiCash).toFixed(2))
    : fiiCash !== null ? fiiCash : diiCash;

  const data = {
    date: dateLabel,
    matchedHeadline,
    latestSummary: {
      fiiNet: fiiCash,
      diiNet: diiCash,
      netTotal,
      date: dateLabel,
    },
    rows: [
      { label: 'FII Cash Market*', val: fiiCash },
      { label: 'DII Cash Market*', val: diiCash },
      { label: 'Net Institutional', val: netTotal },
    ],
    fiiDiiReports,
    blockDeals,
    superstarDeals,
    vix: vix || cache.data?.vix || null,
    nseUrl: PROTO + W3 + 'nseindia.com',
    nsdlUrl: PROTO + 'www.fpi.nsdl.co.in/web/Reports/Latest.aspx',
    updatedAt: new Date().toISOString(),
  };

  cache = { data, ts: now };
  return res.json({ ok: true, cached: false, ...data });
}