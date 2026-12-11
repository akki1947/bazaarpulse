const https = require('https');
const xml2js = require('xml2js');
const { safeFetch } = require('../../lib/safeFetch');
const { scoreArticle } = require('../../lib/scorer');
const seedTickers = require('../../data/nseBseTickers.json');

const YF_HOST = ['query1', 'finance', 'yahoo', 'com'].join('.');
const GNEWS_HOST = ['news', 'google', 'com'].join('.');
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const cache = new Map();
const TTL = 30 * 1000;

const CATALYST_RULES = [
  { tag: 'EARNINGS',         color: '#22c55e', rx: /\b(q1|q2|q3|q4|quarterly results|net profit|pat\b|ebitda|margin|revenue|earnings|guidance|sales volume)\b/i },
  { tag: 'ORDER WIN',        color: '#f59e0b', rx: /\b(order win|bags order|wins order|letter of award|\bloa\b|contract|capex|commissioning|joint venture|\bjv\b|mou|order book)\b/i },
  { tag: 'BLOCK / BULK DEAL',color: '#06b6d4', rx: /\b(bulk deal|block deal|stake sale|promoter|buyback|qip|preferential|acquires|acquisition|merger|demerger|shareholding)\b/i },
  { tag: 'REGULATORY / FDA', color: '#ef4444', rx: /\b(usfda|fda|sebi|cci|rbi|penalty|show cause|approval|nod|patent|rating|upgrade|downgrade|icra|crisil|care)\b/i },
  { tag: 'BROKERAGE CALL',   color: '#a855f7', rx: /\b(target price|buy rating|sell rating|accumulate|outperform|underperform|brokerage|jefferies|clsa|morgan stanley|goldman|motilal|nomura|upside)\b/i },
  { tag: 'CORP ACTION',      color: '#eab308', rx: /\b(dividend|stock split|share split|bonus issue|bonus shares|record date|ex-date)\b/i },
];

function classifyCatalyst(title) {
  for (const r of CATALYST_RULES) {
    if (r.rx.test(title)) return { tag: r.tag, color: r.color };
  }
  return { tag: 'MARKET NEWS', color: '#94a3b8' };
}

