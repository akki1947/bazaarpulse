const { safeFetch } = require('../../lib/safeFetch');
const seedTickers = require('../../data/nseBseTickers.json');

let memCache = { data: null, ts: 0 };
const MEM_TTL = 10 * 60 * 1000;

const GNEWS_SEARCH = 'https://' + ['news', 'google', 'com'].join('.') + '/rss/search?q=';
const GNEWS_SUFFIX = '&hl=en-IN&gl=IN&ceid=IN:en';

const DIRECT_MARKETS_RSS = [
  { url: 'https://indiatimes.com', source: 'ET Markets' },
  { url: 'https://moneycontrol.com', source: 'Moneycontrol' },
  { url: 'https://livemint.com', source: 'Livemint' },
  { url: 'https://business-standard.com', source: 'Business Standard' },
];

const BROAD_DEAL_OR_STAR_RX = /\b(block deal|bulk deal|promoter|shareholding|portfolio|stake|buys|sells|offloads|picks up|exits|adds|trims|kacholia|kedia|damani|agrawal|khanna|jhunjhunwala|kela|porinju|nemish shah|anil goel|singhania|abakkus|prashant jain|samir arora|helios|khemka|whiteoak|khemani|carnelian|plutus|marcellus|360 one|mutual fund|mf\b|quant mf|sbi mf|hdfc mf|nippon|icici pru|kotak mf|axis mf|dsp mf|motilal oswal|parag parikh|tata mf|fpi|fii|blackrock|goldman sachs|morgan stanley|vanguard|nomura|adia|temasek|gic|norges|fidelity|cppib|gqg)\b/i;

const TICKER_SET = new Set(Array.isArray(seedTickers) ? seedTickers.map(t => t.symbol) : new Array());
const IGNORE_CAPS = new Set(['NSE', 'BSE', 'SEBI', 'RBI', 'IPO', 'FII', 'FPI', 'DII', 'NFO', 'NAV', 'AUM', 'ETF', 'PMS', 'AIF', 'QIP', 'USD', 'INR', 'CEO', 'CFO', 'MD', 'LTD']);

function extractTickers(text) {
  const hits = new Set();
  const words = String(text || '').toUpperCase().match(/\b[A-Z]{2,12}\b/g) || new Array();
  for (const w of words) {
    if (!IGNORE_CAPS.has(w) && TICKER_SET.has(w)) hits.add(w);
  }
  return Array.from(hits).slice(0, 4);
}

