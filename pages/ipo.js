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
  { id: 'gmp',       label: 'GMP',       keys: ['gmp', 'grey market premium', 'grey market', 'listing gain estimate', 'listing premium'] },
];

const LISTED_EXCLUDE_RX = /\blists at\b|\blisted at\b|\bdebuted at\b|\bto debut\b|\blisting gain|\blisting pop\b|\bbumper debut\b|\bmuted debut\b|\bflat debut\b|\bstrong debut\b|\bshares list\b|\bshare price after listing\b/i;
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
  const stopWords = /^(Mega|India|Indian|Top|Best|New|Next|This|These|Several|Many|All|Big|Pre|Here|Check|Update|IPO|SME|Mainboard|Watch|How|Why|What|Sebi|SEBI|Groww|Anthropic|Among|Risks)$/i;

  const pushCompany = (rawName, status, issueDate, priceBand, gmpVal, segment, link) => {
    const clean = rawName.replace(/^(IPO Update:|Upcoming IPO:|SME IPO:|Mainboard IPO:|Watch:|Update:)\s*/i, '').trim();
    if (!clean || clean.length < 3 || clean.length > 42) return;
    if (stopWords.test(clean.split(/\s+/).at(0))) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ id: key, name: clean + ' IPO', segment, status, issueDate, priceBand, gmpVal, link });
  };

  for (const a of articles) {
    const title = (a.title || '').trim();
    const full = title + ' ' + (a.desc || '');
    if (POLICY_NOISE_RX.test(title)) continue;

    const bandMatch = full.match(/(?:price\s*band|priced\s*at|at)\s*(?:of|:)?\s*(?:rs\.?|â‚¹)\s*([\d,]+(?:\s*(?:-|to|â€“)\s*(?:rs\.?|â‚¹)?\s*[\d,]+)?)/i);
    const hasSebiNod = /sebi nod|sebi approval|gets sebi|receives sebi|drhp/i.test(full);
    const priceBand = bandMatch
      ? 'â‚¹' + bandMatch.at(1).replace(/rs\.?|â‚¹/gi, '').replace(/\s*to\s*/gi, 'â€“').replace(/\s+/g, '')
      : hasSebiNod ? 'SEBI Approved' : 'TBA';

    const gmpMatch = full.match(/(?:gmp|grey market premium)[^0-9â‚¹+-]{0,25}([+-]?\s*(?:rs\.?|â‚¹)\s*[\d,]+|[+-]?\s*\d+(?:\.\d+)?\s*%)/i);
    const gmpVal = gmpMatch ? gmpMatch.at(1).replace(/rs\.?/gi, 'â‚¹').replace(/\s+/g, '') : null;

    const dateMatch = full.match(/(?:opens?\s*(?:on)?|from|closes?\s*(?:on)?|listing\s*(?:on)?|between)\s*([A-Z][a-z]{2,8}\s+\d{1,2}(?:\s*(?:-|to|â€“)\s*(?:[A-Z][a-z]{2,8}\s+)?\d{1,2})?|\d{1,2}\s+[A-Z][a-z]{2,8})/i);
    const pubDate = a.pub ? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'TBA';
    const issueDate = dateMatch ? dateMatch.at(1).trim() : (hasSebiNod ? 'DRHP Filed (' + pubDate + ')' : pubDate);
    const segment = /\bsme\b|nse emerge|bse sme/i.test(full) ? 'SME' : 'Mainboard';

    // Pattern 1: "A, B, C among X companies to receive SEBI nod / file DRHP for IPO"
    const listNodMatch = title.match(/^([A-Z][A-Za-z0-9&.'\s,-]+?)\s+among\s+\d*\s*companies\s+to\s+(?:receive|get|file)/i);
    if (listNodMatch) {
      const names = listNodMatch.at(1).split(/,|\band\b/i).map(s => s.trim()).filter(Boolean);
      for (const n of names) pushCompany(n, 'UPCOMING', issueDate, priceBand, gmpVal, segment, a.link);
      continue;
    }

    // Pattern 2: "IPO Update: X issue to open...; Y, Z to debut"
    if (/ipo update:/i.test(title)) {
      const parts = title.replace(/^ipo update:\s*/i, '').split(/[;â€“-]/);
      for (const p of parts) {
        const openM = p.match(/([A-Z][A-Za-z0-9&.'\s]+?)\s+(?:issue|ipo)\s+to\s+open/i);
        if (openM) pushCompany(openM.at(1), 'ONGOING', 'Opens ' + pubDate, priceBand, gmpVal, segment, a.link);
        const debM = p.match(/([A-Z][A-Za-z0-9&.'\s,]+?)\s+to\s+(?:debut|list)/i);
        if (debM) {
          for (const n of debM.at(1).split(/,|\band\b/i)) pushCompany(n.trim(), 'LISTED', 'Listing ' + pubDate, 'Listed', null, segment, a.link);
        }
      }
      continue;
    }

    // Pattern 3: "SME IPO: [Company Name] ..." or "[Company Name] NSE Emerge / BSE SME"
    const smePrefixMatch = title.match(/^(?:SME\s+IPO|NSE\s+Emerge|BSE\s+SME)\s*:\s*([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,3})/i);
    if (smePrefixMatch) {
      const isListed = LISTED_EXCLUDE_RX.test(full);
      const isOngoing = !isListed && /\bopens?\b|\bcloses?\b|\bsubscription\b|\bsubscribed\b|\bbidding\b/i.test(full);
      pushCompany(smePrefixMatch.at(1), isListed ? 'LISTED' : isOngoing ? 'ONGOING' : 'UPCOMING', issueDate, priceBand, gmpVal, 'SME', a.link);
      continue;
    }

    // Pattern 4: Single company "[Company Name] (SME) IPO"
    const compMatch = title.match(/\b([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,3})\s+(?:SME\s+)?IPO\b/);
    if (compMatch) {
      const isListed = LISTED_EXCLUDE_RX.test(full);
      const isOngoing = !isListed && /\bopens today\b|\bcloses today\b|\bopen for subscription\b|\bsubscription status\b|\bsubscribed\b|\bday 1\b|\bday 2\b|\bday 3\b|\bbidding\b/i.test(full);
      const status = isListed ? 'LISTED' : isOngoing ? 'ONGOING' : 'UPCOMING';
      pushCompany(compMatch.at(1), status, issueDate, isListed ? 'Listed' : priceBand, isListed ? null : gmpVal, segment, a.link);
    }
  }

  const order = { ONGOING: 1, UPCOMING: 2, LISTED: 3 };
  return rows.sort((a, b) => (order[a.status] || 9) - (order[b.status] || 9));
}

export default function IpoPage() {
  const [tab, setTab] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const allIpoArticles = useMemo(() => {
    return articles.filter(a => {
      if (['gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme', 'gnews-ipo-gmp'].includes(a.sourceId)) return true;
      const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
      return /\bipo\b|\bipos\b|\bdrhp\b|\brhp\b|grey market|\bgmp\b|allotment|nse emerge|bse sme|public issue|price band/i.test(txt);
    });
  }, [articles]);

  const structuredList = useMemo(() => extractCompanyIpos(allIpoArticles), [allIpoArticles]);
  const visibleList = useMemo(() => {
    const list = statusFilter === 'ALL' ? structuredList : structuredList.filter(r => r.status === statusFilter);
    return list.slice(0, 15);
  }, [structuredList, statusFilter]);

  const gmpIssues = useMemo(() => {
    return structuredList.filter(r => r.status !== 'LISTED' && r.gmpVal);
  }, [structuredList]);

  const activeIpoFeed = useMemo(() => {
    return allIpoArticles.filter(a => {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (LISTED_EXCLUDE_RX.test(full)) return false;
      if (tab === 'gmp' && POLICY_NOISE_RX.test(a.title || '')) return false;
      return true;
    });
  }, [allIpoArticles, tab]);

  const counts = useMemo(() => {
    const c = { ALL: activeIpoFeed.length };
    for (const t of FEED_TABS.slice(1)) {
      c[t.id] = activeIpoFeed.filter(a => {
        if (t.id === 'gmp' && POLICY_NOISE_RX.test(a.title || '')) return false;
        return matchesTab((a.title || '') + ' ' + (a.desc || ''), t.keys);
      }).length;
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

  return E(Layout, { title: 'IPO & Primary Market', desc: 'Ongoing, Upcoming & Listed company IPOs with price bands, SME issues, and live GMP updates' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }), 'Company IPO Tracker (Ongoing Â· Upcoming Â· Listed)', E('span', { className: 'slbl-count' }, visibleList.length + ' issues')),
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 } },
['ALL', 'ONGOING', 'UPCOMING', 'LISTED'].map(st => E('button', { key: st, onClick: () => setStatusFilter(st), className: 'fchip ' + (statusFilter === st ? 'on' : '') }, st === 'ALL' ? 'All (' + structuredList.length + ')' : st + ' (' + structuredList.filter(x => x.status === st).length + ')'))
),
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', marginBottom: 24 } },
E('div', { style: { display: 'grid', gridTemplateColumns: '2fr 0.75fr 1.1fr 1fr 0.85fr', gap: 8, padding: '8px 14px', borderBottom: '1px solid var(--border2)', fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: 700 } },
E('span', null, 'COMPANY IPO'),
E('span', null, 'SEGMENT'),
E('span', null, 'WINDOW / STAGE'),
E('span', null, 'PRICE BAND'),
E('span', { style: { textAlign: 'right' } }, 'STATUS')
),
isLoading ? E('div', { className: 'skel', style: { height: 110 } }) : visibleList.length > 0 ? visibleList.map((r, i) => E('a', { key: r.id, href: r.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'grid', gridTemplateColumns: '2fr 0.75fr 1.1fr 1fr 0.85fr', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: !(i >= visibleList.length - 1) ? '1px solid var(--border)' : 'none', fontSize: 'var(--fs-xs)' } },
E('span', { style: { fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, r.name + (r.gmpVal ? ' Â· GMP ' + r.gmpVal : '') + ' â†—'),
E('span', { style: { fontSize: 'var(--fs-label)', color: r.segment === 'SME' ? 'var(--cyan)' : 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: r.segment === 'SME' ? 700 : 400 } }, r.segment),
E('span', { style: { color: 'var(--body)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)' } }, r.issueDate),
E('span', { style: { color: r.priceBand.startsWith('â‚¹') ? 'var(--yellow)' : 'var(--cyan)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)', fontWeight: 700 } }, r.priceBand),
E('span', { style: { textAlign: 'right' } }, E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: badgeCol(r.status), border: '1px solid ' + badgeCol(r.status), padding: '2px 6px', borderRadius: 2 } }, r.status))
)) : E('div', { style: { padding: 18, color: 'var(--muted)', fontSize: 'var(--fs-xs)' } }, 'No matching issues in this status window.')
),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'Primary Market Intelligence (Ongoing & Upcoming)', E('span', { className: 'slbl-count' }, filteredFeed.length + ' stories')),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
FEED_TABS.map(t => E('button', { key: t.id, onClick: () => setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id), className: 'fchip ' + (tab === t.id ? 'on' : '') }, t.label + ' (' + (counts[t.id] || 0) + ')'))
),
tab === 'gmp' && gmpIssues.length > 0 ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 8, marginBottom: 16 } },
gmpIssues.map(g => E('a', { key: g.id, href: g.link, target: 'blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--green)', padding: '10px 12px' } },
E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)', marginBottom: 4 } }, g.name),
E('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-label)', fontFamily: 'var(--font-mono)' } },
E('span', { style: { color: 'var(--green)', fontWeight: 700 } }, 'Current GMP: ' + g.gmpVal),
E('span', { style: { color: badgeCol(g.status) } }, g.status)
)
))
) : null,
isLoading ? Array.from({ length: 4 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } })) : filteredFeed.length > 0 ? filteredFeed.map(a => E(ArticleCard, { key: a.id, article: a })) : E('div', { style: { padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No active ongoing/upcoming IPO stories in this segment.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, 'ðŸ“Š Segments'),
E('div', { className: 'w-body', style: { padding: 0 } },
FEED_TABS.slice(1).map(t => E('div', { key: t.id, className: 'aside-row ' + (tab === t.id ? 'active' : ''), onClick: () => setTab(prev => prev === t.id ? 'ALL' : t.id), style: { padding: '8px 12px', margin: 0 } }, E('span', null, t.label), E('span', null, counts[t.id] || 0)))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, 'ðŸ”— IPO Official Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
IPO_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, 'â†—')))
)
)
)
)
);
}
