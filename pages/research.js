import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');
const MID_DOT = ' \u00b7 ';

const PRIMARY_TABS = [
  { id: 'editorials', label: 'Editorials & Commentary', badge: 'GLOBAL & INDIA PRESS', accent: 'var(--blue)' },
  { id: 'world',      label: 'Critical World Reports',  badge: 'IMF' + MID_DOT + 'WORLD BANK' + MID_DOT + 'OECD', accent: 'var(--cyan)' },
  { id: 'household',  label: 'Household & Citizen Impact', badge: 'COST OF LIVING & JOBS', accent: 'var(--yellow)' },
];

const EDITORIAL_SUB_TABS = [
  { id: 'ALL',    label: 'All Commentary' },
  { id: 'global', label: 'Global Press & Magazines' },
  { id: 'india',  label: 'Indian Business Houses' },
  { id: 'macro',  label: 'Markets & Macro Views' },
];

const EDITORIAL_OUTLETS_RX = /\b(financial times|\bft\b|the economist|economist|bloomberg opinion|bloomberg|wall street journal|\bwsj\b|project syndicate|breakingviews|reuters breakingviews|new york times|nyt|guardian|foreign affairs|harvard business review|\bhbr\b|barron's|forbes|fortune|mint|livemint|business standard|economic times|financial express|hindu businessline|businessline|indian express|the hindu|caravan|scroll)\b/i;
const EDITORIAL_SIGNAL_RX = /\b(opinion|editorial|column|columns|commentary|perspective|perspectives|essay|analysis|view|views|op-ed|oped|breakingviews|long story|explained|letter from|lex|schumpeter|buttonwood|free exchange|charlemagne|banyan)\b/i;
const EDITORIAL_NOISE_RX = /\b(stocks to buy|shares to buy|target price|dividend|stock split|bonus share|ipo allotment|gmp|cricket|ipl|bollywood|horoscope|astrology|quiz|weather|box office)\b/i;

const GLOBAL_PRESS_RX = /\b(financial times|\bft\b|the economist|economist|bloomberg|wall street journal|\bwsj\b|project syndicate|breakingviews|new york times|nyt|guardian|foreign affairs|harvard business review|\bhbr\b|barron's|forbes|fortune)\b/i;
const INDIA_PRESS_RX = /\b(mint|livemint|business standard|economic times|financial express|businessline|indian express|the hindu|india|indian|rbi|sebi|rupee|nifty|sensex|modi|sitharaman)\b/i;
const MACRO_VIEW_RX = /\b(economy|economic|inflation|interest rate|central bank|fed|rbi|ecb|tariff|tariffs|trade war|fiscal|gdp|debt|recession|markets|oil|geopolitics|ai|productivity)\b/i;

const WORLD_REPORT_RX = /\b(imf|world bank|oecd|world economic forum|\bwef\b|united nations|\bun\b|wto|bis|adb|asian development bank|global economic|world economic outlook|financial stability report|global risk|climate report|energy outlook|\biea\b|\bopec\b|rating agency|moody's|fitch|s&p global)\b/i;
const HOUSEHOLD_RX = /\b(household|households|cost of living|consumer|consumers|middle class|retail inflation|food inflation|grocery|fuel price|petrol|diesel|lpg|electricity tariff|emi|home loan|interest rate|savings|fixed deposit|\bfd\b|pf|epfo|pension|healthcare|medical inflation|education cost|rent|housing|unemployment|jobs|wage|salary|income tax|gst|taxpayer)\b/i;

const EDITORIAL_DESKS = [
  { name: 'Financial Times Opinion',   href: 'https://ft.com' },
  { name: 'The Economist Leaders',     href: 'https://economist.com' },
  { name: 'Bloomberg Opinion',         href: 'https://bloomberg.com' },
  { name: 'Project Syndicate',         href: 'https://project-syndicate.org' },
  { name: 'Mint Opinion & Long Story', href: 'https://livemint.com' },
  { name: 'Business Standard Opinion', href: 'https://business-standard.com' },
  { name: 'Indian Express Opinion',    href: 'https://indianexpress.com' },
  { name: 'The Hindu Editorial',       href: 'https://thehindu.com' },
];

const RESEARCH_PORTALS = [
  { name: 'IMF World Economic Outlook', href: 'https://imf.org' },
  { name: 'World Bank Global Reports',  href: 'https://worldbank.org' },
  { name: 'RBI Bulletin & Reports',     href: 'https://rbi.org.in' },
  { name: 'BIS Economic Research',      href: 'https://bis.org' },
  { name: 'OECD Economic Outlook',      href: 'https://oecd.org' },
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
export default function ResearchPage() {
  const router = useRouter();
  const [branch, setBranch] = useState('editorials');
  const [edTab, setEdTab] = useState('ALL');
  const [hhScope, setHhScope] = useState('ALL');

  useEffect(() => {
    const q = String(router.query?.view || '').toLowerCase();
    if (['editorials', 'world', 'household'].includes(q)) {
      setBranch(q);
    }
  }, [router.query]);

  const selectBranch = id => {
    setBranch(id);
    router.replace({ pathname: router.pathname, query: { view: id } }, undefined, { shallow: true });
  };

  const { data: edData, isLoading: edLoading } = useSWR('/api/feed?stream=editorials', fetcher, { revalidateOnFocus: false });
  const { data: resData, isLoading: resLoading } = useSWR('/api/feed?stream=research', fetcher, { revalidateOnFocus: false });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const allArticles = useMemo(() => {
    return dedupeAndSortNewest([
      ...(Array.isArray(edData?.articles) ? edData.articles : []),
      ...(Array.isArray(resData?.articles) ? resData.articles : []),
      ...(Array.isArray(mainData?.articles) ? mainData.articles : []),
    ]);
  }, [edData, resData, mainData]);

  const editorialsList = useMemo(() => {
    return allArticles.filter(a => {
      const title = String(a.title || '');
      const full = title + ' ' + String(a.desc || '') + ' ' + String(a.source || '');
      if (EDITORIAL_NOISE_RX.test(title)) return false;
      const isEdStream = ['gnews-ed-global', 'gnews-ed-india', 'gnews-ed-columns'].includes(a.sourceId);
      if (isEdStream) return true;
      return EDITORIAL_SIGNAL_RX.test(title) || (EDITORIAL_OUTLETS_RX.test(full) && EDITORIAL_SIGNAL_RX.test(full));
    });
  }, [allArticles]);

  const editorialBuckets = useMemo(() => {
    const res = { ALL: editorialsList, global: [], india: [], macro: [] };
    for (const a of editorialsList) {
      const full = (a.title || '') + ' ' + (a.desc || '') + ' ' + (a.source || '');
      if (a.sourceId === 'gnews-ed-global' || GLOBAL_PRESS_RX.test(full)) res.global.push(a);
      if (a.sourceId === 'gnews-ed-india' || INDIA_PRESS_RX.test(full)) res.india.push(a);
      if (a.sourceId === 'gnews-ed-columns' || MACRO_VIEW_RX.test(full)) res.macro.push(a);
    }
    return res;
  }, [editorialsList]);

  const worldReports = useMemo(() => {
    return allArticles.filter(a => {
      if (EDITORIAL_NOISE_RX.test(a.title || '')) return false;
      const full = (a.title || '') + ' ' + (a.desc || '');
      return a.sourceId === 'gnews-global-reports' || WORLD_REPORT_RX.test(full);
    });
  }, [allArticles]);

  const householdReports = useMemo(() => {
    return allArticles.filter(a => {
      if (EDITORIAL_NOISE_RX.test(a.title || '')) return false;
      const full = (a.title || '') + ' ' + (a.desc || '');
      return HOUSEHOLD_RX.test(full);
    });
  }, [allArticles]);

  const visibleHousehold = useMemo(() => {
    if (hhScope === 'ALL') return householdReports;
    const isIndia = a => /\b(india|indian|rbi|rupee|inr|mumbai|delhi|sebi|epfo|gst|modi|sitharaman|middle class|crore|lakh)\b/i.test((a.title || '') + ' ' + (a.desc || ''));
    return hhScope === 'INDIA' ? householdReports.filter(isIndia) : householdReports.filter(a => !isIndia(a));
  }, [householdReports, hhScope]);

  const branchMeta = PRIMARY_TABS.find(b => b.id === branch) || PRIMARY_TABS.at(0);
const E = React.createElement;
const getBranchCount = id => {
if (id === 'editorials') return editorialsList.length;
if (id === 'world') return worldReports.length;
return householdReports.length;
};
let activeFeed = [];
let isBranchLoading = false;
if (branch === 'editorials') {
activeFeed = editorialBuckets[edTab] || [];
isBranchLoading = edLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'world') {
activeFeed = worldReports;
isBranchLoading = resLoading && mainLoading && activeFeed.length === 0;
} else {
activeFeed = visibleHousehold;
isBranchLoading = mainLoading && activeFeed.length === 0;
}
return E(Layout, { title: 'Reports & Editorials' + MID_DOT + branchMeta.label, desc: 'Curated editorials and commentary from Financial Times, The Economist, Bloomberg, Mint, Business Standard, plus IMF & World Bank reports' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(185px, 1fr))', gap: 10, marginBottom: 22 } },
PRIMARY_TABS.map(b => {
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
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 } },
E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, b.label),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: active ? b.accent : 'var(--muted)', fontFamily: 'var(--font-mono)' } }, count)
)
);
})
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: branchMeta.accent } }),
branchMeta.label + ' (Sorted Newest First)',
E('span', { className: 'slbl-count' }, activeFeed.length + ' items')
),
branch === 'editorials'
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
EDITORIAL_SUB_TABS.map(t => E('button', {
key: t.id,
onClick: () => setEdTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (edTab === t.id ? 'on' : ''),
}, t.label + ' (' + (editorialBuckets[t.id]?.length || 0) + ')'))
)
: null,
branch === 'household'
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
[['ALL', 'All Household'], ['INDIA', 'India Focus'], ['WORLD', 'Global Focus']].map(([id, lbl]) => E('button', {
key: id,
onClick: () => setHhScope(prev => prev === id && id !== 'ALL' ? 'ALL' : id),
className: 'fchip ' + (hhScope === id ? 'on' : ''),
}, lbl))
)
: null,
isBranchLoading
? Array.from({ length: 5 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: activeFeed.length > 0
? activeFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching items in this filter window.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\u270d\ufe0f Global & Indian Editorial Desks'),
E('div', { className: 'w-body', style: { padding: 0 } },
EDITORIAL_DESKS.map((d, i) => E('a', { key: i, href: d.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, d.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83c\udf0d Institutional Research Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
RESEARCH_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
)
)
)
);
}