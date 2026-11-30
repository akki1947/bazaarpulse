import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => {
  if (!r.ok) throw new Error('Feed request failed');
  return r.json();
});
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;

// Hardcoded Constitutional Parliamentary Strength for India (Active Current Composition)
const INDIA_PARLIAMENT_SEATS = [
  {
    id: 'rajya-sabha',
    badge: 'UPPER HOUSE · PERMANENT',
    title: 'Total Rajya Sabha Seats',
    total: '245',
    breakdown: '233 Elected + 12 Nominated · Max Limit: 250',
    majority: 'Majority Mark: 123',
  },
  {
    id: 'lok-sabha',
    badge: 'LOWER HOUSE · 5-YEAR TERM',
    title: 'Total Lok Sabha Seats',
    total: '543',
    breakdown: '543 Direct Constituencies · Max Limit: 550',
    majority: 'Majority Mark: 272',
  },
];

// Live Scoreboard Jurisdiction Metadata (NO hardcoded dates, years, winners, or live tallies)
// Priority 1-30: India National & States/UTs | Priority 31-40: Top 10 World Economies (ex-India)
const JURISDICTIONS = [
  { id: 'in-ls', priority: 1,  group: 'INDIA', flag: '🇮🇳', name: 'LOK SABHA',        rx: /lok sabha|general election|parliamentary poll/i },
  { id: 'in-rs', priority: 2,  group: 'INDIA', flag: '🇮🇳', name: 'RAJYA SABHA',      rx: /rajya sabha|upper house poll/i },
  { id: 'in-wb', priority: 3,  group: 'INDIA', flag: '🇮🇳', name: 'WEST BENGAL',      rx: /west bengal|bengal assembly|kolkata poll/i },
  { id: 'in-tn', priority: 4,  group: 'INDIA', flag: '🇮🇳', name: 'TAMIL NADU',       rx: /tamil nadu|chennai poll/i },
  { id: 'in-as', priority: 5,  group: 'INDIA', flag: '🇮🇳', name: 'ASSAM',            rx: /\bassam\b|guwahati poll/i },
  { id: 'in-kl', priority: 6,  group: 'INDIA', flag: '🇮🇳', name: 'KERALA',           rx: /\bkerala\b|thiruvananthapuram poll/i },
  { id: 'in-py', priority: 7,  group: 'INDIA', flag: '🇮🇳', name: 'PUDUCHERRY',       rx: /puducherry|pondicherry/i },
  { id: 'in-br', priority: 8,  group: 'INDIA', flag: '🇮🇳', name: 'BIHAR',            rx: /\bbihar\b|patna poll/i },
  { id: 'in-dl', priority: 9,  group: 'INDIA', flag: '🇮🇳', name: 'DELHI',            rx: /\bdelhi\b|mcd poll/i },
  { id: 'in-mh', priority: 10, group: 'INDIA', flag: '🇮🇳', name: 'MAHARASHTRA',      rx: /maharashtra|mumbai|bmc poll/i },
  { id: 'in-up', priority: 11, group: 'INDIA', flag: '🇮🇳', name: 'UTTAR PRADESH',    rx: /uttar pradesh|\bup\b.*(poll|election|bypoll)/i },
  { id: 'in-ap', priority: 12, group: 'INDIA', flag: '🇮🇳', name: 'ANDHRA PRADESH',   rx: /andhra pradesh|\bandhra\b/i },
  { id: 'in-tg', priority: 13, group: 'INDIA', flag: '🇮🇳', name: 'TELANGANA',        rx: /telangana|hyderabad poll/i },
  { id: 'in-ka', priority: 14, group: 'INDIA', flag: '🇮🇳', name: 'KARNATAKA',        rx: /karnataka|bengaluru poll/i },
  { id: 'in-gj', priority: 15, group: 'INDIA', flag: '🇮🇳', name: 'GUJARAT',          rx: /\bgujarat\b/i },
  { id: 'in-rj', priority: 16, group: 'INDIA', flag: '🇮🇳', name: 'RAJASTHAN',        rx: /rajasthan/i },
  { id: 'in-mp', priority: 17, group: 'INDIA', flag: '🇮🇳', name: 'MADHYA PRADESH',   rx: /madhya pradesh/i },
  { id: 'in-od', priority: 18, group: 'INDIA', flag: '🇮🇳', name: 'ODISHA',           rx: /\bodisha\b|orissa/i },
  { id: 'in-hr', priority: 19, group: 'INDIA', flag: '🇮🇳', name: 'HARYANA',          rx: /\bharyana\b/i },
  { id: 'in-jh', priority: 20, group: 'INDIA', flag: '🇮🇳', name: 'JHARKHAND',        rx: /jharkhand/i },
  { id: 'in-pb', priority: 21, group: 'INDIA', flag: '🇮🇳', name: 'PUNJAB',           rx: /\bpunjab\b/i },
  { id: 'in-jk', priority: 22, group: 'INDIA', flag: '🇮🇳', name: 'JAMMU & KASHMIR',  rx: /jammu|kashmir|\bj&k\b/i },
  { id: 'in-cg', priority: 23, group: 'INDIA', flag: '🇮🇳', name: 'CHHATTISGARH',     rx: /chhattisgarh/i },
  { id: 'in-uk', priority: 24, group: 'INDIA', flag: '🇮🇳', name: 'UTTARAKHAND',      rx: /uttarakhand/i },
  { id: 'in-hp', priority: 25, group: 'INDIA', flag: '🇮🇳', name: 'HIMACHAL PRADESH', rx: /himachal/i },
  { id: 'in-ga', priority: 26, group: 'INDIA', flag: '🇮🇳', name: 'GOA',              rx: /\bgoa\b/i },
  { id: 'in-ne', priority: 27, group: 'INDIA', flag: '🇮🇳', name: 'NORTHEAST STATES', rx: /manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal/i },
  // Top 10 World Economies by GDP (Ranked after India)
  { id: 'ec-us', priority: 31, group: 'GLOBAL10', flag: '🇺🇸', name: 'UNITED STATES',  rx: /\bu\.?s\.?\b|\bunited states\b|midterm|senate|congress|white house/i },
  { id: 'ec-cn', priority: 32, group: 'GLOBAL10', flag: '🇨🇳', name: 'CHINA',          rx: /\bchina\b|chinese|beijing.*(congress|election|poll)/i },
  { id: 'ec-de', priority: 33, group: 'GLOBAL10', flag: '🇩🇪', name: 'GERMANY',        rx: /\bgermany\b|german|bundestag/i },
  { id: 'ec-jp', priority: 34, group: 'GLOBAL10', flag: '🇯🇵', name: 'JAPAN',          rx: /\bjapan\b|japanese|diet.*(poll|election)/i },
  { id: 'ec-uk', priority: 35, group: 'GLOBAL10', flag: '🇬🇧', name: 'UNITED KINGDOM', rx: /\bu\.?k\.?\b|britain|british|westminster/i },
  { id: 'ec-fr', priority: 36, group: 'GLOBAL10', flag: '🇫🇷', name: 'FRANCE',         rx: /\bfrance\b|french|national assembly/i },
  { id: 'ec-it', priority: 37, group: 'GLOBAL10', flag: '🇮🇹', name: 'ITALY',          rx: /\bitaly\b|italian|rome.*(poll|election)/i },
  { id: 'ec-br', priority: 38, group: 'GLOBAL10', flag: '🇧🇷', name: 'BRAZIL',         rx: /\bbrazil\b|brazilian/i },
  { id: 'ec-ca', priority: 39, group: 'GLOBAL10', flag: '🇨🇦', name: 'CANADA',         rx: /\bcanada\b|canadian|ottawa.*(poll|election)/i },
  { id: 'ec-kr', priority: 40, group: 'GLOBAL10', flag: '🇰🇷', name: 'SOUTH KOREA',    rx: /south korea|korean|seoul.*(poll|election)/i },
];

