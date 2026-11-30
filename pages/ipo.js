import React, { useState, useMemo, useEffect } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => {
  if (!r.ok) throw new Error('IPO feed request failed');
  return r.json();
});
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w', 'w', 'w', '.'].join('');

const MID_DOT = ' \u00b7 ';
const RUPEE = '\u20b9';
const EN_DASH = '\u2013';
const EXT_ARROW = ' \u2197';
const ICON_CHART = '\ud83d\udcca ';
const ICON_LINK = '\ud83d\udd17 ';

const FEED_TABS = [
  { id: 'ALL',       label: 'All' },
  { id: 'mainboard', label: 'Mainboard' },
  { id: 'sme',       label: 'SME' },
  { id: 'gmp',       label: 'GMP' },
];

const LISTED_EXCLUDE_RX = /\blists at\b|\blisted at\b|\bdebuted at\b|\bto debut\b|\blisting gain|\blisting pop\b|\bbumper debut\b|\bmuted debut\b|\bflat debut\b|\bstrong debut\b|\bshares list\b|\bshare price after listing\b/i;
const POLICY_NOISE_RX = /\bsebi\b.*\bexchange\b|\bsebi chief\b|\bpre ipo\b|\bpre-ipo\b|\bcrackdown\b|\bregulat|\bwarning\b|\brisks concentrated\b|\bhow to\b|\bwhy\b|\bwhat is\b/i;

const IPO_PORTALS = [
  { name: 'NSE Current & Upcoming Issues', href: PROTO + W3 + 'nseindia.com' },
  { name: 'BSE Public Issues',             href: PROTO + W3 + '://bseindia.com' },
  { name: 'SEBI Draft Offer (DRHP)',       href: PROTO + W3 + 'sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=10' },
  { name: 'KFinTech Allotment Status',     href: PROTO + '://kfintech.com' },
  { name: 'MUFG Intime Allotment Status',  href: PROTO + '://mufg.com' },
  { name: 'Bigshare Allotment Status',     href: PROTO + '://bigshareonline.com' },
];

function classifyIpoArticle(a) {
  const title = String(a.title || '').toLowerCase();
  const full = title + ' ' + String(a.desc || '').toLowerCase();
  if (!POLICY_NOISE_RX.test(title) && (a.sourceId === 'gnews-ipo-gmp' || /\b(gmp|grey market premium|grey market|listing gain estimate|listing premium)\b/i.test(full))) {
    return 'gmp';
  }
  if (a.sourceId === 'gnews-ipo-sme' || /\b(sme ipo|sme|nse emerge|bse sme|sme issue)\b/i.test(full)) {
    return 'sme';
  }
  return 'mainboard';
}

