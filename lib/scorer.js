const cats = require('../data/categories.json');
const { categories, keywords: KW, severity: SEV } = cats;

function hasKeyword(txt, kw) {
  const k = kw.toLowerCase().trim();
  if (!k) return false;
  if (k.length <= 4) {
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('\\b' + escaped + '\\b', 'i').test(txt);
  }
  return txt.includes(k);
}

const TICKER_MAP = [
  { ticker: 'RELIANCE',   names: ['reliance industries', 'reliance', 'ril', 'jio'] },
  { ticker: 'TCS',        names: ['tcs', 'tata consultancy'] },
  { ticker: 'HDFCBANK',   names: ['hdfc bank', 'hdfcbank'] },
  { ticker: 'ICICIBANK',  names: ['icici bank', 'icicibank'] },
  { ticker: 'INFY',       names: ['infosys', 'infy'] },
  { ticker: 'SBIN',       names: ['sbi', 'state bank of india'] },
  { ticker: 'BHARTIARTL', names: ['bharti airtel', 'airtel'] },
  { ticker: 'ITC',        names: ['itc'] },
  { ticker: 'LT',         names: ['larsen & toubro', 'l&t'] },
  { ticker: 'KOTAKBANK',  names: ['kotak mahindra', 'kotak bank'] },
  { ticker: 'AXISBANK',   names: ['axis bank'] },
  { ticker: 'BAJFINANCE', names: ['bajaj finance'] },
  { ticker: 'TATAMOTORS', names: ['tata motors'] },
  { ticker: 'TATASTEEL',  names: ['tata steel'] },
  { ticker: 'MARUTI',     names: ['maruti suzuki', 'maruti'] },
  { ticker: 'M&M',        names: ['mahindra & mahindra', 'mahindra'] },
  { ticker: 'SUNPHARMA',  names: ['sun pharma', 'sun pharmaceutical'] },
  { ticker: 'WIPRO',      names: ['wipro'] },
  { ticker: 'HCLTECH',    names: ['hcl tech', 'hcltech', 'hcl technologies'] },
  { ticker: 'TECHM',      names: ['tech mahindra'] },
  { ticker: 'ADANIENT',   names: ['adani enterprises', 'adani group', 'adani'] },
  { ticker: 'ADANIPORTS', names: ['adani ports'] },
  { ticker: 'NTPC',       names: ['ntpc'] },
  { ticker: 'ONGC',       names: ['ongc'] },
  { ticker: 'POWERGRID',  names: ['power grid', 'powergrid'] },
  { ticker: 'TITAN',      names: ['titan company', 'titan'] },
  { ticker: 'ASIANPAINT', names: ['asian paints'] },
  { ticker: 'ULTRACEMCO', names: ['ultratech cement', 'ultratech'] },
  { ticker: 'ZOMATO',     names: ['zomato', 'eternal', 'blinkit'] },
  { ticker: 'PAYTM',      names: ['paytm', 'one97'] },
  { ticker: 'SWIGGY',     names: ['swiggy'] },
  { ticker: 'INDIGO',     names: ['indigo', 'interglobe aviation'] },
  { ticker: 'HAL',        names: ['hindustan aeronautics', 'hal'] },
  { ticker: 'BEL',        names: ['bharat electronics'] },
  { ticker: 'IRCTC',      names: ['irctc'] },
  { ticker: 'NVDA',       names: ['nvidia'] },
  { ticker: 'MSFT',       names: ['microsoft'] },
  { ticker: 'GOOGL',      names: ['google', 'alphabet'] },
  { ticker: 'AAPL',       names: ['apple'] },
];

function extractTickers(title = '', desc = '') {
  const txt = (title + ' ' + desc).toLowerCase();
  const found = [];
  for (const item of TICKER_MAP) {
    if (item.names.some(n => hasKeyword(txt, n))) {
      found.push(item.ticker);
      if (found.length >= 4) break;
    }
  }
  return found;
}

