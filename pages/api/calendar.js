const https = require('https');
const xml2js = require('xml2js');
const anchorEvents = [
  { id: 'hol-2026-12-25', date: '2026-12-25', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Christmas', exchange: 'NSE & BSE', session: 'All Segments Closed (NSE, BSE, MCX)', tickers: [] },
  { id: 'hol-2027-01-26', date: '2027-01-26', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Republic Day', exchange: 'NSE & BSE', session: 'All Segments Closed (NSE, BSE, MCX)', tickers: [] },
  { id: 'hol-2027-03-22', date: '2027-03-22', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Holi', exchange: 'NSE & BSE', session: 'Equity & F&O Closed (Evening Commodity Open)', tickers: [] },
  { id: 'hol-2027-03-26', date: '2027-03-26', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Good Friday', exchange: 'NSE & BSE', session: 'All Segments Closed (NSE, BSE, MCX)', tickers: [] },
  { id: 'hol-2027-04-14', date: '2027-04-14', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Dr. Baba Saheb Ambedkar Jayanti', exchange: 'NSE & BSE', session: 'Equity & F&O Closed', tickers: [] },
  { id: 'hol-2027-04-15', date: '2027-04-15', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Shri Ram Navami', exchange: 'NSE & BSE', session: 'Equity & F&O Closed', tickers: [] },
  { id: 'hol-2027-04-19', date: '2027-04-19', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Shri Mahavir Jayanti', exchange: 'NSE & BSE', session: 'Equity & F&O Closed', tickers: [] },
  { id: 'hol-2027-05-17', date: '2027-05-17', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Bakri Id (Id-Ul-Adha)', exchange: 'NSE & BSE', session: 'Equity & F&O Closed', tickers: [] },
  { id: 'hol-2027-06-15', date: '2027-06-15', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Muharram', exchange: 'NSE & BSE', session: 'Equity & F&O Closed', tickers: [] },
  { id: 'hol-2027-10-29', date: '2027-10-29', type: 'holiday', impact: 'HIGH', region: 'INDIA', title: 'Diwali Laxmi Pujan (Muhurat Trading)', exchange: 'NSE & BSE', session: 'Regular Market Closed; 1-Hr Evening Muhurat Session', tickers: [] },
  { id: 'rbi-2026-12-04', date: '2026-12-04', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'RBI MPC Bi-Monthly Monetary Policy Decision', exchange: 'RBI \u00b7 10:00 AM IST', session: 'Repo Rate, SDF, MSF & Stance Announcement', tickers: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'BAJFINANCE'] },
  { id: 'ind-cpi-2026-12-14', date: '2026-12-14', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'India Retail CPI Inflation & IIP Print', exchange: 'MoSPI \u00b7 04:00 PM IST', session: 'Headline CPI, Food Inflation & Industrial Production', tickers: ['HINDUNILVR', 'ITC', 'MARUTI'] },
  { id: 'ind-surv-2027-01-31', date: '2027-01-31', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'Economic Survey of India 2026-27', exchange: 'Ministry of Finance', session: 'Pre-Budget Macro Assessment & GDP Growth Projection', tickers: ['SBIN', 'LT', 'NTPC'] },
  { id: 'ind-budg-2027-02-01', date: '2027-02-01', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'Union Budget 2027-28 Presentation', exchange: 'Parliament \u00b7 11:00 AM IST', session: 'Capex Outlay, Income Tax, GST & Fiscal Deficit Target', tickers: ['HAL', 'BEL', 'IRFC', 'RVNL', 'LT', 'ITC'] },
  { id: 'rbi-2027-02-05', date: '2027-02-05', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'RBI MPC Policy Decision (Feb 2027)', exchange: 'RBI \u00b7 10:00 AM IST', session: 'Post-Budget Repo Rate Decision & Liquidity Stance', tickers: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK'] },
  { id: 'rbi-2027-04-07', date: '2027-04-07', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'RBI MPC First FY28 Monetary Policy Decision', exchange: 'RBI \u00b7 10:00 AM IST', session: 'FY28 GDP & CPI Projections + Repo Rate Verdict', tickers: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'BAJFINANCE'] },
  { id: 'rbi-2027-06-09', date: '2027-06-09', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'RBI MPC Bi-Monthly Monetary Policy Decision (Jun 2027)', exchange: 'RBI \u00b7 10:00 AM IST', session: 'Monsoon Outlook, CPI Inflation & Rate Decision', tickers: ['HDFCBANK', 'ICICIBANK', 'M&M', 'MARUTI'] },
  { id: 'rbi-2027-08-06', date: '2027-08-06', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'RBI MPC Bi-Monthly Monetary Policy Decision (Aug 2027)', exchange: 'RBI \u00b7 10:00 AM IST', session: 'Mid-Year Rate & Liquidity Policy Review', tickers: ['HDFCBANK', 'ICICIBANK', 'SBIN'] },
  { id: 'rbi-2027-10-08', date: '2027-10-08', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'RBI MPC Festive-Quarter Policy Decision (Oct 2027)', exchange: 'RBI \u00b7 10:00 AM IST', session: 'Festive Credit Demand & Rate Decision', tickers: ['HDFCBANK', 'BAJFINANCE', 'MARUTI', 'TITAN'] },
  { id: 'rbi-2027-12-08', date: '2027-12-08', type: 'macro-india', impact: 'HIGH', region: 'INDIA', title: 'RBI MPC Year-End Monetary Policy Decision (Dec 2027)', exchange: 'RBI \u00b7 10:00 AM IST', session: 'Final 2027 MPC Rate Decision & Inflation Outlook', tickers: ['HDFCBANK', 'ICICIBANK', 'SBIN'] },
  { id: 'us-nfp-2026-12-04', date: '2026-12-04', type: 'macro-global', impact: 'HIGH', region: 'US / GLOBAL', title: 'US Non-Farm Payrolls (NFP) & Unemployment Rate', exchange: 'US BLS \u00b7 07:00 PM IST', session: 'US Labor Market Data - Key Fed Rate Trigger', tickers: ['TCS', 'INFY', 'WIPRO', 'HCLTECH'] },
  { id: 'us-cpi-2026-12-10', date: '2026-12-10', type: 'macro-global', impact: 'HIGH', region: 'US / GLOBAL', title: 'US Consumer Price Index (CPI) Inflation', exchange: 'US BLS \u00b7 07:00 PM IST', session: 'Headline & Core US Inflation Print', tickers: ['INFY', 'TCS', 'NVDA'] },
  { id: 'fomc-2026-12-16', date: '2026-12-16', type: 'macro-global', impact: 'HIGH', region: 'US / GLOBAL', title: 'US Federal Reserve FOMC Rate Decision & Dot Plot', exchange: 'US Fed \u00b7 12:30 AM IST', session: 'Fed Funds Rate, SEP Economic Projections & Powell Presser', tickers: ['TCS', 'INFY', 'HCLTECH', 'HDFCBANK'] },
  { id: 'fomc-2027-01-27', date: '2027-01-27', type: 'macro-global', impact: 'HIGH', region: 'US / GLOBAL', title: 'US Federal Reserve FOMC Rate Decision (Jan 2027)', exchange: 'US Fed \u00b7 12:30 AM IST', session: 'First 2027 FOMC Policy Statement & Press Conference', tickers: ['TCS', 'INFY', 'NVDA', 'MSFT'] },
  { id: 'fomc-2027-03-17', date: '2027-03-17', type: 'macro-global', impact: 'HIGH', region: 'US / GLOBAL', title: 'US Federal Reserve FOMC Rate Decision & Dot Plot (Mar 2027)', exchange: 'US Fed \u00b7 11:30 PM IST', session: 'Updated Summary of Economic Projections (SEP)', tickers: ['TCS', 'INFY', 'HCLTECH', 'NVDA'] },
  { id: 'fomc-2027-06-09', date: '2027-06-09', type: 'macro-global', impact: 'HIGH', region: 'US / GLOBAL', title: 'US Federal Reserve FOMC Rate Decision & Dot Plot (Jun 2027)', exchange: 'US Fed \u00b7 11:30 PM IST', session: 'Mid-Year Dot Plot & Rate Path Guidance', tickers: ['TCS', 'INFY', 'NVDA', 'GOOGL'] },
  { id: 'fomc-2027-09-15', date: '2027-09-15', type: 'macro-global', impact: 'HIGH', region: 'US / GLOBAL', title: 'US Federal Reserve FOMC Rate Decision & Dot Plot (Sep 2027)', exchange: 'US Fed \u00b7 11:30 PM IST', session: 'Autumn SEP Economic Projections & Rate Decision', tickers: ['TCS', 'INFY', 'HCLTECH', 'NVDA'] },
  { id: 'fomc-2027-12-08', date: '2027-12-08', type: 'macro-global', impact: 'HIGH', region: 'US / GLOBAL', title: 'US Federal Reserve FOMC Year-End Decision & Dot Plot (Dec 2027)', exchange: 'US Fed \u00b7 12:30 AM IST', session: '2028 Rate Dot Plot & Year-End Policy Outlook', tickers: ['TCS', 'INFY', 'NVDA', 'HDFCBANK'] },
  { id: 'earn-q3-2027-01-08', date: '2027-01-08', type: 'earnings', impact: 'HIGH', region: 'INDIA', title: 'Q3 FY27 Earnings Season Begins (TCS, Infosys, HDFC Bank, Reliance)', exchange: 'NSE & BSE \u00b7 January Window', session: 'Quarterly Revenue, Margin & Interim Dividend Announcements', tickers: ['TCS', 'INFY', 'HCLTECH', 'HDFCBANK', 'ICICIBANK', 'RELIANCE'] },
  { id: 'earn-q4-2027-04-12', date: '2027-04-12', type: 'earnings', impact: 'HIGH', region: 'INDIA', title: 'Q4 FY27 & Full-Year FY27 Earnings Season Begins', exchange: 'NSE & BSE \u00b7 April Window', session: 'FY28 Guidance & Final Dividend Announcements', tickers: ['TCS', 'INFY', 'HDFCBANK', 'ICICIBANK', 'RELIANCE'] },
  { id: 'earn-q1-2027-07-12', date: '2027-07-12', type: 'earnings', impact: 'HIGH', region: 'INDIA', title: 'Q1 FY28 Quarterly Earnings Season Begins', exchange: 'NSE & BSE \u00b7 July Window', session: 'First Quarter FY28 Revenue & Margin Scorecard', tickers: ['TCS', 'INFY', 'HDFCBANK', 'RELIANCE', 'SBIN'] },
  { id: 'earn-q2-2027-10-12', date: '2027-10-12', type: 'earnings', impact: 'HIGH', region: 'INDIA', title: 'Q2 FY28 Half-Yearly Earnings Season Begins', exchange: 'NSE & BSE \u00b7 October Window', session: 'H1 FY28 Earnings & Festive Demand Commentary', tickers: ['TCS', 'INFY', 'HDFCBANK', 'MARUTI', 'TATAMOTORS'] }
];
const { extractTickers } = require('../../lib/scorer');

let calCache = { events: null, ts: 0, ver: '2' };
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
  const baseMonth = Number.isNaN(base.getTime()) ? new Date().getMonth() : base.getMonth();

  const resolveYear = (explicitYear, parsedMonth) => {
    if (explicitYear) return parseInt(explicitYear, 10);
    if (baseMonth >= 10 && parsedMonth <= 2) return baseYear + 1;
    return baseYear;
  };

  const m1 = title.match(/\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{1,2})(?:,?\s*(202\d))?\b/i);
  if (m1) {
    const mo = MONTH_MAP[m1[1].toLowerCase()];
    const day = parseInt(m1[2], 10);
    const yr = resolveYear(m1[3], mo);
    if (mo != null && day >= 1 && day <= 31) {
      return yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    }
  }
  const m2 = title.match(/\b(\d{1,2})\s+(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)(?:,?\s*(202\d))?\b/i);
  if (m2) {
    const day = parseInt(m2[1], 10);
    const mo = MONTH_MAP[m2[2].toLowerCase()];
    const yr = resolveYear(m2[3], mo);
    if (mo != null && day >= 1 && day <= 31) {
      return yr + '-' + String(mo + 1).padStart(2, '0') + '-' + String(day).padStart(2, '0');
    }
  }
  return null;
}

function classifyLiveHeadline(title) {
  const t = String(title || '').toLowerCase();
  if (/\b(stocks to buy|shares to buy|review|highlights|wrap|top picks|target price|multibagger|penalty|fine|says|warns|podcast|interview|net profit rises|net profit falls|shares jump|shares fall|stock jumps|stock falls)\b/.test(t)) {
    return null;
  }
  if (/\b(trading holiday|market holiday|nse holiday|bse holiday|stock market closed|markets closed on)\b/.test(t)) return 'holiday';
  if (/\b(fomc meeting|fed rate decision|us cpi data|non-farm payroll|nfp data)\b/.test(t)) return 'macro-global';
  if (/\b(rbi mpc meeting|monetary policy decision|union budget|economic survey|gst council meeting)\b/.test(t)) return 'macro-india';
  if (/\b(board meeting on|record date|ex-dividend date|ex-split date|ex-bonus date|q1 results on|q2 results on|q3 results on|q4 results on|quarterly results on|earnings on)\b/.test(t)) return 'earnings';
  return null;
}

async function fetchLiveCalendarRss() {
  const feeds = [
    { host: ET_HOST, path: '/markets/stocks/rssfeeds/2146842.cms', name: 'ET Markets' },
    { host: MINT_HOST, path: '/rss/markets', name: 'Mint Markets' },
    { host: RBI_HOST, path: '/pressreleases_rss.xml', name: 'RBI Press' },
    { host: PIB_HOST, path: '/RssMain.aspx?ModId=6&Lang=1&Regid=3', name: 'PIB India' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('board meeting record date results NSE BSE India when:7d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'NSE/BSE Corporate Schedule' },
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
  const ver = String(req.query.v || '2');
  if (calCache.events && calCache.ver === ver && (now - calCache.ts) < CAL_TTL && req.query.refresh !== '1') {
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
calCache = { events: merged, ts: now, ver };
return res.json({
ok: true,
cached: false,
liveHolidayCount: liveHolidays.length,
liveFeedCount: liveRssEvents.length,
count: merged.length,
events: merged,
});
}