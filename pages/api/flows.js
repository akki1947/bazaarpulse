const xml2js = require('xml2js');
const { safeFetch } = require('../../lib/safeFetch');
const { extractTickers } = require('../../lib/scorer');

let cache = { data: null, ts: 0 };
const TTL = 30 * 60 * 1000;
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');
const YF1 = ['query1', 'finance', 'yahoo', 'com'].join('.');
const YF2 = ['query2', 'finance', 'yahoo', 'com'].join('.');
const NSE_HOST = W3 + ['nseindia', 'com'].join('.');
const NSDL_HOST = W3 + ['fpi', 'nsdl', 'co', 'in'].join('.');
const GNEWS_SEARCH = PROTO + ['news', 'google', 'com'].join('.') + SL + 'rss' + SL + 'search?q=';
const GNEWS_SUFFIX = '&hl=en-IN&gl=IN&ceid=IN:en';

async function fetchIndiaVix() {
  for (const host of [YF1, YF2]) {
    try {
      const url = PROTO + host + '/v8/finance/chart/' + encodeURIComponent('^INDIAVIX') + '?interval=1d&range=5d';
      const res = await safeFetch(url, { timeout: 5500 });
      if (!res.ok) continue;
      const json = await res.json();
      const result = json?.chart?.result?.at(0);
      const meta = result?.meta;
      const closes = (result?.indicators?.quote?.at(0)?.close || new Array()).filter(v => typeof v === 'number');
      const price = meta?.regularMarketPrice || closes.at(-1);
      if (!price) continue;
      const prev = meta?.previousClose || meta?.chartPreviousClose || (closes.length > 1 ? closes.at(-2) : price);
      const chg = price - prev;
      const pct = prev ? (chg / prev) * 100 : 0;
      return { price: Number(price.toFixed(2)), change: Number(chg.toFixed(2)), changePct: Number(pct.toFixed(2)) };
    } catch {}
  }
  return null;
}

async function fetchGnewsItems(query, sourceLabel) {
  const url = GNEWS_SEARCH + encodeURIComponent(query) + GNEWS_SUFFIX;
  const res = await safeFetch(url, { timeout: 5500 });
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
    for (const item of items.slice(0, 22)) {
      const tNode = item.TITLE || item.title;
      const lNode = item.LINK || item.link || '';
      const pNode = item.PUBDATE || item.pubDate || '';
      const rawTitle = String(tNode?._ || tNode || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const title = rawTitle.replace(/\s+-\s+[^-]+$/, '').trim();
      const link = typeof lNode === 'object' ? (lNode?.$?.HREF || lNode?.$?.href || lNode?._ || '') : String(lNode);
      if (!title || title.length < 14 || /smart nivesh|zee business|sebi registration number/i.test(title)) continue;
      const k = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 44);
      if (!k || seen.has(k)) continue;
      seen.add(k);
      const pubObj = pNode ? new Date(String(pNode)) : null;
      if (!pubObj || Number.isNaN(pubObj.getTime())) continue;
      if ((Date.now() - pubObj.getTime()) > (35 * 24 * 60 * 60 * 1000)) continue;
      const pub = pubObj.toISOString();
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

  const [vix, blockDeals, superstarDeals] = await Promise.all([
    fetchIndiaVix(),
    fetchGnewsItems('block deal OR block deals OR bulk deal shares NSE BSE India when:7d', 'NSE/BSE Block & Bulk Deals'),
    fetchGnewsItems('Kacholia OR Kedia OR Damani OR Mukul Agrawal OR Dolly Khanna OR Jhunjhunwala OR Abakkus OR Quant MF OR SBI MF OR HDFC MF OR Nippon MF OR Motilal Oswal MF OR GQG OR Vanguard OR BlackRock buys OR sells OR stake India when:14d', 'Superstar & MF Filings'),
  ]);

  const data = {
    vix: vix || cache.data?.vix || null,
    nseUrl: PROTO + NSE_HOST + '/reports/fii-dii',
    nsdlUrl: PROTO + NSDL_HOST + '/web/Reports/Latest.aspx',
    blockDeals,
    superstarDeals,
    updatedAt: new Date().toISOString(),
  };

  cache = { data, ts: now };
  return res.json({ ok: true, cached: false, ...data });
}