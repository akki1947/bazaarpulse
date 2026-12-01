import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => {
  if (!r.ok) throw new Error('Feed request failed');
  return r.json();
});
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w', 'w', 'w', '.'].join('');

const MID_DOT = ' \u00b7 ';
const ICON_CHART = '\ud83d\udcca ';
const ICON_LINK = '\ud83d\udd17 ';

const PRIMARY_BRANCHES = [
  { id: 'ipo',      label: 'IPO',          badge: 'PRIMARY MARKET',      accent: 'var(--blue)' },
  { id: 'calls',    label: 'Stock Calls',  badge: 'BROKERAGE & VETERAN', accent: 'var(--green)' },
  { id: 'dividend', label: 'Dividends',    badge: 'PAYOUTS',             accent: 'var(--cyan)' },
  { id: 'split',    label: 'Stock Split',  badge: 'SUB-DIVISION',        accent: 'var(--purple)' },
  { id: 'bonus',    label: 'Bonus Issue',  badge: 'FREE SHARES',         accent: 'var(--yellow)' },
];

const IPO_SUB_TABS = [
  { id: 'ALL',       label: 'All IPO' },
  { id: 'mainboard', label: 'Mainboard' },
  { id: 'sme',       label: 'SME' },
  { id: 'listing',   label: 'Allotment & Listing' },
];

const CALL_GROUPS = [
  { id: 'ALL',       label: 'All Calls', keys: [] },
  { id: 'buy',       label: 'Buy',       keys: ['buy', 'stocks to buy', 'shares to buy', 'buy rating', 'accumulate', 'outperform', 'overweight', 'add', 'upside', 'bullish', 'top picks'] },
  { id: 'sell',      label: 'Sell',      keys: ['sell', 'stocks to sell', 'shares to sell', 'sell rating', 'reduce', 'underperform', 'underweight', 'avoid', 'downside', 'bearish', 'book profit', 'exit'] },
  { id: 'investing', label: 'Investing', keys: ['investing', 'portfolio', 'fund managers', 'large-cap', 'mid-cap', 'small-cap', 'dividend', 'value', 'wealth', 'vijay kedia', 'rajeev thakkar', 's. naren', 'nilesh shah', 'ridham desai'] },
  { id: 'trading',   label: 'Trading',   keys: ['intraday', 'day trading', 'swing trade', 'swing trading', 'f&o', 'futures', 'options', 'call option', 'put option', 'open interest', 'stop loss', 'stop-loss', 'breakout', 'technical pick', 'technical picks', 'chart check', 'support and resistance', 'ganesh dongre', 'chandan taparia', 'sumeet bagadia', 'kkunal'] },
];

const DIV_SUB_TABS = [
  { id: 'ALL',     label: 'All Dividends' },
  { id: 'interim', label: 'Interim' },
  { id: 'final',   label: 'Final & Special' },
  { id: 'exdate',  label: 'Record / Ex-Date' },
];

const POLICY_NOISE_RX = /\bsebi\b.*\bexchange\b|\bsebi chief\b|\bpre ipo\b|\bpre-ipo\b|\bcrackdown\b|\bregulat|\bwarning\b|\brisks concentrated\b|\bhow to\b|\bwhy\b|\bwhat is\b/i;

const CALL_RX = /stocks to buy|shares to buy|top.stocks|stock list|top picks|target price|stop loss|stop-loss|buy rating|sell rating|upside|downside|brokerage|jpmorgan|goldman sachs|morgan stanley|motilal oswal|jm financial|elara capital|hsbc|jefferies|nomura|clsa|ubs|emkay|icici securities|kotak|axis securities|anand rathi|choice broking|ganesh dongre|chandan taparia|sumeet bagadia|vijay kedia|rajeev thakkar|s\. naren|nilesh shah|ridham desai/i;

