const https = require('https');
const fallbackSeed = require('../../data/nseBseTickers.json');

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

const SCREENER_HOST = ['www', 'screener', 'in'].join('.');
const YAHOO_HOST = ['query1', 'finance', 'yahoo', 'com'].join('.');
const BSE_API_HOST = ['api', 'bseindia', 'com'].join('.');
const BSE_WEB_HOST = ['www', 'bseindia', 'com'].join('.');

function ipv4Get(hostname, pathWithQuery, headers = {}, timeoutMs = 4500) {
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
        hostname,
        path: pathWithQuery,
        family: 4,
        timeout: timeoutMs,
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept': 'application/json,text/html,text/plain,*/*',
          ...headers,
        },
      }, res => {
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => done({
          status: res.statusCode || 0,
          body: Buffer.concat(chunks).toString('utf8'),
        }));
      });
      req.on('timeout', () => { req.destroy(); done({ status: 0, body: '' }); });
      req.on('error', () => done({ status: 0, body: '' }));
    } catch {
      done({ status: 0, body: '' });
    }
  });
}

function buildSearchAliases(symbol, name) {
  const cleanName = String(name || '')
    .replace(/\b(Limited|Ltd\.?|Corporation|Corp\.?|Company|Co\.?|India|Industries|Enterprises|Holdings|Technologies|Services)\b/gi, '')
    .replace(/[^A-Za-z0-9&\s-]/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
    .toLowerCase();
  const list = [String(symbol || '').toLowerCase()];
  if (cleanName && cleanName.length >= 3 && !list.includes(cleanName)) {
    list.push(cleanName);
  }
  return list;
}

async function searchScreenerLive(q) {
  const res = await ipv4Get(
    SCREENER_HOST,
    '/api/company/search/?q=' + encodeURIComponent(q),
    { 'Referer': 'https://' + SCREENER_HOST + '/' },
    4500
  );
  if (res.status !== 200 || !res.body) return [];
  try {
    const data = JSON.parse(res.body);
    if (!Array.isArray(data)) return [];
    const out = [];
    for (const item of data) {
      const urlStr = String(item.url || '');
      const m = urlStr.match(/\/company\/([^/]+)\//i);
      const rawSlug = m ? m[1].toUpperCase() : '';
      const name = String(item.name || '').trim();
      if (!rawSlug || !name || rawSlug === 'COMPARE') continue;
      const isBseCode = /^\d{5,6}$/.test(rawSlug);
      const symbol = rawSlug.replace(/[^A-Z0-9&-]/g, '');
      if (!symbol) continue;
      out.push({
        symbol,
        name,
        exchange: isBseCode ? 'BSE' : 'NSE',
        aliases: buildSearchAliases(symbol, name),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchYahooIndiaLive(q) {
  const res = await ipv4Get(
    YAHOO_HOST,
    '/v1/finance/search?q=' + encodeURIComponent(q) + '&quotesCount=15&newsCount=0&enableFuzzyQuery=true&region=IN&lang=en-IN',
    {},
    4500
  );
  if (res.status !== 200 || !res.body) return [];
  try {
    const data = JSON.parse(res.body);
    const quotes = Array.isArray(data?.quotes) ? data.quotes : [];
    const out = [];
    for (const item of quotes) {
      const rawSym = String(item.symbol || '').toUpperCase();
      if (!rawSym.endsWith('.NS') && !rawSym.endsWith('.BO')) continue;
      if (item.quoteType && item.quoteType !== 'EQUITY') continue;
      const exchange = rawSym.endsWith('.NS') ? 'NSE' : 'BSE';
      const symbol = rawSym.replace(/\.(NS|BO)$/, '');
      const name = String(item.longname || item.shortname || symbol).trim();
      if (!symbol) continue;
      out.push({
        symbol,
        name,
        exchange,
        aliases: buildSearchAliases(symbol, name),
      });
    }
    return out;
  } catch {
    return [];
  }
}

async function searchBseQuoteLive(q) {
  const res = await ipv4Get(
    BSE_API_HOST,
    '/Msource/1D/getQouteSearch.aspx?Type=EQ&text=' + encodeURIComponent(q) + '&flag=site',
    { 'Referer': 'https://' + BSE_WEB_HOST + '/' },
    4500
  );
  if (res.status !== 200 || !res.body) return [];
  const out = [];
  const liMatches = res.body.match(/<li[\s\S]*?<\/li>/gi) || [];
  for (const li of liMatches) {
    const cleanTxt = li.replace(/<[^>]+>/g, ' ').replace(/&nbsp;/gi, ' ').replace(/&amp;/gi, '&').replace(/\s+/g, ' ').trim();
    const parts = cleanTxt.split(/\s+/);
    const bseCode = parts.find(p => /^\d{6}$/.test(p));
    const symCandidate = parts.find(p => /^[A-Z0-9&-]{2,18}$/.test(p) && !/^\d+$/.test(p) && p !== 'EQ' && p !== 'BSE');
    const nameMatch = li.match(/<span[^>]*>([\s\S]*?)<\/span>/i);
    const name = nameMatch ? nameMatch[1].replace(/<[^>]+>/g, '').replace(/&amp;/gi, '&').trim() : cleanTxt;
    const symbol = (symCandidate || bseCode || '').toUpperCase();
    if (!symbol || !name) continue;
    out.push({
      symbol,
      name,
      exchange: 'BSE',
      bseCode: bseCode || '',
      aliases: buildSearchAliases(symbol, name),
    });
  }
  return out;
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=86400');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const q = String(req.query?.q || '').trim();
  if (!q) {
    return res.json({ ok: true, count: fallbackSeed.length, tickers: fallbackSeed });
  }

  const qLow = q.toLowerCase();
  const tokens = qLow.split(/\s+/).filter(Boolean);
  const exact = [];
  const prefix = [];
  const contains = [];

  for (const item of fallbackSeed) {
    const sym = String(item.symbol || '').toLowerCase();
    const nm = String(item.name || '').toLowerCase();
    const aliasList = Array.isArray(item.aliases) ? item.aliases.map(a => String(a).toLowerCase()) : [];
    const hay = sym + ' ' + nm + ' ' + aliasList.join(' ');
    if (sym === qLow || nm === qLow) exact.push(item);
    else if (sym.startsWith(qLow) || nm.startsWith(qLow) || aliasList.some(a => a.startsWith(qLow))) prefix.push(item);
    else if (tokens.every(tok => hay.includes(tok))) contains.push(item);
  }

  const localHits = [...exact, ...prefix, ...contains].slice(0, 8);
  const [screenerHits, yahooHits, bseHits] = q.length >= 2
    ? await Promise.all([
        searchScreenerLive(q),
        searchYahooIndiaLive(q),
        searchBseQuoteLive(q),
      ])
    : [[], [], []];

  const merged = [];
  const seen = new Set();
  for (const item of [...screenerHits, ...yahooHits, ...bseHits, ...localHits]) {
    const key = item.symbol + '-' + item.exchange;
    if (seen.has(key)) continue;
    seen.add(key);
    merged.push(item);
  }

  return res.json({ ok: true, query: q, count: merged.length, tickers: merged.slice(0, 18) });
}