const https = require('https');
const xml2js = require('xml2js');
const { extractTickers } = require('../../lib/scorer');

let flowsCache = { data: null, ts: 0 };
const FLOWS_TTL = 30 * 60 * 1000;

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ET_HOST = ['economictimes', 'indiatimes', 'com'].join('.');
const MINT_HOST = ['www', 'livemint', 'com'].join('.');
const BS_HOST = ['www', 'business-standard', 'com'].join('.');
const GNEWS_HOST = ['news', 'google', 'com'].join('.');

const BAD_TICKER_TAGS = new Set(['NSE', 'BSE', 'SEBI', 'IPO', 'FII', 'FPI', 'DII', 'SENSEX', 'NIFTY', 'RBI', 'INR', 'USD', 'CRORE', 'LAKH', 'NVDA', 'AAPL', 'GOOGL', 'MSFT', 'META', 'TSLA', 'AMZN']);
const EXCLUDE_NON_INDIA_DEAL_RX = /\b(coinbase|bitcoin|crypto|ethereum|solana|wall street|nasdaq|nyse|sec filing|silicon valley|london|european)\b/i;

function ipv4Get(hostname, pathWithQuery, timeoutMs = 5200) {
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
          'Accept': 'application/rss+xml,application/xml,text/xml,*/*',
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

function parseFiiDiiNumbers(text) {
  const clean = String(text || '').replace(/,/g, '');
  const fiiMatch = clean.match(/\b(?:FIIs?|FPIs?|Foreign\s+Investors?)\b[^.,;]{0,45}?\b(?:net\s+)?(buy|buying|bought|purchase|purchased|sell|selling|sold|offload|offloaded|pull\s+out|pulled\s+out|infuse|infused)\b[^0-9.,;]{0,25}(?:Rs\.?|INR|\u20b9)?\s*(\d+(?:\.\d+)?)\s*(?:crore|cr)\b/i);
  const diiMatch = clean.match(/\bDIIs?\b[^.,;]{0,40}?\b(?:net\s+)?(buy|buying|bought|purchase|purchased|sell|selling|sold|offload|offloaded|infuse|infused)\b[^0-9.,;]{0,25}(?:Rs\.?|INR|\u20b9)?\s*(\d+(?:\.\d+)?)\s*(?:crore|cr)\b/i);

  let fiiNet = null;
  let diiNet = null;

  if (fiiMatch) {
    const verb = fiiMatch[1].toLowerCase();
    const amt = parseFloat(fiiMatch[2]);
    if (!Number.isNaN(amt)) {
      const isSell = /sell|offload|pull/.test(verb);
      fiiNet = isSell ? -amt : amt;
    }
  }
  if (diiMatch) {
    const verb = diiMatch[1].toLowerCase();
    const amt = parseFloat(diiMatch[2]);
    if (!Number.isNaN(amt)) {
      const isSell = /sell|offload|pull/.test(verb);
      diiNet = isSell ? -amt : amt;
    }
  }
  return { fiiNet, diiNet };
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const now = Date.now();
  if (flowsCache.data && (now - flowsCache.ts) < FLOWS_TTL && req.query.refresh !== '1') {
    return res.json({ ok: true, cached: true, ...flowsCache.data });
  }

  const feeds = [
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('("FII" OR "FPI") "DII" ("crore" OR "cr") ("net buy" OR "net sell" OR "bought" OR "sold") India when:7d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'FII/DII Institutional Wire' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('("bulk deal" OR "block deal" OR "stake sale" OR "promoter" OR "mutual fund buys") ("NSE" OR "BSE" OR "shares" OR "crore") India when:7d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'NSE/BSE Block & Bulk Deals' },
    { host: ET_HOST, path: '/markets/stocks/rssfeeds/2146842.cms', name: 'ET Markets' },
    { host: MINT_HOST, path: '/rss/markets', name: 'Mint Markets' },
    { host: BS_HOST, path: '/rss/markets-106.rss', name: 'Business Standard' },
  ];

  const responses = await Promise.all(feeds.map(f => ipv4Get(f.host, f.path, 5200)));
  const seen = new Set();
  const fiiDiiReports = [];
  const blockDeals = [];
  let latestSummary = null;

  for (let i = 0; i < responses.length; i++) {
    const r = responses[i];
    if (r.status !== 200 || !r.body || r.body.length < 100) continue;
    try {
      const parsed = await xml2js.parseStringPromise(r.body, { explicitArray: false, strict: false, normalize: true });
      const channel = parsed?.RSS?.CHANNEL || parsed?.rss?.channel || parsed?.FEED || parsed?.feed || {};
      const rawItems = channel.ITEM || channel.item || channel.ENTRY || channel.entry || [];
      const items = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : []);

      for (const item of items.slice(0, 25)) {
        const tNode = item.TITLE || item.title;
        const dNode = item.DESCRIPTION || item.description || item.SUMMARY || item.summary || '';
        const pNode = item.PUBDATE || item.pubDate || item.PUBLISHED || item.published || '';
        const lNode = item.LINK || item.link || '';

        const title = String(tNode?._ || tNode || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        const desc = String(dNode?._ || dNode || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        const link = typeof lNode === 'object' ? (lNode?.$?.HREF || lNode?.$?.href || lNode?._ || '') : String(lNode);
        if (!title || title.length < 12) continue;

        const key = title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
        if (seen.has(key)) continue;
        seen.add(key);

        const full = title + ' ' + desc;
        const pub = pNode ? new Date(String(pNode)).toISOString() : new Date().toISOString();
        const tickers = extractTickers(title, desc).filter(t => !BAD_TICKER_TAGS.has(t));

        if (/\b(fii|fpi)\b/i.test(full) && /\b(dii|crore|cr|inflow|outflow|net buy|net sell|bought|sold)\b/i.test(full)) {
          const parsedNums = parseFiiDiiNumbers(full);
          const entry = {
            id: 'fii-' + key.slice(0, 22),
            title,
            link: link.trim(),
            pub,
            source: feeds[i].name,
            fiiNet: parsedNums.fiiNet,
            diiNet: parsedNums.diiNet,
          };
          fiiDiiReports.push(entry);
          
        }

        const isDealTopic = /\b(bulk deal|block deal|stake sale|promoter stake|promoter share|sast|mutual fund buys|mutual fund sells|picks up stake|offloads stake)\b/i.test(full);
        const isIndianContext = /\b(nse|bse|india|indian|crore|cr|sebi|rupee|\u20b9)\b/i.test(full) || tickers.length > 0;
        if (isDealTopic && isIndianContext && !EXCLUDE_NON_INDIA_DEAL_RX.test(full)) {
          blockDeals.push({
            id: 'deal-' + key.slice(0, 22),
            title,
            link: link.trim(),
            pub,
            source: feeds[i].name,
            tickers,
          });
        }
      }
    } catch {}
  }

  fiiDiiReports.sort((a, b) => new Date(b.pub) - new Date(a.pub));
  blockDeals.sort((a, b) => new Date(b.pub) - new Date(a.pub));
  latestSummary = fiiDiiReports.find(r => r.fiiNet !== null || r.diiNet !== null) || fiiDiiReports.at(0) || null;

  const payload = {
    fetched: new Date().toISOString(),
    latestSummary,
    fiiDiiReports: fiiDiiReports.slice(0, 12),
    blockDeals: blockDeals.slice(0, 20),
  };

  flowsCache = { data: payload, ts: now };
  return res.json({ ok: true, cached: false, ...payload });
}