const STRICT_TABS = [
  { id: 'ALL',        label: 'All Coverage' },
  { id: 'indiaState', label: 'India State & Bypolls' },
  { id: 'lokSabha',   label: 'Lok Sabha' },
  { id: 'rajyaSabha', label: 'Rajya Sabha' },
  { id: 'usa',        label: 'USA' },
  { id: 'eci',        label: 'Election Commission' },
];

const ECI_PORTALS = [
  { name: 'ECI Election Results',  full: 'Official Live Seat Tally',        href: PROTO + ['results', 'eci', 'gov', 'in'].join('.') },
  { name: 'Election Commission',   full: 'Press Notes & Schedules',         href: PROTO + ['eci', 'gov', 'in'].join('.') },
  { name: 'Voters Service Portal', full: 'EPIC / Electoral Roll Search',    href: PROTO + ['voters', 'eci', 'gov', 'in'].join('.') },
  { name: 'ECI Affidavit Portal',  full: 'Candidate Criminal & Asset Data', href: PROTO + ['affidavit', 'eci', 'gov', 'in'].join('.') },
  { name: 'PRS Election Watch',    full: 'Legislative & Election Analysis', href: PROTO + ['prsindia', 'org'].join('.') },
];

// Mutually exclusive single-bucket classifier -> guarantees ZERO duplicate entries across tabs
function classifyArticle(a) {
  const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
  const isElec = ['gnews-elections-india', 'gnews-elections-global'].includes(a.sourceId) ||
    /\belection\b|\belections\b|election result|vote count|counting of votes|bypoll|by-poll|\beci\b|election commission|wins election|poll defeat|poll victory|voter turnout|assembly poll|vidhan sabha|lok sabha|rajya sabha|midterm|senate race/i.test(txt);
  if (!isElec) return null;

  // 1. Election Commission (ECI procedural, rolls, EVM, schedules, MCC)
  if (/\beci\b|election commission|electoral roll|\bevm\b|\bvvpat\b|model code of conduct|voter turnout|voter id|\bepic\b|poll schedule|nomination filing|chief election commissioner/i.test(txt)) {
    return 'eci';
  }
  // 2. Rajya Sabha (Upper House specific)
  if (/rajya sabha|upper house poll|biennial poll.*council of states/i.test(txt)) {
    return 'rajyaSabha';
  }
  // 3. Lok Sabha (Lower House / General Election specific)
  if (/lok sabha|general election|parliamentary bypoll|\bmp\b seat|delimitation.*lok sabha/i.test(txt)) {
    return 'lokSabha';
  }
  // 4. India State & Bypolls (Assemblies, local bodies, state bypolls)
  if (/\bindia\b|assembly|vidhan sabha|bypoll|by-poll|municipal|panchayat|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|\bup\b|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|\bgoa\b|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal/i.test(txt)) {
    return 'indiaState';
  }
  // 5. USA (US Federal, Midterm, Senate, House, Presidential)
  if (/\bu\.?s\.?\b|\bu\.s\.a\.?\b|united states|american election|midterm|u\.?s\.? senate|u\.?s\.? congress|white house race|swing state|electoral college/i.test(txt)) {
    return 'usa';
  }
  return null;
}

