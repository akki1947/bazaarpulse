const cats = require('../data/categories.json');
const { categories, keywords: KW, severity: SEV } = cats;

function hasKeyword(txt, kw) {
  const k = kw.toLowerCase().trim();
  if (!k) return false;
  if (k.length <= 4) {
    const escaped = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp(`\\b${escaped}\\b`, 'i').test(txt);
  }
  return txt.includes(k);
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
  /\bott releases\b/i,
  /\bnetflix original\b/i,
  /\bwatch this weekend\b/i,
  /\bbox office collection\b/i,
  /\bfilm review\b/i,
  /\bmovie release\b/i,
  /\bweb series\b/i,
  /\bimd warns.*rain\b/i,
  /\bthunderstorm.*maharashtra\b/i,
  /\bipl auction\b/i,
  /\bcricket score\b/i,
];

function isNoise(title = '', desc = '') {
  const txt = title + ' ' + desc;
  return NOISE_PATTERNS.some(p => p.test(txt));
}

function categoriseArticle(title = '', desc = '') {
  const txt = (title + ' ' + desc).toLowerCase();

  // ── AI/ML ──
  const aiSignals = [
    'artificial intelligence', 'machine learning', 'deep learning', 'generative ai',
    'large language model', 'llm', 'chatgpt', 'openai', 'anthropic', 'gemini', 'grok',
    'ai model', 'ai chip', 'ai startup', 'ai funding', 'ai regulation', 'ai stock',
    'ai revenue', 'ai strategy', 'nvidia', 'copilot', 'foundation model', 'indiaai'
  ];
  if (aiSignals.some(s => hasKeyword(txt, s))) return 'aiml';

  // ── India vs Global signals ──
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

  // ── India-specific category matching ──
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
  // Strip trailing " - Publisher Name" from Google News RSS titles
  const parts = rawTitle.split(' - ');
  if (parts.length > 1 && parts[parts.length - 1].length < 40) {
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
  const category = categoriseArticle(title, raw.desc || '');
  const severity = scoreArticle(title, raw.desc || '');
  return {
    id:       `${sourceId}-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    title,
    desc:     (raw.desc || '').trim(),
    link:     raw.link || '#',
    pub:      raw.pub ? new Date(raw.pub).toISOString() : new Date().toISOString(),
    source,
    sourceId,
    category,
    severity,
    impact:   generateImpact(category, severity),
  };
}

module.exports = { scoreArticle, categoriseArticle, generateImpact, processArticle, isNoise };