function decodeEntities(str) {
  return String(str || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

async function parseRssFeed(url, defaultSource, filterRx = null) {
  try {
    const res = await safeFetch(url, {
      timeout: 5500,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
      },
    });
    if (!res.ok) return new Array();
    const xml = await res.text();
    const itemBlocks = xml.match(/<item[\s\S]*?<\/item>/gi) || new Array();
    const items = new Array();

    for (const block of itemBlocks) {
      if (items.length >= 30) break;
      const rawTitle = (block.match(/<title[^>]*>([\s\S]*?)<\/title>/i) || new Array())[1] || '';
      const rawLink = (block.match(/<link[^>]*>([\s\S]*?)<\/link>/i) || new Array())[1] || '';
      const rawPub = (block.match(/<pubDate[^>]*>([\s\S]*?)<\/pubDate>/i) || new Array())[1] || '';
      const rawSource = (block.match(/<source[^>]*>([\s\S]*?)<\/source>/i) || new Array())[1] || defaultSource;

      const title = decodeEntities(rawTitle);
      const link = decodeEntities(rawLink);
      if (!title || !link) continue;
      if (filterRx && !filterRx.test(title)) continue;

      const pubDate = rawPub ? new Date(decodeEntities(rawPub)) : new Date();
      const pub = Number.isNaN(pubDate.getTime()) ? new Date().toISOString() : pubDate.toISOString();

      items.push({
        id: 'flow-' + Buffer.from(title).toString('base64').slice(0, 20),
        title,
        desc: '',
        link,
        source: decodeEntities(rawSource) || defaultSource,
        pub,
        tickers: extractTickers(title),
      });
    }
    return items;
  } catch {
    return new Array();
  }
}

const YAHOO_HOSTS = [
  ['query1', 'finance', 'yahoo', 'com'].join('.'),
  ['query2', 'finance', 'yahoo', 'com'].join('.'),
];
const vixChartUrl = host => 'https://' + host + '/v8/finance/chart/%5EINDIAVIX?interval=1d&range=5d';

async function fetchIndiaVix() {
  for (const host of YAHOO_HOSTS) {
    try {
      const res = await safeFetch(vixChartUrl(host), {
        timeout: 4500,
        headers: {
          'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
          'Accept': 'application/json',
        },
      });
      if (!res.ok) continue;
      const json = await res.json();
      const result = json?.chart?.result?.at(0);
      const meta = result?.meta;
      const closes = (result?.indicators?.quote?.at(0)?.close || new Array()).filter(v => typeof v === 'number');
      const price = meta?.regularMarketPrice || closes.at(-1);
      if (!price) continue;
      const prev = meta?.previousClose || meta?.chartPreviousClose || (closes.length > 1 ? closes.at(-2) : price);
      const change = price - prev;
      const pct = prev ? (change / prev) * 100 : 0;
      return { price: Number(price.toFixed(2)), change: Number(change.toFixed(2)), changePct: Number(pct.toFixed(2)) };
    } catch {}
  }
  return null;
}

function dedupeItems(items) {
  const seen = new Set();
  const out = new Array();
  const minPubMs = Date.now() - 75 * 24 * 60 * 60 * 1000;
  for (const item of items) {
    const pubMs = item.pub ? new Date(item.pub).getTime() : 0;
    if (!pubMs || pubMs < minPubMs) continue;
    const k = String(item.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(item);
  }
  return out.sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
}

async function fetchAllFlows() {
  const qManagers1 = '"Ashish Kacholia" OR "Vijay Kedia" OR "Mukul Agrawal" OR "Dolly Khanna" when:75d';
  const qManagers2 = '"Radhakishan Damani" OR "Madhusudan Kela" OR "Rekha Jhunjhunwala" OR "Porinju Veliyath" OR "Anil Goel" when:75d';
  const qPmsAif    = '"Sunil Singhania" OR "Abakkus" OR "Samir Arora" OR "Helios" OR "WhiteOak" OR "Carnelian" OR "Plutus Wealth" OR "360 ONE" when:75d';
  const qMf1       = '"Quant Mutual Fund" OR "SBI Mutual Fund" OR "HDFC Mutual Fund" OR "Nippon India MF" stake OR buys OR sells when:60d';
  const qMf2       = '"ICICI Prudential MF" OR "Kotak Mutual Fund" OR "Axis Mutual Fund" OR "Tata Mutual Fund" OR "Motilal Oswal MF" stake OR buys when:60d';
  const qFpi       = '"BlackRock" OR "GQG Partners" OR "Goldman Sachs" OR "Morgan Stanley" OR "Vanguard" OR "ADIA" OR "Temasek" India stake OR deal when:60d';
  const [vix, gBlocks, gMan1, gMan2, gPms, gMf1, gMf2, gFpi, ...directFeeds] = await Promise.all([
    fetchIndiaVix(),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent('(block deal OR bulk deal) (NSE OR BSE OR shares) India when:30d') + GNEWS_SUFFIX, 'NSE/BSE Block & Bulk Deals'),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent(qManagers1) + GNEWS_SUFFIX, 'Superstar Filings'),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent(qManagers2) + GNEWS_SUFFIX, 'Superstar Filings'),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent(qPmsAif) + GNEWS_SUFFIX, 'PMS & AIF Filings'),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent(qMf1) + GNEWS_SUFFIX, 'Mutual Fund Filings'),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent(qMf2) + GNEWS_SUFFIX, 'Mutual Fund Filings'),
    parseRssFeed(GNEWS_SEARCH + encodeURIComponent(qFpi) + GNEWS_SUFFIX, 'FPI & Sovereign Filings'),
    ...DIRECT_MARKETS_RSS.map(f => parseRssFeed(f.url, f.source, BROAD_DEAL_OR_STAR_RX)),
  ]);

  const directAll = directFeeds.flat();
  const blockDeals = dedupeItems([
    ...gBlocks,
    ...directAll.filter(a => /\b(block deal|bulk deal|promoter|stake|buys|sells|offloads|picks up)\b/i.test(a.title)),
  ]).slice(0, 25);

  const superstarDeals = dedupeItems([
    ...gMan1,
    ...gMan2,
    ...gPms,
    ...gMf1,
    ...gMf2,
    ...gFpi,
    ...directAll,
  ]).slice(0, 80);

  return {
    vix,
    latestSummary: null,
    fiiDeals: dedupeItems(directAll.filter(a => /\b(fii|fpi|dii|foreign institutional|domestic institutional)\b/i.test(a.title))).slice(0, 15),
    blockDeals,
    superstarDeals,
    nseUrl: 'https://nseindia.com',
    nsdlUrl: 'https://nsdl.co.in',
    fetched: new Date().toISOString(),
  };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=600, stale-while-revalidate=1200');

  const now = Date.now();
  if (req.query.refresh !== '1' && memCache.data && now - memCache.ts < MEM_TTL) {
    return res.json({ ok: true, cached: true, ...memCache.data });
  }

  const data = await fetchAllFlows();
  if (data.superstarDeals.length > 0 || data.blockDeals.length > 0 || data.vix) {
    memCache = { data, ts: now };
  }
  return res.json({ ok: true, cached: false, ...data });
}