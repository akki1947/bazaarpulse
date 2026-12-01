import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w', 'w', 'w', '.'].join('');
const MID_DOT = ' \u00b7 ';

const MICRO_BRANCHES = [
  { id: 'sectors',  label: 'Sector & Corporate Pulse', badge: 'PUBLIC MARKETS & SECTORS', accent: 'var(--cyan)' },
  { id: 'startups', label: 'Startups & Funding',       badge: 'INDIA VC & ECOSYSTEM',     accent: 'var(--green)' },
];

const SECTOR_DEFS = [
  { id: 'fiidii',   label: 'FII / FPI & DII',     icon: '\ud83c\udfdb', rx: /\b(fii|fiis|fpi|fpis|dii|diis|foreign institutional|domestic institutional|foreign portfolio)\b/i, tickers: [] },
  { id: 'banking',  label: 'Banking & NBFC',      icon: '\ud83c\udfe6', rx: /\b(bank|banks|banking|nbfc|nbfcs|credit growth|lending|deposit|hdfc bank|icici bank|sbi|kotak|axis bank|bajaj finance)\b/i, tickers: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK', 'AXISBANK', 'BAJFINANCE'] },
  { id: 'it',       label: 'IT & Tech Services',  icon: '\ud83d\udcbb', rx: /\b(it sector|it services|it stocks|software|tcs|infosys|wipro|hcl tech|hcltech|tech mahindra|outsourcing|ai deal)\b/i, tickers: ['TCS', 'INFY', 'WIPRO', 'HCLTECH', 'TECHM'] },
  { id: 'auto',     label: 'Automobile & EV',     icon: '\ud83d\ude97', rx: /\b(auto|automobile|automaker|electric vehicle|\bev\b|passenger vehicle|two-wheeler|tata motors|maruti|mahindra)\b/i, tickers: ['MARUTI', 'TATAMOTORS', 'M&M'] },
  { id: 'pharma',   label: 'Pharma & Healthcare', icon: '\ud83d\udc8a', rx: /\b(pharma|pharmaceutical|drugmaker|usfda|fda|hospital|healthcare|sun pharma|cipla|dr reddy)\b/i, tickers: ['SUNPHARMA'] },
  { id: 'energy',   label: 'Energy, Oil & Power', icon: '\u26a1',       rx: /\b(crude oil|oil marketing|ongc|reliance|power|solar|renewable|natural gas|lng|ntpc|power grid)\b/i, tickers: ['RELIANCE', 'ONGC', 'NTPC', 'POWERGRID'] },
  { id: 'infra',    label: 'Infra & Defence',     icon: '\ud83c\udfd7\ufe0f', rx: /\b(infrastructure|railway|railways|defence|defense|l&t|larsen|hal|bel|capex|highway|port|ports)\b/i, tickers: ['LT', 'HAL', 'BEL', 'ADANIPORTS', 'IRCTC'] },
  { id: 'consumer', label: 'FMCG & Consumer',     icon: '\ud83d\uded2', rx: /\b(fmcg|consumer goods|itc|zomato|blinkit|retail|swiggy|asian paints|titan|quick commerce)\b/i, tickers: ['ITC', 'ZOMATO', 'SWIGGY', 'TITAN', 'ASIANPAINT'] },
];

const STARTUP_TABS = [
  { id: 'ALL',     label: 'All' },
  { id: 'seed',    label: 'Seed' },
  { id: 'unicorn', label: 'Unicorns & M&A' },
  { id: 'vc',      label: 'VC Funds' },
];

const INDIA_STARTUP_RX = /\b(india|indian|bengaluru|bangalore|mumbai|delhi|ncr|gurugram|gurgaon|noida|hyderabad|pune|chennai|kolkata|ahmedabad|jaipur|dpiit|startup india|sidbi|inc42|entrackr|yourstory|peak xv|blume|elevation|kalaari|chiratae|3one4|nexus venture|accel india|matrix partners india|zepto|razorpay|cred|phonepe|meesho|flipkart|ola|swiggy|zomato|groww|zerodha|postman|browserstack|lenskart|nykaa|boat|physicswallah|ather|sarvam|krutrim|rupee|\u20b9|crore)\b/i;
const STARTUP_CORE_RX = /\b(startup|startups|seed round|pre-seed|angel round|series a|series b|series c|series d|funding round|raises|raised|venture capital|\bvc\b|unicorn|unicorns|acquires|acquired|acquisition|merger|peak xv|accel|blume ventures|lightspeed|elevation capital|nexus venture|inc42|entrackr|yourstory|dpiit|sidbi)\b/i;
const INTL_EXCLUDE_RX = /\b(silicon valley|san francisco|bay area|new york startup|london startup|european startup|y combinator demo day|us startup|israel startup|china startup)\b/i;
const STARTUP_NOISE_RX = /\b(cricket|ipl|bollywood|horoscope|astrology|dividend|stock split|bonus share|target price|sensex|nifty 50)\b/i;

const SEED_RX = /\b(seed|pre-seed|angel|early-stage|early stage|bootstrapped|incubator|accelerator)\b/i;
const UNICORN_MA_RX = /\b(unicorn|unicorns|decacorn|soonicorn|acquires|acquired|acquisition|buyout|merger|merge|stake sale|valuation)\b/i;
const VC_FUNDS_RX = /\b(venture capital|\bvc\b|vc fund|fundraise|closes fund|new fund|peak xv|accel|blume|lightspeed|elevation|nexus|matrix|kalaari|chiratae|3one4|sidbi|fund of funds|limited partners|\blps?\b|angel network)\b/i;

const STARTUP_PORTALS = [
  { name: 'Startup India (DPIIT)',  href: PROTO + W3 + 'startupindia.gov.in/' },
  { name: 'SIDBI Official Portal',  href: PROTO + W3 + 'sidbi.in/' },
  { name: 'SEBI Official Portal',   href: PROTO + W3 + 'sebi.gov.in/' },
  { name: 'Inc42 Startup News',     href: PROTO + '://inc42.com' },
  { name: 'Entrackr Funding Wire',  href: PROTO + '://entrackr.com' },
  { name: 'YourStory Startups',     href: PROTO + '://yourstory.com' },
];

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
export default function MicroPage() {
  const router = useRouter();
  const [branch, setBranch] = useState('sectors');
  const [selectedSector, setSelectedSector] = useState('ALL');
  const [ticker, setTicker] = useState(null);
  const [startupTab, setStartupTab] = useState('ALL');

  useEffect(() => {
    const q = String(router.query?.view || '').toLowerCase();
    if (q === 'startups' || q === 'sectors') {
      setBranch(q);
    }
  }, [router.query]);

  const selectBranch = id => {
    setBranch(id);
    router.replace({ pathname: router.pathname, query: { view: id } }, undefined, { shallow: true });
  };

  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const { data: startupData, isLoading: sLoading } = useSWR('/api/feed?stream=startups', fetcher, { revalidateOnFocus: false });

  const articles = useMemo(() => dedupeAndSortNewest(Array.isArray(data?.articles) ? data.articles : []), [data]);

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
        const txt = (a.title || '') + ' ' + (a.desc || '');
        return sec.rx.test(txt) || (a.tickers || []).some(t => sec.tickers.includes(t));
      });
      const bull = matched.filter(a => a.sentiment === 'BULLISH').length;
      const bear = matched.filter(a => a.sentiment === 'BEARISH').length;
      const net = bull - bear;
      const dirTotal = bull + bear;
      const bullPct = dirTotal > 0 ? Math.round((bull / dirTotal) * 100) : 50;
      const outlook = bull > bear ? 'BULLISH' : bear > bull ? 'BEARISH' : 'NEUTRAL';
      return { ...sec, count: matched.length, bull, bear, net, bullPct, outlook, stories: matched };
    });
  }, [articles]);

  const displayedArticles = useMemo(() => {
    if (ticker) {
      return articles.filter(a => (a.tickers || []).includes(ticker));
    }
    if (selectedSector === 'ALL') {
      return articles.filter(a => ['corporate', 'markets', 'banking', 'commodities'].includes(a.category)).slice(0, 40);
    }
    return sectorStats.find(s => s.id === selectedSector)?.stories || [];
  }, [articles, selectedSector, sectorStats, ticker]);

  const sectorTrending = useMemo(() => extractTrending(displayedArticles, 4), [displayedArticles]);
  const sectorFeedClean = useMemo(() => displayedArticles.filter(a => !isTrendingArticle(a, sectorTrending.keys)), [displayedArticles, sectorTrending]);

  const indiaStartups = useMemo(() => {
    const combined = [
      ...(Array.isArray(startupData?.articles) ? startupData.articles : []),
      ...articles,
    ];
    return dedupeAndSortNewest(combined).filter(a => {
      const title = String(a.title || '');
      const full = title + ' ' + String(a.desc || '');
      if (STARTUP_NOISE_RX.test(title)) return false;
      if (INTL_EXCLUDE_RX.test(full) && !/\b(india|indian|bengaluru|mumbai|delhi|gurugram|hyderabad)\b/i.test(full)) return false;
      const hasIndiaSignal = INDIA_STARTUP_RX.test(full);
      if (!hasIndiaSignal) return false;
      const isStartupStream = ['gnews-startups-seed', 'gnews-startups-unicorn', 'gnews-startups-vc', 'gnews-startups-general'].includes(a.sourceId);
      return isStartupStream || STARTUP_CORE_RX.test(full);
    });
  }, [startupData, articles]);

  const startupBuckets = useMemo(() => {
    const res = { ALL: indiaStartups, seed: [], unicorn: [], vc: [] };
    for (const a of indiaStartups) {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (a.sourceId === 'gnews-startups-seed' || SEED_RX.test(full)) res.seed.push(a);
      if (a.sourceId === 'gnews-startups-unicorn' || UNICORN_MA_RX.test(full)) res.unicorn.push(a);
      if (a.sourceId === 'gnews-startups-vc' || VC_FUNDS_RX.test(full)) res.vc.push(a);
    }
    return res;
  }, [indiaStartups]);

  const activeStartupFeed = startupBuckets[startupTab] || [];
  const startupTrending = useMemo(() => extractTrending(activeStartupFeed, 4), [activeStartupFeed]);
  const startupFeedClean = useMemo(() => activeStartupFeed.filter(a => !isTrendingArticle(a, startupTrending.keys)), [activeStartupFeed, startupTrending]);

