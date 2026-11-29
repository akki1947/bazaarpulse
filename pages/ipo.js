import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

const FEED_TABS = [
  { id: 'ALL',       label: 'All',       keys: [] },
  { id: 'mainboard', label: 'Mainboard', keys: ['mainboard', 'drhp', 'rhp', 'sebi nod', 'price band', 'anchor', 'public issue', 'upcoming ipo', 'issue opens', 'issue closes'] },
  { id: 'sme',       label: 'SME',       keys: ['sme ipo', 'sme', 'nse emerge', 'bse sme', 'sme issue'] },
  { id: 'gmp',       label: 'GMP',       keys: ['gmp', 'grey market premium', 'grey market', 'unofficial market', 'listing premium'] },
];

const LISTED_EXCLUDE_RX = /\blists at\b|\blisted at\b|\bdebuted at\b|\blisting gain|\blisting pop\b|\bbumper debut\b|\bmuted debut\b|\bflat debut\b|\bstrong debut\b|\bshares list\b|\bshare price after listing\b/i;

const IPO_PORTALS = [
  { name: 'NSE Current & Upcoming Issues', href: PROTO + W3 + 'nseindia.in/market-data/all-upcoming-issues-ipo' },
  { name: 'BSE Public Issues',             href: PROTO + W3 + '://bseindia.com' },
  { name: 'SEBI Draft Offer (DRHP)',       href: PROTO + W3 + 'sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=10' },
  { name: 'KFinTech Allotment Status',     href: PROTO + '://kfintech.com' },
  { name: 'MUFG Intime Allotment Status',  href: PROTO + '://mufg.com' },
  { name: 'Bigshare Allotment Status',     href: PROTO + '://bigshareonline.com' },
];

function matchesTab(text, keys) {
  const lower = text.toLowerCase();
  return keys.some(k => k.length <= 4 ? new RegExp('\\b' + k + '\\b', 'i').test(text) : lower.includes(k));
}

function extractIpoList(articles) {
  const rows = [];
  const seen = new Set();
  for (const a of articles) {
    const full = (a.title || '') + ' ' + (a.desc || '');
    if (!/\bipo\b|\bipos\b|nse emerge|bse sme|public issue/i.test(full)) continue;
    const isListed = LISTED_EXCLUDE_RX.test(full);
    const isOngoing = !isListed && /open for subscription|opens today|closes today|subscription status|subscribed|day 1|day 2|day 3|bidding/i.test(full);
    const status = isListed ? 'LISTED' : isOngoing ? 'ONGOING' : 'UPCOMING';

    const bandMatch = full.match(/(?:price\s*band|at)\s*(?:of|:)?\s*(?:rs\.?|₹)\s*([\d,]+(?:\s*-\s*(?:rs\.?|₹)?\s*[\d,]+)?)/i);
    const priceBand = bandMatch ? '₹' + bandMatch.at(1).replace(/rs\.?|₹/gi, '').replace(/\s+/g, '') : 'Check RHP';

    const dateMatch = full.match(/(?:opens?\s*(?:on)?|from|closes?\s*(?:on)?|listing\s*(?:on)?)\s*([A-Z][a-z]{2,8}\s+\d{1,2}(?:\s*-\s*\d{1,2})?|\d{1,2}\s+[A-Z][a-z]{2,8})/i);
    const pubDate = a.pub ? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'TBA';
    const issueDate = dateMatch ? dateMatch.at(1).trim() : pubDate;

    const cleanName = (a.title || '')
      .replace(/^(IPO Update:|Upcoming IPO:|SME IPO:|Mainboard IPO:)\s*/i, '')
      .split(/\bIPO\b/i).at(0)
      .replace(/[:|-]+$/, '')
      .trim();
    const issueName = (cleanName && cleanName.length >= 3 && cleanName.length <= 48) ? cleanName + ' IPO' : (a.title || '').slice(0, 52).trim();
    const key = issueName.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);
    rows.push({ id: a.id || key, name: issueName, status, issueDate, priceBand, source: a.source, link: a.link });
  }
  return rows;
}