const BULLISH_PHRASES = [
  'inflation falls', 'inflation drops', 'inflation eases', 'inflation cools', 'cpi eases', 'cpi falls',
  'crude falls', 'oil falls', 'oil drops', 'yields fall', 'yields ease', 'no rate hike', 'holds rates',
  'losses narrow', 'loss narrows', 'turns profitable', 'back in black', 'rebounds after', 'recovers from',
  'beats estimates', 'beat estimates', 'profit rises', 'profit jumps', 'profit surges', 'net profit up',
  'record high', 'all-time high', 'fii buying', 'strong demand', 'order win', 'bags order', 'secures order'
];

const BEARISH_PHRASES = [
  'inflation rises', 'inflation surges', 'inflation jumps', 'cpi rises', 'cpi surges',
  'crude surges', 'crude jumps', 'oil surges', 'oil spikes', 'yields surge', 'yields jump',
  'misses estimates', 'miss estimates', 'profit falls', 'profit drops', 'profit plunges', 'net loss',
  'widens loss', 'loss widens', 'margin pressure', 'margins contract', 'fii selling', 'fii outflow',
  '52-week low', 'record low', 'sebi probe', 'ed raid', 'income tax raid', 'default on', 'trading halt'
];

const BULLISH_WORDS = [
  'rally', 'rallies', 'surge', 'surges', 'soar', 'soars', 'jump', 'jumps', 'gain', 'gains',
  'bullish', 'rate cut', 'upgrade', 'upgrades', 'buy rating', 'outperform', 'overweight',
  'inflow', 'inflows', 'expansion', 'boom', 'dividend', 'bonus issue', 'buyback', 'rebound', 'recovery'
];

const BEARISH_WORDS = [
  'slump', 'slumps', 'crash', 'crashes', 'plunge', 'plunges', 'tumble', 'tumbles', 'fall', 'falls',
  'bearish', 'rate hike', 'downgrade', 'downgrades', 'sell rating', 'underperform', 'underweight',
  'outflow', 'outflows', 'recession', 'slowdown', 'default', 'fraud', 'penalty', 'fine', 'ban', 'tariff'
];

function analyzeSentiment(title = '', desc = '') {
  const tLow = String(title || '').toLowerCase();
  const txt = (tLow + ' ' + String(desc || '')).toLowerCase();
  let bull = 0;
  let bear = 0;

  for (const p of BULLISH_PHRASES) {
    if (txt.includes(p)) bull += (tLow.includes(p) ? 4 : 2);
  }
  for (const p of BEARISH_PHRASES) {
    if (txt.includes(p)) bear += (tLow.includes(p) ? 4 : 2);
  }

  const suppressFall = /\b(inflation|cpi|wpi|crude|oil|yield|yields|loss|losses|deficit|unemployment|gold)\b/.test(tLow);
  const suppressRise = /\b(inflation|cpi|wpi|crude|oil|yield|yields|loss|losses|deficit|npas?|attrition)\b/.test(tLow);

  for (const w of BULLISH_WORDS) {
    if (!hasKeyword(txt, w)) continue;
    if (suppressRise && ['surge', 'surges', 'soar', 'soars', 'jump', 'jumps', 'gain', 'gains'].includes(w)) continue;
    bull += (hasKeyword(tLow, w) ? 2 : 1);
  }
  for (const w of BEARISH_WORDS) {
    if (!hasKeyword(txt, w)) continue;
    if (suppressFall && ['fall', 'falls', 'slump', 'slumps', 'plunge', 'plunges'].includes(w)) continue;
    bear += (hasKeyword(tLow, w) ? 2 : 1);
  }

  if (bull >= bear + 2 && bull >= 2) return 'BULLISH';
  if (bear >= bull + 2 && bear >= 2) return 'BEARISH';
  return 'NEUTRAL';
}