const outCol = o => o === 'BULLISH' ? 'var(--green)' : o === 'BEARISH' ? 'var(--red)' : 'var(--yellow)';
const E = React.createElement;
const sectorTrendLabel = ticker
? ('Trending for $' + ticker)
: selectedSector === 'ALL'
? 'Trending in Sectors & Corporates'
: ('Trending in ' + (SECTOR_DEFS.find(s => s.id === selectedSector)?.label || 'Sector'));
const startupTrendLabel = startupTab === 'ALL'
? 'Trending in India Startups & Funding'
: ('Trending in India ' + (STARTUP_TABS.find(t => t.id === startupTab)?.label || 'Startups'));
return E(Layout, { title: branch === 'startups' ? 'Micro \u00b7 India Startups & Funding' : 'Micro Economy \u00b7 Sector & Corporate Pulse', desc: 'Live Indian sector sentiment, buzzing NSE stocks, corporate news, and India-dedicated startup & VC funding tracker' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 10, marginBottom: 22 } },
MICRO_BRANCHES.map(b => {
const active = branch === b.id;
const count = b.id === 'sectors' ? displayedArticles.length : indiaStartups.length;
return E('button', {
key: b.id,
onClick: () => selectBranch(b.id),
style: {
textAlign: 'left',
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? b.accent : 'var(--border)'),
borderTop: '3px solid ' + (active ? b.accent : 'var(--border2)'),
borderRadius: 8,
padding: '12px 15px',
transition: 'all 0.15s',
}
},
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, letterSpacing: '0.08em', color: active ? b.accent : 'var(--muted)', marginBottom: 4 } }, b.badge),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, b.label),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: active ? b.accent : 'var(--muted)', fontFamily: 'var(--font-mono)' } }, count)
)
);
})
),
branch === 'sectors'
? E(React.Fragment, null,
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--cyan)' } }),
'Sector & Corporate Pulse',
E('span', { className: 'slbl-count' }, sectorStats.length + ' sectors')
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(255px, 1fr))', gap: 10, marginBottom: 22 } },
sectorStats.map(s => {
const active = selectedSector === s.id && !ticker;
const col = outCol(s.outlook);
const netStr = s.net > 0 ? ('+' + s.net) : String(s.net);
return E('div', {
key: s.id,
onClick: () => { setTicker(null); setSelectedSector(prev => prev === s.id ? 'ALL' : s.id); },
style: {
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid ' + col,
borderRadius: 8,
padding: '13px 14px',
cursor: 'pointer',
transition: 'all 0.15s',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 8 } },
E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, s.icon + ' ' + s.label),
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 800, color: col, border: '1px solid ' + col, padding: '2px 7px', borderRadius: 4 } }, s.outlook)
),
E('div', { style: { height: 5, background: 'var(--bg)', borderRadius: 3, overflow: 'hidden', display: 'flex', marginBottom: 8 } },
E('div', { style: { width: s.bullPct + '%', background: 'var(--green)' } }),
E('div', { style: { flex: 1, background: s.count > 0 ? 'var(--red)' : 'var(--border2)' } })
),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--fs-label)', color: 'var(--muted)' } },
E('span', null, s.count + ' stories' + MID_DOT + 'Net ' + netStr),
E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700 } },
E('span', { style: { color: 'var(--green)' } }, '\u25b2' + s.bull),
' ',
E('span', { style: { color: 'var(--red)' } }, '\u25bc' + s.bear)
)
)
);
})
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
ticker ? ('Filtered Stock: $' + ticker) : selectedSector === 'ALL' ? 'All Corporate & Sector Stories' : ('Sector Feed: ' + (SECTOR_DEFS.find(s => s.id === selectedSector)?.label || '')),
(selectedSector !== 'ALL' || ticker) ? E('button', { onClick: () => { setSelectedSector('ALL'); setTicker(null); }, className: 'tb-btn', style: { marginLeft: 8 } }, '\u00d7 Show All') : null,
E('span', { className: 'slbl-count' }, displayedArticles.length + ' stories')
),
!isLoading ? E(TrendingBoard, { items: sectorTrending.items, label: sectorTrendLabel, accent: 'var(--cyan)' }) : null,
isLoading
? Array.from({ length: 4 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 80, marginBottom: 10 } }))
: sectorFeedClean.length > 0
? sectorFeedClean.map(a => E(ArticleCard, { key: a.id || a.link, article: a, onTickerClick: t => setTicker(prev => prev === t ? null : t) }))
: E('div', { style: { padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No live stories for this filter in current window.')
)
: E(React.Fragment, null,
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }),
'\ud83c\uddee\ud83c\uddf3 India Startups, Seed, Unicorns & VC Funding',
E('span', { className: 'slbl-count' }, activeStartupFeed.length + ' stories')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
STARTUP_TABS.map(t => E('button', {
key: t.id,
onClick: () => setStartupTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (startupTab === t.id ? 'on' : ''),
}, t.label + ' (' + (startupBuckets[t.id]?.length || 0) + ')'))
),
!(sLoading && isLoading) ? E(TrendingBoard, { items: startupTrending.items, label: startupTrendLabel, accent: 'var(--green)' }) : null,
(sLoading && isLoading)
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: startupFeedClean.length > 0
? startupFeedClean.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching Indian startup or VC stories in this filter window.')
)
),
E('div', { className: 'shell-aside' },
branch === 'sectors'
? E(React.Fragment, null,
trendingTickers.length > 0 ? E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83c\udff7\ufe0f Buzzing Stocks (Click to Filter)'),
E('div', { className: 'w-body', style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
trendingTickers.map(([tk, cnt]) => {
const active = ticker === tk;
return E('button', { key: tk, onClick: () => { setSelectedSector('ALL'); setTicker(prev => prev === tk ? null : tk); }, style: { fontSize: 'var(--fs-label)', fontFamily: 'var(--font-mono)', fontWeight: 700, padding: '4px 8px', borderRadius: 4, border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border2)'), background: active ? 'var(--blue)' : 'var(--raised)', color: active ? 'var(--accent-fg)' : 'var(--bright)' } }, '$' + tk + ' (' + cnt + ')');
})
)
) : null,
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\udcca Live Sector Scorecard'),
E('div', { className: 'w-body', style: { padding: 0 } },
sectorStats.map(s => E('div', { key: s.id, className: 'aside-row ' + (selectedSector === s.id && !ticker ? 'active' : ''), onClick: () => { setTicker(null); setSelectedSector(prev => prev === s.id ? 'ALL' : s.id); }, style: { padding: '8px 12px', margin: 0 } }, E('span', null, s.icon + ' ' + s.label), E('span', { style: { color: outCol(s.outlook), fontWeight: 700 } }, s.outlook + ' (' + s.count + ')')))
)
)
)
: E(React.Fragment, null,
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\ude80 India Startup & VC Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
STARTUP_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
)
)
)
)
);
}