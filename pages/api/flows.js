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

const DIRECT_MARKETS_RSS = [
  { url: PROTO + ['economictimes', 'indiatimes', 'com'].join('.') + '/markets/stocks/rssfeeds/2146842.cms', source: 'Economic Times Markets' },
  { url: PROTO + W3 + ['moneycontrol', 'com'].join('.') + '/rss/marketreports.xml', source: 'Moneycontrol Markets' },
  { url: PROTO + W3 + ['livemint', 'com'].join('.') + '/rss/markets', source: 'Livemint Markets' },
  { url: PROTO + W3 + ['business-standard', 'com'].join('.') + '/rss/markets-106.rss', source: 'Business Standard' },
];

const DEAL_OR_STAR_RX = /\b(block deal|bulk deal|buys|sells|picks up|offloads|acquires|raises stake|cuts stake|reduces stake|shareholding|promoter|anchor book|kacholia|kedia|damani|mukul agrawal|dolly khanna|singhania|abakkus|madhusudan kela|porinju|jhunjhunwala|nemish shah|bhanshali|anil goel|prashant jain|samir arora|prashant khemka|vikas khemani|carnelian|plutus wealth|raamdeo|mutual fund|quant mf|sbi mf|hdfc mf|nippon|icici pru|kotak mf|axis mf|dsp mf|motilal oswal|mirae|parag parikh|fii|fpi|dii|institutional|sovereign|gic|temasek|adani|vanguard|blackrock|morgan stanley|goldman sachs)\b/i;
const FII_DII_RX = /\b(fii|fpi|dii|foreign institutional|foreign portfolio|domestic institutional|net buyers|net sellers|cash market|outflow|inflow)\b/i;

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

async function parseRssFeed(url, sourceLabel, filterRx = null) {
  try {
    const res = await safeFetch(url, { timeout: 5500 });
    if (!res.ok) return new Array();
    const xml = await res.text();
    if (!xml || xml.length < 100) return new Array();
    const parsed = await xml2js.parseStringPromise(xml, { explicitArray: false, strict: false, normalize: true });
    const channel = parsed?.RSS?.CHANNEL || parsed?.rss?.channel || {};
    const rawItems = channel.ITEM || channel.item || new Array();
    const items = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : new Array());
    const out = new Array();
    const seen = new Set();
    const maxAgeMs = 45 * 24 * 60 * 60 * 1000;
    const now = Date.now();

    for (const item of items.slice(0, 35)) {
      const tNode = item.TITLE || item.title;
      const lNode = item.LINK || item.link || '';
      const pNode = item.PUBDATE || item.pubDate || '';
      const rawTitle = String(tNode?._ || tNode || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const title = rawTitle.replace(/\s+-\s+[^-]+$/, '').trim();
      const link = typeof lNode === 'object' ? (lNode?.$?.HREF || lNode?.$?.href || lNode?._ || '') : String(lNode);
      if (!title || title.length < 14 || /smart nivesh|zee business|sebi registration number/i.test(title)) continue;
      if (filterRx && !filterRx.test(title)) continue;

      const pubObj = pNode ? new Date(String(pNode)) : null;
      if (!pubObj || Number.isNaN(pubObj.getTime())) continue;
      if ((now - pubObj.getTime()) > maxAgeMs) continue;

      const k = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 44);
      if (!k || seen.has(k)) continue;
      seen.add(k);

      out.push({
        id: 'flow-' + k.slice(0, 24),
        title,
        link: link.trim(),
        pub: pubObj.toISOString(),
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

  const [vix, gBlocks, gStars, ...directFeeds] = await Promise.all([
    fetchIndiaVix(),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent('block deal OR bulk deal shares NSE BSE India') + GNEWS_SUFFIX, 'NSE/BSE Block & Bulk Deals'),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent('Kacholia OR Kedia OR Damani OR Mukul Agrawal OR Dolly Khanna OR Jhunjhunwala OR Abakkus OR Quant MF OR SBI MF OR HDFC MF OR Nippon MF OR Motilal Oswal MF OR GQG OR Vanguard OR BlackRock buys OR sells OR stake India') + GNEWS_SUFFIX, 'Superstar & MF Filings'),
    ...DIRECT_MARKETS_RSS.map(f => parseRssFeed(f.url, f.source, DEAL_OR_STAR_RX)),
  ]);

  const directAll = directFeeds.flat();
  const blockDeals = [...gBlocks, ...directAll.filter(a => /\b(block deal|bulk deal|promoter|stake|buys|sells|offloads|picks up)\b/i.test(a.title))].slice(0, 25);
  const superstarDeals = [...gStars, ...directAll].slice(0, 35);
  const fiiDeals = directAll.filter(a => FII_DII_RX.test(a.title)).slice(0, 12);

  const data = {
    vix: vix || cache.data?.vix || null,
    nseUrl: PROTO + NSE_HOST + '/reports/fii-dii',
    nsdlUrl: PROTO + NSDL_HOST + '/web/Reports/Latest.aspx',
    blockDeals,
    superstarDeals,
    fiiDeals,
    updatedAt: new Date().toISOString(),
  };

  cache = { data, ts: now };
  return res.json({ ok: true, cached: false, ...data });
}