function rssGet(pathWithQuery, timeoutMs = 4800) {
  return new Promise(resolve => {
    let settled = false;
    const done = val => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };
    try {
      const req = https.get({
        hostname: GNEWS_HOST,
        path: pathWithQuery,
        family: 4,
        timeout: timeoutMs,
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept': 'application/rss+xml,application/xml,text/xml,*/*',
        },
      }, res => {
        const chunks = new Array();
        res.on('data', c => chunks.push(c));
        res.on('end', () => done({ status: res.statusCode || 0, body: Buffer.concat(chunks).toString('utf8') }));
      });
      req.on('timeout', () => { req.destroy(); done({ status: 0, body: '' }); });
      req.on('error', () => done({ status: 0, body: '' }));
    } catch {
      done({ status: 0, body: '' });
    }
  });
}

async function fetchYahooQuoteAndVolume(symbol) {
  try {

  for (const suffix of ['.NS', '.BO']) {
    const yfSym = encodeURIComponent(symbol + suffix);
    const url = 'https://' + YF_HOST + '/v8/finance/chart/' + yfSym + '?interval=1d&range=1mo';
    const res = await safeFetch(url, { timeout: 4500 });
    if (!res.ok) continue;
    const j = await res.json();
    const result = j?.chart?.result?.[0];
    const meta = result?.meta;
    if (!meta || typeof meta.regularMarketPrice !== 'number') continue;

    const q = result?.indicators?.quote?.[0] || {};
    const vols = (q.volume || new Array()).filter(v => typeof v === 'number' && v > 0);
    const highs = (q.high || new Array()).filter(v => typeof v === 'number' && v > 0);
    const lows = (q.low || new Array()).filter(v => typeof v === 'number' && v > 0);

    const latestVol = vols.length > 0 ? vols[vols.length - 1] : (meta.regularMarketVolume || 0);
    const priorVols = vols.length > 1 ? vols.slice(0, -1).slice(-20) : vols;
    const avgVol = priorVols.length > 0
      ? priorVols.reduce((acc, v) => acc + v, 0) / priorVols.length
      : latestVol;
    const volRatio = avgVol > 0 ? Number((latestVol / avgVol).toFixed(2)) : 1;

        const closes = (q.close || new Array()).filter(v => typeof v === 'number' && v > 0);
    const price = Number(meta.regularMarketPrice.toFixed(2));
    const priorDayClose = closes.length >= 2 ? closes[closes.length - 2] : (meta.previousClose || meta.regularMarketPreviousClose || price);
    const prevClose = Number(priorDayClose.toFixed(2));
    const change = Number((price - prevClose).toFixed(2));
    const changePct = prevClose > 0 ? Number(((change / prevClose) * 100).toFixed(2)) : 0;

    return {
      exchange: suffix === '.NS' ? 'NSE' : 'BSE',
      price,
      prevClose,
      change,
      changePct,
      dayHigh: typeof meta.regularMarketDayHigh === 'number' ? Number(meta.regularMarketDayHigh.toFixed(2)) : null,
      dayLow: typeof meta.regularMarketDayLow === 'number' ? Number(meta.regularMarketDayLow.toFixed(2)) : null,
      high30d: highs.length > 0 ? Number(Math.max(...highs).toFixed(2)) : null,
      low30d: lows.length > 0 ? Number(Math.min(...lows).toFixed(2)) : null,
      volume: latestVol,
      avgVolume20d: Math.round(avgVol),
      volRatio,
    };
  }
  return null;

  } catch {
    return null;
  }
}

async function fetchCompanyCatalysts(symbol, companyName) {
  const queryTerm = companyName && companyName !== symbol
    ? ('("' + symbol + '" OR "' + companyName.replace(/\b(Ltd|Limited|India)\b/gi, '').trim() + '") (share OR stock OR results OR order OR deal OR NSE OR BSE) India when:30d')
    : ('"' + symbol + '" (share OR stock OR results OR order OR deal OR NSE OR BSE) India when:30d');
  const path = '/rss/search?q=' + encodeURIComponent(queryTerm) + '&hl=en-IN&gl=IN&ceid=IN:en';
  const r = await rssGet(path, 5000);
  if (r.status !== 200 || !r.body || r.body.length < 100) return new Array();

  try {
    const parsed = await xml2js.parseStringPromise(r.body, { explicitArray: false, strict: false, normalize: true });
    const channel = parsed?.RSS?.CHANNEL || parsed?.rss?.channel || {};
    const rawItems = channel.ITEM || channel.item || new Array();
    const items = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : new Array());
    const out = new Array();
    const seen = new Set();

    for (const item of items.slice(0, 20)) {
      const tNode = item.TITLE || item.title;
      const pNode = item.PUBDATE || item.pubDate || '';
      const lNode = item.LINK || item.link || '';
      const title = String(tNode?._ || tNode || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
      const link = typeof lNode === 'object' ? (lNode?.$?.HREF || lNode?.$?.href || lNode?._ || '') : String(lNode);
      if (!title || title.length < 12) continue;

      const sourceMatch = title.match(/\s+-\s+([^-]+)$/);
      const source = sourceMatch ? sourceMatch[1].trim() : 'Market Wire';
      const cleanTitle = title.replace(/\s+-\s+[^-]+$/, '').trim();
      const key = cleanTitle.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 42);
      if (!key || seen.has(key)) continue;
      seen.add(key);

      const pubObj = pNode ? new Date(String(pNode)) : new Date();
      const pub = Number.isNaN(pubObj.getTime()) ? new Date().toISOString() : pubObj.toISOString();
      const catMeta = classifyCatalyst(cleanTitle);
      const scored = scoreArticle(cleanTitle, '');

      out.push({
        id: 'cat-' + key.slice(0, 24),
        title: cleanTitle,
        link: link.trim(),
        source,
        pub,
        tag: catMeta.tag,
        tagColor: catMeta.color,
        sentiment: scored?.sentiment || 'NEUTRAL',
      });
    }

    out.sort((a, b) => new Date(b.pub) - new Date(a.pub));
    return out.slice(0, 10);
  } catch {
    return new Array();
  }
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=25, stale-while-revalidate=50');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const rawSym = String(req.query.symbol || '').toUpperCase().replace(/[^A-Z0-9&-]/g, '').trim();
  if (!rawSym) {
    return res.status(400).json({ ok: false, error: 'Missing symbol' });
  }

  const now = Date.now();
  const cached = cache.get(rawSym);
  if (cached && (now - cached.ts) < TTL && req.query.refresh !== '1') {
    return res.json({ ok: true, cached: true, ...cached.data });
  }

  const seedMatch = (Array.isArray(seedTickers) ? seedTickers : new Array()).find(x => x.symbol === rawSym);
  const companyName = seedMatch?.name || rawSym;

  const [quote, catalysts] = await Promise.all([
    fetchYahooQuoteAndVolume(rawSym),
    fetchCompanyCatalysts(rawSym, companyName),
  ]);

  const lead = catalysts[0] || null;
  let whySummary = '';
  if (quote && lead) {
    const dir = quote.changePct > 0.25 ? ('up ' + quote.changePct + '%') : quote.changePct < -0.25 ? ('down ' + Math.abs(quote.changePct) + '%') : 'trading flat';
    const volNote = quote.volRatio >= 1.5 ? (' on heavy ' + quote.volRatio + 'x average volume') : '';
    whySummary = rawSym + ' is ' + dir + volNote + ', driven by ' + lead.tag.toLowerCase() + ' news: "' + lead.title + '".';
  } else if (lead) {
    whySummary = 'Latest ' + lead.tag.toLowerCase() + ' catalyst for ' + rawSym + ': "' + lead.title + '".';
  } else if (quote) {
    whySummary = rawSym + ' is trading at \u20b9' + quote.price.toLocaleString('en-IN') + ' (' + (quote.changePct >= 0 ? '+' : '') + quote.changePct + '%) with ' + quote.volRatio + 'x 20-day average volume; no major company-specific filing in the last 30 days.';
  } else {
    whySummary = 'Showing available market feed mentions for $' + rawSym + '.';
  }

  const payload = {
    symbol: rawSym,
    companyName,
    quote,
    whySummary,
    catalysts,
    fetched: new Date().toISOString(),
  };

  cache.set(rawSym, { data: payload, ts: now });
  return res.json({ ok: true, cached: false, ...payload });
}