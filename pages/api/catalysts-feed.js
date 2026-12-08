const https = require('https');
const xml2js = require('xml2js');
const { extractTickers, scoreArticle } = require('../../lib/scorer');

const GNEWS_HOST = ['news', 'google', 'com'].join('.');
const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';

let cache = { articles: null, ts: 0, ver: '8' };
const TTL = 20 * 60 * 1000;

const STRICT_USFDA_RX = /\b(usfda|u\.s\.\s*fda|fda|form\s*483|\beir\b|establishment\s+inspection\s+report|anda|warning\s+letter|import\s+alert|cdsco)\b/i;
const STRICT_RATINGS_RX = /\b(crisil|icra|care\s+ratings|india\s+ratings|ind-ra|acuite|brickwork|credit\s+rating|rating\s+upgrade|rating\s+downgrade|upgraded|downgraded|reaffirms|outlook\s+revised)\b/i;
const STRICT_ORDERS_RX = /\b(order\s+win|bags\s+order|wins\s+order|letter\s+of\s+award|\bloa\b|order\s+book|work\s+order|new\s+order|order\s+cancel(?:led|lation)|contract\s+cancel(?:led|lation)|contract\s+terminat(?:ed|ion)|contract\s+dispute|contract\s+issue|debarred|blacklisted|capex|commissioning|joint\s+venture|\bjv\b)\b/i;
const STRICT_DEALS_RX = /\b(acquires|acquired|acquisition|merger|demerger|stake\s+sale|promoter\s+sell(?:ing|s)|block\s+deals?|bulk\s+deals?|equity\s+change\s+hands|buyback|fundraise|qip|preferential\s+issue)\b/i;

function rssGet(pathWithQuery, timeoutMs = 5000) {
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

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=1200, stale-while-revalidate=2400');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const now = Date.now();
  const ver = String(req.query.v || '8');
  if (cache.articles && cache.ver === ver && (now - cache.ts) < TTL && req.query.refresh !== '1') {
    return res.json({ ok: true, cached: true, articles: cache.articles });
  }

  const queries = [
    { q: 'USFDA pharma India when:30d', src: 'USFDA Pharma Wire', kind: 'usfda' },
    { q: 'CRISIL OR ICRA credit rating India when:30d', src: 'Credit Rating Wire', kind: 'rating' },
    { q: 'bags order OR wins order NSE BSE India when:14d', src: 'NSE/BSE Order Wins', kind: 'order' },
    { q: 'acquires OR stake sale OR buyback NSE BSE India when:14d', src: 'M&A & Corporate Deals', kind: 'deal' },
    { q: 'block deal OR block deals OR bulk deal shares NSE BSE India when:7d', src: 'Block & Bulk Deals', kind: 'deal' },
    { q: 'order cancelled OR contract terminated OR contract cancelled OR contract dispute NSE BSE India when:14d', src: 'Contract & Order Alerts', kind: 'order' },
    { q: 'shares fall OR shares tank OR shares plunge OR profit drops OR penalty NSE BSE India when:7d', src: 'Major Stock Movers & Risks', kind: 'any' },
  ];

  const responses = await Promise.all(
    queries.map(item => rssGet('/rss/search?q=' + encodeURIComponent(item.q) + '&hl=en-IN&gl=IN&ceid=IN:en', 5000))
  );

  const out = new Array();
  const seen = new Set();

  for (let i = 0; i < responses.length; i++) {
    const r = responses[i];
    if (r.status !== 200 || !r.body || r.body.length < 100) continue;
    try {
      const parsed = await xml2js.parseStringPromise(r.body, { explicitArray: false, strict: false, normalize: true });
      const channel = parsed?.RSS?.CHANNEL || parsed?.rss?.channel || {};
      const rawItems = channel.ITEM || channel.item || new Array();
      const items = Array.isArray(rawItems) ? rawItems : (rawItems ? [rawItems] : new Array());

      for (const item of items.slice(0, 20)) {
        const tNode = item.TITLE || item.title;
        const pNode = item.PUBDATE || item.pubDate || '';
        const lNode = item.LINK || item.link || '';
        const title = String(tNode?._ || tNode || '').replace(/<[^>]+>/g, '').replace(/\s+/g, ' ').trim();
        const link = typeof lNode === 'object' ? (lNode?.$?.HREF || lNode?.$?.href || lNode?._ || '') : String(lNode);
        if (!title || title.length < 15) continue;

        const cleanTitle = title.replace(/\s+-\s+[^-]+$/, '').trim();
        if (/\b(sebi|buy or sell|target price|stocks to buy|shares to buy|ipo|gmp|share price today|stock price & chart|live nse:|live bse:)\b/i.test(cleanTitle)) continue;

        if (queries[i].kind === 'usfda' && !STRICT_USFDA_RX.test(cleanTitle)) continue;
        if (queries[i].kind === 'rating' && !STRICT_RATINGS_RX.test(cleanTitle)) continue;
        if (queries[i].kind === 'order' && !STRICT_ORDERS_RX.test(cleanTitle)) continue;
        if (queries[i].kind === 'deal' && !STRICT_DEALS_RX.test(cleanTitle)) continue;

        const key = cleanTitle.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 44);
        if (!key || seen.has(key)) continue;
        seen.add(key);

        const pubObj = pNode ? new Date(String(pNode)) : new Date();
        const pub = Number.isNaN(pubObj.getTime()) ? new Date().toISOString() : pubObj.toISOString();
        const tickers = extractTickers(cleanTitle, '');
        const scored = scoreArticle(cleanTitle, '');

        out.push({
          id: 'cat-wire-' + key.slice(0, 24),
          title: cleanTitle,
          desc: '',
          link: link.trim(),
          pub,
          source: queries[i].src,
          sourceId: 'cat-wire',
          category: 'corporate',
          severity: scored?.severity || 'MAJOR',
          sentiment: scored?.sentiment || 'NEUTRAL',
          tickers,
        });
      }
    } catch {}
  }

  out.sort((a, b) => new Date(b.pub) - new Date(a.pub));
  cache = { articles: out, ts: now, ver };
  return res.json({ ok: true, cached: false, articles: out });
}