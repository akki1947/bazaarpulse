import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());

function hasMacroTerm(text, kw) {
  const k = kw.toLowerCase().trim();
  if (!k) return false;
  const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
  return new RegExp('\\b' + esc + '\\b', 'i').test(text);
}

const MACRO_NOISE_RX = /\b(bypoll|by-poll|aiadmk|dmk|assembly poll|assembly election|election rally|ticket distribution|candidate list|cricket|ipl|bollywood|box office|horoscope|gold price|silver price|etf outflows)\b/i;

const MACRO_PARAMS = [
  { id: 'ALL',       label: 'All Macro',           keys: new Array() },
  { id: 'repo',      label: 'RBI & Rates',         keys: ['rbi', 'repo rate', 'mpc', 'monetary policy', 'rate cut', 'rate hike', 'crr', 'slr', 'liquidity', 'central bank', 'fed', 'fomc'] },
  { id: 'inflation', label: 'Inflation (CPI/WPI)', keys: ['cpi', 'wpi', 'inflation', 'retail inflation', 'core inflation', 'food inflation', 'deflation'] },
  { id: 'growth',    label: 'GDP & Growth',        keys: ['gdp', 'gva', 'iip', 'pmi', 'core sector', 'economic survey', 'industrial output', 'manufacturing pmi', 'services pmi', 'economy'] },
  { id: 'fiscal',    label: 'GST & Fiscal',        keys: ['gst', 'gst collection', 'fiscal deficit', 'union budget', 'capex', 'bond yield', 'g-sec', 'treasury', 'tax collection', 'disinvestment'] },
  { id: 'forex',     label: 'Forex & Currency',    keys: ['rupee', 'usd/inr', 'inr', 'forex reserves', 'forex', 'current account', 'cad', 'trade deficit', 'exports', 'imports', 'tariff'] },
  { id: 'msme',      label: 'MSME',                keys: ['msme', 'msmes', 'sme ipo', 'small business', 'micro enterprise', 'medium enterprise', 'udyam', 'mudra', 'sidbi', 'cgtmse'] },
];

const INDIA_MACRO_SNAPSHOT = [
  { metric: 'RBI Policy Repo Rate', value: '6.25%', tag: 'MPC Benchmark' },
  { metric: 'Standing Deposit (SDF)', value: '6.00%', tag: 'Floor Rate' },
  { metric: 'Cash Reserve Ratio (CRR)', value: '4.00%', tag: 'Liquidity' },
  { metric: 'CPI Inflation Target', value: '4.0% (+/-2%)', tag: 'RBI Mandate' },
];

const MACRO_PORTALS = [
  { name: 'NSE FII / DII Trading Activity', href: 'https://nseindia.com' },
  { name: 'NSDL FPI Daily & Sector Flows', href: 'https://nsdl.co.in' },
  { name: 'RBI Database on Indian Economy', href: 'https://rbi.org.in' },
  { name: 'MOSPI (CPI, GDP & IIP Releases)', href: 'https://mospi.gov.in' },
  { name: 'GST Council Monthly Collections', href: 'https://gstcouncil.gov.in' },
];

const MPC_CALENDAR = (() => {
  const now = new Date();
  const yr = now.getFullYear();
  const months = ['Feb', 'Apr', 'Jun', 'Aug', 'Oct', 'Dec'];
  const upcoming = new Array();
  for (let y = yr; y <= yr + 1; y++) {
    for (const m of months) {
      const d = new Date(m + ' 7, ' + y);
      if (d >= now && upcoming.length < 3) {
        upcoming.push({
          date: m + ' ' + y + ' Window',
          note: upcoming.length === 0 ? 'Next scheduled RBI Monetary Policy Committee (MPC) review.' : 'Scheduled RBI MPC policy review.',
          upcoming: upcoming.length === 0,
        });
      }
    }
  }
  return upcoming;
})();

