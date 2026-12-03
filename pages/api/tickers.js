const https = require('https');
const fallbackSeed = require('../../data/nseBseTickers.json');

let masterCache = { items: null, ts: 0 };
const MASTER_TTL = 24 * 60 * 60 * 1000;

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

function ipv4Get(targetUrl, headers = {}, timeoutMs = 8000, redirectsLeft = 3) {
  return new Promise(resolve => {
    let settled = false;
    const done = val => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };
    try {
      const u = new URL(targetUrl);
      const req = https.get({
        hostname: u.hostname,
        path: u.pathname + u.search,
        family: 4,
        timeout: timeoutMs,
        headers: {
          'User-Agent': BROWSER_UA,
          'Accept': '*/*',
          ...headers,
        },
      }, res => {
        if (res.statusCode >= 300 && res.statusCode < 400 && res.headers.location && redirectsLeft > 0) {
          res.resume();
          const nextUrl = new URL(res.headers.location, targetUrl).toString();
          return done(ipv4Get(nextUrl, headers, timeoutMs, redirectsLeft - 1));
        }
        const chunks = [];
        res.on('data', c => chunks.push(c));
        res.on('end', () => done({
          status: res.statusCode || 0,
          headers: res.headers || {},
          body: Buffer.concat(chunks).toString('utf8'),
        }));
      });
      req.on('timeout', () => { req.destroy(); done({ status: 0, headers: {}, body: '' }); });
      req.on('error', () => done({ status: 0, headers: {}, body: '' }));
    } catch {
      done({ status: 0, headers: {}, body: '' });
    }
  });
}

function parseCsvLine(line) {
  const out = [];
  let cur = '';
  let inQuotes = false;
  for (let i = 0; i < line.length; i++) {
    const ch = line[i];
    if (ch === '"') {
      inQuotes = !inQuotes;
    } else if (ch === ',' && !inQuotes) {
      out.push(cur.trim());
      cur = '';
    } else {
      cur += ch;
    }
  }
  out.push(cur.trim());
  return out;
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

function parseNseEquityCsv(csvText) {
  if (!csvText || !csvText.includes(',')) return [];
  const lines = csvText.split(/\r?\n/).slice(1);
  const rows = [];
  for (const ln of lines) {
    if (!ln) continue;
    const cols = parseCsvLine(ln);
    const symbol = String(cols[0] || '').toUpperCase().replace(/[^A-Z0-9&-]/g, '');
    const name = String(cols[1] || '').replace(/\s+/g, ' ').trim();
    const series = String(cols[2] || '').toUpperCase().trim();
    if (!symbol || !name) continue;
    if (series && series !== 'EQ' && series !== 'BE' && series !== 'SM' && series !== 'ST') continue;
    rows.push({
      symbol,
      name,
      exchange: 'NSE',
      aliases: buildSearchAliases(symbol, name),
    });
  }
  return rows;
}
async function fetchNseDirectWithCookie() {
  const home = await ipv4Get('https://nseindia.com', {
    'Accept': 'text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8',
    'Accept-Language': 'en-US,en;q=0.9',
  }, 6000);
  const setCookies = Array.isArray(home.headers['set-cookie'])
    ? home.headers['set-cookie']
    : home.headers['set-cookie'] ? [home.headers['set-cookie']] : [];
  const cookieHeader = setCookies.map(c => c.split(';')[0].trim()).filter(Boolean).join('; ');

  const csvRes = await ipv4Get('https://nseindia.com', {
    'Referer': 'https://nseindia.com',
    'Accept': 'text/csv,text/plain,*/*',
    ...(cookieHeader ? { 'Cookie': cookieHeader } : {}),
  }, 7000);
  if (csvRes.status !== 200) return [];
  return parseNseEquityCsv(csvRes.body);
}

async function fetchNseGithubMirror() {
  const mirrors = [
    'https://githubusercontent.com',
    'https://githubusercontent.com',
  ];
  for (const url of mirrors) {
    const res = await ipv4Get(url, { 'Accept': 'text/csv,text/plain,*/*' }, 6000);
    if (res.status === 200 && res.body.length > 2000) {
      const parsed = parseNseEquityCsv(res.body);
      if (parsed.length > 100) return parsed;
    }
  }
  return [];
}

async function fetchBseLiveMaster() {
  const res = await ipv4Get('https://bseindia.com', {
    'Referer': 'https://bseindia.com',
    'Accept': 'application/json',
  }, 7500);
  if (res.status !== 200 || !res.body) return [];
  try {
    const data = JSON.parse(res.body);
    if (!Array.isArray(data)) return [];
    const rows = [];
    for (const item of data) {
      const symbol = String(item.scrip_id || '').trim().toUpperCase().replace(/[^A-Z0-9&-]/g, '');
      const name = String(item.Scrip_Name || '').replace(/\s+/g, ' ').trim();
      const bseCode = String(item.SCRIP_CD || '').trim();
      if (!symbol || !name) continue;
      const aliases = buildSearchAliases(symbol, name);
      if (bseCode && !aliases.includes(bseCode)) aliases.push(bseCode);
      rows.push({
        symbol,
        name,
        exchange: 'BSE',
        bseCode,
        aliases,
      });
    }
    return rows;
  } catch {
    return [];
  }
}

async function getFullExchangeMaster() {
  const now = Date.now();
  if (masterCache.items && (now - masterCache.ts) < MASTER_TTL) {
    return masterCache.items;
  }

  const byKey = new Map();
  for (const s of fallbackSeed) {
    byKey.set(s.symbol + '-' + s.exchange, { ...s });
  }

  let [nseRows, bseRows] = await Promise.all([
    fetchNseDirectWithCookie(),
    fetchBseLiveMaster(),
  ]);

  if (nseRows.length < 100) {
    nseRows = await fetchNseGithubMirror();
  }

  for (const row of nseRows) {
    const k = row.symbol + '-NSE';
    if (!byKey.has(k)) byKey.set(k, row);
  }
  for (const row of bseRows) {
    if (byKey.has(row.symbol + '-NSE')) continue;
    const k = row.symbol + '-BSE';
    if (!byKey.has(k)) byKey.set(k, row);
  }

  const merged = Array.from(byKey.values());
  if (nseRows.length > 0 || bseRows.length > 0) {
    masterCache = { items: merged, ts: now };
  }
  return merged;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=86400, stale-while-revalidate=604800');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const master = await getFullExchangeMaster();
  const q = String(req.query?.q || '').trim();
  if (!q) {
    return res.json({ ok: true, count: master.length, tickers: master });
  }

  const qLow = q.toLowerCase();
  const tokens = qLow.split(/\s+/).filter(Boolean);
  const exact = [];
  const prefix = [];
  const contains = [];

  for (const item of master) {
    const sym = String(item.symbol || '').toLowerCase();
    const nm = String(item.name || '').toLowerCase();
    const bse = String(item.bseCode || '').toLowerCase();
    const aliasList = Array.isArray(item.aliases) ? item.aliases.map(a => String(a).toLowerCase()) : [];
    const hay = sym + ' ' + nm + ' ' + bse + ' ' + aliasList.join(' ');
    if (sym === qLow || bse === qLow || nm === qLow) exact.push(item);
    else if (sym.startsWith(qLow) || nm.startsWith(qLow) || aliasList.some(a => a.startsWith(qLow))) prefix.push(item);
    else if (tokens.every(tok => hay.includes(tok))) contains.push(item);
  }

  const hits = [...exact, ...prefix, ...contains].slice(0, 20);
  return res.json({ ok: true, query: q, count: hits.length, tickers: hits });
}