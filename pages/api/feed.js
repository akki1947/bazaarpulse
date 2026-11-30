/**
 * BazaarPulse News Feed API v7 (Anti-Block Concurrency Queue + 429 Circuit Breaker + Edge Cache)
 */
const xml2js  = require('xml2js');
const sources = require('../../data/sources.json');
const { processArticle } = require('../../lib/scorer');

let cache = { articles: [], ts: 0 };
const streamCache = new Map();
const hostCooldown = new Map(); // host -> timestamp until cooldown expires

const TTL = 45 * 60 * 1000;          // 45-min in-memory cache
const STREAM_TTL = 30 * 60 * 1000;   // 30-min per-stream cache
const COOLDOWN_MS = 15 * 60 * 1000;  // 15-min backoff if 429/403 received
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000;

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

// Concurrency-limited runner with gentle jitter to prevent Google/NSE burst rate-limits
async function pacedFetchAll(sourceList, concurrency = 2, delayMs = 320) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < sourceList.length) {
      const current = sourceList[idx++];
      if (idx > 1 && delayMs > 0) {
        await sleep(delayMs + Math.floor(Math.random() * 180));
      }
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

  // Circuit breaker: skip host if recently rate-limited (429/403)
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
      if (debugObj) debugObj.error = `Rate-limited HTTP ${res.status} (15m cooldown activated)`;
      return [];
    }
    if (!res.ok) {
      if (debugObj) debugObj.error = `HTTP ${res.status}`;
      return [];
    }

    const xml = await res.text();
    if (debugObj) debugObj.xmlLen = xml.length;

    // Detect HTML CAPTCHA / "Sorry..." block page returned with 200 status
    if (!xml || xml.length < 100 || /detected unusual traffic|automated queries|we're sorry/i.test(xml.slice(0, 1500))) {
      hostCooldown.set(host, Date.now() + COOLDOWN_MS);
      if (debugObj) debugObj.error = 'Blocked / CAPTCHA HTML response (15m cooldown activated)';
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
  // Prioritize direct publisher RSS first, then paced Google News RSS (concurrency 2 + 320ms jitter)
  const active = sources.sources
    .filter(s => (s.priority || 1) <= 2)
    .sort((a, b) => (a.url.includes('://google.com') ? 1 : 0) - (b.url.includes('://google.com') ? 1 : 0));

  const raw = await pacedFetchAll(active, 4, 140, 7200);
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
  const rest = all.filter(a => !ipoIds.has(a.sourceId) && !leaderIds.has(a.sourceId) && !govtIds.has(a.sourceId) && !elecIds.has(a.sourceId)).slice(0, 135);
  return [...reservedIpo, ...reservedLeaders, ...reservedBudget, ...reservedElections, ...rest].sort((a, b) => new Date(b.pub) - new Date(a.pub));
}

async function getStreamArticles(streamName, sourceList) {
  const now = Date.now();
  const hit = streamCache.get(streamName);
  if (hit && (now - hit.ts) < STREAM_TTL && hit.articles.length > 0) {
    return hit.articles;
  }
  const raw = await pacedFetchAll(sourceList, 2, 350);
  const articles = dedupeAndSort(raw);
  if (articles.length > 0) {
    streamCache.set(streamName, { articles, ts: now });
    return articles;
  }
  return hit?.articles || [];
}

export default async function handler(req, res) {
  // 45-min Vercel Edge CDN cache + 2-hr stale-while-revalidate to minimize upstream crawls
  res.setHeader('Cache-Control', 'public, s-maxage=2700, stale-while-revalidate=7200');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const now = Date.now();

if (req.query.stream === 'corpactions') {
const corpSources = [
{
id: 'gnews-corp-dividend',
name: 'India Dividends',
url: 'google.com',
priority: 1,
},
{
id: 'gnews-corp-split-bonus',
name: 'Stock Split & Bonus',
url: 'google.com',
priority: 1,
},
];
const articles = await getStreamArticles('corpactions', corpSources);
return res.json({ ok: true, stream: 'corpactions', count: articles.length, articles });
}
if (req.query.stream === 'border') {
const borderSources = [
{
id: 'gnews-border-india',
name: 'India Border Security',
url: 'google.com',
priority: 1,
},
{
id: 'gnews-border-global',
name: 'Global Border Conflicts',
url: 'google.com',
priority: 1,
},
];
const articles = await getStreamArticles('border', borderSources);
return res.json({ ok: true, stream: 'border', count: articles.length, articles });
}
if (req.query.stream === 'govt') {
const govtSources = [
...sources.sources.filter(s => ['gnews-budget-bills', 'gnews-tax-gst', 'pib-gov', 'rbi-press'].includes(s.id)),
{
id: 'gnews-rbi-sebi',
name: 'RBI & SEBI Regulatory',
url: 'google.com',
priority: 1,
},
];
const articles = await getStreamArticles('govt', govtSources);
return res.json({ ok: true, stream: 'govt', count: articles.length, articles });
}
if (req.query.stream === 'aiml') {
const aiSources = [
...sources.sources.filter(s => ['gnews-ai', 'techcrunch-ai', 'venturebeat-ai'].includes(s.id)),
{
id: 'gnews-ai-india-global',
name: 'AI & Semiconductors',
url: 'google.com',
priority: 1,
},
];
const articles = await getStreamArticles('aiml', aiSources);
return res.json({ ok: true, stream: 'aiml', count: articles.length, articles });
}
if (req.query.stream === 'research') {
const resSources = [
{
id: 'gnews-brokerage-calls',
name: 'Brokerage & Stock Calls',
url: 'google.com',
priority: 1,
},
{
id: 'gnews-global-reports',
name: 'Global Economic Reports',
url: 'google.com',
priority: 1,
},
];
const articles = await getStreamArticles('research', resSources);
return res.json({ ok: true, stream: 'research', count: articles.length, articles });
}
if (req.query.stream === 'ipo') {
    const ipoIds = new Set(['gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme', 'gnews-ipo-gmp']);
    const ipoSources = [
      { id: 'et-ipo', name: 'ET Markets IPO', url: 'https://indiatimes.com', priority: 1 },
      { id: 'livemint-ipo', name: 'Mint IPO', url: 'https://livemint.com', priority: 1 },
      ...sources.sources.filter(s => ipoIds.has(s.id)),
    ];
    const articles = await getStreamArticles('ipo', ipoSources);
    return res.json({ ok: true, stream: 'ipo', count: articles.length, articles });
  }

  if (req.query.stream === 'elections') {
    const elecSources = [
      ...sources.sources.filter(s => ['gnews-elections-india', 'gnews-elections-global'].includes(s.id)),
      {
        id: 'gnews-elections-state',
        name: 'India State & Bypolls',
        url: 'https://://google.com/rss/search?q=%22assembly+election%22+OR+%22vidhan+sabha%22+OR+bypoll+OR+bye-election+India&hl=en-IN&gl=IN&ceid=IN:en',
        priority: 1,
      },
      {
        id: 'gnews-elections-ls-rs-usa',
        name: 'Parliament & US Elections',
        url: 'https://://google.com/rss/search?q=%22Lok+Sabha%22+OR+%22Rajya+Sabha%22+OR+%22US+election%22+OR+%22US+midterm%22+OR+%22US+Senate%22&hl=en-IN&gl=IN&ceid=IN:en',
        priority: 1,
      },
    ];
const articles = await getStreamArticles('elections', elecSources);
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