function extractCompanyIpos(articles) {
  const rows = [];
  const seen = new Set();
  const stopWords = /^(Mega|India|Indian|Top|Best|New|Next|This|These|Several|Many|All|Big|Pre|Here|Check|Update|IPO|IPOs|SME|Mainboard|Watch|How|Why|What|Sebi|SEBI|Groww|Anthropic|Among|Risks|Alert|Others|\d+)$/i;

  const pushCompany = (rawName, status, issueDate, priceBand, gmpVal, segment, link, pubMs) => {
    const clean = String(rawName || '')
      .replace(/^(New IPOs Alert:|IPO Alert:|IPO Update:|Upcoming IPO:|SME IPO:|Mainboard IPO:|Watch:|Update:)\s*/i, '')
      .replace(/\b\d+\s+others?\b/gi, '')
      .trim();
    if (!clean || clean.length < 3 || clean.length > 42) return;
    if (stopWords.test(clean.split(/\s+/).at(0))) return;
    const key = clean.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    rows.push({ id: key, name: clean + ' IPO', segment, status, issueDate, priceBand, gmpVal, link: link || '#', pubMs: pubMs || 0 });
  };

  for (const a of articles) {
    const title = String(a.title || '').trim();
    const full = title + ' ' + String(a.desc || '');
    const pubMs = a.pub ? new Date(a.pub).getTime() : 0;
    if (POLICY_NOISE_RX.test(title)) continue;

    const bandExec = /(?:price\s*band|priced\s*at|at)\s*(?:of|:)?\s*(?:rs\.?|\u20b9)\s*([\d,]+(?:\s*(?:-|\u2013|to)\s*(?:rs\.?|\u20b9)?\s*[\d,]+)?)/i.exec(full);
    const hasSebiNod = /sebi nod|sebi approval|gets sebi|get sebi|receives sebi|drhp/i.test(full);
    const priceBand = (bandExec && bandExec.at(1))
      ? RUPEE + bandExec.at(1).replace(/rs\.?|\u20b9/gi, '').replace(/\s*to\s*/gi, EN_DASH).replace(/\s+/g, '')
      : hasSebiNod ? 'SEBI Approved' : 'TBA';

    const gmpExec = /(?:gmp|grey market premium)[^0-9\u20b9+-]{0,25}([+-]?\s*(?:rs\.?|\u20b9)\s*[\d,]+|[+-]?\s*\d+(?:\.\d+)?\s*%)/i.exec(full);
    const gmpVal = (gmpExec && gmpExec.at(1)) ? gmpExec.at(1).replace(/rs\.?/gi, RUPEE).replace(/\s+/g, '') : null;

    const dateExec = /(?:opens?\s*(?:on)?|from|closes?\s*(?:on)?|listing\s*(?:on)?|between)\s*([A-Z][a-z]{2,8}\s+\d{1,2}(?:\s*(?:-|\u2013|to)\s*(?:[A-Z][a-z]{2,8}\s+)?\d{1,2})?|\d{1,2}\s+[A-Z][a-z]{2,8})/i.exec(full);
    const pubDate = a.pub ? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'TBA';
    const issueDate = (dateExec && dateExec.at(1)) ? dateExec.at(1).trim() : (hasSebiNod ? 'SEBI Nod (' + pubDate + ')' : pubDate);
    const segment = /\bsme\b|nse emerge|bse sme/i.test(full) ? 'SME' : 'Mainboard';

    const alertListExec = /^(?:New\s+IPOs?\s+Alert|IPO\s+Alert)\s*:\s*([^;]+?)\s+(?:get|gets|receive|receives|file|files)\s+(?:sebi|drhp)/i.exec(title);
    if (alertListExec && alertListExec.at(1)) {
      const names = alertListExec.at(1).split(/,|\band\b/i).map(s => s.trim()).filter(Boolean);
      for (const n of names) pushCompany(n, 'UPCOMING', issueDate, priceBand, gmpVal, segment, a.link, pubMs);
      continue;
    }

    const listNodExec = /^([A-Z][A-Za-z0-9&.'\s,-]+?)\s+among\s+\d*\s*companies\s+to\s+(?:receive|get|file)/i.exec(title);
    if (listNodExec && listNodExec.at(1)) {
      const names = listNodExec.at(1).split(/,|\band\b/i).map(s => s.trim()).filter(Boolean);
      for (const n of names) pushCompany(n, 'UPCOMING', issueDate, priceBand, gmpVal, segment, a.link, pubMs);
      continue;
    }

    if (/ipo update:/i.test(title)) {
      const parts = title.replace(/^ipo update:\s*/i, '').split(/[;\u2013-]/);
      for (const p of parts) {
        const openExec = /([A-Z][A-Za-z0-9&.'\s]+?)\s+(?:issue|ipo)\s+to\s+open/i.exec(p);
        if (openExec && openExec.at(1)) pushCompany(openExec.at(1), 'ONGOING', 'Opens ' + pubDate, priceBand, gmpVal, segment, a.link, pubMs);
        const debExec = /([A-Z][A-Za-z0-9&.'\s,]+?)\s+to\s+(?:debut|list)/i.exec(p);
        if (debExec && debExec.at(1)) {
          for (const n of debExec.at(1).split(/,|\band\b/i)) pushCompany(n.trim(), 'LISTED', 'Listing ' + pubDate, 'Listed', null, segment, a.link, pubMs);
        }
      }
      continue;
    }

    const smePrefixExec = /^(?:SME\s+IPO|NSE\s+Emerge|BSE\s+SME)\s*:\s*([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,3})/i.exec(title);
    if (smePrefixExec && smePrefixExec.at(1)) {
      const isListed = LISTED_EXCLUDE_RX.test(full);
      const isOngoing = !isListed && /\bopens?\b|\bcloses?\b|\bsubscription\b|\bsubscribed\b|\bbidding\b/i.test(full);
      pushCompany(smePrefixExec.at(1), isListed ? 'LISTED' : isOngoing ? 'ONGOING' : 'UPCOMING', issueDate, priceBand, gmpVal, 'SME', a.link, pubMs);
      continue;
    }

    const compExec = /\b([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,3})\s+(?:SME\s+)?IPO\b/.exec(title);
    if (compExec && compExec.at(1)) {
      const isListed = LISTED_EXCLUDE_RX.test(full);
      const isOngoing = !isListed && /\bopens today\b|\bcloses today\b|\bopen for subscription\b|\bsubscription status\b|\bsubscribed\b|\bday 1\b|\bday 2\b|\bday 3\b|\bbidding\b/i.test(full);
      const status = isListed ? 'LISTED' : isOngoing ? 'ONGOING' : 'UPCOMING';
      pushCompany(compExec.at(1), status, issueDate, isListed ? 'Listed' : priceBand, isListed ? null : gmpVal, segment, a.link, pubMs);
    }
  }

  const order = { ONGOING: 1, UPCOMING: 2, LISTED: 3 };
  return rows.sort((a, b) => ((order[a.status] || 9) - (order[b.status] || 9)) || (b.pubMs - a.pubMs));
}
export default function IpoPage() {
  const [tab, setTab] = useState('ALL');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [fallbackArticles, setFallbackArticles] = useState(null);
  const { data, error, isLoading } = useSWR('/api/feed?stream=ipo', fetcher, { revalidateOnFocus: false });

  useEffect(() => {
    if (!isLoading && Array.isArray(data?.articles) && data.articles.length === 0 && !fallbackArticles) {
      fetch('/api/feed').then(r => r.json()).then(d => {
        if (Array.isArray(d?.articles) && d.articles.length > 0) setFallbackArticles(d.articles);
      }).catch(() => {});
    }
  }, [isLoading, data, fallbackArticles]);

  const sortedArticles = useMemo(() => {
    const raw = (fallbackArticles && fallbackArticles.length > 0) ? fallbackArticles : (Array.isArray(data?.articles) ? data.articles : []);
    return [...raw].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
  }, [data, fallbackArticles]);

  const allIpoArticles = useMemo(() => {
    return sortedArticles.filter(a => {
      if (['et-ipo', 'livemint-ipo', 'gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme', 'gnews-ipo-gmp'].includes(a.sourceId)) return true;
      const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
      return /\bipo\b|\bipos\b|\bdrhp\b|\brhp\b|grey market|\bgmp\b|allotment|nse emerge|bse sme|public issue|price band/i.test(txt);
    });
  }, [sortedArticles]);

  const structuredList = useMemo(() => extractCompanyIpos(allIpoArticles), [allIpoArticles]);
  const visibleList = useMemo(() => {
    const list = statusFilter === 'ALL' ? structuredList : structuredList.filter(r => r.status === statusFilter);
    return list.slice(0, 15);
  }, [structuredList, statusFilter]);

  const gmpIssues = useMemo(() => {
    return structuredList.filter(r => r.status !== 'LISTED' && r.gmpVal);
  }, [structuredList]);

  const groupedFeed = useMemo(() => {
    const buckets = { ALL: [], mainboard: [], sme: [], gmp: [] };
    for (const a of allIpoArticles) {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (LISTED_EXCLUDE_RX.test(full)) continue;
      const bucket = classifyIpoArticle(a);
buckets[bucket].push(a);
buckets.ALL.push(a);
}
return buckets;
}, [allIpoArticles]);
const filteredFeed = groupedFeed[tab] || [];
const badgeCol = st => st === 'ONGOING' ? 'var(--green)' : st === 'UPCOMING' ? 'var(--blue)' : 'var(--muted)';
const E = React.createElement;
return E(Layout, { title: 'IPO & Primary Market', desc: 'Ongoing, Upcoming & Listed company IPOs with price bands, SME issues, and live GMP updates' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }), 'Company IPO Tracker (Ongoing' + MID_DOT + 'Upcoming' + MID_DOT + 'Listed)', E('span', { className: 'slbl-count' }, visibleList.length + ' issues')),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 } },
['ALL', 'ONGOING', 'UPCOMING', 'LISTED'].map(st => E('button', { key: st, onClick: () => setStatusFilter(st), className: 'fchip ' + (statusFilter === st ? 'on' : '') }, st === 'ALL' ? 'All (' + structuredList.length + ')' : st + ' (' + structuredList.filter(x => x.status === st).length + ')'))
),
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, overflow: 'hidden', marginBottom: 24 } },
E('div', { style: { display: 'grid', gridTemplateColumns: '2fr 0.75fr 1.1fr 1fr 0.85fr', gap: 8, padding: '8px 14px', borderBottom: '1px solid var(--border2)', fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: 700 } },
E('span', null, 'COMPANY IPO'),
E('span', null, 'SEGMENT'),
E('span', null, 'WINDOW / STAGE'),
E('span', null, 'PRICE BAND'),
E('span', { style: { textAlign: 'right' } }, 'STATUS')
),
isLoading
? E('div', { className: 'skel', style: { height: 110 } })
: visibleList.length > 0
? visibleList.map((r, i) => E('a', { key: r.id, href: r.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'grid', gridTemplateColumns: '2fr 0.75fr 1.1fr 1fr 0.85fr', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: !(i >= visibleList.length - 1) ? '1px solid var(--border)' : 'none', fontSize: 'var(--fs-xs)', textDecoration: 'none' } },
E('span', { style: { fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, r.name + (r.gmpVal ? MID_DOT + 'GMP ' + r.gmpVal : '') + EXT_ARROW),
E('span', { style: { fontSize: 'var(--fs-label)', color: r.segment === 'SME' ? 'var(--cyan)' : 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: r.segment === 'SME' ? 700 : 400 } }, r.segment),
E('span', { style: { color: 'var(--body)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)' } }, r.issueDate),
E('span', { style: { color: r.priceBand.startsWith(RUPEE) ? 'var(--yellow)' : 'var(--cyan)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)', fontWeight: 700 } }, r.priceBand),
E('span', { style: { textAlign: 'right' } }, E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: badgeCol(r.status), border: '1px solid ' + badgeCol(r.status), padding: '2px 6px', borderRadius: 2 } }, r.status))
))
: E('div', { style: { padding: 18, color: 'var(--muted)', fontSize: 'var(--fs-xs)' } }, 'No matching issues in this status window.')
),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'Primary Market Intelligence (Ongoing & Upcoming)', E('span', { className: 'slbl-count' }, filteredFeed.length + ' stories')),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
FEED_TABS.map(t => E('button', { key: t.id, onClick: () => setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id), className: 'fchip ' + (tab === t.id ? 'on' : '') }, t.label + ' (' + (groupedFeed[t.id]?.length || 0) + ')'))
),
tab === 'gmp' && gmpIssues.length > 0 ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 8, marginBottom: 16 } },
gmpIssues.map(g => E('a', { key: g.id, href: g.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--green)', borderRadius: 6, padding: '10px 12px', textDecoration: 'none' } },
E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)', marginBottom: 4 } }, g.name),
E('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-label)', fontFamily: 'var(--font-mono)' } },
E('span', { style: { color: 'var(--green)', fontWeight: 700 } }, 'Current GMP: ' + g.gmpVal),
E('span', { style: { color: badgeCol(g.status) } }, g.status)
)
))
) : null,
isLoading
? Array.from({ length: 4 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: error
? E('div', { style: { padding: 14, background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--red, #ef4444)', fontSize: 'var(--fs-xs)' } }, 'Unable to load IPO feed right now.')
: filteredFeed.length > 0
? filteredFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No active ongoing/upcoming IPO stories in this segment.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, ICON_CHART + 'Segments'),
E('div', { className: 'w-body', style: { padding: 0 } },
FEED_TABS.slice(1).map(t => E('div', { key: t.id, className: 'aside-row ' + (tab === t.id ? 'active' : ''), onClick: () => setTab(prev => prev === t.id ? 'ALL' : t.id), style: { padding: '8px 12px', margin: 0, cursor: 'pointer' } }, E('span', null, t.label), E('span', null, groupedFeed[t.id]?.length || 0)))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, ICON_LINK + 'IPO Official Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
IPO_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
)
)
)
);
}