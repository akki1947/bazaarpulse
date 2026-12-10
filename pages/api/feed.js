const xml2js  = require('xml2js');
const sources = require('../../data/sources.json');
const { processArticle } = require('../../lib/scorer');

let cache = { articles: [], ts: 0 };
const streamCache = new Map();
const hostCooldown = new Map();

const TTL = 45 * 60 * 1000;
const STREAM_TTL = 30 * 60 * 1000;
const COOLDOWN_MS = 15 * 60 * 1000;
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w', 'w', 'w', '.'].join('');
const GNEWS_SEARCH = PROTO + ['news', 'google', 'com'].join('.') + SL + 'rss' + SL + 'search?q=';
const GNEWS_SUFFIX = '&hl=en-IN&gl=IN&ceid=IN:en';
const gnewsUrl = q => GNEWS_SEARCH + encodeURIComponent(q) + GNEWS_SUFFIX;

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
];

function clean(s = '') {
  return String(s)
    .replace(/<!\[CDATA\[/gi, '').replace(/\]\]>/gi, '')
    .replace(/<[^>]+>/g, ' ')
    .replace(/&amp;/g, '&').replace(/&lt;/g, '<').replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"').replace(/&#39;/g, "'").replace(/&nbsp;/g, ' ')
    .replace(/\s+/g, ' ').trim();
}

function parseDate(raw) {
  if (!raw) return new Date();
  const d = new Date(raw);
  return isNaN(d.getTime()) ? new Date() : d;
}

const sleep = ms => new Promise(r => setTimeout(r, ms));

async function pacedFetchAll(sourceList, concurrency = 5, delayMs = 80, maxTotalMs = 7500) {
  const results = [];
  const deadline = Date.now() + maxTotalMs;
  let idx = 0;
  async function worker() {
    while (idx < sourceList.length && Date.now() < deadline) {
      const current = sourceList[idx++];
      if (idx > 1 && delayMs > 0) {
        await sleep(delayMs + Math.floor(Math.random() * 60));
      }
      if (Date.now() >= deadline) break;
      const items = await fetchFeed(current);
      results.push(...items);
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, sourceList.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

async function fetchFeed(src, debugObj = null) {
  let host = '';
  try { host = new URL(src.url).hostname; } catch {}

  const blockedUntil = hostCooldown.get(host) || 0;
  if (!debugObj && blockedUntil > Date.now()) {
    return [];
  }

  const ctrl = new AbortController();
  const t = setTimeout(() => ctrl.abort(), 3800);
  const ua = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];

  try {
    const res = await fetch(src.url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': ua,
        'Accept': 'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
        'Accept-Language': 'en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7',
        'Cache-Control': 'no-cache',
      },
    });
    if (debugObj) debugObj.status = res.status;

    if (res.status === 429 || res.status === 403) {
      hostCooldown.set(host, Date.now() + COOLDOWN_MS);
      if (debugObj) debugObj.error = `Rate-limited HTTP ${res.status}`;
      return [];
    }
    if (!res.ok) {
      if (debugObj) debugObj.error = `HTTP ${res.status}`;
      return [];
    }

    const xml = await res.text();
    if (debugObj) debugObj.xmlLen = xml.length;

    if (!xml || xml.length < 100 || /detected unusual traffic|automated queries|we're sorry/i.test(xml.slice(0, 1500))) {
      hostCooldown.set(host, Date.now() + COOLDOWN_MS);
      if (debugObj) debugObj.error = 'Blocked / CAPTCHA HTML response';
      return [];
    }

    let parsed;
    try {
      parsed = await xml2js.parseStringPromise(xml, { explicitArray: false, ignoreAttrs: false, strict: false, normalize: true });
    } catch (e2) {
      if (debugObj) debugObj.error = `XML parse: ${e2.message}`;
      return [];
    }

    const channel = parsed?.RSS?.CHANNEL || parsed?.rss?.channel || parsed?.FEED || parsed?.feed || {};
    const rawItems = channel.ITEM || channel.item || channel.ENTRY || channel.entry || [];
    const items = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : []);
    if (debugObj) debugObj.rawCount = items.length;

    const cutoff = Date.now() - MAX_AGE_MS;

    return items.slice(0, 20).map(item => {
      const tNode = item.TITLE || item.title;
      const dNode = item.DESCRIPTION || item.description || item.SUMMARY || item.summary || item['CONTENT:ENCODED'] || item['content:encoded'];
      const lNode = item.LINK || item.link || item.URL || item.url || '';
      const pNode = item.PUBDATE || item.pubDate || item.PUBLISHED || item.published || item.UPDATED || item.updated || item['DC:DATE'] || item['dc:date'];

      const title = clean(tNode?._?.toString() || tNode?.toString() || '');
      const desc  = clean(dNode?._?.toString() || dNode?.toString() || '');
      const link  = typeof lNode === 'object' ? (lNode?.$?.HREF || lNode?.$?.href || lNode?._ || '') : String(lNode);
      const pubDate = parseDate(pNode);

      if (pubDate.getTime() < cutoff) return null;
      if (!title || title.length < 8) return null;

      return processArticle({ title, desc, link: link.trim(), pub: pubDate.toISOString(), source: src.name }, src.id);
    }).filter(Boolean);
  } catch (e) {
    if (debugObj) debugObj.error = `${e.name}: ${e.message}`;
    return [];
  } finally {
    clearTimeout(t);
  }
}

