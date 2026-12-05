const https = require('https');
const xml2js = require('xml2js');
const { extractTickers } = require('../../lib/scorer');

let flowsCache = { data: null, ts: 0, ver: '12' };
const FLOWS_TTL = 30 * 60 * 1000;
const MAX_STAR_AGE_MS = 90 * 24 * 60 * 60 * 1000;

const BROWSER_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36';
const ET_HOST = ['economictimes', 'indiatimes', 'com'].join('.');
const MINT_HOST = ['www', 'livemint', 'com'].join('.');
const BS_HOST = ['www', 'business-standard', 'com'].join('.');
const MC_HOST = ['www', 'moneycontrol', 'com'].join('.');
const FE_HOST = ['www', 'financialexpress', 'com'].join('.');
const GNEWS_HOST = ['news', 'google', 'com'].join('.');

const BAD_TICKER_TAGS = new Set(['NSE', 'BSE', 'SEBI', 'IPO', 'FII', 'FPI', 'DII', 'SENSEX', 'NIFTY', 'RBI', 'INR', 'USD', 'CRORE', 'LAKH', 'NVDA', 'AAPL', 'GOOGL', 'MSFT', 'META', 'TSLA', 'AMZN', 'AMD', 'INTC', 'NFLX']);
const EXCLUDE_NON_INDIA_DEAL_RX = /\b(coinbase|bitcoin|crypto|ethereum|solana|wall street|nasdaq|nyse|s&p 500|dow jones|ftse|nikkei|sec filing|silicon valley|london|european|us stocks|american stocks)\b/i;
const INDIA_EQUITY_CONTEXT_RX = /\b(nse|bse|india|indian|crore|cr|lakh|sebi|rupee|\u20b9|nifty|sensex|bulk deal|block deal|shareholding|promoter|ashish kacholia|vijay kedia|radhakishan damani|rk damani|mukul agrawal|dolly khanna|sunil singhania|abakkus|madhusudan kela|porinju veliyath|rare enterprises|rekha jhunjhunwala|nemish shah|akash bhanshali|anil goel|prashant jain|samir arora|prashant khemka|vikas khemani|carnelian|plutus wealth|raamdeo agrawal|quant mutual fund|quant mf|sbi mutual fund|sbi mf|hdfc mutual fund|hdfc mf|nippon india|icici prudential|icici pru|kotak mutual fund|kotak mf|axis mutual fund|axis mf|dsp mutual fund|dsp mf|motilal oswal|mirae asset|parag parikh|ppfas)\b/i;

