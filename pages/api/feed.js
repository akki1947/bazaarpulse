/**
 * BazaarPulse News Feed API v7 (Anti-Block Concurrency Queue + 429 Circuit Breaker + Edge Cache)
 */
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

async function pacedFetchAll(sourceList, concurrency = 4, delayMs = 140, maxTotalMs = 7200) {
  const results = [];
  const deadline = Date.now() + maxTotalMs;
  let idx = 0;
  async function worker() {
    while (idx < sourceList.length && Date.now() < deadline) {
      const current = sourceList[idx++];
      if (idx > 1 && delayMs > 0) {
        await sleep(delayMs + Math.floor(Math.random() * 110));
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
      if (debugObj) debugObj.error = `Rate-limited HTTP ${res.status} (15m cooldown activated)`;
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
  const active = sources.sources
    .filter(s => (s.priority || 1) <= 2)
    .sort((a, b) => ((a.priority || 1) - (b.priority || 1)) || ((a.url.includes('google.com') ? 1 : 0) - (b.url.includes('google.com') ? 1 : 0)));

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
  const raw = await pacedFetchAll(sourceList, 3, 180, 6800);
  const articles = dedupeAndSort(raw);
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
      { id: 'gnews-ed-global',   name: 'Global Newspapers & Magazines', url: gnewsUrl('("Financial Times" OR "The Economist" OR "Bloomberg Opinion" OR "Wall Street Journal" OR "Project Syndicate" OR "Breakingviews") (opinion OR editorial OR column OR commentary OR economy OR markets) when:5d'), priority: 1 },
      { id: 'gnews-ed-india',    name: 'Indian Business Houses',      url: gnewsUrl('("Mint" OR "Business Standard" OR "Economic Times" OR "Indian Express" OR "The Hindu") (editorial OR opinion OR column OR commentary OR "Long Story") (economy OR RBI OR markets OR policy) when:5d'), priority: 1 },
      { id: 'gnews-ed-columns',  name: 'Macro & Policy Commentary',   url: gnewsUrl('(editorial OR opinion OR commentary OR "op-ed" OR "column:") (inflation OR tariffs OR geopolitics OR "central bank" OR India OR global economy) when:5d'), priority: 1 },
    ];
    const articles = await getStreamArticles('editorials', editorialSources);
    return res.json({ ok: true, stream: 'editorials', count: articles.length, articles });
  }

  if (req.query.stream === 'startups') {
    const startupSources = [
      { id: 'gnews-startups-seed',    name: 'Seed & Early Funding',   url: gnewsUrl('("seed round" OR "pre-seed" OR "angel round" OR "seed funding") (startup OR India) when:5d'), priority: 1 },
      { id: 'gnews-startups-unicorn', name: 'Unicorns & Startup M&A', url: gnewsUrl('("unicorn" OR "acquires" OR "acquisition" OR "merger" OR "valuation") (startup OR SaaS OR fintech) India when:5d'), priority: 1 },
      { id: 'gnews-startups-vc',      name: 'VC Funds & Investors',   url: gnewsUrl('("Peak XV" OR "Accel" OR "Blume Ventures" OR "Lightspeed" OR "Elevation Capital" OR "Nexus Venture" OR "Y Combinator" OR "venture capital fund") India when:5d'), priority: 1 },
      { id: 'gnews-startups-general', name: 'India Startup Funding',  url: gnewsUrl('(startup OR startups) ("raises" OR "funding" OR "Series A" OR "Series B" OR "Series C") India when:5d'), priority: 1 },
    ];
    const articles = await getStreamArticles('startups', startupSources);
    return res.json({ ok: true, stream: 'startups', count: articles.length, articles });
  }

  if (req.query.stream === 'corpactions') {
    const corpSources = [
      { id: 'gnews-corp-dividend',    name: 'India Dividends',     url: gnewsUrl('"dividend" ("record date" OR "ex-dividend" OR "interim dividend") India stock when:4d'), priority: 1 },
      { id: 'gnews-corp-split-bonus', name: 'Stock Split & Bonus', url: gnewsUrl('("stock split" OR "bonus share" OR "bonus issue") ("record date" OR "approves") India when:5d'), priority: 1 },
    ];
    const articles = await getStreamArticles('corpactions', corpSources);
    return res.json({ ok: true, stream: 'corpactions', count: articles.length, articles });
  }

  if (req.query.stream === 'border') {
    const borderSources = [
      { id: 'gnews-border-india',      name: 'India Border & Defence',     url: gnewsUrl('(India border OR LoC OR LAC OR Ladakh OR BSF OR Arunachal OR infiltration) (army OR troops OR clash OR security OR ceasefire OR military)'), priority: 1 },
      { id: 'gnews-border-global',     name: 'Global Border Conflicts',    url: gnewsUrl('("border clash" OR "border clashes" OR "border conflict" OR "cross-border" OR "ceasefire violation" OR "border tension" OR "Durand Line" OR "Blue Line" OR "Taiwan Strait")'), priority: 1 },
      { id: 'gnews-chokepoint-hormuz', name: 'Strait of Hormuz Monitor',   url: gnewsUrl('("Strait of Hormuz" OR "Hormuz") (shipping OR tanker OR missile OR navy OR blockade OR Iran OR oil OR vessel)'), priority: 1 },
      { id: 'gnews-chokepoint-mandeb', name: 'Bab al-Mandeb & Red Sea',    url: gnewsUrl('("Bab al-Mandeb" OR "Bab el-Mandeb" OR "Red Sea" OR "Gulf of Aden") (Houthi OR shipping OR missile OR vessel OR navy OR attack)'), priority: 1 },
{ id: 'gnews-war-theaters',      name: 'Global War & Military Wire', url: gnewsUrl('(war OR airstrike OR "missile strike" OR "military offensive" OR shelling) (Iran OR Israel OR Ukraine OR Russia OR Sudan OR Myanmar OR Gaza OR Lebanon)'), priority: 1 },
];
const articles = await getStreamArticles('border', borderSources);
return res.json({ ok: true, stream: 'border', count: articles.length, articles });
}
if (req.query.stream === 'govt') {
const govtSources = [
...sources.sources.filter(s => ['gnews-budget-bills', 'gnews-tax-gst', 'pib-gov', 'rbi-press'].includes(s.id)),
{ id: 'gnews-rbi-sebi', name: 'RBI & SEBI Regulatory', url: gnewsUrl('("RBI" OR "SEBI") ("policy" OR "circular" OR "norms" OR "MPC") India'), priority: 1 },
];
const articles = await getStreamArticles('govt', govtSources);
return res.json({ ok: true, stream: 'govt', count: articles.length, articles });
}
if (req.query.stream === 'leaders') {
const leaderIds = new Set(['gnews-leaders-social', 'gnews-leaders-interviews', 'gnews-leaders-speeches']);
const leaderSources = sources.sources.filter(s => leaderIds.has(s.id));
const articles = await getStreamArticles('leaders', leaderSources);
return res.json({ ok: true, stream: 'leaders', count: articles.length, articles });
}
if (req.query.stream === 'aiml') {
const aiSources = [
...sources.sources.filter(s => ['gnews-ai', 'techcrunch-ai', 'venturebeat-ai'].includes(s.id)),
{ id: 'gnews-ai-india-global', name: 'AI & Semiconductors', url: gnewsUrl('("OpenAI" OR "Anthropic" OR "Nvidia" OR "DeepSeek" OR "Gemini" OR "IndiaAI" OR "Sarvam") AI'), priority: 1 },
];
const articles = await getStreamArticles('aiml', aiSources);
return res.json({ ok: true, stream: 'aiml', count: articles.length, articles });
}
if (req.query.stream === 'research') {
const resSources = [
{ id: 'gnews-brokerage-calls', name: 'Brokerage & Stock Calls', url: gnewsUrl('("stocks to buy" OR "target price" OR "buy rating" OR "brokerage") (NSE OR BSE) India when:3d'), priority: 1 },
{ id: 'gnews-global-reports',  name: 'Global Economic Reports', url: gnewsUrl('("IMF" OR "World Bank" OR "OECD" OR "World Economic Outlook") report economy'), priority: 1 },
];
const articles = await getStreamArticles('research', resSources);
return res.json({ ok: true, stream: 'research', count: articles.length, articles });
}
if (req.query.stream === 'ipo') {
const ipoIds = new Set(['gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme', 'gnews-ipo-gmp']);
const ipoSources = [
{ id: 'gnews-ipo-fresh', name: 'Live India IPO Wire', url: gnewsUrl('(IPO OR DRHP OR GMP OR "price band" OR "NSE Emerge" OR "BSE SME") India when:4d'), priority: 1 },
      { id: 'gnews-ipo-listed', name: 'IPO Allotment & Listing', url: gnewsUrl('("IPO allotment" OR "allotment status" OR "basis of allotment" OR "IPO listing" OR "lists at" OR "listed at" OR "debuts at" OR "listing day") India when:5d'), priority: 1 },
      { id: 'et-ipo',       name: 'ET Markets IPO', url: PROTO + ['economictimes', 'indiatimes', 'com'].join('.') + SL + 'markets' + SL + 'ipos' + SL + 'rssfeeds' + SL + '14655708.cms', priority: 1 },
{ id: 'livemint-ipo', name: 'Mint IPO',       url: PROTO + ['www', 'livemint', 'com'].join('.') + SL + 'rss' + SL + 'IPO', priority: 1 },
...sources.sources.filter(s => ipoIds.has(s.id)),
];
const articles = await getStreamArticles('ipo', ipoSources);
return res.json({ ok: true, stream: 'ipo', count: articles.length, articles });
}
if (req.query.stream === 'elections') {
const elecSources = [
...sources.sources.filter(s => ['gnews-elections-india', 'gnews-elections-global'].includes(s.id)),
{ id: 'gnews-elections-state',     name: 'India State & Bypolls',     url: gnewsUrl('"assembly election" OR "vidhan sabha" OR bypoll OR bye-election India'), priority: 1 },
{ id: 'gnews-elections-ls-rs-usa', name: 'Parliament & US Elections', url: gnewsUrl('"Lok Sabha" OR "Rajya Sabha" OR "US election" OR "US midterm" OR "US Senate"'), priority: 1 },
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