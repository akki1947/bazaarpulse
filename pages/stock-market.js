import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import seedTickers from '../data/nseBseTickers.json';
import portalsData from '../data/portals.json';
import {
  normalizeSymbol,
  getTickerInfo,
  getWatchedTickers,
  toggleWatchTicker,
  matchesWatchedTicker,
  searchMasterTickers,
  subscribeWatchlist,
} from '../lib/watchlist';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const PRIMARY_TABS = [
  { id: 'ipo',       label: 'IPO',          badge: 'PRIMARY MARKET',    accent: 'var(--blue)' },
  { id: 'calls',     label: 'Stock Calls',  badge: 'BUY / SELL / IDEAS',accent: 'var(--green)' },
  { id: 'dividends', label: 'Dividends',    badge: 'PAYOUTS & EX-DATE', accent: 'var(--cyan)' },
  { id: 'split',     label: 'Stock Split',  badge: 'FACE VALUE SPLIT',  accent: 'var(--yellow)' },
  { id: 'bonus',     label: 'Bonus Issue',  badge: 'FREE BONUS SHARES', accent: 'var(--green)' },
  { id: 'watchlist', label: 'My Watchlist', badge: 'NSE & BSE TRACKER', accent: 'var(--blue)' },
];

const IPO_SUB_TABS = [
  { id: 'ALL',       label: 'All IPO' },
  { id: 'mainboard', label: 'Mainboard' },
  { id: 'sme',       label: 'SME' },
  { id: 'allotment', label: 'Allotment & Listing' },
];

const CALLS_SUB_TABS = [
  { id: 'ALL',       label: 'All Calls' },
  { id: 'buy',       label: 'Buy' },
  { id: 'sell',      label: 'Sell' },
  { id: 'investing', label: 'Investing' },
  { id: 'trading',   label: 'Trading' },
];

const DIV_SUB_TABS = [
  { id: 'ALL',     label: 'All Dividends' },
  { id: 'interim', label: 'Interim' },
  { id: 'final',   label: 'Final & Special' },
  { id: 'exdate',  label: 'Record / Ex-Date' },
];

const MARKET_PORTALS = portalsData.stockMarketPortals;

const IPO_CORE_RX = /\b(ipo|ipos|initial public offering|drhp|rhp|allotment|subscription|grey market|gmp|listing gain|listing price|issue price|price band|anchor investor|mainboard ipo|sme ipo|nse emerge|bse sme)\b/i;
const SME_RX = /\b(sme|nse emerge|bse sme)\b/i;
const ALLOTMENT_RX = /\b(allotment|allotted|listing|listed|debut|debuts|gmp|grey market|subscription|subscribed|registrar|kfintech|link intime|mufg intime|bigshare)\b/i;

const CALLS_CORE_RX = /\b(stocks to buy|shares to buy|stock picks|top picks|buy rating|sell rating|accumulate|outperform|underperform|target price|upside|downside|brokerage|motilal oswal|icici direct|hdfc securities|kotak securities|jefferies|clsa|morgan stanley|goldman sachs|nomura|macquarie|bernstein|ubs|hsbc|citi|bofa|emkay|nuvama|sharekhan|axis securities|anand rathi|prabhudas|religare|geojit|smc|intraday|swing trade|breakout|long-term|multibagger|portfolio|recommend|recommends)\b/i;
const CALL_BUY_RX = /\b(buy|accumulate|outperform|overweight|add|bullish|upside|top pick|stocks to buy|shares to buy|long)\b/i;
const CALL_SELL_RX = /\b(sell|reduce|underperform|underweight|avoid|bearish|downside|book profit|exit|short)\b/i;
const CALL_INVESTING_RX = /\b(long-term|long term|multibagger|fundamental|valuation|wealth|investing|portfolio|target price|12-month|1-year|fy26|fy27)\b/i;
const CALL_TRADING_RX = /\b(intraday|swing|positional|breakout|stop loss|stoploss|technical|chart|f&o|futures|options|short-term|short term|momentum|trading)\b/i;

const DIV_RX = /\b(dividend|dividends|interim dividend|final dividend|special dividend|dividend yield|payout)\b/i;
const DIV_INTERIM_RX = /\b(interim dividend|1st interim|2nd interim|3rd interim)\b/i;
const DIV_FINAL_RX = /\b(final dividend|special dividend)\b/i;
const DIV_EXDATE_RX = /\b(ex-dividend|ex-date|record date|book closure)\b/i;