function dedupeAndSort(items) {
  const seen = new Set();
  return items
    .filter(Boolean)
    .sort((a, b) => new Date(b.pub) - new Date(a.pub))
    .filter(a => {
      const k = a.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50);
      if (!k || seen.has(k)) return false;
      seen.add(k);
      return true;
    });
}

async function buildFeed() {
  const active = sources.sources
    .filter(s => (s.priority || 1) <= 2)
    .sort((a, b) => ((a.url.includes('google.com') ? 1 : 0) - (b.url.includes('google.com') ? 1 : 0)) || ((a.priority || 1) - (b.priority || 1)));

  const raw = await pacedFetchAll(active, 5, 80, 7500);
  const all = dedupeAndSort(raw);

  const ipoIds = new Set(['gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme', 'gnews-ipo-gmp']);
  const reservedIpo = all.filter(a => ipoIds.has(a.sourceId)).slice(0, 32);
  const leaderIds = new Set(['gnews-leaders-social', 'gnews-leaders-interviews', 'gnews-leaders-speeches']);
  const reservedLeaders = all.filter(a => leaderIds.has(a.sourceId)).slice(0, 36);
  const elecIds = new Set(['gnews-elections-india', 'gnews-elections-global']);
  const reservedElections = [
    ...all.filter(a => a.sourceId === 'gnews-elections-india').slice(0, 12),
    ...all.filter(a => a.sourceId === 'gnews-elections-global').slice(0, 10),
  ];
  const govtIds = new Set(['gnews-budget-bills', 'gnews-tax-gst']);
  const reservedBudget = [
    ...all.filter(a => a.sourceId === 'gnews-budget-bills').slice(0, 15),
    ...all.filter(a => a.sourceId === 'gnews-tax-gst').slice(0, 15),
  ];
  const rest = all.filter(a => !ipoIds.has(a.sourceId) && !leaderIds.has(a.sourceId) && !govtIds.has(a.sourceId) && !elecIds.has(a.sourceId)).slice(0, 140);
  return [...reservedIpo, ...reservedLeaders, ...reservedBudget, ...reservedElections, ...rest].sort((a, b) => new Date(b.pub) - new Date(a.pub));
}

export async function ensureMainArticles() {
  const now = Date.now();
  if (cache.ts && (now - cache.ts) < TTL && cache.articles.length > 0) {
    return cache.articles;
  }
  const articles = await buildFeed();
  if (articles.length > 0) {
    cache = { articles, ts: now };
    return articles;
  }
  return cache.articles || [];
}

