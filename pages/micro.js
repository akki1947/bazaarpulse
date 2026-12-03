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

export default function StartupsPage() {
  const [startupTab, setStartupTab] = useState('ALL');

  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const { data: startupData, isLoading: sLoading } = useSWR('/api/feed?stream=startups', fetcher, { revalidateOnFocus: false });

  const indiaStartups = useMemo(() => {
    const combined = [
      ...(Array.isArray(startupData?.articles) ? startupData.articles : []),
      ...(Array.isArray(data?.articles) ? data.articles : []),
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
    const res = { ALL: indiaStartups, seed: [], unicorn: [], vc: [] };
    for (const a of indiaStartups) {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (a.sourceId === 'gnews-startups-seed' || SEED_RX.test(full)) res.seed.push(a);
      if (UNICORN_MA_RX.test(full)) res.unicorn.push(a);
      if (VC_FUNDS_RX.test(full)) res.vc.push(a);
    }
    return res;
  }, [indiaStartups]);

  const activeFeed = startupBuckets[startupTab] || [];
  const trending = useMemo(() => extractTrending(activeFeed, 4), [activeFeed]);
  const feedClean = useMemo(() => activeFeed.filter(a => !isTrendingArticle(a, trending.keys)), [activeFeed, trending]);

  const E = React.createElement;
  const trendLabel = startupTab === 'ALL'
    ? 'Trending in India Startups & Funding'
    : ('Trending in India ' + (STARTUP_TABS.find(t => t.id === startupTab)?.label || 'Startups'));

  return E(Layout, { title: 'Startups' + MID_DOT + 'India Venture Capital & Funding', desc: 'Dedicated Indian startup funding rounds, Seed & Series A-D deals, Unicorns, M&A, and VC funds tracker' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' },
          E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }),
          '\ud83c\uddee\ud83c\uddf3 India Startups, Seed, Unicorns & VC Funding',
          E('span', { className: 'slbl-count' }, activeFeed.length + ' stories')
        ),
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
          STARTUP_TABS.map(t => E('button', {
            key: t.id,
            onClick: () => setStartupTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
            className: 'fchip ' + (startupTab === t.id ? 'on' : ''),
          }, t.label + ' (' + (startupBuckets[t.id]?.length || 0) + ')'))
        ),
        !(sLoading && isLoading) ? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--green)' }) : null,
        (sLoading && isLoading)
          ? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
          : feedClean.length > 0
            ? feedClean.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
            : E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching Indian startup or VC stories in this filter window.')
      ),
      E('div', { className: 'shell-aside' },
        E('div', { className: 'widget', style: { borderTop: '3px solid var(--green)' } },
          E('div', { className: 'w-head' }, '\ud83d\udcca Funding Stage Breakdown'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            STARTUP_TABS.map(t => E('div', {
              key: t.id,
              className: 'aside-row ' + (startupTab === t.id ? 'active' : ''),
              onClick: () => setStartupTab(t.id),
              style: { padding: '9px 12px', margin: 0 },
            },
              E('span', null, t.label),
              E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--green)' } }, startupBuckets[t.id]?.length || 0)
            ))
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