const SUPERSTAR_ENTITIES = [
  { id: 'kacholia',  cat: 'managers',  rx: /\bashish kacholia\b/i },
  { id: 'kedia',     cat: 'managers',  rx: /\bvijay kedia|kedia securities\b/i },
  { id: 'damani',    cat: 'managers',  rx: /\bradhakishan damani|rk damani|bright star|ramesh damani\b/i },
  { id: 'agrawal',   cat: 'managers',  rx: /\bmukul agrawal|mukul mahavir\b/i },
  { id: 'khanna',    cat: 'managers',  rx: /\bdolly khanna|rajiv khanna\b/i },
  { id: 'rare',      cat: 'managers',  rx: /\brare enterprises|rekha jhunjhunwala|jhunjhunwala\b/i },
  { id: 'kela',      cat: 'managers',  rx: /\bmadhusudan kela|madhu kela\b/i },
  { id: 'porinju',   cat: 'managers',  rx: /\bporinju veliyath|equity intelligence\b/i },
  { id: 'enam',      cat: 'managers',  rx: /\bnemish shah|akash bhanshali|enam\b/i },
  { id: 'value',     cat: 'managers',  rx: /\banil goel|ashish dhawan|sanjay bhansali\b/i },

  { id: 'singhania', cat: 'pmsaif',    rx: /\bsunil singhania|abakkus\b/i },
  { id: 'jain',      cat: 'pmsaif',    rx: /\bprashant jain|3p investment\b/i },
  { id: 'arora',     cat: 'pmsaif',    rx: /\bsamir arora|helios\b/i },
  { id: 'khemka',    cat: 'pmsaif',    rx: /\bprashant khemka|whiteoak\b/i },
  { id: 'khemani',   cat: 'pmsaif',    rx: /\bvikas khemani|carnelian\b/i },
  { id: 'plutus',    cat: 'pmsaif',    rx: /\bplutus wealth|arpit khandelwal\b/i },
  { id: 'raamdeo',   cat: 'pmsaif',    rx: /\braamdeo agrawal\b/i },

  { id: 'quantmf',   cat: 'mf',        rx: /\bquant mutual fund|quant mf|sandeep tandon\b/i },
  { id: 'sbimf',     cat: 'mf',        rx: /\bsbi mutual fund|sbi mf\b/i },
  { id: 'hdfcmf',    cat: 'mf',        rx: /\bhdfc mutual fund|hdfc mf\b/i },
  { id: 'nipponmf',  cat: 'mf',        rx: /\bnippon india mutual fund|nippon india mf|nippon mf\b/i },
  { id: 'icicimf',   cat: 'mf',        rx: /\bicici prudential mf|icici prudential mutual fund|icici pru mf\b/i },
  { id: 'kotakmf',   cat: 'mf',        rx: /\bkotak mutual fund|kotak mf\b/i },
  { id: 'axismf',    cat: 'mf',        rx: /\baxis mutual fund|axis mf\b/i },
  { id: 'dspmf',     cat: 'mf',        rx: /\bdsp mutual fund|dsp mf\b/i },
  { id: 'motilalmf', cat: 'mf',        rx: /\bmotilal oswal mf|motilal oswal mutual fund\b/i },
  { id: 'ppfas',     cat: 'mf',        rx: /\bparag parikh|ppfas|mirae asset\b/i },

  { id: 'blackrock', cat: 'sovereign', rx: /\bblackrock\b/i },
  { id: 'goldman',   cat: 'sovereign', rx: /\bgoldman sachs\b/i },
  { id: 'morgan',    cat: 'sovereign', rx: /\bmorgan stanley\b/i },
  { id: 'vanguard',  cat: 'sovereign', rx: /\bvanguard\b/i },
  { id: 'nomura',    cat: 'sovereign', rx: /\bnomura\b/i },
  { id: 'adia',      cat: 'sovereign', rx: /\badia\b|abu dhabi investment/i },
  { id: 'temasek',   cat: 'sovereign', rx: /\btemasek\b/i },
  { id: 'gic',       cat: 'sovereign', rx: /\bgic singapore|\bgic\b/i },
  { id: 'norges',    cat: 'sovereign', rx: /\bnorges bank\b/i },
  { id: 'fidelity',  cat: 'sovereign', rx: /\bfidelity|cppib|smallcap world|capital group|copthall|societe generale\b/i },
];

const SUPERSTAR_ACTION_RX = /\b(buy|buys|buying|bought|picks up|pick up|acquire|acquires|acquired|raises stake|increases stake|hikes stake|adds|added|enters|entered|sell|sells|selling|sold|offload|offloads|offloaded|exit|exits|exited|trim|trims|trimmed|cuts stake|reduces stake|pares stake|bulk deal|block deal|shareholding|portfolio|1%\s*stake|stake in)\b/i;
const SUPERSTAR_NOISE_RX = /\b(interview|podcast|quotes|says|warns|net worth|billionaire list|forbes|hurun|life story|biography|advice for|coinbase|bitcoin|wall street|nasdaq|nyse|s&p 500|dow jones)\b/i;