function extractLiveTally(text) {
  const matches = text.match(/\b([A-Z]{2,8}(?:\([A-Z]\))?\+?\s+\d{1,3})\b/g);
  if (!matches || matches.length < 2) return null;
  const unique = Array.from(new Set(matches.map(m => m.replace(/\s+/g, ' ').trim())));
  return unique.slice(0, 4).join(', ');
}

function extractLiveHeadline(title) {
  const seatVerdict = title.match(/([A-Za-z0-9&()+\s.-]{2,34}\b(?:wins|won|leads|leading|largest party with|secures|bags|clinches)\s+\d{1,3}(?:\s+of\s+\d{1,3})?\s+seats?)/i);
  if (seatVerdict) return seatVerdict[1].trim();
  const clean = title.split(/[-|–:]/)[0].trim();
  return clean.length > 64 ? clean.slice(0, 61).trim() + '…' : clean;
}

function buildLiveScoreboard(articles) {
  const cards = [];
  const usedArticleIds = new Set();

  for (const jur of JURISDICTIONS) {
    const hit = articles.find(a => !usedArticleIds.has(a.link || a.title) && jur.rx.test((a.title || '') + ' ' + (a.desc || '')))
      || articles.find(a => jur.rx.test((a.title || '') + ' ' + (a.desc || '')));
    if (!hit) continue;

    usedArticleIds.add(hit.link || hit.title);
    const title = hit.title || '';
const fullText = title + ' ' + (hit.desc || '');
const pubObj = hit.pub ? new Date(hit.pub) : null;
const yearStr = pubObj && !isNaN(pubObj.getTime()) ? String(pubObj.getFullYear()) : '';
const dateStr = pubObj && !isNaN(pubObj.getTime())
? pubObj.toLocaleDateString('en-IN', { day: '2-digit', month: 'short' })
: 'Live';
const isLive = /counting|leads|leading|trends|live|underway|voting/i.test(title);
const isFinal = /wins|won|victory|defeat|lost|elected|results|verdict|mandate|sweeps/i.test(title);
const badge = isLive ? 'COUNTING' : isFinal ? 'VERDICT' : null;
const headline = extractLiveHeadline(title);
const partyTally = extractLiveTally(fullText);
const srcName = hit.source || 'Feed';
const subLine = partyTally ? (partyTally + ' · ' + srcName) : (dateStr + ' · ' + srcName + ' ↗');
cards.push({
id: jur.id,
priority: jur.priority,
group: jur.group,
flag: jur.flag,
kicker: yearStr ? (jur.flag + ' ' + jur.name + ' · ' + yearStr) : (jur.flag + ' ' + jur.name),
badge,
isLive,
headline,
subLine,
link: hit.link || '#',
});
}
return cards.sort((a, b) => a.priority - b.priority);
}
export default function ElectionsPage() {
const [tab, setTab] = useState('ALL');
const [scope, setScope] = useState('ALL');
const { data, error, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const articles = data?.articles || [];
const grouped = useMemo(() => {
const buckets = { ALL: [], indiaState: [], lokSabha: [], rajyaSabha: [], usa: [], eci: [] };
const seen = new Set();
for (const a of articles) {
const normTitle = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 55);
const dedupKey = normTitle || (a.link || '').toLowerCase().trim();
if (!dedupKey || seen.has(dedupKey)) continue;
const bucket = classifyArticle(a);
if (!bucket) continue;
seen.add(dedupKey);
buckets[bucket].push(a);
buckets.ALL.push(a);
}
return buckets;
}, [articles]);
const allCards = useMemo(() => buildLiveScoreboard(grouped.ALL), [grouped.ALL]);
const indiaCount = useMemo(() => allCards.filter(c => c.group === 'INDIA').length, [allCards]);
const globalCount = useMemo(() => allCards.filter(c => c.group === 'GLOBAL10').length, [allCards]);
const visibleCards = useMemo(() => {
if (scope === 'INDIA') return allCards.filter(c => c.group === 'INDIA');
if (scope === 'GLOBAL10') return allCards.filter(c => c.group === 'GLOBAL10');
return allCards;
}, [allCards, scope]);
const activeFeed = grouped[tab] || [];
const E = React.createElement;
return E(Layout, { title: 'Election Results', desc: 'India Parliament seat structure, live election scorecards, and strictly grouped feeds' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
// Sub-Section: Hardcoded India Parliament Seat Strength
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--yellow)' } }),
'🇮🇳 Parliament of India · Constitutional Seat Strength',
E('span', { className: 'slbl-count' }, 'Bicameral Reference')
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(260px, 1fr))', gap: 10, marginBottom: 22 } },
INDIA_PARLIAMENT_SEATS.map(s => E('div', {
key: s.id,
style: {
background: 'var(--surface)',
border: '1px solid var(--border)',
borderLeft: '3px solid var(--blue)',
borderRadius: 6,
padding: '12px 15px',
display: 'flex',
flexDirection: 'column',
gap: 4,
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, letterSpacing: '0.04em', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, s.badge),
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: 'var(--green)', fontFamily: 'var(--font-mono)' } }, s.majority)
),
E('div', { style: { display: 'flex', alignItems: 'baseline', justifyContent: 'space-between', gap: 8, marginTop: 2 } },
E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, s.title),
E('span', { style: { fontSize: '1.35rem', fontWeight: 800, color: 'var(--yellow)', fontFamily: 'var(--font-mono)', lineHeight: 1 } }, s.total)
),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', marginTop: 2 } }, s.breakdown)
))
),
// Live Election Scoreboard (India Priority -> Top 10 Economies)
E('div', { style: { display: 'flex', flexWrap: 'wrap', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 12 } },
E('div', { className: 'slbl', style: { margin: 0 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
'Live Election Scoreboard (India Priority → Top 10 Economies)',
E('span', { className: 'slbl-count' }, visibleCards.length + ' active')
),
allCards.length > 0 && E('div', { style: { display: 'flex', gap: 5 } },
[
{ id: 'ALL', label: 'All (' + allCards.length + ')' },
{ id: 'INDIA', label: '🇮🇳 India (' + indiaCount + ')' },
{ id: 'GLOBAL10', label: '🌐 Top 10 Economies (' + globalCount + ')' },
].map(s => E('button', {
key: s.id,
onClick: () => setScope(s.id),
className: 'fchip ' + (scope === s.id ? 'on' : ''),
style: { fontSize: 'var(--fs-label)', padding: '3px 8px' }
}, s.label))
)
),
isLoading
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 10, marginBottom: 24 } },
Array.from({ length: 4 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 92, borderRadius: 6 } }))
)
: error
? E('div', { style: { padding: 14, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--red, #ef4444)', fontSize: 'var(--fs-xs)', marginBottom: 20 } }, 'Feed temporarily unavailable — verify live tallies directly on results.eci.gov.in.')
: visibleCards.length > 0
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 10, marginBottom: 24 } },
visibleCards.map(c => E('a', {
key: c.id,
href: c.link,
target: '_blank',
rel: 'noopener noreferrer',
style: {
display: 'flex',
flexDirection: 'column',
justifyContent: 'space-between',
background: 'var(--surface)',
border: '1px solid var(--border)',
borderRadius: 6,
padding: '13px 15px',
textDecoration: 'none',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 6 } },
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, letterSpacing: '0.04em', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, c.kicker),
c.badge && E('span', { style: { fontSize: 10, fontWeight: 700, color: c.isLive ? 'var(--green)' : 'var(--blue)', border: '1px solid ' + (c.isLive ? 'var(--green)' : 'var(--blue)'), padding: '0 4px', borderRadius: 2, whiteSpace: 'nowrap' } }, c.badge)
),
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.32, marginBottom: 6, fontFamily: 'var(--font-sans)' } }, c.headline),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, c.subLine)
))
)
: E('div', { style: { padding: 14, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginBottom: 20 } }, 'No active election events detected in the current live feed window — check official portals on the right.'),
// Specific Sub-Tabs (Zero Duplicates)
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }),
'Election Streams (Strict Non-Overlapping Sub-Tabs)',
E('span', { className: 'slbl-count' }, activeFeed.length + ' unique')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
STRICT_TABS.map(t => E('button', {
key: t.id,
onClick: () => setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (tab === t.id ? 'on' : '')
}, t.label + ' (' + (grouped[t.id]?.length || 0) + ')'))
),
isLoading
? Array.from({ length: 4 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: activeFeed.length > 0
? activeFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6 } }, 'No unique reports in this sub-tab during the current feed window.')
),
// Right Sidebar
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '📊 Election Sub-Tabs'),
E('div', { className: 'w-body', style: { padding: 0 } },
STRICT_TABS.slice(1).map(t => E('div', {
key: t.id,
className: 'aside-row ' + (tab === t.id ? 'active' : ''),
onClick: () => setTab(prev => prev === t.id ? 'ALL' : t.id),
style: { padding: '8px 12px', margin: 0, cursor: 'pointer' }
}, E('span', null, t.label), E('span', null, grouped[t.id]?.length || 0)))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '🏛️ Official ECI & Electoral Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
ECI_PORTALS.map((p, i) => E('a', {
key: i,
href: p.href,
target: '_blank',
rel: 'noopener noreferrer',
className: 'aside-row',
style: { padding: '8px 12px', margin: 0, display: 'flex' }
}, E('span', null, p.name + ' · ' + p.full), E('span', { style: { color: 'var(--blue)' } }, '↗')))
)
)
)
)
);
}