async function getStreamArticles(streamName, sourceList, fallbackRx = null) {
  const now = Date.now();
  const hit = streamCache.get(streamName);
  if (hit && (now - hit.ts) < STREAM_TTL && hit.articles.length > 0) {
    return hit.articles;
  }
  const ordered = [...sourceList].sort((a, b) => (a.url.includes('google.com') ? 1 : 0) - (b.url.includes('google.com') ? 1 : 0));
  const raw = await pacedFetchAll(ordered, 4, 90, 6800);
  let articles = dedupeAndSort(raw);
  if (articles.length < 6 && fallbackRx) {
    const mainPool = await ensureMainArticles();
    const extra = mainPool.filter(a => fallbackRx.test((a.title || '') + ' ' + (a.desc || '')));
    articles = dedupeAndSort([...articles, ...extra]);
  }
  if (articles.length > 0) {
    streamCache.set(streamName, { articles, ts: now });
    return articles;
  }
  return hit?.articles || [];
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=2700, stale-while-revalidate=7200');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const now = Date.now();

  if (req.query.stream === 'editorials') {
    const editorialSources = [
      { id: 'livemint-opinion', name: 'Mint Opinion',           url: PROTO + W3 + 'livemint.com' + SL + 'rss' + SL + 'opinion', priority: 1 },
      { id: 'bs-opinion',       name: 'Business Standard',      url: PROTO + W3 + 'business-standard.com' + SL + 'rss' + SL + 'opinion-105.rss', priority: 1 },
      { id: 'ie-opinion',       name: 'Indian Express Opinion', url: PROTO + 'indianexpress.com' + SL + 'section' + SL + 'opinion' + SL + 'feed' + SL, priority: 1 },
{ id: 'gnews-ed-global',  name: 'Global Opinion Desks',   url: gnewsUrl('("Financial Times" OR "The Economist" OR "Bloomberg Opinion" OR "Project Syndicate") (opinion OR editorial OR economy OR markets) when:5d'), priority: 1 },
{ id: 'gnews-ed-india',   name: 'Indian Business Desks',  url: gnewsUrl('("Mint" OR "Business Standard" OR "Economic Times" OR "The Hindu") (editorial OR opinion OR column) (economy OR RBI OR markets) when:5d'), priority: 1 },
];
const articles = await getStreamArticles('editorials', editorialSources, /\b(opinion|editorial|commentary|column|outlook|analysis|rbi|inflation|policy|economy)\b/i);
return res.json({ ok: true, stream: 'editorials', count: articles.length, articles });
}
if (req.query.stream === 'startups') {
const startupSources = [
{ id: 'inc42-rss',              name: 'Inc42',                 url: PROTO + 'inc42.com' + SL + 'feed' + SL, priority: 1 },
{ id: 'entrackr-rss',           name: 'Entrackr',              url: PROTO + 'entrackr.com' + SL + 'feed', priority: 1 },
{ id: 'yourstory-rss',          name: 'YourStory',             url: PROTO + 'yourstory.com' + SL + 'feed', priority: 1 },
{ id: 'et-startups',            name: 'ET Tech & Startups',    url: PROTO + 'indiatimes.com' + SL + 'tech' + SL + 'startups' + SL + 'rssfeeds' + SL + '13357549.cms', priority: 1 },
{ id: 'gnews-startups-seed',    name: 'Seed & Early Funding',  url: gnewsUrl('("seed round" OR "pre-seed" OR "angel round" OR "seed funding") (startup OR India) when:5d'), priority: 1 },
{ id: 'gnews-startups-general', name: 'India Startup Funding', url: gnewsUrl('(startup OR startups) ("raises" OR "funding" OR "Series A" OR "Series B" OR "unicorn") India when:5d'), priority: 1 },
];
const articles = await getStreamArticles('startups', startupSources, /\b(startup|startups|raises|raised|funding|seed|series a|series b|unicorn|venture capital|fintech|saas)\b/i);
return res.json({ ok: true, stream: 'startups', count: articles.length, articles });
}
if (req.query.stream === 'markets') {
  const mktSources = [
    { id: 'et-markets',       name: 'ET Markets',       url: PROTO + 'indiatimes.com' + SL + 'markets' + SL + 'rssfeeds' + SL + '1977021501.cms', priority: 1 },
    { id: 'livemint-markets', name: 'Mint Markets',     url: PROTO + W3 + 'livemint.com' + SL + 'rss' + SL + 'markets', priority: 1 },
    { id: 'gnews-nse-movers', name: 'NSE & BSE Wire',   url: gnewsUrl('(NSE OR BSE OR Nifty OR Sensex) (shares OR stock OR earnings OR order OR deal) India when:3d'), priority: 1 },
  ];
  const articles = await getStreamArticles('markets', mktSources, /\b(nse|bse|nifty|sensex|shares|stock|earnings|order|deal|fii|dii)\b/i);
  return res.json({ ok: true, stream: 'markets', count: articles.length, articles });
}
if (req.query.stream === 'corpactions') {
const corpSources = [
{ id: 'et-stocks',              name: 'ET Markets Stocks',   url: PROTO + 'indiatimes.com' + SL + 'markets' + SL + 'stocks' + SL + 'rssfeeds' + SL + '2146842.cms', priority: 1 },
{ id: 'livemint-markets',       name: 'Mint Markets',        url: PROTO + W3 + 'livemint.com' + SL + 'rss' + SL + 'markets', priority: 1 },
{ id: 'gnews-corp-dividend',    name: 'India Dividends',     url: gnewsUrl('"dividend" ("record date" OR "ex-dividend" OR "interim dividend") India stock when:4d'), priority: 1 },
{ id: 'gnews-corp-split-bonus', name: 'Stock Split & Bonus', url: gnewsUrl('("stock split" OR "bonus share" OR "bonus issue") ("record date" OR "approves") India when:5d'), priority: 1 },
];
const articles = await getStreamArticles('corpactions', corpSources, /\b(dividend|stock split|bonus share|bonus issue|target price|buy rating|stocks to buy|quarterly results|q[1-4])\b/i);
return res.json({ ok: true, stream: 'corpactions', count: articles.length, articles });
}
if (req.query.stream === 'border') {
const borderSources = [
{ id: 'bbc-world',              name: 'BBC World',                url: PROTO + 'feeds.bbci.co.uk' + SL + 'news' + SL + 'world' + SL + 'rss.xml', priority: 1 },
{ id: 'aljazeera-all',          name: 'Al Jazeera',               url: PROTO + W3 + 'aljazeera.com' + SL + 'xml' + SL + 'rss' + SL + 'all.xml', priority: 1 },
{ id: 'gnews-border-india',     name: 'India Border & Defence',   url: gnewsUrl('(India border OR LoC OR LAC OR Ladakh OR BSF OR Arunachal) (army OR troops OR security OR ceasefire OR military)'), priority: 1 },
{ id: 'gnews-chokepoint-hormuz',name: 'Strait of Hormuz Monitor', url: gnewsUrl('("Strait of Hormuz" OR "Red Sea" OR "Bab al-Mandeb") (shipping OR tanker OR missile OR navy OR oil)'), priority: 1 },
{ id: 'gnews-war-theaters',     name: 'Global War & Military',    url: gnewsUrl('(war OR airstrike OR "missile strike" OR ceasefire) (Iran OR Israel OR Ukraine OR Russia OR Gaza OR Lebanon)'), priority: 1 },
];
const articles = await getStreamArticles('border', borderSources, /\b(border|army|military|defence|defense|missile|airstrike|war|ceasefire|navy|hormuz|red sea|ukraine|russia|iran|israel)\b/i);
return res.json({ ok: true, stream: 'border', count: articles.length, articles });
}
if (req.query.stream === 'govt') {
const govtSources = [
...sources.sources.filter(s => ['gnews-budget-bills', 'gnews-tax-gst', 'pib-gov', 'rbi-press'].includes(s.id)),
{ id: 'et-policy',      name: 'ET Economy & Policy',   url: PROTO + 'indiatimes.com' + SL + 'news' + SL + 'economy' + SL + 'policy' + SL + 'rssfeeds' + SL + '1373380680.cms', priority: 1 },
{ id: 'gnews-rbi-sebi', name: 'RBI & SEBI Regulatory', url: gnewsUrl('("RBI" OR "SEBI") ("policy" OR "circular" OR "norms" OR "MPC") India'), priority: 1 },
];
const articles = await getStreamArticles('govt', govtSources, /\b(rbi|sebi|ministry|cabinet|parliament|budget|gst|income tax|policy|government|pib|irdai)\b/i);
return res.json({ ok: true, stream: 'govt', count: articles.length, articles });
}
if (req.query.stream === 'leaders') {
const leaderIds = new Set(['gnews-leaders-social', 'gnews-leaders-interviews', 'gnews-leaders-speeches']);
const leaderSources = [
...sources.sources.filter(s => leaderIds.has(s.id)),
{ id: 'bbc-politics', name: 'BBC Politics & World', url: PROTO + 'feeds.bbci.co.uk' + SL + 'news' + SL + 'world' + SL + 'rss.xml', priority: 1 },
];
const articles = await getStreamArticles('leaders', leaderSources, /\b(modi|trump|xi jinping|putin|powell|das|malhotra|sitharaman|jaishankar|macron|starmer|summit|speech|interview)\b/i);
return res.json({ ok: true, stream: 'leaders', count: articles.length, articles });
}
if (req.query.stream === 'aiml') {
const aiSources = [
...sources.sources.filter(s => ['gnews-ai', 'techcrunch-ai', 'venturebeat-ai'].includes(s.id)),
{ id: 'gnews-ai-india-global', name: 'AI & Semiconductors', url: gnewsUrl('("OpenAI" OR "Anthropic" OR "Nvidia" OR "DeepSeek" OR "Gemini" OR "IndiaAI" OR "Sarvam") AI'), priority: 1 },
];
const articles = await getStreamArticles('aiml', aiSources, /\b(ai|artificial intelligence|openai|anthropic|nvidia|gemini|llm|semiconductor|chip|machine learning|sarvam)\b/i);
return res.json({ ok: true, stream: 'aiml', count: articles.length, articles });
}
if (req.query.stream === 'research') {
const resSources = [
{ id: 'et-brokerage',          name: 'ET Market Reports',       url: PROTO + 'indiatimes.com' + SL + 'markets' + SL + 'stocks' + SL + 'rssfeeds' + SL + '2146842.cms', priority: 1 },
{ id: 'gnews-brokerage-calls', name: 'Brokerage & Stock Calls', url: gnewsUrl('("stocks to buy" OR "target price" OR "buy rating" OR "brokerage") (NSE OR BSE) India when:3d'), priority: 1 },
{ id: 'gnews-global-reports',  name: 'Global Economic Reports', url: gnewsUrl('("IMF" OR "World Bank" OR "OECD" OR "World Economic Outlook") report economy'), priority: 1 },
];
const articles = await getStreamArticles('research', resSources, /\b(target price|buy rating|brokerage|outlook|report|forecast|gdp|imf|world bank|rbi)\b/i);
return res.json({ ok: true, stream: 'research', count: articles.length, articles });
}
if (req.query.stream === 'ipo') {
const ipoIds = new Set(['gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme', 'gnews-ipo-gmp']);
const ipoSources = [
{ id: 'et-ipo',          name: 'ET Markets IPO',          url: PROTO + 'indiatimes.com' + SL + 'markets' + SL + 'ipos' + SL + 'rssfeeds' + SL + '14655708.cms', priority: 1 },
{ id: 'livemint-ipo',    name: 'Mint IPO',                url: PROTO + W3 + 'livemint.com' + SL + 'rss' + SL + 'IPO', priority: 1 },
{ id: 'gnews-ipo-fresh', name: 'Live India IPO Wire',     url: gnewsUrl('(IPO OR DRHP OR GMP OR "price band" OR "NSE Emerge" OR "BSE SME") India when:4d'), priority: 1 },
{ id: 'gnews-ipo-listed',name: 'IPO Allotment & Listing', url: gnewsUrl('("IPO allotment" OR "allotment status" OR "IPO listing" OR "lists at" OR "debuts at") India when:5d'), priority: 1 },
...sources.sources.filter(s => ipoIds.has(s.id)),
];
const articles = await getStreamArticles('ipo', ipoSources, /\b(ipo|ipos|drhp|rhp|allotment|subscription|gmp|grey market|listing|price band|anchor investor)\b/i);
return res.json({ ok: true, stream: 'ipo', count: articles.length, articles });
}
if (req.query.stream === 'elections') {
const elecSources = [
...sources.sources.filter(s => ['gnews-elections-india', 'gnews-elections-global'].includes(s.id)),
{ id: 'et-politics',           name: 'ET Politics & Nation', url: PROTO + 'indiatimes.com' + SL + 'news' + SL + 'politics-and-nation' + SL + 'rssfeeds' + SL + '1052732854.cms', priority: 1 },
{ id: 'gnews-elections-state', name: 'India State & Bypolls',url: gnewsUrl('"assembly election" OR "vidhan sabha" OR bypoll OR "Election Commission" India'), priority: 1 },
];
const articles = await getStreamArticles('elections', elecSources, /\b(election|elections|poll|polls|bypoll|vidhan sabha|lok sabha|rajya sabha|voter|ballot|senate|congress)\b/i);
return res.json({ ok: true, stream: 'elections', count: articles.length, articles });
}
if (req.query.debug === '1') {
const src = sources.sources.find(s => s.id === req.query.src);
if (!src) return res.json({ sources: sources.sources.map(s => ({ id: s.id, priority: s.priority })), cooldowns: Object.fromEntries(hostCooldown) });
const debugInfo = { url: src.url };
const articles = await fetchFeed(src, debugInfo);
return res.json({ source: src.id, debugInfo, count: articles.length, sample: articles.slice(0, 2) });
}
if (req.query.refresh === '1') {
const expectedSecret = process.env.REFRESH_SECRET || 'bp-refresh-2026';
const providedSecret = String(req.query.key || req.headers['x-refresh-key'] || '');
if (providedSecret !== expectedSecret) {
res.setHeader('Cache-Control', 'no-store');
return res.status(403).json({ ok: false, error: 'Unauthorized refresh request' });
}
res.setHeader('Cache-Control', 'no-store');
try {
const articles = await buildFeed();
if (articles.length > 0) cache = { articles, ts: now };
return res.json({ ok: true, refreshed: true, count: cache.articles.length, articles: cache.articles });
} catch (e) {
return res.status(500).json({ ok: false, error: e.message });
}
}
if (cache.ts && now - cache.ts < TTL && cache.articles.length > 0) {
const age = Math.round((now - cache.ts) / 1000);
return res.json({ ok: true, cached: true, age, count: cache.articles.length, articles: cache.articles });
}
try {
const articles = await buildFeed();
if (articles.length > 0) cache = { articles, ts: now };
return res.json({ ok: true, cached: false, age: 0, count: cache.articles.length, articles: cache.articles });
} catch (e) {
if (cache.articles.length) {
return res.json({ ok: true, cached: true, stale: true, count: cache.articles.length, articles: cache.articles });
}
return res.status(500).json({ ok: false, error: e.message, articles: [] });
}
}
export const config = { api: { responseLimit: '8mb' } };