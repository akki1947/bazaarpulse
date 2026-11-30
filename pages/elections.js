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
const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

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

// Country/Jurisdiction metadata + incumbent PM/President reference for ongoing national polls
const COUNTRIES = [
  { id: 'in', flag: '🇮🇳', name: 'India',          leaderTitle: 'PM',        incumbent: 'Narendra Modi',        rx: /\bindia\b|lok sabha|vidhan sabha|assembly poll/i },
  { id: 'us', flag: '🇺🇸', name: 'United States',  leaderTitle: 'President', incumbent: 'Donald Trump',         rx: /\bu\.?s\.?\b|\bu\.s\.a\.?\b|united states|american election|midterm|senate|congress/i },
  { id: 'uk', flag: '🇬🇧', name: 'United Kingdom', leaderTitle: 'PM',        incumbent: 'Keir Starmer',         rx: /\bu\.?k\.?\b|britain|british|westminster/i },
  { id: 'ca', flag: '🇨🇦', name: 'Canada',         leaderTitle: 'PM',        incumbent: 'Mark Carney',          rx: /\bcanada\b|canadian|ottawa/i },
  { id: 'de', flag: '🇩🇪', name: 'Germany',        leaderTitle: 'Chancellor',incumbent: 'Friedrich Merz',       rx: /\bgermany\b|german|bundestag/i },
  { id: 'fr', flag: '🇫🇷', name: 'France',         leaderTitle: 'President', incumbent: 'Emmanuel Macron',      rx: /\bfrance\b|french|national assembly/i },
  { id: 'jp', flag: '🇯🇵', name: 'Japan',          leaderTitle: 'PM',        incumbent: 'Sanae Takaichi',       rx: /\bjapan\b|japanese|diet election/i },
  { id: 'au', flag: '🇦🇺', name: 'Australia',      leaderTitle: 'PM',        incumbent: 'Anthony Albanese',     rx: /\baustralia\b|australian|canberra/i },
  { id: 'br', flag: '🇧🇷', name: 'Brazil',         leaderTitle: 'President', incumbent: 'Luiz Inacio Lula',     rx: /\bbrazil\b|brazilian|brasilia/i },
  { id: 'kr', flag: '🇰🇷', name: 'South Korea',    leaderTitle: 'President', incumbent: 'Lee Jae-myung',        rx: /south korea|korean|seoul/i },
  { id: 'it', flag: '🇮🇹', name: 'Italy',          leaderTitle: 'PM',        incumbent: 'Giorgia Meloni',       rx: /\bitaly\b|italian|rome/i },
  { id: 'es', flag: '🇪🇸', name: 'Spain',          leaderTitle: 'PM',        incumbent: 'Pedro Sanchez',        rx: /\bspain\b|spanish|madrid/i },
  { id: 'bd', flag: '🇧🇩', name: 'Bangladesh',     leaderTitle: 'Chief Adv.',incumbent: 'Muhammad Yunus',       rx: /bangladesh|dhaka/i },
  { id: 'lk', flag: '🇱🇰', name: 'Sri Lanka',      leaderTitle: 'President', incumbent: 'Anura Kumara Dissanayake', rx: /sri lanka|colombo/i },
  { id: 'np', flag: '🇳🇵', name: 'Nepal',          leaderTitle: 'PM',        incumbent: 'K.P. Sharma Oli',      rx: /\bnepal\b|kathmandu/i },
  { id: 'il', flag: '🇮🇱', name: 'Israel',         leaderTitle: 'PM',        incumbent: 'Benjamin Netanyahu',   rx: /\bisrael\b|israeli|knesset/i },
  { id: 'tr', flag: '🇹🇷', name: 'Turkey',         leaderTitle: 'President', incumbent: 'Recep Tayyip Erdogan', rx: /\bturkey\b|turkiye|ankara/i },
  { id: 'za', flag: '🇿🇦', name: 'South Africa',   leaderTitle: 'President', incumbent: 'Cyril Ramaphosa',      rx: /south africa|pretoria/i },
  { id: 'mx', flag: '🇲🇽', name: 'Mexico',         leaderTitle: 'President', incumbent: 'Claudia Sheinbaum',    rx: /\bmexico\b|mexican/i },
  { id: 'id', flag: '🇮🇩', name: 'Indonesia',      leaderTitle: 'President', incumbent: 'Prabowo Subianto',     rx: /\bindonesia\b|jakarta/i },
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

const INDIA_CONTEXT_RX = /\bindia\b|indian|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|\bup\b|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|\bgoa\b|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal|vidhan sabha|lok sabha|rajya sabha|\beci\b/i;
const LOCAL_EXCLUDE_RX = /\b(municipal|civic body|panchayat|mayor|mayoral|council|councillor|ward poll|local body|school board|county|governor race|gubernatorial|sarpanch)\b/i;

// Mutually exclusive single-bucket classifier -> guarantees ZERO duplicate entries across tabs
function classifyArticle(a) {
  const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
  const isElec = ['gnews-elections-india', 'gnews-elections-global'].includes(a.sourceId) ||
    /\belection\b|\belections\b|election result|vote count|counting of votes|bypoll|by-poll|\beci\b|election commission|wins election|poll defeat|poll victory|voter turnout|assembly poll|vidhan sabha|lok sabha|rajya sabha|midterm|senate race/i.test(txt);
  if (!isElec) return null;

  // 1. Election Commission (STRICTLY India + ECI only; excludes foreign election commissions)
  const isIndianContext = INDIA_CONTEXT_RX.test(txt);
  const isEciSpecific = /\beci\b|election commission of india|chief election commissioner|electoral roll|\bevm\b|\bvvpat\b|model code of conduct|\bepic\b card|sir exercise|special intensive revision/i.test(txt);
  if (isIndianContext && isEciSpecific) {
    return 'eci';
  }

  // 2. Rajya Sabha (Strictly Indian Upper House)
  if (/rajya sabha|council of states.*poll|upper house.*(india|biennial)/i.test(txt)) {
    return 'rajyaSabha';
  }

  // 3. Lok Sabha (Strictly Indian Lower House / General Election)
  if (/lok sabha|general election.*india|parliamentary bypoll.*india|\bmp\b seat.*india/i.test(txt)) {
    return 'lokSabha';
  }

  // 4. India State & Bypolls (Strictly Indian State Assemblies & Bypolls)
  const isIndianStateOrBypoll = /vidhan sabha|assembly election|assembly poll|state election|bypoll|by-poll|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|\bup\b|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|\bgoa\b|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal/i.test(txt);
  if (isIndianContext && isIndianStateOrBypoll) {
    return 'indiaState';
  }

  // 5. USA (Strictly US federal/national elections)
  if (/\bu\.?s\.?\b|\bu\.s\.a\.?\b|united states|american election|midterm|u\.?s\.? senate|u\.?s\.? congress|white house|electoral college/i.test(txt)) {
    return 'usa';
  }

  return null;
}

// Extract structured Winner Name + Party from verified national/state verdict headlines (Last 10 Days)
function extractRecentWinners(articles) {
  const now = Date.now();
  const winners = [];
  const seenCountries = new Set();

  for (const a of articles) {
    const pubTime = a.pub ? new Date(a.pub).getTime() : 0;
    if (!pubTime || (now - pubTime) > TEN_DAYS_MS) continue;

    const title = a.title || '';
    const fullText = title + ' ' + (a.desc || '');
    if (LOCAL_EXCLUDE_RX.test(fullText)) continue;

    // Must be a clear verdict / result declaration
    const verdictMatch = title.match(/\b([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){0,3})\s+(?:wins|won|elected|re-elected|sweeps|clinches|secures)\b/);
    if (!verdictMatch) continue;
    if (!/election|presidential|prime minister|parliament|assembly|general poll|national poll|mandate|verdict|seat/i.test(fullText)) continue;

    const country = COUNTRIES.find(c => c.rx.test(fullText));
    if (!country || seenCountries.has(country.id)) continue;

    const winnerName = verdictMatch.trim();
    // Extract party/coalition acronym or party name if mentioned in title/desc
    const partyMatch = fullText.match(/\b(BJP|INC|Congress|NDA|INDIA bloc|TDP|AAP|DMK|AIADMK|TVK|TMC|AITC|JD\(U\)|RJD|SP|BSP|NCP|Shiv Sena|Republican|GOP|Democratic|Democrats|Labour|Conservative|Tory|Liberal|CDU\/CSU|SPD|AfD|LDP|DPK|PPP|ANC|Morena|PT)\b/);
    const partyName = partyMatch ? partyMatch : 'Ruling Mandate';

    seenCountries.add(country.id);
    winners.push({
      id: country.id,
      flag: country.flag,
      country: country.name,
      winner: winnerName,
      party: partyName,
      link: a.link || '#',
    });
  }

  return winners;
}

// Extract ongoing national elections to choose a ruling party (excludes local/municipal/regional council polls)
function extractOngoingRulingElections(articles) {
  const ongoing = [];
  const seenCountries = new Set();

  for (const a of articles) {
    const title = a.title || '';
const fullText = title + ' ' + (a.desc || '');
// Strict exclusion of local, municipal, county, or state-level subnational polls
if (LOCAL_EXCLUDE_RX.test(fullText)) continue;
if (/vidhan sabha|assembly poll|state election|bypoll|by-poll/i.test(fullText)) continue;
// Must indicate active/ongoing national voting or ruling-party general election
const isNationalRuling = /(general election|parliamentary election|presidential election|national election|federal election|ruling party|to elect.*(prime minister|president|parliament|chancellor))/i.test(fullText);
const isOngoing = /(voting underway|polls open|goes to polls|balloting|cast their votes|voting begins|election today|polling today|votes today|heads to the polls|election date|polling on)/i.test(fullText);
if (!isNationalRuling || !isOngoing) continue;
const country = COUNTRIES.find(c => c.rx.test(fullText));
if (!country || seenCountries.has(country.id)) continue;
// Extract explicit date string if mentioned in headline/description, else format article's live date
const explicitDate = fullText.match(/\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]\s+\d{1,2}(?:,\s\d{4})?|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?)\b/i);
const fallbackDate = a.pub
? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
: 'Ongoing';
seenCountries.add(country.id);
ongoing.push({
id: country.id,
flag: country.flag,
country: country.name,
electionDate: explicitDate ? explicitDate : fallbackDate,
incumbentLabel: country.leaderTitle + ': ' + country.incumbent,
link: a.link || '#',
});
}
return ongoing;
}
export default function ElectionsPage() {
const [tab, setTab] = useState('ALL');
const { data, error, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const articles = data?.articles || [];
// Single-pass deduplication + mutually exclusive bucket assignment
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
const recentWinners = useMemo(() => extractRecentWinners(articles), [articles]);
const ongoingNational = useMemo(() => extractOngoingRulingElections(articles), [articles]);
const activeFeed = grouped[tab] || [];
const E = React.createElement;
return E(Layout, { title: 'Election Results', desc: 'India Parliament seat structure, recent national winners, ongoing ruling-party elections, and strictly grouped feeds' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
// Sub-Section 1: Hardcoded India Parliament Seat Strength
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
// Sub-Section 2: Election Winners Declared in Last 10 Days (Winner + Country + Party ONLY, No News)
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
'Election Results Declared · Last 10 Days (Winner · Country · Party)',
E('span', { className: 'slbl-count' }, recentWinners.length + ' verified')
),
isLoading
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 10, marginBottom: 22 } },
Array.from({ length: 2 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 84, borderRadius: 6 } }))
)
: recentWinners.length > 0
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 10, marginBottom: 22 } },
recentWinners.map(w => E('a', {
key: w.id,
href: w.link,
target: '_blank',
rel: 'noopener noreferrer',
style: {
display: 'flex',
flexDirection: 'column',
justifyContent: 'space-between',
background: 'var(--surface)',
border: '1px solid var(--border)',
borderTop: '3px solid var(--green)',
borderRadius: 6,
padding: '12px 15px',
textDecoration: 'none',
}
},
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, letterSpacing: '0.04em', color: 'var(--muted)', fontFamily: 'var(--font-mono)', marginBottom: 5 } }, (w.flag + ' ' + w.country).toUpperCase()),
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.3, marginBottom: 5, fontFamily: 'var(--font-sans)' } }, w.winner),
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--yellow)', fontFamily: 'var(--font-mono)' } }, 'Party: ' + w.party)
))
)
: E('div', { style: { padding: '12px 15px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginBottom: 22 } }, 'No national election results declared in the last 10 days.'),
// Sub-Section 3: Ongoing National Ruling-Party Elections Around the World (Strict National Filter)
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }),
'Ongoing National Elections · Ruling Party Mandate (Global)',
E('span', { className: 'slbl-count' }, ongoingNational.length + ' active')
),
isLoading
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 10, marginBottom: 24 } },
Array.from({ length: 2 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 84, borderRadius: 6 } }))
)
: ongoingNational.length > 0
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 10, marginBottom: 24 } },
ongoingNational.map(o => E('a', {
key: o.id,
href: o.link,
target: '_blank',
rel: 'noopener noreferrer',
style: {
display: 'flex',
flexDirection: 'column',
justifyContent: 'space-between',
background: 'var(--surface)',
border: '1px solid var(--border)',
borderTop: '3px solid var(--blue)',
borderRadius: 6,
padding: '12px 15px',
textDecoration: 'none',
}
},
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)', marginBottom: 5 } }, o.flag + ' ' + o.country),
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--green)', fontFamily: 'var(--font-mono)', marginBottom: 4 } }, 'Election Date: ' + o.electionDate),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, 'Incumbent ' + o.incumbentLabel)
))
)
: E('div', { style: { padding: '12px 15px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginBottom: 24 } }, 'No ongoing national ruling-party elections detected in the current live window.'),
// Sub-Section 4: Strict Non-Overlapping Sub-Tabs
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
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
: error
? E('div', { style: { padding: 14, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--red, #ef4444)', fontSize: 'var(--fs-xs)' } }, 'Feed temporarily unavailable — verify live tallies directly on results.eci.gov.in.')
: activeFeed.length > 0
? activeFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6 } }, 'No unique reports in this strict sub-tab during the current feed window.')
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
