import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w', 'w', 'w', '.'].join('');
const WORLD_DISCOURSE_KEYS = [
'imf', 'world bank', 'oecd', 'wef', 'world economic forum', 'united nations', 'who ', 'wto', 'unctad',
'opec', 'bis', 'federal reserve', 'global outlook', 'world economic outlook', 'global growth',
'sovereign debt', 'global trade', 'climate', 'inequality', 'unemployment', 'food security', 'geopolitical', 'recession'
];
const STOCK_EXCLUDE_RX = /\bstocks?\b|\bshares?\b|\bnifty\b|\bsensex\b|top picks|stock list|target price|\bipo\b|brokerage|multibagger|buy rating|sell rating/i;
const CITIZEN_KEYS = [
'inflation', 'food price', 'protein', 'milk', 'lpg', 'petrol', 'diesel', 'emi', 'home loan', 'gold loan',
'layoff', 'lay off', 'jobs', 'hiring', 'salary', 'wages', 'income tax', 'gst', 'epfo', 'pf ', 'pension',
'healthcare', 'hospital', 'education', 'housing', 'rent', 'drought', 'electricity', 'household', 'middle class', 'farmer'
];
const OFFICIAL_REPORTS = [
{ name: 'RBI Bulletin & Reports',     href: PROTO + W3 + 'rbi.org.in/Scripts/BS_ViewBulletin.aspx' },
{ name: 'India Economic Survey',      href: PROTO + 'indiabudget.gov.in/economicsurvey/' },
{ name: 'Union Budget Documents',     href: PROTO + 'indiabudget.gov.in/' },
{ name: 'MoSPI / NSO Macro Data',     href: PROTO + W3 + 'mospi.gov.in/' },
{ name: 'SEBI Research & Reports',    href: PROTO + W3 + 'sebi.gov.in/reports-and-statistics.html' },
{ name: 'NSDL FPI Daily Data',        href: PROTO + 'fpi.nsdl.co.in/web/Reports/Latest.aspx' },
{ name: 'World Bank India Overview',  href: PROTO + W3 + 'worldbank.org/en/country/india' },
{ name: 'IMF World Economic Outlook', href: PROTO + W3 + 'imf.org/en/Publications/WEO' },
];
export default function ReportsPage() {
const [activeTab, setActiveTab] = useState('worldrep');
const { data: repData, isLoading: repLoading } = useSWR('/api/feed?stream=research', fetcher, { revalidateOnFocus: false });
const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const articles = useMemo(() => {
const combined = [
...(Array.isArray(repData?.articles) ? repData.articles : []),
...(Array.isArray(mainData?.articles) ? mainData.articles : []),
].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
const out = [];
const seen = new Set();
for (const a of combined) {
const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
if (!k || seen.has(k)) continue;
seen.add(k);
out.push(a);
}
return out;
}, [repData, mainData]);
const worldBuzzingReports = useMemo(() => {
return articles.filter(a => {
const full = (a.title || '') + ' ' + (a.desc || '');
if (STOCK_EXCLUDE_RX.test(full)) return false;
const txt = full.toLowerCase();
return WORLD_DISCOURSE_KEYS.some(k => txt.includes(k));
}).slice(0, 20);
}, [articles]);
const { indiaLinks, worldLinks } = useMemo(() => {
const matched = articles.filter(a => CITIZEN_KEYS.some(k => ((a.title || '') + ' ' + (a.desc || '')).toLowerCase().includes(k)));
const indRx = /\bindia\b|indian|rbi|sebi|rupee|inr|mumbai|delhi|bengaluru|states|centre|modi|epfo|upi|rabi|monsoon|lakh|crore/i;
const ind = [];
const wld = [];
for (const a of matched) {
if (indRx.test((a.title || '') + ' ' + (a.desc || ''))) ind.push(a);
else wld.push(a);
}
return { indiaLinks: ind.slice(0, 15), worldLinks: wld.slice(0, 15) };
}, [articles]);
const E = React.createElement;
const renderLinkList = (list, emptyMsg) => E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '4px 14px', marginBottom: 24 } },
list.length > 0 ? list.map((item, i) => E('div', { key: item.id || i, style: { padding: '10px 0', borderBottom: !(i >= list.length - 1) ? '1px solid var(--border)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 } },
E('div', null,
E('a', { href: item.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, item.title),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', marginTop: 3 } }, item.source + ' \u00b7 ' + (item.pub ? new Date(item.pub).toLocaleDateString('en-IN') : 'Latest'))
),
E('a', { href: item.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { fontSize: 'var(--fs-label)', color: 'var(--blue)', flexShrink: 0, fontWeight: 700 } }, 'Link \u2197')
)) : E('div', { style: { padding: 14, color: 'var(--muted)', fontSize: 'var(--fs-xs)' } }, emptyMsg)
);
const SUB_TABS = [
{ id: 'worldrep',  label: '\ud83c\udf10 Critical World Reports (' + worldBuzzingReports.length + ')' },
{ id: 'household', label: '\ud83c\udfe0 Household & Citizen Impact (' + (indiaLinks.length + worldLinks.length) + ')' },
];
const isLoading = repLoading && mainLoading;
return E(Layout, { title: 'Reports', desc: 'Critical global public-discourse reports and India & World household impact intelligence' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16, paddingBottom: 10, borderBottom: '1px solid var(--border)' } },
SUB_TABS.map(t => E('button', { key: t.id, onClick: () => setActiveTab(t.id), className: 'fchip ' + (activeTab === t.id ? 'on' : '') }, t.label))
),
isLoading
? E('div', { className: 'skel', style: { height: 140 } })
: activeTab === 'worldrep' ? E('div', null,
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--purple)' } }), 'Critical & Buzzing World Reports (Public Discourse)', E('span', { className: 'slbl-count' }, worldBuzzingReports.length + ' links')),
renderLinkList(worldBuzzingReports, 'No critical global public-discourse reports in current feed window.')
) : E('div', null,
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--orange)' } }), '\ud83c\uddee\ud83c\uddf3 India Citizen & Household Impact Reports', E('span', { className: 'slbl-count' }, indiaLinks.length + ' links')),
renderLinkList(indiaLinks, 'No matching India household reports in current feed.'),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--cyan)' } }), '\ud83c\udf0d World Citizen & Cost-of-Living Reports', E('span', { className: 'slbl-count' }, worldLinks.length + ' links')),
renderLinkList(worldLinks, 'No matching global citizen reports in current feed.')
)
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\udcd1 Official Research Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
OFFICIAL_REPORTS.map((r, i) => E('a', { key: i, href: r.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, r.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
)
)
)
);
}