import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';
const fetcher = url => fetch(url).then(r => r.json());
const SECTOR_DEFS = [
{ id: 'fiidii',   label: 'FII / FPI & DII',     icon: '\ud83c\udfdb', keys: ['fii', 'fpi', 'dii', 'foreign institutional', 'domestic institutional', 'foreign portfolio'], tickers: [] },
{ id: 'banking',  label: 'Banking & NBFC',      icon: '\ud83c\udfe6', keys: ['bank', 'rbi', 'nbfc', 'loan', 'credit', 'hdfc', 'icici', 'sbi'], tickers: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK', 'AXISBANK'] },
{ id: 'it',       label: 'IT & Tech',           icon: '\ud83d\udcbb', keys: ['it ', 'software', 'tcs', 'infosys', 'wipro', 'hcl', 'tech'],     tickers: ['TCS', 'INFY', 'WIPRO', 'HCLTECH', 'TECHM'] },
{ id: 'auto',     label: 'Automobile & EV',     icon: '\ud83d\ude97', keys: ['auto', 'car', 'ev', 'tata motors', 'maruti', 'mahindra', 'vehicle'], tickers: ['MARUTI', 'TATAMOTORS', 'M&M'] },
{ id: 'pharma',   label: 'Pharma & Healthcare', icon: '\ud83d\udc8a', keys: ['pharma', 'drug', 'fda', 'hospital', 'health', 'sun pharma'],     tickers: ['SUNPHARMA'] },
{ id: 'energy',   label: 'Energy & Oil',        icon: '\u26a1',       keys: ['oil', 'crude', 'ongc', 'reliance', 'power', 'solar', 'gas'],     tickers: ['RELIANCE', 'ONGC', 'NTPC', 'POWERGRID'] },
{ id: 'infra',    label: 'Infra & Defence',     icon: '\ud83c\udfd7\ufe0f', keys: ['infra', 'railway', 'defence', 'l&t', 'hal', 'bel', 'capex'], tickers: ['LT', 'HAL', 'BEL', 'ADANIPORTS'] },
{ id: 'consumer', label: 'FMCG & Consumer',     icon: '\ud83d\uded2', keys: ['fmcg', 'consumer', 'itc', 'zomato', 'retail', 'swiggy'],         tickers: ['ITC', 'ZOMATO', 'SWIGGY', 'TITAN'] },
];
export default function MicroPage() {
const [selectedSector, setSelectedSector] = useState('ALL');
const [ticker, setTicker] = useState(null);
const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const articles = useMemo(() => {
const raw = Array.isArray(data?.articles) ? data.articles : [];
const sorted = [...raw].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
const out = [];
const seen = new Set();
for (const a of sorted) {
const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
if (!k || seen.has(k)) continue;
seen.add(k);
out.push(a);
}
return out;
}, [data]);
const trendingTickers = useMemo(() => {
const counts = {};
for (const a of articles) {
for (const t of (a.tickers || [])) counts[t] = (counts[t] || 0) + 1;
}
return Object.entries(counts).sort((a, b) => b.at(1) - a.at(1)).slice(0, 14);
}, [articles]);
const sectorStats = useMemo(() => {
return SECTOR_DEFS.map(sec => {
const matched = articles.filter(a => {
const txt = (a.title + ' ' + (a.desc || '')).toLowerCase();
return sec.keys.some(k => k.length <= 4 ? new RegExp('\b' + k + '\b', 'i').test(txt) : txt.includes(k)) || (a.tickers || []).some(t => sec.tickers.includes(t));
});
const bull = matched.filter(a => a.sentiment === 'BULLISH').length;
const bear = matched.filter(a => a.sentiment === 'BEARISH').length;
const outlook = bull > bear ? 'BULLISH' : bear > bull ? 'BEARISH' : matched.length > 0 ? 'NEUTRAL' : 'QUIET';
return { ...sec, count: matched.length, bull, bear, outlook, stories: matched };
});
}, [articles]);
const displayedArticles = useMemo(() => {
let base = selectedSector === 'ALL'
? articles.filter(a => ['corporate', 'markets', 'banking', 'commodities'].includes(a.category)).slice(0, 35)
: (sectorStats.find(s => s.id === selectedSector)?.stories || []);
if (ticker) {
base = articles.filter(a => (a.tickers || []).includes(ticker));
}
return base;
}, [articles, selectedSector, sectorStats, ticker]);
const trending = useMemo(() => extractTrending(displayedArticles, 4), [displayedArticles]);
const feedWithoutTrending = useMemo(() => displayedArticles.filter(a => !isTrendingArticle(a, trending.keys)), [displayedArticles, trending]);
const outCol = o => o === 'BULLISH' ? 'var(--green)' : o === 'BEARISH' ? 'var(--red)' : o === 'NEUTRAL' ? 'var(--yellow)' : 'var(--dim)';
const E = React.createElement;
const trendLabel = ticker
? ('Trending for $' + ticker)
: selectedSector === 'ALL'
? 'Trending in Sectors & Corporates'
: ('Trending in ' + (SECTOR_DEFS.find(s => s.id === selectedSector)?.label || 'Sector'));
return E(Layout, { title: 'Micro Economy', desc: 'Live sector sentiment, buzzing NSE stocks, and corporate news stream' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--cyan)' } }), 'Live Sector & Corporate Pulse', E('span', { className: 'slbl-count' }, displayedArticles.length + ' stories')),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 10, marginBottom: 22 } },
sectorStats.map(s => {
const active = selectedSector === s.id && !ticker;
const col = outCol(s.outlook);
return E('div', {
key: s.id,
onClick: () => { setTicker(null); setSelectedSector(prev => prev === s.id ? 'ALL' : s.id); },
style: { background: active ? 'var(--raised)' : 'var(--surface)', border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border)'), borderTop: '2px solid ' + col, padding: '12px 14px', cursor: 'pointer' }
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 } },
E('span', { style: { fontSize: 'var(--fs-base)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, s.icon + ' ' + s.label),
E('span', { style: { fontSize: 'var(--fs-label)', color: col, border: '1px solid ' + col, padding: '2px 6px', borderRadius: 2 } }, s.outlook)
),
E('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-label)', color: 'var(--muted)' } },
E('span', null, s.count + ' live stories'),
E('span', null, E('span', { style: { color: 'var(--green)' } }, '\u25b2 ' + s.bull), ' \u00b7 ', E('span', { style: { color: 'var(--red)' } }, '\u25bc ' + s.bear))
)
);
})
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
ticker ? ('Filtered Stock: $' + ticker) : selectedSector === 'ALL' ? 'All Corporate & Sector Stories' : 'Filtered Sector Stream',
(selectedSector !== 'ALL' || ticker) ? E('button', { onClick: () => { setSelectedSector('ALL'); setTicker(null); }, className: 'tb-btn', style: { marginLeft: 8 } }, '\u00d7 Show All') : null
),
!isLoading ? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--cyan)' }) : null,
isLoading
? Array.from({ length: 4 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 80, marginBottom: 10 } }))
: feedWithoutTrending.length > 0
? feedWithoutTrending.map(a => E(ArticleCard, { key: a.id || a.link, article: a }))
: E('div', { style: { padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No live stories for this filter in current window.')
),
E('div', { className: 'shell-aside' },
trendingTickers.length > 0 ? E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83c\udff7\ufe0f Buzzing Stocks (Click to Filter)'),
E('div', { className: 'w-body', style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
trendingTickers.map(([tk, cnt]) => {
const active = ticker === tk;
return E('button', { key: tk, onClick: () => { setSelectedSector('ALL'); setTicker(prev => prev === tk ? null : tk); }, style: { fontSize: 'var(--fs-label)', fontFamily: 'var(--font-mono)', fontWeight: 700, padding: '4px 8px', borderRadius: 3, border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border2)'), background: active ? 'var(--blue)' : 'var(--raised)', color: active ? '#05080c' : 'var(--bright)' } }, '$' + tk + ' (' + cnt + ')');
})
)
) : null,
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\udcca Live Sector Scorecard'),
E('div', { className: 'w-body', style: { padding: 0 } },
sectorStats.map(s => E('div', { key: s.id, className: 'aside-row ' + (selectedSector === s.id && !ticker ? 'active' : ''), onClick: () => { setTicker(null); setSelectedSector(prev => prev === s.id ? 'ALL' : s.id); }, style: { padding: '8px 12px', margin: 0 } }, E('span', null, s.icon + ' ' + s.label), E('span', { style: { color: outCol(s.outlook) } }, s.outlook + ' (' + s.count + ')')))
)
)
)
)
);
}