function scoreArticle(title = '', desc = '') {
  const txt = (title + ' ' + desc).toLowerCase();
  let score = 0;
  for (const w of KW.critical.words) if (hasKeyword(txt, w)) score += KW.critical.weight;
  for (const w of KW.major.words)    if (hasKeyword(txt, w)) score += KW.major.weight;
  for (const w of KW.minor.words)    if (hasKeyword(txt, w)) score += KW.minor.weight;
  if (score >= SEV.CRITICAL.threshold) return 'CRITICAL';
  if (score >= SEV.MAJOR.threshold)    return 'MAJOR';
  return 'MINOR';
}

const NOISE_PATTERNS = [
  /\bott releases\b/i, /\bnetflix original\b/i, /\bwatch this weekend\b/i,
  /\bbox office collection\b/i, /\bfilm review\b/i, /\bmovie release\b/i,
  /\bweb series\b/i, /\bimd warns.*rain\b/i, /\bthunderstorm.*maharashtra\b/i,
  /\bipl auction\b/i, /\bcricket score\b/i,
];

function isNoise(title = '', desc = '') {
  const txt = title + ' ' + desc;
  return NOISE_PATTERNS.some(p => p.test(txt));
}

function categoriseArticle(title = '', desc = '') {
  const txt = (title + ' ' + desc).toLowerCase();
  const aiSignals = [
    'artificial intelligence', 'machine learning', 'deep learning', 'generative ai',
    'large language model', 'llm', 'chatgpt', 'openai', 'anthropic', 'gemini', 'grok',
    'ai model', 'ai chip', 'ai startup', 'ai funding', 'ai regulation', 'ai stock',
    'ai revenue', 'ai strategy', 'nvidia', 'copilot', 'foundation model', 'indiaai'
  ];
  if (aiSignals.some(s => hasKeyword(txt, s))) return 'aiml';

  const indiaSignals = [
    'rbi', 'sebi', 'nifty', 'sensex', 'bse', 'nse', 'rupee', 'inr',
    'irdai', 'pfrda', 'pib', 'modi', 'india', 'indian', 'mumbai', 'delhi'
  ];
  const hasIndia = indiaSignals.some(s => hasKeyword(txt, s));

  const globalSignals = [
    'federal reserve', 'fed rate', 'fomc', 'wall street', 's&p 500',
    'nasdaq', 'dow jones', 'us stocks', 'us market', 'us economy', 'us gdp', 'us cpi',
    'us jobs', 'nonfarm', 'treasury yield', 'ecb', 'bank of england', 'pboc',
    'china economy', 'eurozone', 'uk economy', 'nikkei', 'ftse',
    'dax', 'hang seng', 'silicon valley', 'iran war', 'west asia',
    'strait of hormuz', 'middle east war'
  ];
  const isGlobal = globalSignals.some(s => hasKeyword(txt, s));
  if (isGlobal && !hasIndia) return 'global';

  const order = ['banking', 'economy', 'government', 'forex', 'commodities', 'mfsip', 'markets', 'corporate'];
  for (const id of order) {
    const cat = categories.find(c => c.id === id);
    if (cat && cat.keywords.some(k => hasKeyword(txt, k))) return id;
  }
  if (isGlobal) return 'global';
  return 'corporate';
}

