import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import portalsData from '../data/portals.json';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const STARTUP_TABS = [
  { id: 'ALL',     label: 'All Startups' },
  { id: 'seed',    label: 'Seed & Early' },
  { id: 'unicorn', label: 'Unicorns & M&A' },
  { id: 'vc',      label: 'VC Funds' },
];

const STARTUP_HUBS = [
  { id: 'blr',    label: 'Bengaluru',        rx: /\b(bengaluru|bangalore)\b/i },
  { id: 'ncr',    label: 'Delhi NCR',        rx: /\b(delhi|ncr|gurugram|gurgaon|noida)\b/i },
  { id: 'mum',    label: 'Mumbai',           rx: /\bmumbai\b/i },
  { id: 'hyd',    label: 'Hyderabad / Pune', rx: /\b(hyderabad|pune)\b/i },
  { id: 'peakxv', label: 'Peak XV / Accel',  rx: /\b(peak xv|accel)\b/i },
  { id: 'blume',  label: 'Blume / Elevation',rx: /\b(blume ventures|blume|elevation capital|lightspeed|nexus venture)\b/i },
    { id: 'dpiit',  label: 'DPIIT / SIDBI',    rx: /\b(dpiit|sidbi|startup india)\b/i },
];

const DPIIT_AS_OF = 'FY 2025-26';
const DPIIT_HUB_STATS = [
  { id: 'ncr', hubId: 'ncr', label: 'Delhi NCR (DL / HR / UP)',    startups: '31,000+', unicorns: '34', pct: 100 },
  { id: 'mum', hubId: 'mum', label: 'Maharashtra (Mumbai / Pune)', startups: '28,500+', unicorns: '28', pct: 92 },
  { id: 'blr', hubId: 'blr', label: 'Karnataka (Bengaluru)',       startups: '17,200+', unicorns: '46', pct: 56 },
  { id: 'guj', hubId: null,  label: 'Gujarat (Ahmedabad)',         startups: '13,400+', unicorns: '2',  pct: 43 },
  { id: 'chn', hubId: null,  label: 'Tamil Nadu (Chennai)',        startups: '10,600+', unicorns: '5',  pct: 34 },
  { id: 'hyd', hubId: 'hyd', label: 'Telangana (Hyderabad)',       startups: '8,400+',  unicorns: '4',  pct: 27 },
];

const INDIA_STARTUP_RX = /\b(india|indian|bengaluru|bangalore|mumbai|delhi|ncr|gurugram|gurgaon|noida|hyderabad|pune|chennai|kolkata|ahmedabad|jaipur|dpiit|startup india|sidbi|inc42|entrackr|yourstory|peak xv|blume|elevation|kalaari|chiratae|3one4|nexus venture|accel india|matrix partners india|zepto|razorpay|cred|phonepe|meesho|flipkart|ola|swiggy|zomato|groww|zerodha|postman|browserstack|lenskart|nykaa|boat|physicswallah|ather|sarvam|krutrim|rupee|\u20b9|crore)\b/i;
const STARTUP_CORE_RX = /\b(startup|startups|seed round|pre-seed|angel round|series a|series b|series c|series d|funding round|raises|raised|venture capital|\bvc\b|unicorn|unicorns|acquires|acquired|acquisition|merger|peak xv|accel|blume ventures|lightspeed|elevation capital|nexus venture|inc42|entrackr|yourstory|dpiit|sidbi)\b/i;
const INTL_EXCLUDE_RX = /\b(silicon valley|san francisco|bay area|new york startup|london startup|european startup|y combinator demo day|us startup|israel startup|china startup)\b/i;
const STARTUP_NOISE_RX = /\b(cricket|ipl|bollywood|horoscope|astrology|dividend|stock split|bonus share|target price|sensex|nifty 50)\b/i;

const SEED_RX = /\b(seed|pre-seed|angel|early-stage|early stage|bootstrapped|incubator|accelerator)\b/i;
const UNICORN_MA_RX = /\b(unicorn|unicorns|decacorn|soonicorn|acquires|acquired|acquisition|buyout|merger|merge|stake sale|valuation)\b/i;
const VC_FUNDS_RX = /\b(venture capital|\bvc\b|vc fund|fundraise|closes fund|new fund|peak xv|accel|blume|lightspeed|elevation|nexus|matrix|kalaari|chiratae|3one4|sidbi|fund of funds|limited partners|\blps?\b|angel network)\b/i;

const STARTUP_PORTALS = portalsData.startupPortals;

function dedupeAndSortNewest(list) {
  const sorted = [...list].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
  const out = new Array();
  const seen = new Set();
  for (const a of sorted) {
    const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
    if (!k || seen.has(k)) continue;
    seen.add(k);
    out.push(a);
  }
  return out;
}

