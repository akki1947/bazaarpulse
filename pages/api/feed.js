/**
 * BazaarPulse News Feed API v6 (Zero-Cost + Verbose Debug)
 */
const xml2js  = require('xml2js');
const sources = require('../../data/sources.json');
const { processArticle } = require('../../lib/scorer');

let cache = { articles: [], ts: 0 };
const TTL = 20 * 60 * 1000;
const MAX_AGE_MS = 14 * 24 * 60 * 60 * 1000; // 14 days

function clean(s = '') {
  return String(s)
    .replace(/<!\[CDATA\[/gi,'').replace(/\]\]>/gi,'')
    .replace(/<[^>]+>/g,' ')
    .replace(/&amp;/g,'&').replace(/&lt;/g,'<').replace(/&gt;/g,'>')
    .replace(/&quot;/g,'"').replace(/&#39;/g,"'").replace(/&nbsp;/g,' ')
    .replace(/\s+/g,' ').trim();
}

function parseDate(raw) {
  if (!raw) return new Date();
  const d = new Date(raw);
  return isNaN(d.getTime()) ? new Date() : d;
}

async function fetchFeed(src, debugObj = null) {
  const ctrl = new AbortController();
  const t    = setTimeout(() => ctrl.abort(), 5000);
  try {
    const res = await fetch(src.url, {
      signal: ctrl.signal,
      headers: {
        'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
        'Accept': 'application/rss+xml, application/xml, text/xml, */*',
      },
    });
    if (debugObj) debugObj.status = res.status;
    if (!res.ok) {
      if (debugObj) debugObj.error = `HTTP ${res.status}`;
      return [];
    }

    const xml = await res.text();
    if (debugObj) debugObj.xmlLen = xml.length;
    if (!xml || xml.length < 100) {
      if (debugObj) debugObj.error = 'Empty XML response';
      return [];
    }

    let parsed;
    try {
      parsed = await xml2js.parseStringPromise(xml, { explicitArray:false, ignoreAttrs:false, strict:false, normalize:true });
    } catch (e2) {
      if (debugObj) debugObj.error = `XML parse: ${e2.message}`;
      return [];
    }

    const channel = parsed?.RSS?.CHANNEL || parsed?.rss?.channel || parsed?.FEED || parsed?.feed || {};
    const rawItems = channel.ITEM || channel.item || channel.ENTRY || channel.entry || [];
    const items    = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : []);
    if (debugObj) debugObj.rawCount = items.length;

    const cutoff = Date.now() - MAX_AGE_MS;

    const articles = items.slice(0, 20).map(item => {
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

      return processArticle({ title, desc, link:link.trim(), pub:pubDate.toISOString(), source:src.name }, src.id);
    }).filter(Boolean);

    return articles;
  } catch (e) {
    if (debugObj) debugObj.error = `${e.name}: ${e.message} ${e.cause ? '(' + e.cause.message + ')' : ''}`;
    return [];
  } finally {
    clearTimeout(t);
  }
}

async function buildFeed() {
  const active = sources.sources.filter(s => (s.priority||1) <= 2);
  const results = await Promise.allSettled(active.map(s => fetchFeed(s)));

  let all = results
    .filter(r => r.status === 'fulfilled')
    .flatMap(r => r.value)
    .filter(Boolean)
    .sort((a, b) => new Date(b.pub) - new Date(a.pub));

  const seen = new Set();
  all = all.filter(a => {
    const k = a.title.toLowerCase().replace(/[^a-z0-9]/g,'').slice(0, 50);
    if (seen.has(k)) return false;
    seen.add(k);
    return true;
  });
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

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=1200, stale-while-revalidate=2400');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const now = Date.now();

  if (req.query.stream === 'elections') {
    const elecSources = [
      ...sources.sources.filter(s => ['gnews-elections-india', 'gnews-elections-global'].includes(s.id)),
      {
        id: 'gnews-elections-state',
        name: 'India State & Bypolls',
        url: 'https://google.com',
        priority: 1
      },
      {
        id: 'gnews-elections-ls-rs',
        name: 'Lok Sabha & Rajya Sabha',
        url: 'https://google.com',
        priority: 1
      },
      {
        id: 'gnews-elections-usa',
        name: 'US Elections',
        url: 'https://google.com',
        priority: 1
      }
    ];
    const results = await Promise.allSettled(elecSources.map(s => fetchFeed(s)));
    const seen = new Set();
    const articles = results
      .filter(r => r.status === 'fulfilled')
      .flatMap(r => r.value)
      .filter(Boolean)
      .sort((a, b) => new Date(b.pub) - new Date(a.pub))
      .filter(a => {
        const k = a.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50);
        if (seen.has(k)) return false;
        seen.add(k);
        return true;
      });
    return res.json({ ok: true, stream: 'elections', count: articles.length, articles });
  }

  if (req.query.debug === '1') {
    const src = sources.sources.find(s => s.id === req.query.src);
    if (!src) return res.json({ sources: sources.sources.map(s => ({id:s.id, priority:s.priority})) });
    const debugInfo = { url: src.url };
    const articles = await fetchFeed(src, debugInfo);
    return res.json({ source:src.id, debugInfo, count:articles.length, sample:articles.slice(0,2) });
  }

  if (req.query.refresh === '1') {
    try {
      const articles = await buildFeed();
      cache = { articles, ts: now };
      return res.json({ ok:true, refreshed:true, count:articles.length, articles });
    } catch (e) {
      return res.status(500).json({ ok:false, error:e.message });
    }
  }

  if (cache.ts && now - cache.ts < TTL && cache.articles.length > 0) {
    const age = Math.round((now - cache.ts) / 1000);
    return res.json({ ok:true, cached:true, age, count:cache.articles.length, articles:cache.articles });
  }

  try {
    const articles = await buildFeed();
    cache = { articles, ts: now };
    return res.json({ ok:true, cached:false, age:0, count:articles.length, articles });
  } catch (e) {
    if (cache.articles.length) {
      return res.json({ ok:true, cached:true, stale:true, count:cache.articles.length, articles:cache.articles });
    }
    return res.status(500).json({ ok:false, error:e.message, articles:[] });
  }
}

export const config = { api: { responseLimit:'8mb' } };