const MARKET_PORTALS = [
  { name: 'NSE Current & Upcoming Issues', href: PROTO + W3 + 'nseindia.com' },
  { name: 'BSE Corporate Actions',         href: PROTO + W3 + '://bseindia.com' },
  { name: 'BSE Public Issues (IPO)',       href: PROTO + W3 + '://bseindia.com' },
  { name: 'SEBI Draft Offer (DRHP)',       href: PROTO + W3 + 'sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=10' },
  { name: 'KFinTech Allotment Status',     href: PROTO + '://kfintech.com' },
  { name: 'MUFG Intime Allotment Status',  href: PROTO + '://mufg.com' },
  { name: 'Bigshare Allotment Status',     href: PROTO + W3 + '://bigshareonline.com' },
];

function classifyIpoArticle(a) {
  const title = String(a.title || '');
  const full = title + ' ' + String(a.desc || '');
  const isAllotmentOrListing =
    /\b(ipo allotment|allotment status|check allotment|basis of allotment|share allotment|demat credit|refund initiation|ipo listing|listing date|listing day|listing price|listing gain|listing gains|listing pop|lists at|listed at|debuts at|debuted at|bumper debut|muted debut|flat debut|strong debut|weak debut|shares list|make debut|makes debut|to debut|stock market debut)\b/i.test(title) ||
    (a.sourceId === 'gnews-ipo-listed' && /\b(allotment|listing|lists|listed|debut|debuts|debuted)\b/i.test(title));

  if (isAllotmentOrListing) {
    return 'listing';
  }
  if (a.sourceId === 'gnews-ipo-sme' || /\b(sme ipo|sme|nse emerge|bse sme|sme issue)\b/i.test(full)) {
    return 'sme';
  }
  return 'mainboard';
}

function classifyCorpAction(a) {
  const title = String(a.title || '').toLowerCase();
  const full = title + ' ' + String(a.desc || '').toLowerCase();
  if (!/\b(dividend|stock split|share split|sub-division|subdivision|bonus share|bonus issue|bonus equity|ex-dividend|ex-bonus|ex-split)\b/i.test(full)) {
    return null;
  }
  if (/\b(bonus share|bonus shares|bonus issue|bonus equity|ex-bonus)\b/i.test(title) || /\b(bonus share|bonus shares|bonus issue|ex-bonus)\b/i.test(full)) {
    return 'bonus';
  }
  if (/\b(stock split|share split|sub-division|subdivision|ex-split)\b/i.test(title) || /\b(stock split|share split|sub-division|subdivision|ex-split)\b/i.test(full)) {
    return 'split';
  }
  return 'dividend';
}

function classifyCallGroups(a) {
  const title = String(a.title || '');
  const lowerTitle = title.toLowerCase();
  const lowerFull = (title + ' ' + String(a.desc || '')).toLowerCase();
  const matched = [];
  if (/\b(sell|stocks to sell|shares to sell|sell rating|reduce|underperform|underweight|avoid|downside|book profit|exit)\b/i.test(title)) {
    matched.push('sell');
  }
  if (/\b(buy|stocks to buy|shares to buy|buy rating|accumulate|outperform|overweight|upside|top picks)\b/i.test(title)) {
    matched.push('buy');
  }
  if (CALL_GROUPS.at(3).keys.some(k => lowerFull.includes(k))) {
    matched.push('investing');
  }
  const isLongTermNoise = /\b(long-term|long term|multi-year|5 years|10 years|wealth creation|sip|mutual fund)\b/i.test(title);
  const isStrictTrading = !isLongTermNoise && (a.sourceId === 'gnews-trading-calls' || CALL_GROUPS.at(4).keys.some(k => lowerTitle.includes(k)));
  if (isStrictTrading) {
    matched.push('trading');
  }
  return matched;
}

