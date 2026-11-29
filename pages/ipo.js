import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

const IPO_TABS = [
  { id: 'ALL',       label: 'All IPOs',           keys: [] },
  { id: 'mainboard', label: 'Mainboard IPO',      keys: ['mainboard', 'drhp', 'rhp', 'sebi nod', 'price band', 'anchor', 'public issue', 'upcoming ipo', 'issue opens', 'issue closes'] },
  { id: 'sme',       label: 'SME IPO',            keys: ['sme ipo', 'sme', 'nse emerge', 'bse sme', 'sme issue', 'sme listing'] },
  { id: 'sub',       label: 'Subscription & GMP', keys: ['subscription', 'subscribed', 'gmp', 'grey market', 'qib', 'nii', 'retail', 'allotment', 'oversubscribed', 'times'] },
  { id: 'listing',   label: 'Listing & Debut',    keys: ['listing', 'debut', 'lists at', 'listed at', 'listing gain', 'listing pop', 'premium', 'discount'] },
];

const IPO_PORTALS = [
  { name: 'NSE Current & Upcoming IPOs', href: PROTO + W3 + 'nseindia.in/market-data/all-upcoming-issues-ipo' },
  { name: 'BSE Public Issues',           href: PROTO + W3 + 'bseindia.com/publicissue' },
  { name: 'SEBI Draft Offer (DRHP)',     href: PROTO + W3 + 'sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=10' },
  { name: 'KFinTech IPO Allotment',      href: PROTO + 'ipostatus.kfintech.com/' },
  { name: 'MUFG Intime IPO Allotment',   href: PROTO + 'in.mpms.mufg.com/Initial_Offer/public-issues.html' },
  { name: 'Bigshare IPO Allotment',      href: PROTO + 'ipo.bigshareonline.com/' },
];

export default function IpoPage() {
  const [tab, setTab] = useState('ALL');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const ipoBase = useMemo(() => {
    return articles.filter(a => {
      if (a.sourceId === 'gnews-ipo' || a.source === 'India IPO & SME Desk') return true;
      const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
      return /\bipo\b|\bipos\b|\bdrhp\b|\brhp\b|grey market|\bgmp\b|allotment|nse emerge|bse sme|listing gain|public issue|price band/i.test(txt);
    });
  }, [articles]);

  const counts = useMemo(() => {
    const c = { ALL: ipoBase.length };
    for (const t of IPO_TABS.slice(1)) {
      c[t.id] = ipoBase.filter(a => t.keys.some(k => ((a.title || '') + ' ' + (a.desc || '')).toLowerCase().includes(k))).length;
    }
    return c;
  }, [ipoBase]);

  const filtered = useMemo(() => {
    if (tab === 'ALL') return ipoBase;
    const def = IPO_TABS.find(t => t.id === tab);
    return def ? ipoBase.filter(a => def.keys.some(k => ((a.title || '') + ' ' + (a.desc || '')).toLowerCase().includes(k))) : ipoBase;
  }, [ipoBase, tab]);

  const E = React.createElement;
  return E(Layout, { title: 'IPO & Primary Market', desc: 'Live Mainboard & SME IPO tracker, subscription status, allotment links, and listing updates' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'IPO & Primary Market Intelligence', E('span', { className: 'slbl-count' }, filtered.length + ' stories')),
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
          IPO_TABS.map(t => E('button', { key: t.id, onClick: () => setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id), className: 'fchip ' + (tab === t.id ? 'on' : '') }, t.label + ' (' + (counts[t.id] || 0) + ')'))
        ),
        isLoading ? Array.from({ length: 5 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } })) : filtered.length > 0 ? filtered.map(a => E(ArticleCard, { key: a.id, article: a })) : E('div', { style: { padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching IPO updates in the current feed window.')
      ),
      E('div', { className: 'shell-aside' },
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '📊 IPO Segments'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            IPO_TABS.slice(1).map(t => E('div', { key: t.id, className: 'aside-row ' + (tab === t.id ? 'active' : ''), onClick: () => setTab(prev => prev === t.id ? 'ALL' : t.id), style: { padding: '8px 12px', margin: 0 } }, E('span', null, t.label), E('span', null, counts[t.id] || 0)))
          )
        ),
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '🔗 Official IPO & Allotment Portals'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            IPO_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noopener noreferrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '↗')))
          )
        )
      )
    )
  );
}
