import seedTickers from '../data/nseBseTickers.json';

const TICKERS_KEY = 'bp_watchlist_tickers_v1';
const CUSTOM_META_KEY = 'bp_watchlist_meta_v1';
const SAVED_KEY = 'bp_saved_articles_v1';
const EVENT_NAME = 'bp-watchlist-updated';

const SEED_BY_SYMBOL = new Map(seedTickers.map(t => [t.symbol, t]));

export const POPULAR_TICKERS = ['RELIANCE', 'HDFCBANK', 'TCS', 'INFY', 'SBIN', 'HAL', 'ZOMATO', 'TATAMOTORS', 'IRFC', 'SUZLON'];

function emitUpdate() {
  if (typeof window !== 'undefined') {
    window.dispatchEvent(new Event(EVENT_NAME));
  }
}

export function normalizeSymbol(raw) {
  return String(raw || '').trim().toUpperCase().replace(/^\$/, '').replace(/[^A-Z0-9&-]/g, '');
}

function getCustomMeta() {
  if (typeof window === 'undefined') return {};
  try {
    const raw = JSON.parse(localStorage.getItem(CUSTOM_META_KEY) || '{}');
    return raw && typeof raw === 'object' ? raw : {};
  } catch {
    return {};
  }
}

export function saveTickerMeta(item) {
  if (typeof window === 'undefined' || !item?.symbol) return;
  const sym = normalizeSymbol(item.symbol);
  if (!sym) return;
  try {
    const prev = getCustomMeta();
    prev[sym] = {
      symbol: sym,
      name: item.name || sym,
      exchange: item.exchange || 'NSE/BSE',
      aliases: Array.isArray(item.aliases) ? item.aliases : [sym.toLowerCase()],
    };
    localStorage.setItem(CUSTOM_META_KEY, JSON.stringify(prev));
  } catch {}
}

export function getTickerInfo(symbol, liveMaster = []) {
  const sym = normalizeSymbol(symbol);
  if (!sym) return null;
  const custom = getCustomMeta()[sym];
  if (custom) return custom;
  const seed = SEED_BY_SYMBOL.get(sym);
  if (seed) return seed;
  if (Array.isArray(liveMaster) && liveMaster.length > 0) {
    const found = liveMaster.find(x => x.symbol === sym);
    if (found) return found;
  }
  return { symbol: sym, name: sym + ' (NSE/BSE)', exchange: 'NSE/BSE', aliases: [sym.toLowerCase()] };
}

export function getWatchedTickers() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(TICKERS_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

export function isTickerWatched(ticker) {
  const clean = normalizeSymbol(ticker);
  if (!clean) return false;
  return getWatchedTickers().includes(clean);
}

export function toggleWatchTicker(ticker, metaItem = null) {
  if (typeof window === 'undefined') return [];
  const clean = normalizeSymbol(ticker);
  if (!clean || clean.length > 20) return getWatchedTickers();
  if (metaItem) saveTickerMeta(metaItem);
  const prev = getWatchedTickers();
  const next = prev.includes(clean)
    ? prev.filter(t => t !== clean)
    : [clean, ...prev];
  try {
    localStorage.setItem(TICKERS_KEY, JSON.stringify(next));
  } catch {}
  emitUpdate();
  return next;
}

export function matchesWatchedTicker(article, symbol, liveMaster = []) {
  const clean = normalizeSymbol(symbol);
  if (!clean || !article) return false;
  if (Array.isArray(article.tickers) && article.tickers.includes(clean)) return true;
  const hay = (String(article.title || '') + ' ' + String(article.desc || '')).toLowerCase();
  const info = getTickerInfo(clean, liveMaster);
  const terms = Array.isArray(info?.aliases) && info.aliases.length > 0
    ? info.aliases
    : [clean.toLowerCase()];
  return terms.some(term => {
    const t = String(term || '').trim();
    if (!t || t.length < 2) return false;
    const escaped = t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('\\b' + escaped + '\\b', 'i').test(hay);
  });
}

export function searchMasterTickers(query, liveMaster = [], limit = 10) {
  const q = String(query || '').trim().toLowerCase();
  if (!q) return [];
  const tokens = q.split(/\s+/).filter(Boolean);
  const pool = (Array.isArray(liveMaster) && liveMaster.length > 0) ? liveMaster : seedTickers;
  const exact = [];
  const prefix = [];
  const contains = [];
  for (const item of pool) {
    const sym = String(item.symbol || '').toLowerCase();
    const nm = String(item.name || '').toLowerCase();
    const bse = String(item.bseCode || '').toLowerCase();
    const aliasList = Array.isArray(item.aliases) ? item.aliases.map(a => String(a).toLowerCase()) : [];
    const hay = sym + ' ' + nm + ' ' + bse + ' ' + aliasList.join(' ');
    if (sym === q || bse === q || nm === q) {
      exact.push(item);
    } else if (sym.startsWith(q) || nm.startsWith(q) || aliasList.some(a => a.startsWith(q))) {
      prefix.push(item);
    } else if (tokens.every(tok => hay.includes(tok))) {
      contains.push(item);
    }
  }
  return [...exact, ...prefix, ...contains].slice(0, limit);
}

export function getSavedArticles() {
  if (typeof window === 'undefined') return [];
  try {
    const raw = JSON.parse(localStorage.getItem(SAVED_KEY) || '[]');
    return Array.isArray(raw) ? raw : [];
  } catch {
    return [];
  }
}

function articleKey(a) {
  return String(a?.link || a?.id || a?.title || '').trim();
}

export function isArticleSaved(a) {
  const k = articleKey(a);
  if (!k) return false;
  return getSavedArticles().some(x => articleKey(x) === k);
}

export function toggleSavedArticle(a) {
  if (typeof window === 'undefined' || !a) return [];
  const k = articleKey(a);
  if (!k) return getSavedArticles();
  const prev = getSavedArticles();
  const exists = prev.some(x => articleKey(x) === k);
  const next = exists
    ? prev.filter(x => articleKey(x) !== k)
    : [{
        id: a.id || k,
        title: a.title || '',
        desc: a.desc || '',
        link: a.link || '#',
        pub: a.pub || new Date().toISOString(),
        source: a.source || 'BazaarPulse',
        category: a.category || 'markets',
        severity: a.severity || 'MINOR',
        tickers: Array.isArray(a.tickers) ? a.tickers : [],
        sentiment: a.sentiment || 'NEUTRAL',
        impact: a.impact || '',
        savedAt: new Date().toISOString(),
      }, ...prev];
  try {
    localStorage.setItem(SAVED_KEY, JSON.stringify(next));
  } catch {}
  emitUpdate();
  return next;
}

export function clearSavedArticles() {
  if (typeof window === 'undefined') return;
  try {
    localStorage.removeItem(SAVED_KEY);
  } catch {}
  emitUpdate();
}

export function subscribeWatchlist(cb) {
  if (typeof window === 'undefined') return () => {};
  window.addEventListener(EVENT_NAME, cb);
  window.addEventListener('storage', cb);
  return () => {
    window.removeEventListener(EVENT_NAME, cb);
    window.removeEventListener('storage', cb);
  };
}