function matchSuperstarMeta(headlineTitle) {
  const cleanTitle = String(headlineTitle || '').replace(/\s+-\s+[^-]+$/, '').trim();
  const catIds = new Set();
  const entityIds = [];
  for (const ent of SUPERSTAR_ENTITIES) {
    if (ent.rx.test(cleanTitle)) {
      catIds.add(ent.cat);
      entityIds.push(ent.id);
    }
  }
  return { catIds: Array.from(catIds), entityIds };
}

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
  const fiiMatch = clean.match(/\b(?:FIIs?|FPIs?|Foreign\s+(?:Institutional\s+)?Investors?)\b(?:(?!\bDIIs?\b|\bDomestic\b)[^.;]){0,60}?\b(?:net\s+)?(buy|buys|buying|bought|buyers?|purchase|purchased|pump\s+in|pumped\s+in|sell|sells|selling|sold|sellers?|offload|offloads|offloaded|pull\s+out|pulled\s+out|outflow|infuse|infused|inflow)\b(?:(?!\bDIIs?\b|\bDomestic\b)[^0-9.;]){0,30}(?:Rs\.?|INR|\u20b9)?\s*(\d+(?:\.\d+)?)\s*(?:crore|cr)\b/i);
  const diiMatch = clean.match(/\b(?:DIIs?|Domestic\s+(?:Institutional\s+)?Investors?)\b(?:(?!\bFIIs?\b|\bForeign\b)[^.;]){0,60}?\b(?:net\s+)?(buy|buys|buying|bought|buyers?|purchase|purchased|pump\s+in|pumped\s+in|sell|sells|selling|sold|sellers?|offload|offloads|offloaded|outflow|infuse|infused|inflow)\b(?:(?!\bFIIs?\b|\bForeign\b)[^0-9.;]){0,30}(?:Rs\.?|INR|\u20b9)?\s*(\d+(?:\.\d+)?)\s*(?:crore|cr)\b/i);

  let fiiNet = null;
  let diiNet = null;

  if (fiiMatch) {
    const verb = fiiMatch[1].toLowerCase();
    const amt = parseFloat(fiiMatch[2]);
    if (!Number.isNaN(amt) && amt > 0 && amt < 200000) {
      const isSell = /sell|offload|pull|outflow/.test(verb);
      fiiNet = isSell ? -amt : amt;
    }
  }
  if (diiMatch) {
    const verb = diiMatch[1].toLowerCase();
    const amt = parseFloat(diiMatch[2]);
    if (!Number.isNaN(amt) && amt > 0 && amt < 200000) {
      const isSell = /sell|offload|pull|outflow/.test(verb);
      diiNet = isSell ? -amt : amt;
    }
  }
  return { fiiNet, diiNet };
}
export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'public, s-maxage=1800, stale-while-revalidate=3600');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const now = Date.now();
  const ver = String(req.query.v || '12');
  if (flowsCache.data && flowsCache.ver === ver && (now - flowsCache.ts) < FLOWS_TTL && req.query.refresh !== '1') {
    return res.json({ ok: true, cached: true, ...flowsCache.data });
  }

  const feeds = [
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('FIIs DIIs net buy net sell crore India when:5d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'FII/DII Daily Provisional' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('FII DII data crore India when:5d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'FII/DII Institutional Wire' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('bulk deal block deal NSE BSE shares crore when:7d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'NSE/BSE Block & Bulk Deals' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('("Ashish Kacholia" OR "Vijay Kedia" OR "Radhakishan Damani") (buys OR sells OR stake OR "bulk deal" OR shareholding) India when:60d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'Super Managers' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('("Mukul Agrawal" OR "Dolly Khanna" OR "Madhusudan Kela" OR "Porinju Veliyath" OR "RARE Enterprises") (buys OR sells OR stake OR "bulk deal" OR shareholding) India when:60d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'Super Managers' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('("Sunil Singhania" OR "Abakkus" OR "Prashant Jain" OR "Samir Arora" OR "WhiteOak" OR "Carnelian" OR "Plutus Wealth") (buys OR sells OR stake OR "bulk deal") India when:60d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'PMS & AIF' },
{ host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('("Quant Mutual Fund" OR "Quant MF" OR "SBI Mutual Fund" OR "HDFC Mutual Fund" OR "Nippon India" OR "Motilal Oswal MF" OR "PPFAS" OR "Mirae Asset") (buys OR sells OR stake OR "bulk deal" OR "block deal") India when:45d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'Mutual Funds' },
{ host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('("BlackRock" OR "Goldman Sachs" OR "Morgan Stanley" OR "ADIA" OR "Temasek" OR "GIC Singapore") ("bulk deal" OR "block deal" OR "buys stake" OR "sells stake") India when:45d') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'FPIs & Sovereign' },
{ host: ET_HOST, path: '/markets/stocks/rssfeeds/2146842.cms', name: 'ET Markets' },
{ host: MINT_HOST, path: '/rss/markets', name: 'Mint Markets' },
{ host: BS_HOST, path: '/rss/markets-106.rss', name: 'Business Standard' },
    { host: MC_HOST, path: '/rss/MCmarketnews.xml', name: 'Moneycontrol Markets' },
    { host: FE_HOST, path: '/market/feed/', name: 'Financial Express' },
    { host: GNEWS_HOST, path: '/rss/search?q=' + encodeURIComponent('FII DII December 2026 crore India') + '&hl=en-IN&gl=IN&ceid=IN:en', name: 'FII/DII Dec Wire' },
];
const responses = await Promise.all(feeds.map(f => ipv4Get(f.host, f.path, 5200)));
const seen = new Set();
const fiiDiiReports = [];
const blockDeals = [];
const superstarDeals = [];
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
const cleanHeadline = title.replace(/\s+-\s+[^-]+$/, '').trim();
const key = cleanHeadline.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 44);
if (!key || seen.has(key)) continue;
seen.add(key);
const pubDateObj = pNode ? new Date(String(pNode)) : new Date();
const pubMs = Number.isNaN(pubDateObj.getTime()) ? now : pubDateObj.getTime();
const pub = new Date(pubMs).toISOString();
const full = title + ' ' + desc;
const tickers = extractTickers(cleanHeadline, '').filter(t => !BAD_TICKER_TAGS.has(t));
const isWeeklyOrCommentary = /\b(weekly|commentary|6th week|5th week|4th week|straight weeks|in november|in october|in a week)\b/i.test(cleanHeadline);
if (!isWeeklyOrCommentary && !EXCLUDE_NON_INDIA_DEAL_RX.test(cleanHeadline) && /\b(fii|fpi|foreign\s+(?:institutional\s+)?investors?|domestic\s+(?:institutional\s+)?investors?|dii)\b/i.test(cleanHeadline) && /\b(fii|fpi|dii|crore|cr|inflow|outflow|net buy|net sell|bought|sold|offload|provisional|activity)\b/i.test(full)) {
const parsedNums = parseFiiDiiNumbers(full);
fiiDiiReports.push({
id: 'fii-' + key.slice(0, 22),
title,
link: link.trim(),
pub,
source: feeds[i].name,
fiiNet: parsedNums.fiiNet,
diiNet: parsedNums.diiNet,
});
}
const isDealTopic = /\b(bulk deal|block deal|stake sale|promoter stake|promoter share|sast|mutual fund buys|mutual fund sells|picks up stake|offloads stake)\b/i.test(cleanHeadline);
const isIndianContext = INDIA_EQUITY_CONTEXT_RX.test(cleanHeadline) || tickers.length > 0;
if (isDealTopic && isIndianContext && !EXCLUDE_NON_INDIA_DEAL_RX.test(cleanHeadline)) {
blockDeals.push({
id: 'deal-' + key.slice(0, 22),
title,
link: link.trim(),
pub,
source: feeds[i].name,
tickers,
});
}
const meta = matchSuperstarMeta(cleanHeadline);
const isIndianMarketDeal = INDIA_EQUITY_CONTEXT_RX.test(cleanHeadline) || tickers.length > 0;
if (meta.catIds.length > 0 && isIndianMarketDeal && SUPERSTAR_ACTION_RX.test(cleanHeadline) && !SUPERSTAR_NOISE_RX.test(cleanHeadline) && (now - pubMs) <= MAX_STAR_AGE_MS) {
const isSell = /\b(sell|sells|selling|sold|offload|offloads|offloaded|exit|exits|exited|trim|trims|trimmed|cuts stake|reduces stake|pares stake)\b/i.test(cleanHeadline);
const isBuy = /\b(buy|buys|buying|bought|picks up|pick up|acquire|acquires|acquired|raises stake|increases stake|hikes stake|adds|added|enters|entered)\b/i.test(cleanHeadline);
superstarDeals.push({
id: 'star-' + key.slice(0, 22),
title,
link: link.trim(),
pub,
source: feeds[i].name,
tickers,
catIds: meta.catIds,
entityIds: meta.entityIds,
sentiment: isSell && !isBuy ? 'BEARISH' : isBuy ? 'BULLISH' : 'NEUTRAL',
});
}
}
} catch {}
}
fiiDiiReports.sort((a, b) => new Date(b.pub) - new Date(a.pub));
blockDeals.sort((a, b) => new Date(b.pub) - new Date(a.pub));
superstarDeals.sort((a, b) => new Date(b.pub) - new Date(a.pub));
const firstDated = fiiDiiReports.find(r => r.fiiNet !== null || r.diiNet !== null) || fiiDiiReports.at(0) || null;
const latestDayIso = firstDated ? new Date(firstDated.pub).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) : null;
const sameDayReports = latestDayIso
  ? fiiDiiReports.filter(r => new Date(r.pub).toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' }) === latestDayIso)
  : new Array();
const mergedFii = sameDayReports.find(r => r.fiiNet !== null)?.fiiNet ?? firstDated?.fiiNet ?? null;
const mergedDii = sameDayReports.find(r => r.diiNet !== null)?.diiNet ?? firstDated?.diiNet ?? null;
const latestSummary = firstDated ? { ...firstDated, fiiNet: mergedFii, diiNet: mergedDii } : null;
const payload = {
fetched: new Date().toISOString(),
latestSummary,
fiiDiiReports: fiiDiiReports.slice(0, 12),
blockDeals: blockDeals.slice(0, 20),
superstarDeals: superstarDeals.slice(0, 100),
};
flowsCache = { data: payload, ts: now, ver };
return res.json({ ok: true, cached: false, ...payload });
}