export default function MacroPage() {
  const [param, setParam] = useState('ALL');

  const { data: macroStreamData, isLoading: macroLoading } = useSWR('/api/feed?stream=macro', fetcher, { revalidateOnFocus: false });
  const { data: marketStreamData, isLoading: mktLoading } = useSWR('/api/feed?stream=markets', fetcher, { revalidateOnFocus: false });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const { data: marketQuotes } = useSWR('/api/market', fetcher, { revalidateOnFocus: false });
  const { data: flowsData } = useSWR('/api/flows?v=15', fetcher, { revalidateOnFocus: false });

  const allArticles = useMemo(() => {
    const combined = [
      ...(Array.isArray(macroStreamData?.articles) ? macroStreamData.articles : new Array()),
      ...(Array.isArray(marketStreamData?.articles) ? marketStreamData.articles : new Array()),
      ...(Array.isArray(mainData?.articles) ? mainData.articles : new Array()),
    ];
    const sorted = [...combined].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
    const out = new Array();
    const seen = new Set();
    for (const a of sorted) {
      const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
if (!k || seen.has(k)) continue;
seen.add(k);
out.push(a);
}
return out;
}, [macroStreamData, marketStreamData, mainData]);
const macroBase = useMemo(() => {
return allArticles.filter(a => {
const title = String(a.title || '');
const txt = (title + ' ' + String(a.desc || '')).toLowerCase();
if (MACRO_NOISE_RX.test(title)) return false;
if (a.category === 'macro' && !MACRO_NOISE_RX.test(txt)) return true;
return MACRO_PARAMS.slice(1).some(p => p.keys.some(k => hasMacroTerm(txt, k)));
});
}, [allArticles]);
const paramCounts = useMemo(() => {
const counts = { ALL: macroBase.length };
for (const p of MACRO_PARAMS.slice(1)) {
counts[p.id] = macroBase.filter(a => {
const txt = (String(a.title || '') + ' ' + String(a.desc || '')).toLowerCase();
return p.keys.some(k => hasMacroTerm(txt, k));
}).length;
}
return counts;
}, [macroBase]);
const filtered = useMemo(() => {
if (param === 'ALL') return macroBase;
const def = MACRO_PARAMS.find(p => p.id === param);
if (!def) return macroBase;
return macroBase.filter(a => {
const txt = (String(a.title || '') + ' ' + String(a.desc || '')).toLowerCase();
return def.keys.some(k => hasMacroTerm(txt, k));
});
}, [macroBase, param]);
const trending = useMemo(() => extractTrending(filtered, 4), [filtered]);
const feedWithoutTrending = useMemo(() => filtered.filter(a => !isTrendingArticle(a, trending.keys)), [filtered, trending]);
const trendLabel = param === 'ALL' ? 'Trending in Macro Economy' : ('Trending in ' + (MACRO_PARAMS.find(p => p.id === param)?.label || 'Macro'));
const usdInrQuote = useMemo(() => {
return (marketQuotes?.quotes || new Array()).find(x => new RegExp('usd/inr', 'i').test(x.name || '')) || null;
}, [marketQuotes]);
const vixObj = flowsData?.vix || null;
const isLoading = macroLoading && mktLoading && mainLoading && filtered.length === 0;
const E = React.createElement;
return E(Layout, { title: 'Macro Economy', desc: 'High-signal macro triggers moving Indian equities: RBI Rates, CPI/WPI, GDP, GST, Forex, and MSME' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
E('div', {
style: {
background: 'var(--surface)',
border: '1px solid var(--border)',
borderTop: '3px solid var(--cyan)',
borderRadius: 8,
padding: '11px 14px',
},
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'USD / INR SPOT'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '1.02rem', fontWeight: 800, color: 'var(--bright)', lineHeight: 1.2 } },
usdInrQuote?.price ? ('\u20b9' + Number(usdInrQuote.price).toFixed(2)) : '--'
),
E('div', { style: { fontSize: '0.67rem', color: 'var(--muted)', marginTop: 3 } },
usdInrQuote?.changePct != null ? ((usdInrQuote.changePct >= 0 ? '+' : '') + usdInrQuote.changePct.toFixed(2) + '% Live FX') : 'Live FX Benchmark'
)
),
E('div', {
style: {
background: 'var(--surface)',
border: '1px solid var(--border)',
borderTop: '3px solid var(--blue)',
borderRadius: 8,
padding: '11px 14px',
},
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'INDIA VIX'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '1.02rem', fontWeight: 800, color: 'var(--bright)', lineHeight: 1.2 } },
vixObj?.price ? String(vixObj.price) : 'NSE VIX'
),
E('div', { style: { fontSize: '0.67rem', color: vixObj?.changePct != null ? (vixObj.changePct >= 0 ? 'var(--red)' : 'var(--green)') : 'var(--muted)', marginTop: 3 } },
vixObj?.changePct != null ? ((vixObj.changePct >= 0 ? '+' : '') + vixObj.changePct + '% Volatility') : 'Market Volatility Gauge'
)
),
E('a', {
href: flowsData?.nseUrl || 'https://nseindia.com',
target: '_blank',
rel: 'noreferrer noopener',
style: {
display: 'block',
background: 'var(--surface)',
border: '1px solid var(--border)',
borderTop: '3px solid var(--blue)',
borderRadius: 8,
padding: '11px 14px',
textDecoration: 'none',
},
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } },
E('span', null, 'FII / FPI & DII FLOWS'),
E('span', { style: { color: 'var(--blue)' } }, 'NSE \u2197')
),
E('div', { style: { fontFamily: 'var(--font-display)', fontSize: '0.96rem', fontWeight: 800, color: 'var(--bright)', lineHeight: 1.25 } }, 'Check Official NSE \u2197'),
E('div', { style: { fontSize: '0.67rem', color: 'var(--muted)', marginTop: 3 } }, 'Provisional Cash & NSDL FPI')
)
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
'Market-Moving Macro Stream',
E('span', { className: 'slbl-count' }, filtered.length + ' stories')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
MACRO_PARAMS.map(p =>
E('button', {
key: p.id,
onClick: () => setParam(prev => (prev === p.id && p.id !== 'ALL' ? 'ALL' : p.id)),
className: 'fchip ' + (param === p.id ? 'on' : ''),
}, p.label + ' (' + (paramCounts[p.id] || 0) + ')')
)
),
!isLoading && trending.items.length > 0 ? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--blue)' }) : null,
isLoading
? Array.from({ length: 6 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: feedWithoutTrending.length > 0
? feedWithoutTrending.map(a => E(ArticleCard, { key: a.id || a.link, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No major macro triggers in the current feed window.')
),
E('div', { className: 'shell-aside', style: { minWidth: 0 } },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head' }, '\ud83c\udfdb\ufe0f India Policy Benchmarks'),
E('div', { className: 'w-body', style: { padding: 0 } },
INDIA_MACRO_SNAPSHOT.map((row, i) =>
E('div', {
key: i,
style: {
display: 'flex',
justifyContent: 'space-between',
alignItems: 'center',
gap: 8,
padding: '9px 12px',
borderBottom: i < INDIA_MACRO_SNAPSHOT.length - 1 ? '1px solid var(--border)' : 'none',
},
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: '0.76rem', fontWeight: 700, color: 'var(--bright)' } }, row.metric),
E('div', { style: { fontSize: '0.64rem', color: 'var(--muted)' } }, row.tag)
),
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.80rem', fontWeight: 800, color: 'var(--blue)', flexShrink: 0 } }, row.value)
)
)
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\udcc5 Upcoming RBI MPC'),
E('div', { className: 'w-body', style: { padding: 0 } },
MPC_CALENDAR.map((m, i) =>
E('div', { key: i, style: { padding: '9px 12px', borderBottom: i < MPC_CALENDAR.length - 1 ? '1px solid var(--border)' : 'none' } },
E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: m.upcoming ? 'var(--blue)' : 'var(--bright)' } }, m.date),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)', marginTop: 2 } }, m.note)
)
)
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\udd17 Official Macro Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
MACRO_PORTALS.map((p, i) =>
E('a', {
key: i,
href: p.href,
target: '_blank',
rel: 'noreferrer noopener',
className: 'aside-row',
style: { padding: '8px 12px', margin: 0, display: 'flex' },
},
E('span', null, p.name),
E('span', { style: { color: 'var(--blue)', fontWeight: 800 } }, '\u2197')
)
)
)
)
)
)
);
}