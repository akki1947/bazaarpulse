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
const POLICY_NOISE_RX = /\bsebi\b.*\bexchange\b|\bsebi chief\b|\bpre ipo\b|\bpre-ipo\b|\bcrackdown\b|\bregulat|\bwarning\b|\brisks concentrated\b|\bhow to\b|\bwhy\b|\bwhat is\b/i;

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

function extractCompanyIpos(articles) {
  const rows = [];
  const seen = new Set();

  for (const a of articles) {
    const title = (a.title || '').trim();
    const full = title + ' ' + (a.desc || '');
    if (POLICY_NOISE_RX.test(title)) continue;

    // Require a concrete company name immediately preceding "IPO"
    const compMatch = title.match(/\b([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,4})\s+(?:SME\s+)?IPO\b/);
    if (!compMatch) continue;

    const rawCompany = compMatch.at(1).replace(/^(Upcoming|Mainboard|SME|Watch|Update|Check)\s+/i, '').trim();
    if (!rawCompany || rawCompany.length < 3 || /^(Mega|India|Indian|Top|Best|New|Next|This|These|Several|Many|All|Big|Pre)$/i.test(rawCompany)) continue;

    const isListed = LISTED_EXCLUDE_RX.test(full);
    const isOngoing = !isListed && /\bopens today\b|\bcloses today\b|\bopen for subscription\b|\bsubscription status\b|\bsubscribed\b|\bday 1\b|\bday 2\b|\bday 3\b|\bbidding\b/i.test(full);
    const status = isListed ? 'LISTED' : isOngoing ? 'ONGOING' : 'UPCOMING';

    const bandMatch = full.match(/(?:price\s*band|priced\s*at|at)\s*(?:of|:)?\s*(?:rs\.?|₹)\s*([\d,]+(?:\s*(?:-|to)\s*(?:rs\.?|₹)?\s*[\d,]+)?)/i);
    const priceBand = bandMatch ? '₹' + bandMatch.at(1).replace(/rs\.?|₹/gi, '').replace(/\s*to\s*/gi, '-').replace(/\s+/g, '') : 'Price Band TBA';

    const dateMatch = full.match(/(?:opens?\s*(?:on)?|from|closes?\s*(?:on)?|listing\s*(?:on)?|between)\s*([A-Z][a-z]{2,8}\s+\d{1,2}(?:\s*(?:-|to)\s*\d{1,2})?|\d{1,2}\s+[A-Z][a-z]{2,8})/i);
    const issueDate = dateMatch ? dateMatch.at(1).trim() : (a.pub ? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'TBA');

    const segment = /\bsme\b|nse emerge|bse sme/i.test(full) ? 'SME' : 'Mainboard';
    const key = rawCompany.toLowerCase();
    if (seen.has(key)) continue;
    seen.add(key);

    rows.push({ id: a.id || key, name: rawCompany + ' IPO', segment, status, issueDate, priceBand, link: a.link });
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
      if (['gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme'].includes(a.sourceId)) return true;
      const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
      return /\bipo\b|\bipos\b|\bdrhp\b|\brhp\b|grey market|\bgmp\b|allotment|nse emerge|bse sme|public issue|price band/i.test(txt);
    });
  }, [articles]);

  const structuredList = useMemo(() => extractCompanyIpos(allIpoArticles), [allIpoArticles]);
  const visibleList = useMemo(() => {
    const list = statusFilter === 'ALL' ? structuredList : structuredList.filter(r => r.status === statusFilter);
    return list.slice(0, 12);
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

  return E(Layout, { title: 'IPO & Primary Market', desc: 'Upcoming, Ongoing & Listed company IPOs with price bands, dates, and live Mainboard, SME & GMP news' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }), 'Company IPO Tracker (Upcoming · Ongoing · Listed)', E('span', { className: 'slbl-count' }, visibleList.length + ' issues')),
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 } },
          ['ALL', 'UPCOMING', 'ONGOING', 'LISTED'].map(st => E('button', { key: st, onClick: () => setStatusFilter(st), className: 'fchip ' + (statusFilter === st ? 'on' : '') }, st === 'ALL' ? 'All (' + structuredList.length + ')' : st + ' (' + structuredList.filter(x => x.status === st).length + ')'))
        ),
        E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', marginBottom: 24 } },
          E('div', { style: { display: 'grid', gridTemplateColumns: '2fr 0.7fr 1fr 1fr 0.8fr', gap: 8, padding: '8px 14px', borderBottom: '1px solid var(--border2)', fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: 700 } },
            E('span', null, 'COMPANY IPO'),
            E('span', null, 'TYPE'),
            E('span', null, 'ISSUE DATE'),
            E('span', null, 'PRICE BAND'),
            E('span', { style: { textAlign: 'right' } }, 'STATUS')
          ),
          isLoading ? E('div', { className: 'skel', style: { height: 110 } }) : visibleList.length > 0 ? visibleList.map((r, i) => E('a', { key: r.id, href: r.link, target: '_blank', rel: 'noopener noreferrer', style: { display: 'grid', gridTemplateColumns: '2fr 0.7fr 1fr 1fr 0.8fr', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: !(i >= visibleList.length - 1) ? '1px solid var(--border)' : 'none', fontSize: 'var(--fs-xs)' } },
            E('span', { style: { fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, r.name + ' ↗'),
            E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, r.segment),
            E('span', { style: { color: 'var(--body)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)' } }, r.issueDate),
            E('span', { style: { color: 'var(--yellow)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)', fontWeight: 700 } }, r.priceBand),
E('span', { style: { textAlign: 'right' } }, E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: badgeCol(r.status), border: '1px solid ' + badgeCol(r.status), padding: '2px 6px', borderRadius: 2 } }, r.status))
)) : E('div', { style: { padding: 18, color: 'var(--muted)', fontSize: 'var(--fs-xs)' } }, 'No individual company IPO schedules matched in current window — check NSE/BSE official portals on the right.')
),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'Primary Market Intelligence (Upcoming & Ongoing)', E('span', { className: 'slbl-count' }, filteredFeed.length + ' stories')),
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