function classifyDividendSub(a) {
  const full = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
  if (/\b(record date|ex-dividend|ex-date|turns ex)\b/i.test(full)) return 'exdate';
  if (/\binterim\b/i.test(full)) return 'interim';
  if (/\b(final|special)\b/i.test(full)) return 'final';
  return 'ALL';
}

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

  useEffect(() => {
    const q = String(router.query?.view || '').toLowerCase();
    if (['ipo', 'calls', 'dividend', 'split', 'bonus'].includes(q)) {
      setBranch(q);
    }
  }, [router.query]);

  const selectBranch = id => {
    setBranch(id);
    router.replace({ pathname: router.pathname, query: { view: id } }, undefined, { shallow: true });
  };

  const { data: ipoData, isLoading: ipoLoading } = useSWR('/api/feed?stream=ipo', fetcher, { revalidateOnFocus: false });
  const { data: corpData, isLoading: corpLoading } = useSWR('/api/feed?stream=corpactions', fetcher, { revalidateOnFocus: false });
  const { data: callsData, isLoading: callsLoading } = useSWR('/api/feed?stream=research', fetcher, { revalidateOnFocus: false });
  const { data: mainData } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const allIpoArticles = useMemo(() => {
    const combined = [
      ...(Array.isArray(ipoData?.articles) ? ipoData.articles : []),
      ...(Array.isArray(mainData?.articles) ? mainData.articles : []),
    ];
    return dedupeAndSortNewest(combined).filter(a =>
      ['et-ipo', 'livemint-ipo', 'gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme', 'gnews-ipo-gmp', 'gnews-ipo-fresh', 'gnews-ipo-listed'].includes(a.sourceId) ||
      /\bipo\b|\bipos\b|\bdrhp\b|\brhp\b|grey market|\bgmp\b|allotment|nse emerge|bse sme|public issue|price band/i.test(((a.title || '') + ' ' + (a.desc || '')).toLowerCase())
    );
  }, [ipoData, mainData]);

  const groupedIpoFeed = useMemo(() => {
    const buckets = { ALL: allIpoArticles, mainboard: [], sme: [], listing: [] };
    for (const a of allIpoArticles) {
      const b = classifyIpoArticle(a);
      buckets[b].push(a);
    }
    return buckets;
  }, [allIpoArticles]);

  const allCallArticles = useMemo(() => {
    const combined = [
      ...(Array.isArray(callsData?.articles) ? callsData.articles : []),
      ...(Array.isArray(mainData?.articles) ? mainData.articles : []),
    ];
    return dedupeAndSortNewest(combined).filter(a => {
      const full = (a.title || '') + ' ' + (a.desc || '');
      return a.sourceId === 'gnews-brokerage-calls' || a.sourceId === 'gnews-trading-calls' || CALL_RX.test(full);
    });
  }, [callsData, mainData]);

  const groupedCallsFeed = useMemo(() => {
    const buckets = { ALL: allCallArticles, buy: [], sell: [], investing: [], trading: [] };
    for (const a of allCallArticles) {
      for (const g of classifyCallGroups(a)) {
        if (buckets[g]) buckets[g].push(a);
      }
    }
    return buckets;
  }, [allCallArticles]);

  const groupedCorp = useMemo(() => {
    const combined = [
      ...(Array.isArray(corpData?.articles) ? corpData.articles : []),
      ...(Array.isArray(mainData?.articles) ? mainData.articles : []),
    ];
    const unique = dedupeAndSortNewest(combined);
    const buckets = { dividend: [], split: [], bonus: [] };
    for (const a of unique) {
      const type = classifyCorpAction(a);
      if (type && buckets[type]) buckets[type].push(a);
    }
    return buckets;
  }, [corpData, mainData]);

  const groupedDivFeed = useMemo(() => {
    const allDiv = groupedCorp.dividend || [];
    const buckets = { ALL: allDiv, interim: [], final: [], exdate: [] };
    for (const a of allDiv) {
      const sub = classifyDividendSub(a);
      if (sub !== 'ALL' && buckets[sub]) buckets[sub].push(a);
    }
    return buckets;
  }, [groupedCorp]);

