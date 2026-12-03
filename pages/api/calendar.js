const https = require('https');
const xml2js = require('xml2js');
const anchorEvents = require('../../data/calendarEvents.json');
const { extractTickers } = require('../../lib/scorer');

let calCache = { events: null, ts: 0 };
const CAL_TTL = 6 * 60 * 60 * 1000;

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const NSE_HOST = ['www', 'nseindia', 'com'].join('.');
const ET_HOST = ['economictimes', 'indiatimes', 'com'].join('.');
const MINT_HOST = ['www', 'livemint', 'com'].join('.');
const RBI_HOST = ['www', 'rbi', 'org', 'in'].join('.');
const PIB_HOST = ['pib', 'gov', 'in'].join('.');
const GNEWS_HOST = ['news', 'google', 'com'].join('.');

function ipv4Get(hostname, pathWithQuery, headers = {}, timeoutMs = 5500) {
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
          'Accept': 'application/json,application/rss+xml,application/xml,text/html,*/*',
          ...headers,
        },
      }, res => {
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

function toIsoDate(rawStr) {
  if (!rawStr) return null;
  const d = new Date(rawStr);
  if (!Number.isNaN(d.getTime())) {
    const y = d.getFullYear();
    const m = String(d.getMonth() + 1).padStart(2, '0');
    const day = String(d.getDate()).padStart(2, '0');
    return y + '-' + m + '-' + day;
  }
  return null;
}

function generateRollingFnoExpiries() {
  const nowYear = new Date().getFullYear();
  const years = [nowYear, nowYear + 1, nowYear + 2];
  const monthNames = ['January', 'February', 'March', 'April', 'May', 'June', 'July', 'August', 'September', 'October', 'November', 'December'];
  const out = [];
  for (const y of years) {
    for (let m = 0; m < 12; m++) {
      const lastDay = new Date(Date.UTC(y, m + 1, 0));
      const dow = lastDay.getUTCDay();
      const offset = (dow >= 4) ? (dow - 4) : (dow + 3);
      lastDay.setUTCDate(lastDay.getUTCDate() - offset);
      const iso = lastDay.toISOString().slice(0, 10);
      out.push({
        id: 'fno-' + iso,
        date: iso,
        type: 'earnings',
        impact: 'HIGH',
        region: 'INDIA',
        title: monthNames[m] + ' ' + y + ' Monthly F&O Expiry (NIFTY, BANKNIFTY, Stock F&O)',
        exchange: 'NSE & BSE \u00b7 03:30 PM IST',
        session: 'Monthly Derivatives Settlement & Rollover',
        tickers: ['RELIANCE', 'HDFCBANK', 'ICICIBANK', 'INFY'],
        liveSource: 'NSE/BSE Derivatives Cycle',
      });
    }
  }
  return out;
}

async function fetchLiveNseHolidays() {
  const home = await ipv4Get(NSE_HOST, '/', { 'Accept': 'text/html' }, 5000);
  const setCookies = Array.isArray(home.headers['set-cookie'])
    ? home.headers['set-cookie']
    : home.headers['set-cookie'] ? [home.headers['set-cookie']] : [];
  const cookieHeader = setCookies.map(c => c.split(';')[0].trim()).filter(Boolean).join('; ');

  const res = await ipv4Get(NSE_HOST, '/api/holiday-master?type=trading', {
    'Referer': 'https://' + NSE_HOST + '/',
    ...(cookieHeader ? { 'Cookie': cookieHeader } : {}),
  }, 5500);

  if (res.status !== 200 || !res.body) return [];
  try {
    const json = JSON.parse(res.body);
    const list = json?.CM || json?.FO || json?.CBM || [];
    if (!Array.isArray(list)) return [];
    const out = [];
    for (const h of list) {
      const iso = toIsoDate(h.tradingDate);
      const desc = String(h.description || '').trim();
      if (!iso || !desc) continue;
      out.push({
        id: 'nse-hol-' + iso,
        date: iso,
        type: 'holiday',
        impact: 'HIGH',
        region: 'INDIA',
        title: desc,
        exchange: 'NSE & BSE (Live Exchange Feed)',
        session: 'Equity, F&O & Currency Market Holiday',
        tickers: [],
        liveSource: 'NSE Holiday Master API',
      });
    }
    return out;
  } catch {
    return [];
  }
}
const MONTH_MAP = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2, april: 3, apr: 3,
  may: 4, june: 5, jun: 5, july: 6, jul: 6, august: 7, aug: 7,
  september: 8, sep: 8, sept: 8, october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11,
};

function extractUpcomingEventDate(title, pubIso) {
  const base = pubIso ? new Date(pubIso) : new Date();
  const baseYear = Number.isNaN(base.getTime()) ? new Date().getFullYear() : base.getFullYear();
  const m1 = title.match(/\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{1,2})(?:,?\s*(202\d))?\b/i);
  if (m1) {
    const mo = MONTH_MAP[m1[1].toLowerCase()];
    const day = parseInt(m1[2], 10);
    const yr = m1[3] ? parseInt(m1[3], 10) : baseYear;
    if (mo != null && day >= 1 && day <= 31) {
      return yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    }
  }
  const m2 = title.match(/\b(\d{1,2})\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)(?:,?\s*(202\d))?\b/i);
  if (m2) {
    const day = parseInt(m2[1], 10);
    const mo = MONTH_MAP[m2[2].toLowerCase()];
    const yr = m2[3] ? parseInt(m2[3], 10) : baseYear;
    if (mo != null && day >= 1 && day <= 31) {
      return yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    }
  }
  return toIsoDate(pubIso);
}