const SPLIT_RX = /\b(stock split|share split|sub-division|subdivision of shares|face value)\b/i;
const BONUS_RX = /\b(bonus issue|bonus shares|bonus share|1:1 bonus|2:1 bonus|3:1 bonus|4:1 bonus|5:1 bonus)\b/i;

function dedupeAndSortNewest(list) {
  const sorted = [...list].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
  const out = [];
  const seen = new Set();
  for (const a of sorted) {
    const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(a);
  }
  return out;
}
export default function StockMarketPage() {
  const router = useRouter();
  const [branch, setBranch] = useState('ipo');
  const [ipoTab, setIpoTab] = useState('ALL');
  const [callTab, setCallTab] = useState('ALL');
  const [divTab, setDivTab] = useState('ALL');
  const [watchedTickers, setWatchedTickers] = useState([]);
  const [selectedWatchTicker, setSelectedWatchTicker] = useState(null);
  const [newTickerInput, setNewTickerInput] = useState('');
  const [searchError, setSearchError] = useState('');

  useEffect(() => {
    const sync = () => {
      setWatchedTickers(getWatchedTickers());
    };
    sync();
    return subscribeWatchlist(sync);
  }, []);

  useEffect(() => {
    const q = String(router.query?.tab || '').toLowerCase();
    if (['ipo', 'calls', 'dividends', 'split', 'bonus', 'watchlist'].includes(q)) {
      setBranch(q);
    }
  }, [router.query]);

  const selectBranch = id => {
    setBranch(id);
    if (id !== 'watchlist') setSelectedWatchTicker(null);
    router.replace({ pathname: router.pathname, query: { tab: id } }, undefined, { shallow: true });
  };

  const { data: ipoData, isLoading: ipoLoading } = useSWR('/api/feed?stream=ipo', fetcher, { revalidateOnFocus: false });
  const { data: caData, isLoading: caLoading } = useSWR('/api/feed?stream=corpactions', fetcher, { revalidateOnFocus: false });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const trimmedQuery = newTickerInput.trim();
  const [debouncedQuery, setDebouncedQuery] = useState('');

  useEffect(() => {
    const timer = setTimeout(() => setDebouncedQuery(trimmedQuery), 240);
    return () => clearTimeout(timer);
  }, [trimmedQuery]);

  const { data: liveQueryData, isValidating: loadingDirectory } = useSWR(
    debouncedQuery.length >= 2 ? ('/api/tickers?q=' + encodeURIComponent(debouncedQuery)) : null,
    fetcher,
    { revalidateOnFocus: false, dedupingInterval: 15000 }
  );

  const autocompleteResults = useMemo(() => {
    if (!trimmedQuery) return [];
    const local = searchMasterTickers(trimmedQuery, seedTickers, 8);
    const remote = Array.isArray(liveQueryData?.tickers) ? liveQueryData.tickers : [];
    const merged = [];
    const seen = new Set();
    for (const item of [...remote, ...local]) {
      const key = item.symbol + '-' + item.exchange;
      if (seen.has(key)) continue;
      seen.add(key);
      merged.push(item);
    }
    return merged.slice(0, 15);
  }, [trimmedQuery, liveQueryData]);

  const allCombined = useMemo(() => {
    return dedupeAndSortNewest([
      ...(Array.isArray(ipoData?.articles) ? ipoData.articles : []),
      ...(Array.isArray(caData?.articles) ? caData.articles : []),
      ...(Array.isArray(mainData?.articles) ? mainData.articles : []),
    ]);
  }, [ipoData, caData, mainData]);

  const ipoArticles = useMemo(() => {
    return allCombined.filter(a => {
      const full = (a.title || '') + ' ' + (a.desc || '');
      const isIpoSource = ['gnews-ipo-india', 'gnews-sme-ipo', 'gnews-ipo-allotment', 'chittorgarh-ipo'].includes(a.sourceId);
      return isIpoSource || IPO_CORE_RX.test(full);
    });
  }, [allCombined]);

  const ipoBuckets = useMemo(() => {
    const res = { ALL: ipoArticles, mainboard: [], sme: [], allotment: [] };
    for (const a of ipoArticles) {
      const full = (a.title || '') + ' ' + (a.desc || '');
      const isSme = a.sourceId === 'gnews-sme-ipo' || SME_RX.test(full);
      if (isSme) res.sme.push(a);
      else res.mainboard.push(a);
      if (a.sourceId === 'gnews-ipo-allotment' || ALLOTMENT_RX.test(full)) res.allotment.push(a);
    }
    return res;
  }, [ipoArticles]);

  const callsArticles = useMemo(() => {
    return allCombined.filter(a => {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (IPO_CORE_RX.test(a.title || '')) return false;
      return a.sourceId === 'gnews-stock-calls' || CALLS_CORE_RX.test(full);
    });
  }, [allCombined]);

  const callBuckets = useMemo(() => {
    const res = { ALL: callsArticles, buy: [], sell: [], investing: [], trading: [] };
    for (const a of callsArticles) {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (CALL_BUY_RX.test(full)) res.buy.push(a);
      if (CALL_SELL_RX.test(full)) res.sell.push(a);
      if (CALL_INVESTING_RX.test(full)) res.investing.push(a);
      if (CALL_TRADING_RX.test(full)) res.trading.push(a);
    }
    return res;
  }, [callsArticles]);

  const divArticles = useMemo(() => {
    return allCombined.filter(a => {
      const full = (a.title || '') + ' ' + (a.desc || '');
      return a.sourceId === 'gnews-dividends' || DIV_RX.test(full);
    });
  }, [allCombined]);

  const divBuckets = useMemo(() => {
    const res = { ALL: divArticles, interim: [], final: [], exdate: [] };
    for (const a of divArticles) {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (DIV_INTERIM_RX.test(full)) res.interim.push(a);
      if (DIV_FINAL_RX.test(full)) res.final.push(a);
if (DIV_EXDATE_RX.test(full)) res.exdate.push(a);
}
return res;
}, [divArticles]);
const splitArticles = useMemo(() => {
return allCombined.filter(a => {
const full = (a.title || '') + ' ' + (a.desc || '');
return a.sourceId === 'gnews-splits' || SPLIT_RX.test(full);
});
}, [allCombined]);
const bonusArticles = useMemo(() => {
return allCombined.filter(a => {
const full = (a.title || '') + ' ' + (a.desc || '');
return a.sourceId === 'gnews-bonus' || BONUS_RX.test(full);
});
}, [allCombined]);
const perTickerCounts = useMemo(() => {
const map = {};
for (const tk of watchedTickers) {
map[tk] = allCombined.filter(a => matchesWatchedTicker(a, tk)).length;
}
return map;
}, [allCombined, watchedTickers]);
const watchlistArticles = useMemo(() => {
if (watchedTickers.length === 0) return [];
if (selectedWatchTicker) {
return allCombined.filter(a => matchesWatchedTicker(a, selectedWatchTicker));
}
return allCombined.filter(a => watchedTickers.some(tk => matchesWatchedTicker(a, tk)));
}, [allCombined, watchedTickers, selectedWatchTicker]);
const selectMasterItem = item => {
if (!item?.symbol) return;
if (!watchedTickers.includes(item.symbol)) {
toggleWatchTicker(item.symbol, item);
}
setNewTickerInput('');
setSearchError('');
selectBranch('watchlist');
setSelectedWatchTicker(item.symbol);
};
const handleAddTicker = e => {
e.preventDefault();
if (!trimmedQuery) return;
const clean = normalizeSymbol(trimmedQuery);
const exactMatch = autocompleteResults.find(
x => x.symbol === clean || x.name.toLowerCase() === trimmedQuery.toLowerCase()
);
const chosen = exactMatch || (autocompleteResults.length === 1 ? autocompleteResults.at(0) : null);
if (!chosen) {
setSearchError(
autocompleteResults.length > 1
? 'Multiple matches found \u2014 click a listed stock below.'
: 'No verified NSE/BSE ticker found for "' + trimmedQuery + '".'
);
return;
}
selectMasterItem(chosen);
};
const branchMeta = PRIMARY_TABS.find(b => b.id === branch) || PRIMARY_TABS.at(0);
const E = React.createElement;
const getBranchCount = id => {
if (id === 'ipo') return ipoArticles.length;
if (id === 'calls') return callsArticles.length;
if (id === 'dividends') return divArticles.length;
if (id === 'split') return splitArticles.length;
if (id === 'bonus') return bonusArticles.length;
return watchlistArticles.length;
};
let activeFeed = [];
let isBranchLoading = false;
if (branch === 'ipo') {
activeFeed = ipoBuckets[ipoTab] || [];
isBranchLoading = ipoLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'calls') {
activeFeed = callBuckets[callTab] || [];
isBranchLoading = caLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'dividends') {
activeFeed = divBuckets[divTab] || [];
isBranchLoading = caLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'split') {
activeFeed = splitArticles;
isBranchLoading = caLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'bonus') {
activeFeed = bonusArticles;
isBranchLoading = caLoading && mainLoading && activeFeed.length === 0;
} else {
activeFeed = watchlistArticles;
isBranchLoading = mainLoading && caLoading && activeFeed.length === 0;
}
return E(Layout, { title: 'Stock Market' + MID_DOT + branchMeta.label, desc: 'Date-sorted live NSE/BSE IPOs, Stock Calls, Dividends, Stock Splits, Bonus Issues, and Personal NSE/BSE Watchlist' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 22 } },
PRIMARY_TABS.map(b => {
const active = branch === b.id;
const count = getBranchCount(b.id);
const titleLabel = b.id === 'watchlist' ? ('\u2605 ' + b.label) : b.label;
return E('button', {
key: b.id,
onClick: () => selectBranch(b.id),
style: {
textAlign: 'left',
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? b.accent : 'var(--border)'),
borderTop: '3px solid ' + (active ? b.accent : 'var(--border2)'),
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, letterSpacing: '0.07em', color: active ? b.accent : 'var(--muted)', marginBottom: 4 } }, b.badge),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, titleLabel),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: active ? b.accent : 'var(--muted)', fontFamily: 'var(--font-mono)' } }, count)
)
);
})
),
E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
E('span', { className: 'slbl-dot', style: { background: branchMeta.accent } }),
(branch === 'watchlist' && selectedWatchTicker)
? ('Watchlist Focus: $' + selectedWatchTicker + ' (Sorted Newest First)')
: (branchMeta.label + ' Feed (Sorted Newest First)'),
E('span', { className: 'slbl-count' }, activeFeed.length + ' items')
),
branch === 'watchlist' ? E('div', {
style: {
background: 'var(--surface)',
border: '1px solid var(--border2)',
borderLeft: '3px solid var(--blue)',
borderRadius: 8,
padding: '10px 12px',
marginBottom: 16,
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: watchedTickers.length > 0 ? 8 : 0 } },
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 800, color: 'var(--bright)', textTransform: 'uppercase', letterSpacing: '0.06em' } }, '\u2605 Tracked NSE / BSE Tickers (' + watchedTickers.length + ')'),
selectedWatchTicker ? E('button', { type: 'button', onClick: () => setSelectedWatchTicker(null), className: 'tb-btn', style: { padding: '2px 8px', fontSize: '0.68rem' } }, 'Show All Watched') : null
),
watchedTickers.length > 0
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
watchedTickers.map(tk => {
const active = selectedWatchTicker === tk;
const cnt = perTickerCounts[tk] || 0;
const info = getTickerInfo(tk, autocompleteResults);
return E('span', {
key: tk,
style: {
display: 'inline-flex',
alignItems: 'center',
background: active ? 'var(--blue)' : 'var(--raised)',
border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border2)'),
borderRadius: 5,
overflow: 'hidden',
}
},
E('button', {
type: 'button',
onClick: () => setSelectedWatchTicker(prev => prev === tk ? null : tk),
title: (info?.name || tk) + ' \u2014 click to filter',
style: {
fontSize: '0.72rem',
fontFamily: 'var(--font-mono)',
fontWeight: 700,
color: active ? 'var(--accent-fg)' : 'var(--bright)',
background: 'transparent',
border: 'none',
padding: '4px 8px',
}
}, '$' + tk + MID_DOT + cnt),
E('button', {
type: 'button',
onClick: () => { if (selectedWatchTicker === tk) setSelectedWatchTicker(null); toggleWatchTicker(tk); },
title: 'Remove $' + tk,
style: {
fontSize: '0.72rem',
color: active ? 'var(--accent-fg)' : 'var(--muted)',
background: 'transparent',
border: 'none',
borderLeft: '1px solid var(--border)',
padding: '4px 6px',
}
}, '\u00d7')
);
})
)
: E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, 'No tickers added yet. Search and select a verified NSE or BSE company in the Watchlist box on the right.')
) : null,
branch === 'ipo'
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
IPO_SUB_TABS.map(t => E('button', {
key: t.id,
onClick: () => setIpoTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (ipoTab === t.id ? 'on' : ''),
}, t.label + ' (' + (ipoBuckets[t.id]?.length || 0) + ')'))
)
: null,
branch === 'calls'
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
CALLS_SUB_TABS.map(t => E('button', {
key: t.id,
onClick: () => setCallTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (callTab === t.id ? 'on' : ''),
}, t.label + ' (' + (callBuckets[t.id]?.length || 0) + ')'))
)
: null,
branch === 'dividends'
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
DIV_SUB_TABS.map(t => E('button', {
key: t.id,
onClick: () => setDivTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (divTab === t.id ? 'on' : ''),
}, t.label + ' (' + (divBuckets[t.id]?.length || 0) + ')'))
)
: null,
isBranchLoading
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: activeFeed.length > 0
? activeFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } },
branch === 'watchlist'
? (watchedTickers.length === 0 ? 'Search and select any verified NSE or BSE listed company in the Watchlist box on the right.' : 'No recent announcements or news for your selected watched ticker.')
: 'No live announcements in this filter window yet.'
)
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head', style: { justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 } },
E('span', null, '\u2605 NSE & BSE Watchlist'),
null
),
E('div', { className: 'w-body' },
E('form', { onSubmit: handleAddTicker, style: { display: 'flex', gap: 6 } },
E('input', {
type: 'text',
value: newTickerInput,
onChange: e => { setNewTickerInput(e.target.value); setSearchError(''); },
placeholder: 'Search NSE / BSE ticker or company...',
style: {
flex: 1,
minWidth: 0,
background: 'var(--bg)',
border: '1px solid var(--border2)',
color: 'var(--bright)',
fontFamily: 'var(--font-sans)',
fontSize: '0.78rem',
padding: '6px 10px',
borderRadius: 6,
outline: 'none',
}
}),
E('button', { type: 'submit', className: 'tb-btn', style: { padding: '6px 11px', background: 'var(--blue)', color: 'var(--accent-fg)', borderColor: 'var(--blue)' } }, '+ Add')
),
searchError ? E('div', { style: { marginTop: 6, fontSize: '0.70rem', color: 'var(--red)', fontWeight: 600 } }, searchError) : null,
trimmedQuery.length > 0 ? E('div', {
style: {
marginTop: 8,
background: 'var(--bg)',
border: '1px solid var(--border2)',
borderRadius: 6,
maxHeight: 240,
overflowY: 'auto',
}
},
loadingDirectory && autocompleteResults.length === 0
? E('div', { style: { padding: '8px 10px', fontSize: '0.72rem', color: 'var(--muted)' } }, 'Verifying against NSE & BSE directory...')
: autocompleteResults.length > 0
? autocompleteResults.map(item => {
const already = watchedTickers.includes(item.symbol);
return E('button', {
key: item.symbol + '-' + item.exchange,
type: 'button',
onClick: () => selectMasterItem(item),
style: {
width: '100%',
textAlign: 'left',
display: 'flex',
justifyContent: 'space-between',
alignItems: 'center',
gap: 8,
padding: '8px 10px',
background: 'transparent',
border: 'none',
borderBottom: '1px solid var(--border)',
}
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 800, color: 'var(--bright)' } }, '$' + item.symbol + (already ? ' \u2605' : '')),
E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, item.name)
),
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, color: 'var(--blue)', background: 'var(--raised)', border: '1px solid var(--border2)', padding: '2px 6px', borderRadius: 4, flexShrink: 0 } }, item.exchange)
);
})
: E('div', { style: { padding: '8px 10px', fontSize: '0.72rem', color: 'var(--muted)' } }, 'No verified NSE/BSE listed stock matched "' + trimmedQuery + '".')
) : null
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83c\udfdb\ufe0f Official Exchange & Registrar Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
MARKET_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
)
)
)
);
}