const branchMeta = PRIMARY_BRANCHES.find(b => b.id === branch) || PRIMARY_BRANCHES.at(0);
const E = React.createElement;
const getBranchCount = id => {
if (id === 'ipo') return allIpoArticles.length;
if (id === 'calls') return allCallArticles.length;
return groupedCorp[id]?.length || 0;
};
let activeFeed = [];
let isBranchLoading = false;
if (branch === 'ipo') {
activeFeed = groupedIpoFeed[ipoTab] || [];
isBranchLoading = ipoLoading && activeFeed.length === 0;
} else if (branch === 'calls') {
activeFeed = groupedCallsFeed[callTab] || [];
isBranchLoading = callsLoading && activeFeed.length === 0;
} else if (branch === 'dividend') {
activeFeed = groupedDivFeed[divTab] || [];
isBranchLoading = corpLoading && activeFeed.length === 0;
} else {
activeFeed = groupedCorp[branch] || [];
isBranchLoading = corpLoading && activeFeed.length === 0;
}
return E(Layout, { title: 'Stock Market' + MID_DOT + branchMeta.label, desc: 'Indian Stock Market live feeds for IPOs, Stock Calls, Dividends, Stock Splits, and Bonus Share announcements sorted newest-first' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10, marginBottom: 22 } },
PRIMARY_BRANCHES.map(b => {
const active = branch === b.id;
const count = getBranchCount(b.id);
return E('button', {
key: b.id,
onClick: () => selectBranch(b.id),
style: {
textAlign: 'left',
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? b.accent : 'var(--border)'),
borderTop: '3px solid ' + (active ? b.accent : 'var(--border2)'),
borderRadius: 8,
padding: '12px 14px',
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
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: branchMeta.accent } }),
'Live ' + branchMeta.label + ' Feed (Sorted Newest First)',
E('span', { className: 'slbl-count' }, activeFeed.length + ' stories')
),
branch === 'ipo'
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
IPO_SUB_TABS.map(t => E('button', {
key: t.id,
onClick: () => setIpoTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (ipoTab === t.id ? 'on' : '')
}, t.label + ' (' + (groupedIpoFeed[t.id]?.length || 0) + ')'))
)
: null,
branch === 'calls'
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
CALL_GROUPS.map(g => E('button', {
key: g.id,
onClick: () => setCallTab(prev => prev === g.id && g.id !== 'ALL' ? 'ALL' : g.id),
className: 'fchip ' + (callTab === g.id ? 'on' : '')
}, g.label + ' (' + (groupedCallsFeed[g.id]?.length || 0) + ')'))
)
: null,
branch === 'dividend'
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
DIV_SUB_TABS.map(d => E('button', {
key: d.id,
onClick: () => setDivTab(prev => prev === d.id && d.id !== 'ALL' ? 'ALL' : d.id),
className: 'fchip ' + (divTab === d.id ? 'on' : '')
}, d.label + ' (' + (groupedDivFeed[d.id]?.length || 0) + ')'))
)
: null,
isBranchLoading
? Array.from({ length: 5 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: activeFeed.length > 0
? activeFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 28, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No ' + branchMeta.label.toLowerCase() + ' stories in this sub-filter window.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, ICON_CHART + 'Stock Market Sections'),
E('div', { className: 'w-body', style: { padding: 0 } },
PRIMARY_BRANCHES.map(b => E('div', {
key: b.id,
className: 'aside-row ' + (branch === b.id ? 'active' : ''),
onClick: () => selectBranch(b.id),
style: { padding: '9px 12px', margin: 0, cursor: 'pointer' }
},
E('span', null, b.label),
E('span', { style: { color: branch === b.id ? b.accent : 'var(--muted)', fontWeight: 700 } }, getBranchCount(b.id))
))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, ICON_LINK + 'Exchange & Registrar Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
MARKET_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
)
)
)
);
}