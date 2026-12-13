import portalsData from '../data/portals.json';
import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const AMBER_BTN = {
  background: 'var(--blue)',
  color: 'var(--accent-fg)',
  borderColor: 'var(--blue)',
  fontWeight: 800,
};

const PRIMARY_TABS = [
  { id: 'editorials',   label: 'Editorials & Commentary', badge: 'GLOBAL & INDIA PRESS',              accent: 'var(--blue)' },
  { id: 'world',        label: 'Critical World Reports',  badge: 'IMF \u00b7 WORLD BANK \u00b7 OECD', accent: 'var(--cyan)' },
  { id: 'indiareports', label: 'India Official Reports',  badge: 'RBI \u00b7 MOSPI \u00b7 FINMIN \u00b7 NITI', accent: 'var(--blue)' },
  { id: 'household',    label: 'Household & Citizen Impact', badge: 'COST OF LIVING, JOBS & TAX',   accent: 'var(--green)' },
];

const EDITORIAL_SUB_TABS = [
  { id: 'ALL',    label: 'All Commentary',          rx: null },
  { id: 'global', label: 'Global Press & Magazines',rx: /\b(financial times|\bft\b|the economist|economist|bloomberg|wall street journal|\bwsj\b|project syndicate|breakingviews|new york times|nyt|guardian|foreign affairs|harvard business review|\bhbr\b|barron's|forbes|fortune)\b/i },
  { id: 'india',  label: 'Indian Business Houses',  rx: /\b(mint|livemint|business standard|economic times|financial express|businessline|indian express|the hindu|caravan|scroll|india|indian|rbi|sebi|rupee|nifty|sensex)\b/i },
  { id: 'deep',   label: 'Geopolitics & Tech Views',rx: /\b(geopolitics|tariff|trade war|ai|semiconductor|china|energy|climate|security|diplomacy|supply chain|industrial policy)\b/i },
];

const WORLD_SUB_TABS = [
  { id: 'ALL',     label: 'All Reports',             rx: null },
  { id: 'multi',   label: 'IMF, World Bank & OECD',  rx: /\b(imf|world bank|oecd|world economic forum|\bwef\b|united nations|\bun\b|wto|bis|adb|asian development bank|world economic outlook|financial stability report)\b/i },
  { id: 'ratings', label: 'Moody\'s, S&P & Fitch',   rx: /\b(moody's|moodys|fitch|s&p global|sovereign rating|credit outlook|rating agency)\b/i },
  { id: 'energy',  label: 'Energy & Climate (IEA)',  rx: /\b(\biea\b|\bopec\b|energy outlook|climate report|transition|emissions|crude outlook)\b/i },
];

const INDIA_REPORT_SUB_TABS = [
  { id: 'ALL',       label: 'All India Reports' },
  { id: 'quarterly', label: 'Quarterly & Periodic' },
  { id: 'annual',    label: 'Annual & Biennial' },
  { id: 'rbifin',    label: 'RBI & Finance Ministry' },
  { id: 'mospi',     label: 'MoSPI, NITI & Statutory' },
];

const HOUSEHOLD_SUB_TABS = [
  { id: 'ALL',    label: 'All Citizen Impact',       rx: null },
  { id: 'INDIA',  label: 'India Household & Tax',    rx: /\b(india|indian|rbi|rupee|inr|mumbai|delhi|sebi|epfo|gst|middle class|crore|lakh|income tax|80c|new tax regime)\b/i },
  { id: 'GLOBAL', label: 'Global Cost of Living',    rx: null },
  { id: 'rates',  label: 'EMIs, Inflation & Jobs',   rx: /\b(emi|home loan|interest rate|fixed deposit|\bfd\b|pf|epfo|pension|retail inflation|food inflation|unemployment|jobs|wage|salary|medical inflation|rent|housing)\b/i },
];

const INDIA_OFFICIAL_REPORTS = [
  {
    id: 'rbi-mpr',
    cadence: 'quarterly',
    agencyGroup: 'rbifin',
    frequency: 'QUARTERLY / BI-MONTHLY',
    title: 'Monetary Policy Report / Statements',
    issuer: 'Reserve Bank of India (RBI)',
    desc: 'Inflation, GDP growth projections, and interest rate decisions.',
    href: 'https://' + ['rbi', 'org', 'in'].join('.') + '/Scripts/PublicationsView.aspx',
    rx: /\b(monetary policy report|monetary policy statement|mpc|repo rate|rbi policy)\b/i,
  },
  {
    id: 'mospi-gdp',
    cadence: 'quarterly',
    agencyGroup: 'mospi',
    frequency: 'QUARTERLY',
    title: 'Quarterly GDP Estimates',
    issuer: 'National Statistical Office (NSO / MoSPI)',
    desc: 'Official quarterly economic growth figures across key sectors.',
    href: 'https://' + ['mospi', 'gov', 'in'].join('.'),
    rx: /\b(quarterly gdp|gdp estimates|gdp growth|gva|national statistical office|nso|mospi)\b/i,
  },
  {
    id: 'mospi-plfs',
    cadence: 'quarterly',
    agencyGroup: 'mospi',
    frequency: 'QUARTERLY',
    title: 'Periodic Labour Force Survey (PLFS) Quarterly Bulletin',
    issuer: 'MoSPI',
    desc: 'Urban employment, unemployment, and labor participation rates.',
    href: 'https://' + ['mospi', 'gov', 'in'].join('.'),
    rx: /\b(plfs|periodic labour force survey|unemployment rate|labour force participation|urban employment)\b/i,
  },
  {
    id: 'finmin-pdm',
    cadence: 'quarterly',
    agencyGroup: 'rbifin',
    frequency: 'QUARTERLY',
    title: 'Quarterly Report on Public Debt Management',
    issuer: 'Ministry of Finance',
    desc: 'Government borrowing and debt metrics.',
    href: 'https://' + ['dea', 'gov', 'in'].join('.'),
    rx: /\b(public debt management|government borrowing|dated securities|g-sec borrowing|debt-to-gdp)\b/i,
  },
  {
    id: 'rbi-fsr',
    cadence: 'quarterly',
    agencyGroup: 'rbifin',
    frequency: 'SEMI-ANNUAL',
    title: 'Financial Stability Report (FSR)',
    issuer: 'Reserve Bank of India (RBI)',
    desc: 'Systemic financial risks, bank stress tests, and asset quality.',
    href: 'https://' + ['rbi', 'org', 'in'].join('.') + '/Scripts/FsrPublications.aspx',
    rx: /\b(financial stability report|\bfsr\b|bank stress test|gnpa|asset quality|systemic risk)\b/i,
  },
  {
    id: 'finmin-es',
    cadence: 'annual',
    agencyGroup: 'rbifin',
    frequency: 'ANNUAL',
    title: 'Economic Survey of India',
    issuer: 'Ministry of Finance',
    desc: 'Annual review of economic performance and policy outlook ahead of the Union Budget.',
    href: 'https://' + ['indiabudget', 'gov', 'in'].join('.') + '/economicsurvey/',
    rx: /\b(economic survey|chief economic adviser|\bcea\b)\b/i,
  },
  {
    id: 'finmin-budget',
    cadence: 'annual',
    agencyGroup: 'rbifin',
    frequency: 'ANNUAL',
    title: 'Union Budget Documents',
    issuer: 'Ministry of Finance',
    desc: 'Annual government spending, revenue, tax policies, and fiscal deficit targets.',
    href: 'https://' + ['indiabudget', 'gov', 'in'].join('.'),
    rx: /\b(union budget|finance bill|fiscal deficit|budget documents|budget estimates)\b/i,
  },
  {
    id: 'rbi-annual',
    cadence: 'annual',
    agencyGroup: 'rbifin',
    frequency: 'ANNUAL',
    title: 'RBI Annual Report',
    issuer: 'Reserve Bank of India (RBI)',
    desc: 'Comprehensive assessment of the economy, banking regulation, and central bank operations.',
    href: 'https://' + ['rbi', 'org', 'in'].join('.') + '/Scripts/AnnualReportMainDisplay.aspx',
    rx: /\b(rbi annual report|reserve bank annual report|rbi balance sheet)\b/i,
  },
  {
    id: 'rbi-handbook',
    cadence: 'annual',
    agencyGroup: 'rbifin',
    frequency: 'ANNUAL',
    title: 'Handbook of Statistics on the Indian Economy',
    issuer: 'Reserve Bank of India (RBI)',
    desc: 'Historical and annual macroeconomic and financial datasets.',
    href: 'https://' + ['dbie', 'rbi', 'org', 'in'].join('.'),
    rx: /\b(handbook of statistics|dbie|database on indian economy)\b/i,
  },
  {
    id: 'mospi-asi',
    cadence: 'annual',
    agencyGroup: 'mospi',
    frequency: 'ANNUAL',
    title: 'Annual Survey of Industries (ASI)',
    issuer: 'MoSPI',
    desc: 'Organized manufacturing output, capital, and industrial employment data.',
    href: 'https://' + ['mospi', 'gov', 'in'].join('.'),
    rx: /\b(annual survey of industries|\basi\b|factory output|manufacturing output)\b/i,
  },
  {
    id: 'niti-sdg-mpi',
    cadence: 'annual',
    agencyGroup: 'mospi',
    frequency: 'ANNUAL',
    title: 'SDG India Index & National Multidimensional Poverty Index (MPI)',
    issuer: 'NITI Aayog',
    desc: 'State-level rankings on sustainable development and poverty reduction.',
    href: 'https://' + ['niti', 'gov', 'in'].join('.'),
    rx: /\b(sdg india index|multidimensional poverty index|\bmpi\b|niti aayog)\b/i,
  },
  {
    id: 'fsi-isfr',
    cadence: 'annual',
    agencyGroup: 'mospi',
    frequency: 'BIENNIAL',
    title: 'India State of Forest Report (ISFR)',
    issuer: 'Forest Survey of India (FSI)',
    desc: 'National forest, tree cover, and carbon stock assessment.',
    href: 'https://' + ['fsi', 'nic', 'in'].join('.'),
    rx: /\b(state of forest report|\bisfr\b|forest survey of india|forest cover|carbon stock)\b/i,
  },
  {
    id: 'ncrb-crime',
    cadence: 'annual',
    agencyGroup: 'mospi',
    frequency: 'ANNUAL',
    title: 'Crime in India',
    issuer: 'National Crime Records Bureau (NCRB)',
    desc: 'Nationwide crime and law enforcement statistics.',
    href: 'https://' + ['ncrb', 'gov', 'in'].join('.'),
    rx: /\b(crime in india|\bncrb\b|national crime records bureau)\b/i,
  },
];

const INDIA_REPORT_COMBINED_RX = new RegExp(INDIA_OFFICIAL_REPORTS.map(r => r.rx.source).join('|'), 'i');

const EDITORIAL_OUTLETS_RX = /\b(financial times|\bft\b|the economist|economist|bloomberg opinion|bloomberg|wall street journal|\bwsj\b|project syndicate|breakingviews|reuters breakingviews|new york times|nyt|guardian|foreign affairs|harvard business review|\bhbr\b|barron's|forbes|fortune|mint|livemint|business standard|economic times|financial express|hindu businessline|businessline|indian express|the hindu|caravan|scroll)\b/i;
const EDITORIAL_SIGNAL_RX = /\b(opinion|editorial|column|columns|commentary|perspective|perspectives|essay|analysis|view|views|op-ed|oped|breakingviews|long story|explained|letter from|lex|schumpeter|buttonwood|free exchange|charlemagne|banyan)\b/i;
const EDITORIAL_NOISE_RX = /\b(stocks to buy|shares to buy|target price|dividend|stock split|bonus share|ipo allotment|gmp|cricket|ipl|bollywood|horoscope|astrology|quiz|weather|box office)\b/i;
const WORLD_REPORT_RX = /\b(imf|world bank|oecd|world economic forum|\bwef\b|united nations|\bun\b|wto|bis|adb|asian development bank|global economic|world economic outlook|financial stability report|global risk|climate report|energy outlook|\biea\b|\bopec\b|rating agency|moody's|fitch|s&p global)\b/i;
const HOUSEHOLD_RX = /\b(household|households|cost of living|consumer|consumers|middle class|retail inflation|food inflation|grocery|fuel price|petrol|diesel|lpg|electricity tariff|emi|home loan|interest rate|savings|fixed deposit|\bfd\b|pf|epfo|pension|healthcare|medical inflation|education cost|rent|housing|unemployment|jobs|wage|salary|income tax|gst|taxpayer)\b/i;
const EDITORIAL_DESKS = portalsData.editorialDesks;
const RESEARCH_PORTALS = portalsData.officialReports;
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
function classifyResearchPillar(a) {
const title = String(a.title || '');
const full = title + ' ' + String(a.desc || '') + ' ' + String(a.source || '');
if (EDITORIAL_NOISE_RX.test(title)) return null;
if (INDIA_REPORT_COMBINED_RX.test(title)) {
return 'indiareports';
}
if (a.sourceId === 'gnews-global-reports' || WORLD_REPORT_RX.test(title)) {
return 'world';
}
if (['gnews-ed-global', 'gnews-ed-india', 'gnews-ed-columns'].includes(a.sourceId) ||
EDITORIAL_SIGNAL_RX.test(title) ||
(EDITORIAL_OUTLETS_RX.test(full) && EDITORIAL_SIGNAL_RX.test(full))) {
return 'editorials';
}
if (INDIA_REPORT_COMBINED_RX.test(full)) {
return 'indiareports';
}
if (WORLD_REPORT_RX.test(full)) {
return 'world';
}
if (HOUSEHOLD_RX.test(full)) {
return 'household';
}
return null;
}
export default function ResearchPage() {
const router = useRouter();
const [branch, setBranch] = useState('editorials');
const [subTab, setSubTab] = useState('ALL');
const [selectedReportId, setSelectedReportId] = useState(null);
useEffect(() => {
const q = String(router.query?.view || '').toLowerCase();
if (['editorials', 'world', 'indiareports', 'household'].includes(q)) {
setBranch(q);
}
}, [router.query]);
const selectBranch = id => {
setBranch(id);
setSubTab('ALL');
setSelectedReportId(null);
router.replace({ pathname: router.pathname, query: { view: id } }, undefined, { shallow: true });
};
const { data: edData, isLoading: edLoading } = useSWR('/api/feed?stream=editorials', fetcher, { revalidateOnFocus: false });
const { data: resData, isLoading: resLoading } = useSWR('/api/feed?stream=research', fetcher, { revalidateOnFocus: false });
const { data: macroData, isLoading: macroLoading } = useSWR('/api/feed?stream=macro', fetcher, { revalidateOnFocus: false });
const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const allArticles = useMemo(() => {
return dedupeAndSortNewest([
...(Array.isArray(edData?.articles) ? edData.articles : new Array()),
...(Array.isArray(resData?.articles) ? resData.articles : new Array()),
...(Array.isArray(macroData?.articles) ? macroData.articles : new Array()),
...(Array.isArray(mainData?.articles) ? mainData.articles : new Array()),
]);
}, [edData, resData, macroData, mainData]);
const grouped = useMemo(() => {
const map = { editorials: new Array(), world: new Array(), indiareports: new Array(), household: new Array() };
for (const a of allArticles) {
const p = classifyResearchPillar(a);
if (p && map[p]) map[p].push(a);
}
return map;
}, [allArticles]);
const indiaReportCards = useMemo(() => {
return INDIA_OFFICIAL_REPORTS
.filter(rep => {
if (subTab === 'quarterly') return rep.cadence === 'quarterly';
if (subTab === 'annual') return rep.cadence === 'annual';
if (subTab === 'rbifin') return rep.agencyGroup === 'rbifin';
if (subTab === 'mospi') return rep.agencyGroup === 'mospi';
return true;
})
.map(rep => ({
...rep,
matchCount: allArticles.filter(a => rep.rx.test((a.title || '') + ' ' + (a.desc || ''))).length,
}));
}, [subTab, allArticles]);
const indiaReportSubCounts = useMemo(() => ({
ALL: INDIA_OFFICIAL_REPORTS.length,
quarterly: INDIA_OFFICIAL_REPORTS.filter(r => r.cadence === 'quarterly').length,
annual: INDIA_OFFICIAL_REPORTS.filter(r => r.cadence === 'annual').length,
rbifin: INDIA_OFFICIAL_REPORTS.filter(r => r.agencyGroup === 'rbifin').length,
mospi: INDIA_OFFICIAL_REPORTS.filter(r => r.agencyGroup === 'mospi').length,
}), []);
const activeSubDefs = branch === 'editorials'
? EDITORIAL_SUB_TABS
: branch === 'world'
? WORLD_SUB_TABS
: branch === 'indiareports'
? INDIA_REPORT_SUB_TABS
: HOUSEHOLD_SUB_TABS;
const isIndiaHousehold = a => /\b(india|indian|rbi|rupee|inr|mumbai|delhi|sebi|epfo|gst|modi|sitharaman|middle class|crore|lakh|income tax)\b/i.test((a.title || '') + ' ' + (a.desc || ''));
const subCounts = useMemo(() => {
if (branch === 'indiareports') return indiaReportSubCounts;
const base = grouped[branch] || new Array();
const map = { ALL: base.length };
for (const t of activeSubDefs.slice(1)) {
if (branch === 'household' && t.id === 'INDIA') {
map[t.id] = base.filter(isIndiaHousehold).length;
} else if (branch === 'household' && t.id === 'GLOBAL') {
map[t.id] = base.filter(a => !isIndiaHousehold(a)).length;
} else if (t.rx) {
map[t.id] = base.filter(a => t.rx.test((a.title || '') + ' ' + (a.desc || '') + ' ' + (a.source || ''))).length;
}
}
return map;
}, [grouped, branch, activeSubDefs, indiaReportSubCounts]);
const activeFeed = useMemo(() => {
if (branch === 'indiareports') {
if (selectedReportId) {
const rep = INDIA_OFFICIAL_REPORTS.find(r => r.id === selectedReportId);
return rep ? allArticles.filter(a => rep.rx.test((a.title || '') + ' ' + (a.desc || ''))) : new Array();
}
const allowedReps = indiaReportCards;
return allArticles.filter(a => allowedReps.some(rep => rep.rx.test((a.title || '') + ' ' + (a.desc || ''))));
}
const base = grouped[branch] || new Array();
if (subTab === 'ALL') return base;
if (branch === 'household' && subTab === 'INDIA') return base.filter(isIndiaHousehold);
if (branch === 'household' && subTab === 'GLOBAL') return base.filter(a => !isIndiaHousehold(a));
const def = activeSubDefs.find(t => t.id === subTab);
if (!def || !def.rx) return base;
return base.filter(a => def.rx.test((a.title || '') + ' ' + (a.desc || '') + ' ' + (a.source || '')));
}, [grouped, branch, subTab, activeSubDefs, selectedReportId, indiaReportCards, allArticles]);
const trending = useMemo(() => extractTrending(activeFeed, 3), [activeFeed]);
const feedClean = useMemo(() => activeFeed.filter(a => !isTrendingArticle(a, trending.keys)), [activeFeed, trending]);
const branchMeta = PRIMARY_TABS.find(b => b.id === branch) || PRIMARY_TABS.at(0);
const selectedReportObj = selectedReportId ? INDIA_OFFICIAL_REPORTS.find(r => r.id === selectedReportId) : null;
let isBranchLoading = false;
if (branch === 'editorials') isBranchLoading = edLoading && mainLoading && activeFeed.length === 0;
else if (branch === 'world') isBranchLoading = resLoading && mainLoading && activeFeed.length === 0;
else if (branch === 'indiareports') isBranchLoading = macroLoading && resLoading && mainLoading && activeFeed.length === 0;
else isBranchLoading = mainLoading && activeFeed.length === 0;
const E = React.createElement;
return E(Layout, {
title: 'Reports & Editorials' + MID_DOT + branchMeta.label,
desc: 'Curated editorials, critical world reports, and official Indian quarterly & annual reports from RBI, MoSPI, Ministry of Finance, NITI Aayog, FSI & NCRB',
},
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
PRIMARY_TABS.map(b => {
const active = branch === b.id;
const count = b.id === 'indiareports' ? INDIA_OFFICIAL_REPORTS.length : (grouped[b.id]?.length || 0);
return E('button', {
key: b.id,
type: 'button',
onClick: () => selectBranch(b.id),
style: {
textAlign: 'left',
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid ' + (active ? 'var(--blue)' : b.accent),
borderRadius: 8,
padding: '11px 12px',
transition: 'all 0.15s',
},
},
E('div', { style: { fontSize: '0.60rem', fontWeight: 800, letterSpacing: '0.06em', color: active ? 'var(--blue)' : 'var(--muted)', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, b.badge),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 } },
E('span', { style: { fontSize: '0.88rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, b.label),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: active ? 'var(--blue)' : 'var(--muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 } }, count)
)
);
})
),
E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
selectedReportObj
? ('Report Coverage: ' + selectedReportObj.title)
: (branchMeta.label + ' Stream'),
(subTab !== 'ALL' || selectedReportId)
? E('button', {
type: 'button',
onClick: () => { setSubTab('ALL'); setSelectedReportId(null); },
className: 'tb-btn',
style: { marginLeft: 8, ...AMBER_BTN },
}, '\u00d7 Reset Filter')
: null,
E('span', { className: 'slbl-count' }, branch === 'indiareports' ? (indiaReportCards.length + ' reports \u00b7 ' + activeFeed.length + ' updates') : (activeFeed.length + ' items'))
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
activeSubDefs.map(t =>
E('button', {
key: t.id,
type: 'button',
onClick: () => {
setSelectedReportId(null);
setSubTab(prev => (prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id));
},
className: 'fchip ' + (subTab === t.id ? 'on' : ''),
style: subTab === t.id ? AMBER_BTN : undefined,
}, t.label + ' (' + (subCounts[t.id] || 0) + ')')
)
),
branch === 'indiareports'
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(260px, 1fr))', gap: 10, marginBottom: 22 } },
indiaReportCards.map(rep => {
const isSel = selectedReportId === rep.id;
const badgeCol = rep.cadence === 'quarterly' ? 'var(--cyan)' : 'var(--blue)';
return E('div', {
key: rep.id,
style: {
display: 'flex',
flexDirection: 'column',
justifyContent: 'space-between',
background: isSel ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (isSel ? 'var(--blue)' : 'var(--border)'),
borderLeft: '3px solid ' + badgeCol,
borderRadius: 8,
padding: '12px 14px',
gap: 8,
},
},
E('div', null,
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 5 } },
E('span', { style: { fontSize: '0.60rem', fontWeight: 800, letterSpacing: '0.06em', color: badgeCol, fontFamily: 'var(--font-mono)' } }, rep.frequency),
E('span', { style: { fontSize: '0.63rem', fontWeight: 700, color: 'var(--muted)' } }, rep.issuer)
),
E('div', { style: { fontSize: '0.86rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', lineHeight: 1.3, marginBottom: 4 } }, rep.title),
E('div', { style: { fontSize: '0.73rem', color: 'var(--body)', lineHeight: 1.45 } }, rep.desc)
),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, paddingTop: 6, borderTop: '1px solid var(--border)' } },
E('button', {
type: 'button',
onClick: () => setSelectedReportId(prev => prev === rep.id ? null : rep.id),
style: {
fontSize: '0.67rem',
fontWeight: 800,
fontFamily: 'var(--font-mono)',
color: isSel ? 'var(--accent-fg)' : 'var(--blue)',
background: isSel ? 'var(--blue)' : 'transparent',
border: '1px solid var(--border2)',
borderRadius: 5,
padding: '3px 8px',
},
}, isSel ? '\u2713 Showing News (' + rep.matchCount + ')' : 'Filter News (' + rep.matchCount + ')'),
E('a', {
href: rep.href,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
style: { fontSize: '0.68rem', fontWeight: 800, color: 'var(--cyan)', textDecoration: 'none' },
}, 'Official Portal \u2197')
)
);
})
)
: null,
branch === 'indiareports' && activeFeed.length > 0
? E('div', { className: 'slbl', style: { marginBottom: 14 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--cyan)' } }),
selectedReportObj ? ('Latest Releases & Analysis: ' + selectedReportObj.title) : 'Latest Coverage on Indian Official Reports',
E('span', { className: 'slbl-count' }, activeFeed.length + ' articles')
)
: null,
branch !== 'indiareports' && !isBranchLoading && trending.items.length > 0
? E(TrendingBoard, { items: trending.items, label: 'Featured in ' + branchMeta.label, accent: 'var(--blue)' })
: null,
isBranchLoading
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: feedClean.length > 0
? feedClean.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: branch !== 'indiareports'
? E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching reports or commentary in this filter window.')
: null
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