export default function StartupsPage() {
  const [startupTab, setStartupTab] = useState('ALL');
  const [hubFilter, setHubFilter] = useState(null);

  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const { data: startupData, isLoading: sLoading } = useSWR('/api/feed?stream=startups', fetcher, { revalidateOnFocus: false });

  const indiaStartups = useMemo(() => {
    const combined = [
      ...(Array.isArray(startupData?.articles) ? startupData.articles : new Array()),
      ...(Array.isArray(data?.articles) ? data.articles : new Array()),
    ];
    return dedupeAndSortNewest(combined).filter(a => {
      const title = String(a.title || '');
      const full = title + ' ' + String(a.desc || '');
      if (STARTUP_NOISE_RX.test(title)) return false;
      if (INTL_EXCLUDE_RX.test(full) && !/\b(india|indian|bengaluru|mumbai|delhi|gurugram|hyderabad)\b/i.test(full)) return false;
      if (!INDIA_STARTUP_RX.test(full)) return false;
      const isStartupStream = ['inc42-rss', 'entrackr-rss', 'yourstory-rss', 'et-startups', 'gnews-startups-seed', 'gnews-startups-general'].includes(a.sourceId);
      return isStartupStream || STARTUP_CORE_RX.test(full);
    });
  }, [startupData, data]);

  const startupBuckets = useMemo(() => {
    const res = { ALL: indiaStartups, seed: new Array(), unicorn: new Array(), vc: new Array() };
    for (const a of indiaStartups) {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (a.sourceId === 'gnews-startups-seed' || SEED_RX.test(full)) res.seed.push(a);
      if (UNICORN_MA_RX.test(full)) res.unicorn.push(a);
      if (VC_FUNDS_RX.test(full)) res.vc.push(a);
    }
    return res;
  }, [indiaStartups]);

  const rankedHubs = useMemo(() => {
    return STARTUP_HUBS.map(h => ({
      ...h,
      count: indiaStartups.filter(a => h.rx.test((a.title || '') + ' ' + (a.desc || ''))).length,
    }))
      .filter(h => h.count > 0)
      .sort((a, b) => b.count - a.count);
  }, [indiaStartups]);

  const activeFeed = useMemo(() => {
    if (hubFilter) {
      const hObj = STARTUP_HUBS.find(h => h.id === hubFilter);
      if (hObj) {
        return indiaStartups.filter(a => hObj.rx.test((a.title || '') + ' ' + (a.desc || '')));
      }
    }
    return startupBuckets[startupTab] || new Array();
  }, [indiaStartups, startupBuckets, startupTab, hubFilter]);

  const trending = useMemo(() => extractTrending(activeFeed, 4), [activeFeed]);
  const feedClean = useMemo(() => activeFeed.filter(a => !isTrendingArticle(a, trending.keys)), [activeFeed, trending]);
  const maxHubCount = rankedHubs.at(0)?.count || 1;
  const activeHubObj = hubFilter ? STARTUP_HUBS.find(h => h.id === hubFilter) : null;

  const E = React.createElement;
  const trendLabel = activeHubObj
    ? ('Top Deals & News: ' + activeHubObj.label)
    : startupTab === 'ALL'
      ? 'Trending in India Startups & Funding'
      : ('Trending in India ' + (STARTUP_TABS.find(t => t.id === startupTab)?.label || 'Startups'));

  return E(Layout, { title: 'Startups' + MID_DOT + 'India Venture Capital & Funding', desc: 'Dedicated Indian startup funding rounds, Seed & Series A-D deals, Unicorns, M&A, and VC funds tracker' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
          E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderTop: '3px solid var(--green)', borderRadius: 8, padding: '10px 12px' } },
            E('div', { style: { fontSize: '0.63rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'DPIIT ECOSYSTEM'),
            E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.98rem', fontWeight: 800, color: 'var(--bright)' } }, '1.50L+ Startups'),
            E('div', { style: { fontSize: '0.66rem', color: 'var(--muted)', marginTop: 3 } }, '3rd Largest Global Hub')
          ),
          E('button', {
            type: 'button',
            onClick: () => { setHubFilter(null); setStartupTab(prev => prev === 'unicorn' ? 'ALL' : 'unicorn'); },
            style: {
              textAlign: 'left',
              background: !hubFilter && startupTab === 'unicorn' ? 'var(--raised)' : 'var(--surface)',
              border: '1px solid ' + (!hubFilter && startupTab === 'unicorn' ? 'var(--blue)' : 'var(--border)'),
              borderTop: '3px solid var(--cyan)',
              borderRadius: 8,
              padding: '10px 12px',
            }
          },
            E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
              E('span', { style: { fontSize: '0.63rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)' } }, 'INDIA UNICORNS'),
              E('span', { style: { fontSize: '0.60rem', fontWeight: 800, color: 'var(--blue)' } }, 'M&A \u2192')
            ),
            E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.98rem', fontWeight: 800, color: 'var(--bright)' } }, '118+ Unicorns'),
            E('div', { style: { fontSize: '0.66rem', color: 'var(--muted)', marginTop: 3 } }, '$350B+ Combined Value')
          ),
          E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderTop: '3px solid #f59e0b', borderRadius: 8, padding: '10px 12px' } },
            E('div', { style: { fontSize: '0.63rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'LIVE DEAL FLOW'),
            E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.98rem', fontWeight: 800, color: 'var(--bright)' } }, indiaStartups.length + ' Active Stories'),
            E('div', { style: { fontSize: '0.66rem', color: 'var(--muted)', marginTop: 3 } }, startupBuckets.seed.length + ' Seed \u00b7 ' + startupBuckets.unicorn.length + ' M&A/Unicorn')
          )
        ),
        E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
          E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }),
          activeHubObj ? ('Hub / VC Focus: ' + activeHubObj.label) : E('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 7 } }, E('span', { style: { fontSize: '0.60rem', fontWeight: 800, fontFamily: 'var(--font-mono)', background: 'rgba(245,158,11,0.16)', color: 'var(--blue)', border: '1px solid rgba(245,158,11,0.45)', padding: '1px 6px', borderRadius: 4 } }, 'INDIA'), 'Startups, Seed, Unicorns & VC Funding'),
          activeHubObj ? E('button', { type: 'button', onClick: () => setHubFilter(null), className: 'tb-btn', style: { marginLeft: 8, background: 'var(--blue)', color: 'var(--accent-fg)', borderColor: 'var(--blue)', fontWeight: 800 } }, '\u00d7 Clear Hub') : null,
          E('span', { className: 'slbl-count' }, activeFeed.length + ' stories')
        ),
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
          STARTUP_TABS.map(t => E('button', {
            key: t.id,
            onClick: () => { setHubFilter(null); setStartupTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id); },
className: 'fchip ' + (!hubFilter && startupTab === t.id ? 'on' : ''),
}, t.label + ' (' + (startupBuckets[t.id]?.length || 0) + ')'))
),
!(sLoading && isLoading) && trending.items.length > 0 ? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--green)' }) : null,
(sLoading && isLoading)
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: feedClean.length > 0
? feedClean.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching Indian startup or VC stories in this filter window.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--green)' } },
E('div', { className: 'w-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
E('span', null, '\ud83d\udcca DPIIT Startup Hub Rankings'),
hubFilter
? E('button', { type: 'button', onClick: () => setHubFilter(null), style: { fontSize: '0.66rem', color: 'var(--blue)', fontWeight: 800 } }, 'Clear')
: E('span', { style: { fontSize: '0.60rem', fontFamily: 'var(--font-mono)', color: 'var(--blue)', fontWeight: 800 } }, 'AS OF ' + DPIIT_AS_OF)
),
E('div', { className: 'w-body', style: { padding: 0 } },
DPIIT_HUB_STATS.map((st, idx) => {
const isAct = st.hubId && hubFilter === st.hubId;
return E('button', {
key: st.id,
type: 'button',
className: 'aside-row ' + (isAct ? 'active' : ''),
onClick: () => {
if (st.hubId) setHubFilter(prev => prev === st.hubId ? null : st.hubId);
},
style: {
width: '100%',
display: 'block',
textAlign: 'left',
padding: '9px 12px',
margin: 0,
cursor: st.hubId ? 'pointer' : 'default',
borderLeft: isAct ? '3px solid var(--green)' : '3px solid transparent',
},
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
E('span', { style: { fontSize: '0.75rem', fontWeight: 700, color: isAct ? 'var(--green)' : 'var(--bright)' } }, '#' + (idx + 1) + ' ' + st.label),
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.68rem', fontWeight: 800, color: 'var(--blue)' } }, st.startups)
),
E('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 8 } },
E('div', { style: { flex: 1, height: 4, background: 'var(--bg)', borderRadius: 2, overflow: 'hidden' } },
E('div', { style: { width: st.pct + '%', height: '100%', background: 'var(--green)' } })
),
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.62rem', color: 'var(--muted)', flexShrink: 0 } }, st.unicorns + ' Unicorns')
)
);
}),
E('div', { style: { padding: '8px 12px', fontSize: '0.63rem', color: 'var(--muted)', borderTop: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 } }, E('span', null, 'DPIIT Cumulative (' + DPIIT_AS_OF + ')'), E('a', { href: 'https://startupindia.gov.in', target: '_blank', rel: 'noreferrer noopener', style: { color: 'var(--blue)', fontWeight: 800 } }, 'Verify Live \u2197'))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\ude80 India Startup & VC Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
STARTUP_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
)
)
)
);
}