function generateImpact(category, severity) {
  const IMPACTS = {
    banking: {
      CRITICAL: 'Direct impact on loan EMIs, savings rates and bank stocks. Check floating rate loans and FD renewal rates urgently.',
      MAJOR:    'May shift bank stock valuations and rate expectations. Review your banking sector holdings.',
      MINOR:    'Routine banking update. Monitor if you hold bank stocks or have MCLR-linked loans.',
    },
    economy: {
      CRITICAL: 'Macro shift affecting all asset classes. Review portfolio allocation across equity, debt and gold.',
      MAJOR:    'Economic data influencing RBI policy direction. Watch for FII flows and bond yield movement.',
      MINOR:    'Economic update building the macro picture. Relevant for long-term investors.',
    },
    aiml: {
      CRITICAL: 'Major AI disruption event. Tech stocks and IT sector funds likely affected. Review exposure to AI-heavy portfolios.',
      MAJOR:    'Significant AI development with investment implications. Monitor IT, semiconductor and AI-linked stocks.',
      MINOR:    'AI sector update. Relevant for investors in tech funds, IT stocks and global innovation themes.',
    },
    markets: {
      CRITICAL: 'Significant market event. Avoid panic decisions — diversified portfolios absorb shocks better.',
      MAJOR:    'Market-moving development. Good time to check stop-losses and near-term positions.',
      MINOR:    'Normal market activity. Stay the course for long-term SIP and index investors.',
    },
    corporate: {
      CRITICAL: 'Major corporate event — significant stock price impact expected. Wait for clarity before acting.',
      MAJOR:    'Earnings or corporate action with direct price impact. Review position sizing if you hold this stock.',
      MINOR:    'Company update. Monitor if you have direct exposure.',
    },
    government: {
      CRITICAL: 'Policy change with broad market implications. Specific sectors may see sharp moves.',
      MAJOR:    'Government announcement with sector impact. Check if your holdings are in affected industries.',
      MINOR:    'Policy development. Long-term implications may emerge; low immediate action needed.',
    },
    forex: {
      CRITICAL: 'Sharp INR move. IT/pharma exporters gain on weak rupee; oil importers and inflation pressured.',
      MAJOR:    'Currency move impacts sectors: IT/pharma gain, import-heavy companies lose on weak INR.',
      MINOR:    'Routine forex movement. Minimal direct impact for most domestic retail investors.',
    },
    commodities: {
      CRITICAL: 'Major commodity shock. Check exposure to OMCs, metals, paints, tyre and FMCG stocks.',
      MAJOR:    'Commodity price shift affects input costs. Watch paints, tyres, FMCG, airlines.',
MINOR:    'Commodity market update. Sector-specific relevance for commodity-linked stocks.',
},
mfsip: {
CRITICAL: 'Fund industry or regulatory change. Review your scheme, AUM and fund house stability.',
MAJOR:    'MF development. Check if your specific fund or category is affected.',
MINOR:    'MF/SIP news. Continue your SIPs unless fund fundamentals change.',
},
global: {
CRITICAL: 'Global shock with FII flow implications. India likely affected via capital outflows and commodity prices.',
MAJOR:    'Global event influencing FII sentiment. Watch for domestic market reaction next session.',
MINOR:    'Global market update. India impact usually with a 1-2 session lag.',
},
};
const map = IMPACTS[category] || IMPACTS.global;
return map[severity] || map.MINOR;
}
function cleanGoogleTitle(rawTitle = '', fallbackSource = '') {
const parts = rawTitle.split(' - ');
if (parts.length > 1 && parts.at(-1).length < 40) {
const extractedSource = parts.pop().trim();
return {
title: parts.join(' - ').trim(),
source: fallbackSource.startsWith('Google') || fallbackSource.includes('Tracker') || fallbackSource.includes('Wire')
? extractedSource
: fallbackSource,
};
}
return { title: rawTitle.trim(), source: fallbackSource };
}
function processArticle(raw, sourceId) {
if (isNoise(raw.title || '', raw.desc || '')) return null;
const { title, source } = cleanGoogleTitle(raw.title || '', raw.source || sourceId);
const category  = categoriseArticle(title, raw.desc || '');
const severity  = scoreArticle(title, raw.desc || '');
const tickers   = extractTickers(title, raw.desc || '');
const sentiment = analyzeSentiment(title, raw.desc || '');
return {
id:        sourceId + '-' + Date.now() + '-' + Math.random().toString(36).slice(2, 7),
title,
desc:      (raw.desc || '').trim(),
link:      raw.link || '#',
pub:       raw.pub ? new Date(raw.pub).toISOString() : new Date().toISOString(),
source,
sourceId,
category,
severity,
tickers,
sentiment,
impact:    generateImpact(category, severity),
};
}
module.exports = { scoreArticle, categoriseArticle, generateImpact, processArticle, isNoise, extractTickers, analyzeSentiment };