function classifyLiveHeadline(title) {
  const t = title.toLowerCase();
  if (/\b(trading holiday|market holiday|nse holiday|bse holiday|stock market closed)\b/.test(t)) return 'holiday';
  if (/\b(fomc|federal reserve|fed rate|us cpi|non-farm payroll|nfp|powell|ecb|boj)\b/.test(t)) return 'macro-global';
  if (/\b(rbi|mpc|repo rate|union budget|economic survey|cpi inflation|wpi|iip|gdp|gst council)\b/.test(t)) return 'macro-india';
  if (/\b(q1|q2|q3|q4|quarterly results|earnings|board meeting|financial results|dividend|record date|stock split|bonus)\b/.test(t)) return 'earnings';
  return null;
}

async function fetchLiveCalendarRss() {
  const feeds = [
    { host: ET_HOST, path: '/markets/stocks/rssfeeds/2146842.cms', name: 'ET Markets' },
    { host: MINT_HOST, path: '/rss/markets', name: 'Mint Markets' },
    { host: RBI_HOST, path: '/pressreleases_rss.xml', name: 'RBI Press' },
    { host: PIB_HOST, path: '/RssMain.aspx?ModId=6&Lang=1&Regid=3', name: 'PIB India' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('("quarterly results" OR "board meeting" OR "Q3 results" OR "Q4 results" OR "trading holiday" OR "RBI MPC") India when:7d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'Live Corporate & Macro Wire' },
  ];

  const responses = await Promise.all(feeds.map(f => ipv4Get(f.host, f.path, {}, 4800)));
  const out = [];
  const seen = new Set();

  for (let i = 0; i < responses.length; i++) {
    const res = responses[i];
    if (res.status !== 200 || !res.body || res.body.length < 100) continue;
    try {
      const parsed = await xml2js.parseStringPromise(res.body, { explicitArray: false, strict: false, normalize: true });
      const channel = parsed?.RSS?.CHANNEL || parsed?.rss?.channel || parsed?.FEED || parsed?.feed || {};
      const rawItems = channel.ITEM || channel.item || channel.ENTRY || channel.entry || [];
      const items = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : []);
      for (const item of items.slice(0, 20)) {
        const tNode = item.TITLE || item.title;
        const pNode = item.PUBDATE || item.pubDate || item.PUBLISHED || item.published || '';
        const lNode = item.LINK || item.link || '';
        const title = String(tNode?._ || tNode || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        const link = typeof lNode === 'object' ? (lNode?.$?.HREF || lNode?.$?.href || lNode?._ || '') : String(lNode);
        if (!title || title.length < 12) continue;
        const evType = classifyLiveHeadline(title);
        if (!evType) continue;
        const evDate = extractUpcomingEventDate(title, String(pNode || ''));
        if (!evDate) continue;
        const key = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
        if (seen.has(key)) continue;
        seen.add(key);
        const tickers = extractTickers(title, '');
        out.push({
          id: 'live-' + key.slice(0, 24),
          date: evDate,
          type: evType,
          impact: tickers.length > 0 || evType !== 'earnings' ? 'HIGH' : 'MEDIUM',
          region: evType === 'macro-global' ? 'US / GLOBAL' : 'INDIA',
          title,
          exchange: feeds[i].name + ' \u00b7 Live Feed',
          session: 'Live Corporate & Policy Wire',
          tickers,
          link: link.trim(),
          liveSource: feeds[i].name,
        });
      }
    } catch {}
  }
  return out;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=21600, stale-while-revalidate=43200');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const now = Date.now();
  if (calCache.events && (now - calCache.ts) < CAL_TTL) {
    return res.json({ ok: true, cached: true, count: calCache.events.length, events: calCache.events });
  }

const [liveHolidays, liveRssEvents] = await Promise.all([
fetchLiveNseHolidays(),
fetchLiveCalendarRss(),
]);
const fnoExpiries = generateRollingFnoExpiries();
const byKey = new Map();
for (const ev of [...liveHolidays, ...liveRssEvents, ...fnoExpiries, ...anchorEvents]) {
const k = ev.date + '|' + ev.type + '|' + String(ev.title || '').toLowerCase().slice(0, 28);
if (!byKey.has(k)) {
byKey.set(k, ev);
}
}
const merged = Array.from(byKey.values()).sort((a, b) => String(a.date).localeCompare(String(b.date)));
calCache = { events: merged, ts: now };
return res.json({
ok: true,
cached: false,
liveHolidayCount: liveHolidays.length,
liveFeedCount: liveRssEvents.length,
count: merged.length,
events: merged,
});
}