export default function IpoPage() {
  const [tab, setTab] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const allIpoArticles = useMemo(() => {
    return articles.filter(a => {
      if (a.sourceId === 'gnews-ipo' || a.sourceId === 'gnews-ipo-pipeline' || a.source === 'India IPO & SME Desk' || a.source === 'IPO Pipeline & Price Band') return true;
      const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
      return /\bipo\b|\bipos\b|\bdrhp\b|\brhp\b|grey market|\bgmp\b|allotment|nse emerge|bse sme|public issue|price band/i.test(txt);
    });
  }, [articles]);

  const structuredList = useMemo(() => extractIpoList(allIpoArticles), [allIpoArticles]);
  const visibleList = useMemo(() => {
    if (statusFilter === 'ALL') return structuredList.slice(0, 12);
    return structuredList.filter(r => r.status === statusFilter).slice(0, 12);
  }, [structuredList, statusFilter]);

  const activeIpoFeed = useMemo(() => {
    return allIpoArticles.filter(a => !LISTED_EXCLUDE_RX.test((a.title || '') + ' ' + (a.desc || '')));
  }, [allIpoArticles]);

  const counts = useMemo(() => {
    const c = { ALL: activeIpoFeed.length };
    for (const t of FEED_TABS.slice(1)) {
      c[t.id] = activeIpoFeed.filter(a => matchesTab((a.title || '') + ' ' + (a.desc || ''), t.keys)).length;
    }
    return c;
  }, [activeIpoFeed]);

  const filteredFeed = useMemo(() => {
    if (tab === 'ALL') return activeIpoFeed;
    const def = FEED_TABS.find(t => t.id === tab);
    return def ? activeIpoFeed.filter(a => matchesTab((a.title || '') + ' ' + (a.desc || ''), def.keys)) : activeIpoFeed;
  }, [activeIpoFeed, tab]);

  const badgeCol = st => st === 'ONGOING' ? 'var(--green)' : st === 'UPCOMING' ? 'var(--blue)' : 'var(--muted)';
  const E = React.createElement;

  return E(Layout, { title: 'IPO & Primary Market', desc: 'Upcoming, Ongoing & Listed IPO tracker with price band, dates, and live Mainboard, SME & GMP intelligence' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }), 'IPO Tracker: Upcoming, Ongoing & Listed', E('span', { className: 'slbl-count' }, visibleList.length + ' issues')),
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 } },
          ['ALL', 'UPCOMING', 'ONGOING', 'LISTED'].map(st => E('button', { key: st, onClick: () => setStatusFilter(st), className: 'fchip ' + (statusFilter === st ? 'on' : '') }, st === 'ALL' ? 'All Status (' + structuredList.length + ')' : st + ' (' + structuredList.filter(x => x.status === st).length + ')'))
        ),
        E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', marginBottom: 24, overflowX: 'auto' } },
          E('div', { style: { display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 0.8fr', gap: 8, padding: '8px 14px', borderBottom: '1px solid var(--border2)', fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: 700 } },
            E('span', null, 'ISSUE / COMPANY'),
            E('span', null, 'DATE / WINDOW'),
            E('span', null, 'PRICE BAND'),
            E('span', { style: { textAlign: 'right' } }, 'STATUS')
          ),
          isLoading ? E('div', { className: 'skel', style: { height: 110 } }) : visibleList.length > 0 ? visibleList.map((r, i) => E('a', { key: r.id, href: r.link, target: '_blank', rel: 'noopener noreferrer', style: { display: 'grid', gridTemplateColumns: '2fr 1fr 1fr 0.8fr', alignItems: 'center', gap: 8, padding: '9px 14px', borderBottom: !(i >= visibleList.length - 1) ? '1px solid var(--border)' : 'none', fontSize: 'var(--fs-xs)' } },
            E('span', { style: { fontWeight: 600, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, r.name + ' ↗'),
            E('span', { style: { color: 'var(--body)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)' } }, r.issueDate),
            E('span', { style: { color: 'var(--yellow)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)', fontWeight: 700 } }, r.priceBand),
            E('span', { style: { textAlign: 'right' } }, E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: badgeCol(r.status), border: '1px solid ' + badgeCol(r.status), padding: '1px 6px', borderRadius: 2 } }, r.status))
          )) : E('div', { style: { padding: 16, color: 'var(--muted)', fontSize: 'var(--fs-xs)' } }, 'No matching issues in this status window.')
        ),

        E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'Active Primary Market Feed (Upcoming & Ongoing)', E('span', { className: 'slbl-count' }, filteredFeed.length + ' stories')),
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
          FEED_TABS.map(t => E('button', { key: t.id, onClick: () => setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id), className: 'fchip ' + (tab === t.id ? 'on' : '') }, t.label + ' (' + (counts[t.id] || 0) + ')'))
        ),
        isLoading ? Array.from({ length: 4 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } })) : filteredFeed.length > 0 ? filteredFeed.map(a => E(ArticleCard, { key: a.id, article: a })) : E('div', { style: { padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No active upcoming/ongoing IPO stories in this segment.')
      ),
      E('div', { className: 'shell-aside' },
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '📊 Segments'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            FEED_TABS.slice(1).map(t => E('div', { key: t.id, className: 'aside-row ' + (tab === t.id ? 'active' : ''), onClick: () => setTab(prev => prev === t.id ? 'ALL' : t.id), style: { padding: '8px 12px', margin: 0 } }, E('span', null, t.label), E('span', null, counts[t.id] || 0)))
          )
        ),
        E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '🔗 IPO Official Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
IPO_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noopener noreferrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '↗')))
)
)
)
)
);
}