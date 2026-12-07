const MONTHS_RX = /\b(january|jan|february|feb|march|mar|april|apr|may|june|jun|july|jul|august|aug|september|sep|sept|october|oct|november|nov|december|dec)\s+(\d{1,2})\b/i;
const MONTH_INDEX = {
  january: 0, jan: 0, february: 1, feb: 1, march: 2, mar: 2, april: 3, apr: 3,
  may: 4, june: 5, jun: 5, july: 6, jul: 6, august: 7, aug: 7,
  september: 8, sep: 8, sept: 8, october: 9, oct: 9, november: 10, nov: 10, december: 11, dec: 11,
};

function isStaleHeadlineOrDate(title = '', desc = '', pubIso = '') {
  const now = new Date();
  if (!pubIso) return true;
  const pubMs = Date.parse(pubIso);
  if (Number.isNaN(pubMs)) return true;
  const ageDays = (now.getTime() - pubMs) / (1000 * 60 * 60 * 24);
  if (ageDays > 14 || ageDays < -1.5) return true;
  const text = String(title || '') + ' ' + String(desc || '');
  if (/\b202[0-4]\b/.test(text)) return true;
  const m = text.match(MONTHS_RX);
  if (m) {
    const mIdx = MONTH_INDEX[m[1].toLowerCase()];
    const dayNum = parseInt(m[2], 10);
    if (mIdx != null && dayNum >= 1 && dayNum <= 31) {
      const refDate = new Date(now.getFullYear(), mIdx, dayNum);
      const diffDays = (now.getTime() - refDate.getTime()) / (1000 * 60 * 60 * 24);
      if (diffDays > 45 && diffDays < 300) return true;
    }
  }
  return false;
}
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

const nseBseMaster = require('../data/nseBseTickers.json');

const TICKER_MAP = nseBseMaster.map(item => ({
  ticker: item.symbol,
  names: Array.isArray(item.aliases) && item.aliases.length > 0 ? item.aliases : [item.symbol.toLowerCase()],
}));

function extractTickers(title = '', desc = '') {
  const txt = (title + ' ' + desc).toLowerCase();
  const found = [];
  for (const item of TICKER_MAP) {
    if (item.names.some(n => hasKeyword(txt, n))) {
      found.push(item.ticker);
      if (found.length >= 6) break;
    }
  }
  return found;
}

const BULLISH_PHRASES = [
  'inflation falls', 'inflation drops', 'inflation eases', 'inflation cools', 'cpi eases', 'cpi falls',
  'crude falls', 'oil falls', 'oil drops', 'yields fall', 'yields ease', 'no rate hike', 'holds rates',
  'losses narrow', 'loss narrows', 'turns profitable', 'back in black', 'rebounds after', 'recovers from',
  'beats estimates', 'beat estimates', 'profit rises', 'profit jumps', 'profit surges', 'net profit up',
  'record high', 'all-time high', '52-week high', 'hits new high', 'from 52-week low', 'off 52-week low', 'fii buying', 'strong demand', 'order win', 'bags order', 'wins order', 'secures order', 'letter of award', 'rating upgraded', 'anda approval', 'usfda eir'
];

const BEARISH_PHRASES = [
  'inflation rises', 'inflation surges', 'inflation jumps', 'cpi rises', 'cpi surges',
  'crude surges', 'crude jumps', 'oil surges', 'oil spikes', 'yields surge', 'yields jump',
  'misses estimates', 'miss estimates', 'profit falls', 'profit drops', 'profit plunges', 'net loss',
  'widens loss', 'loss widens', 'margin pressure', 'margins contract', 'fii selling', 'fii outflow',
  '52-week low', 'record low', 'sebi probe', 'ed raid', 'income tax raid', 'default on', 'trading halt', 'net profit down', 'profit down', 'profit declines', 'profit dipped', 'profit dips', 'profit shrinks', 'revenue falls', 'revenue drops', 'revenue declines', 'weak results', 'weak earnings', 'disappointing results', 'form 483', 'usfda observations', 'rating downgraded'
];

const BULLISH_WORDS = [
  'rally', 'rallies', 'surge', 'surges', 'soar', 'soars', 'jump', 'jumps', 'gain', 'gains',
  'bullish', 'rate cut', 'upgrade', 'upgrades', 'buy rating', 'outperform', 'overweight',
  'inflow', 'inflows', 'expansion', 'boom', 'dividend', 'bonus issue', 'buyback', 'rebound', 'recovery'
];

const BEARISH_WORDS = [
  'slump', 'slumps', 'crash', 'crashes', 'plunge', 'plunges', 'tumble', 'tumbles', 'fall', 'falls', 'decline', 'declines', 'declined', 'drop', 'drops', 'dropped', 'slide', 'slides', 'slid', 'slip', 'slips', 'slipped', 'tank', 'tanks', 'tanked', 'sink', 'sinks', 'sank', 'dip', 'dips', 'dipped', 'drag', 'drags', 'miss', 'missed', 'loss', 'losses',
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
    if (p === '52-week low' && /\b(from|off|above)\s+52-week low\b/.test(txt)) continue;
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
if (isNoise(raw.title || '', raw.desc || '') || isStaleHeadlineOrDate(raw.title || '', raw.desc || '', raw.pub)) return null;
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