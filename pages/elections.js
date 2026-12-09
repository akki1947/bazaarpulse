import React, { useState, useMemo, useEffect } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => {
  if (!r.ok) throw new Error('Feed request failed');
  return r.json();
});

const MID_DOT = ' \u00b7 ';
const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

const YELLOW_BTN = {
  background: '#f59e0b',
  color: '#111827',
  borderColor: '#f59e0b',
  fontWeight: 800,
};

const PARLIAMENT_SEATS = [
  { id: 'rajya-sabha', house: 'UPPER HOUSE', title: 'Total Rajya Sabha Seats', total: '245', detail: '233 Elected + 12 Nominated \u00b7 Majority: 123' },
  { id: 'lok-sabha',   house: 'LOWER HOUSE', title: 'Total Lok Sabha Seats',   total: '543', detail: '543 Direct Constituencies \u00b7 Majority: 272' },
];

const COUNTRIES = [
  { id: 'in', flag: '\ud83c\uddee\ud83c\uddf3', name: 'India',          role: 'PM',         leader: 'Narendra Modi',            rx: /\bindia\b|lok sabha|vidhan sabha|assembly poll|bypoll/i },
  { id: 'us', flag: '\ud83c\uddfa\ud83c\uddf8', name: 'United States',  role: 'President',  leader: 'Donald Trump',             rx: /\bu\.?s\.?\b|\bu\.s\.a\.?\b|united states|american election|midterm|u\.?s\.? senate|u\.?s\.? congress/i },
  { id: 'uk', flag: '\ud83c\uddec\ud83c\udde7', name: 'United Kingdom', role: 'PM',         leader: 'Keir Starmer',             rx: /\bu\.?k\.?\b|britain|british|westminster/i },
  { id: 'ca', flag: '\ud83c\udde8\ud83c\udde6', name: 'Canada',         role: 'PM',         leader: 'Mark Carney',              rx: /\bcanada\b|canadian|ottawa/i },
  { id: 'de', flag: '\ud83c\udde9\ud83c\uddea', name: 'Germany',        role: 'Chancellor', leader: 'Friedrich Merz',           rx: /\bgermany\b|german|bundestag/i },
  { id: 'fr', flag: '\ud83c\uddeb\ud83c\uddf7', name: 'France',         role: 'President',  leader: 'Emmanuel Macron',          rx: /\bfrance\b|french|national assembly/i },
  { id: 'jp', flag: '\ud83c\uddef\ud83c\uddf5', name: 'Japan',          role: 'PM',         leader: 'Sanae Takaichi',           rx: /\bjapan\b|japanese|diet election/i },
  { id: 'au', flag: '\ud83c\udde6\ud83c\uddfa', name: 'Australia',      role: 'PM',         leader: 'Anthony Albanese',         rx: /\baustralia\b|australian|canberra/i },
  { id: 'nz', flag: '\ud83c\uddf3\ud83c\uddff', name: 'New Zealand',    role: 'PM',         leader: 'Christopher Luxon',        rx: /new zealand|\bnz\b|kiwi politics|wellington/i },
  { id: 'br', flag: '\ud83c\udde7\ud83c\uddf7', name: 'Brazil',         role: 'President',  leader: 'Luiz Inacio Lula',         rx: /\bbrazil\b|brazilian|brasilia/i },
  { id: 'kr', flag: '\ud83c\uddf0\ud83c\uddf7', name: 'South Korea',    role: 'President',  leader: 'Lee Jae-myung',            rx: /south korea|korean|seoul/i },
  { id: 'it', flag: '\ud83c\uddee\ud83c\uddf9', name: 'Italy',          role: 'PM',         leader: 'Giorgia Meloni',           rx: /\bitaly\b|italian|rome/i },
  { id: 'es', flag: '\ud83c\uddea\ud83c\uddf8', name: 'Spain',          role: 'PM',         leader: 'Pedro Sanchez',            rx: /\bspain\b|spanish|madrid/i },
  { id: 'il', flag: '\ud83c\uddee\ud83c\uddf1', name: 'Israel',         role: 'PM',         leader: 'Benjamin Netanyahu',       rx: /\bisrael\b|israeli|knesset/i },
  { id: 'bd', flag: '\ud83c\udde7\ud83c\udde9', name: 'Bangladesh',     role: 'Chief Adv.', leader: 'Muhammad Yunus',           rx: /bangladesh|dhaka/i },
  { id: 'lk', flag: '\ud83c\uddf1\ud83c\uddf0', name: 'Sri Lanka',      role: 'President',  leader: 'Anura Kumara Dissanayake', rx: /sri lanka|colombo/i },
  { id: 'np', flag: '\ud83c\uddf3\ud83c\uddf5', name: 'Nepal',          role: 'PM',         leader: 'K.P. Sharma Oli',          rx: /\bnepal\b|kathmandu/i },
  { id: 'za', flag: '\ud83c\uddff\ud83c\udde6', name: 'South Africa',   role: 'President',  leader: 'Cyril Ramaphosa',          rx: /south africa|pretoria/i },
  { id: 'mx', flag: '\ud83c\uddf2\ud83c\uddfd', name: 'Mexico',         role: 'President',  leader: 'Claudia Sheinbaum',        rx: /\bmexico\b|mexican/i },
  { id: 'id', flag: '\ud83c\uddee\ud83c\udde9', name: 'Indonesia',      role: 'President',  leader: 'Prabowo Subianto',         rx: /\bindonesia\b|jakarta/i },
  { id: 'ru', flag: '\ud83c\uddf7\ud83c\uddfa', name: 'Russia',         role: 'President',  leader: 'Vladimir Putin',           rx: /\brussia\b|russian|moscow/i },
];

const ELECTION_CARDS = [
  { id: 'ALL',         badge: 'COMPLETE POLL STREAM',   label: 'All Elections',        accent: '#f59e0b' },
  { id: 'indiaState',  badge: 'VIDHAN SABHA & BYPOLLS', label: 'India State Polls',    accent: 'var(--cyan)' },
  { id: 'lokSabha',    badge: 'LOWER HOUSE \u00b7 543', label: 'Lok Sabha',            accent: '#f59e0b' },
  { id: 'rajyaSabha',  badge: 'UPPER HOUSE \u00b7 245', label: 'Rajya Sabha',          accent: 'var(--green)' },
  { id: 'globalAll',   badge: 'USA & INTERNATIONAL',    label: 'USA & Global Polls',   accent: 'var(--cyan)' },
  { id: 'eci',         badge: 'ECI, EVM & ROLLS',       label: 'Election Commission',  accent: 'var(--red)' },
];

const ECI_PORTALS = [
  { name: 'ECI Results Portal',    desc: 'Live Constituency Tally',    href: 'https://' + ['results', 'eci', 'gov', 'in'].join('.') },
  { name: 'Election Commission',   desc: 'Press Notes & Schedules',    href: 'https://' + ['eci', 'gov', 'in'].join('.') },
  { name: 'Voters Service Portal', desc: 'EPIC & Electoral Roll',      href: 'https://' + ['voters', 'eci', 'gov', 'in'].join('.') },
  { name: 'ECI Affidavit Portal',  desc: 'Candidate Disclosures',      href: 'https://' + ['affidavit', 'eci', 'gov', 'in'].join('.') },
  { name: 'PRS Election Watch',    desc: 'Parliament & Poll Analysis', href: 'https://' + ['prsindia', 'org'].join('.') },
];

const INDIA_RX = /\bindia\b|indian|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|\bup\b|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|\bgoa\b|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal|vidhan sabha|lok sabha|rajya sabha|\beci\b/i;
const LOCAL_RX = /\b(municipal|civic body|panchayat|mayor|mayoral|council|councillor|ward poll|local body|local government|school board|county|gubernatorial|sarpanch|youth parliament|scba|aaep)\b/i;

function classifyArticle(a) {
  const titleRaw = a.title || '';
  const title = titleRaw.toLowerCase();
  const txt = (title + ' ' + (a.desc || '')).toLowerCase();

  const isForeignCountry = /\b(new zealand|nz|kiwi|australia|australian|victoria|spain|spanish|pedro sanchez|uk|britain|british|welsh|scottish|canada|canadian|germany|german|france|french|japan|japanese|brazil|brazilian|south korea|korean|zambia|serbia|israel|israeli|bangladesh|sri lanka|nepal|pakistan|european|eu)\b/i.test(title);
  const isIndiaSignal = INDIA_RX.test(title) || /\b(india|indian|madras hc|bombay hc|delhi hc|calcutta hc|karnataka hc|allahabad hc|supreme court|gba|abhishek banerjee|bjp|congress|tmc|dmk|tvk|aap|nda|india bloc|cec|eci|sir)\b/i.test(title);

  if (!isForeignCountry && (isIndiaSignal || /\belection commission of india|\beci\b|\bcec\b|\bsir\b/i.test(txt)) &&
      /\beci\b|election commission|chief election commissioner|\bcec\b|electoral roll|voter roll|voter list|\bevm\b|\bvvpat\b|model code of conduct|\bepic\b|\bsir\b|special intensive revision|form 6|form 7|delimitation|election body/i.test(title)) {
    return 'eci';
  }

  if (!isForeignCountry && /\b(rajya sabha|council of states)\b/i.test(title)) {
    return 'rajyaSabha';
  }

  if (!isForeignCountry && /\b(lok sabha|ls bypoll|general election)\b/i.test(title) && isIndiaSignal) {
    return 'lokSabha';
  }

  const isActualUsElection = /\b(u\.?s\.?\s+(?:election|elections|midterm|mid-term|senate|house|congress|presidential|primary|primaries|vote|voting|ballot)|american\s+(?:election|elections|midterm|voters)|white house\s+(?:race|election)|electoral college)\b/i.test(title);
  if (!isForeignCountry && !isIndiaSignal && isActualUsElection) {
    return 'usa';
  }

  const isIndianStateOrBypoll = /\b(vidhan sabha|assembly election|assembly poll|state assembly|state election|bypoll|by-poll|bye-election|constituency|constituencies|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|goa|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal)\b/i.test(title);
  if (!isForeignCountry && (isIndianStateOrBypoll || (isIndiaSignal && /\b(election|elections|poll|polls|verdict|mandate)\b/i.test(title)))) {
    return 'indiaState';
  }


const isElectionTopic = /\b(election|elections|election result|vote count|voting|ballot|parliament|presidential|prime minister|general poll|referendum|hung parliament|bypoll|by-election|midterm|poll defeat|poll victory)\b/i.test(title);
if (!isIndiaSignal && !isActualUsElection && isElectionTopic) {
return 'aroundWorld';
}
return null;
}
function getRecentWinners(articles) {
const now = Date.now();
const list = [];
const seen = new Set();
for (const a of articles) {
const pubMs = a.pub ? new Date(a.pub).getTime() : 0;
if (!pubMs || (now - pubMs) > TEN_DAYS_MS) continue;
const title = String(a.title || '');
const full = title + ' ' + String(a.desc || '');
if (LOCAL_RX.test(full)) continue;
const isResult = /\b(election results?|vote count|wins|won|elected|re-elected|sweeps|clinches|secures|poll defeat|hung parliament)\b/i.test(title);
if (!isResult) continue;
const country = COUNTRIES.find(c => c.rx.test(title));
if (!country || seen.has(country.id)) continue;
const winExec = /\b([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){0,3})\s+(?:wins|won|elected|re-elected|sweeps|clinches|secures)\b/.exec(title);
const hungText = /hung parliament/i.test(title) ? 'Hung Parliament' : '';
const defeatExec = /\b([A-Z][A-Za-z.'-]+(?:\s+[A-Z][A-Za-z.'-]+){0,2})\s+(?:after\s+)?poll defeat/i.exec(title);
const winnerLabel = (winExec && winExec.at(1))
? winExec.at(1).trim()
: hungText
? hungText
: (defeatExec && defeatExec.at(1))
? ('Opposition (Defeated ' + defeatExec.at(1).trim() + ')')
: '';
if (!winnerLabel) continue;
const partyExec = /\b(BJP|INC|Congress|NDA|INDIA bloc|TDP|AAP|DMK|AIADMK|TVK|TMC|AITC|JD\(U\)|RJD|SP|BSP|NCP|Shiv Sena|Republican|GOP|Democratic|Democrat|Labour|Conservative|Liberal|National|Right-Wing|PP|Vox|CDU\/CSU|SPD|AfD|LDP|DPK|PPP|ANC|Morena|PT|Likud)\b/i.exec(full);
const partyLabel = (partyExec && partyExec.at(1)) ? partyExec.at(1).trim() : 'Parliamentary Mandate';
seen.add(country.id);
list.push({
id: String(country.id),
flag: String(country.flag),
country: String(country.name),
winner: String(winnerLabel),
party: String(partyLabel),
link: String(a.link || '#'),
});
}
return list;
}
function getOngoingNationalPolls(articles) {
const list = [];
const seen = new Set();
for (const a of articles) {
const title = String(a.title || '');
const full = title + ' ' + String(a.desc || '');
if (LOCAL_RX.test(full) || /vidhan sabha|assembly poll|state election|bypoll|by-poll/i.test(full)) continue;
const isNational = /(general election|parliamentary election|presidential election|national election|federal election|ruling party|to elect.*(prime minister|president|parliament|chancellor))/i.test(full);
const isActive = /(voting underway|polls open|goes to polls|balloting|cast their votes|voting begins|election today|polling today|votes today|heads to the polls|election date|polling on)/i.test(full);
if (!isNational || !isActive) continue;
const country = COUNTRIES.find(c => c.rx.test(full));
if (!country || seen.has(country.id)) continue;
const dateExec = /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]\s+\d{1,2}(?:,\s\d{4})?|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?)\b/i.exec(full);
const pubDate = a.pub
? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
: 'Ongoing';
const dateLabel = (dateExec && dateExec.at(1)) ? dateExec.at(1).trim() : pubDate;
seen.add(country.id);
list.push({
id: String(country.id),
flag: String(country.flag),
country: String(country.name),
date: String(dateLabel),
incumbent: String(country.role + ': ' + country.leader),
link: String(a.link || '#'),
});
}
return list;
}export default function ElectionsPage() {
const [tab, setTab] = useState('ALL');
const [fallbackArticles, setFallbackArticles] = useState(null);
const { data, error, isLoading } = useSWR('/api/feed?stream=elections', fetcher, { revalidateOnFocus: false });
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
const grouped = useMemo(() => {
const buckets = { ALL: [], indiaState: [], lokSabha: [], rajyaSabha: [], usa: [], aroundWorld: [], globalAll: [], eci: [] };
const seen = new Set();
for (const a of sortedArticles) {
const key = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 55) || (a.link || '').trim();
if (!key || seen.has(key)) continue;
const bucket = classifyArticle(a);
if (!bucket) continue;
seen.add(key);
buckets[bucket].push(a);
if (bucket === 'usa' || bucket === 'aroundWorld') {
buckets.globalAll.push(a);
}
buckets.ALL.push(a);
}
return buckets;
}, [sortedArticles]);
const recentWinners = useMemo(() => getRecentWinners(sortedArticles), [sortedArticles]);
const ongoingPolls = useMemo(() => getOngoingNationalPolls(sortedArticles), [sortedArticles]);
const activeFeed = grouped[tab] || [];
const activeCardObj = ELECTION_CARDS.find(c => c.id === tab) || ELECTION_CARDS.at(0);
const E = React.createElement;
return E(Layout, { title: 'Elections' + MID_DOT + activeCardObj.label, desc: 'India Parliament seat composition, recent national election winners, ongoing polls, and verified election coverage' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
ELECTION_CARDS.map(card => {
const isAct = tab === card.id;
const cnt = grouped[card.id]?.length || 0;
return E('button', {
key: card.id,
type: 'button',
onClick: () => setTab(prev => prev === card.id && card.id !== 'ALL' ? 'ALL' : card.id),
style: {
textAlign: 'left',
background: isAct ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (isAct ? '#f59e0b' : 'var(--border)'),
borderTop: '3px solid ' + (isAct ? '#f59e0b' : card.accent),
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.06em', color: isAct ? '#f59e0b' : 'var(--muted)', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, card.badge),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 } },
E('span', { style: { fontSize: '0.90rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, card.label),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: isAct ? '#f59e0b' : 'var(--muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 } }, cnt)
)
);
})
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 10, marginBottom: 20 } },
PARLIAMENT_SEATS.map(s => E('div', {
key: s.id,
style: {
background: 'var(--surface)',
border: '1px solid var(--border2)',
borderLeft: '3px solid #f59e0b',
borderRadius: 8,
padding: '11px 14px',
display: 'flex',
flexDirection: 'column',
gap: 4,
}
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, s.house),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 } },
E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--bright)' } }, s.title),
E('span', { style: { fontSize: '1.35rem', fontWeight: 800, color: '#f59e0b', fontFamily: 'var(--font-mono)', lineHeight: 1 } }, s.total)
),
E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, s.detail)
))
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }),
'Recent Election Winners (Last 10 Days)',
recentWinners.length > 0 ? E('span', { className: 'slbl-count' }, String(recentWinners.length)) : null
),
isLoading
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginBottom: 20 } }, Array.from({ length: 2 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 82, borderRadius: 8 } })))
: recentWinners.length > 0
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginBottom: 20 } },
recentWinners.map(w => E('a', { key: w.id, href: w.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'var(--surface)', border: '1px solid var(--border2)', borderTop: '3px solid var(--green)', borderRadius: 8, padding: '12px 14px', textDecoration: 'none' } },
E('div', { style: { fontSize: '0.64rem', fontWeight: 700, letterSpacing: '0.04em', color: 'var(--muted)', fontFamily: 'var(--font-mono)', marginBottom: 4 } }, (w.flag + ' ' + w.country).toUpperCase()),
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--bright)', lineHeight: 1.3, marginBottom: 4 } }, w.winner),
E('div', { style: { fontSize: '0.68rem', fontWeight: 700, color: '#f59e0b', fontFamily: 'var(--font-mono)' } }, w.party)
))
)
: E('div', { style: { padding: '11px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginBottom: 20 } }, 'No national election winners declared in the last 10 days.'),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: '#f59e0b' } }),
'Ongoing National Elections',
ongoingPolls.length > 0 ? E('span', { className: 'slbl-count' }, String(ongoingPolls.length)) : null
),
isLoading
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginBottom: 22 } }, Array.from({ length: 2 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 82, borderRadius: 8 } })))
: ongoingPolls.length > 0
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginBottom: 22 } },
ongoingPolls.map(o => E('a', { key: o.id, href: o.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'var(--surface)', border: '1px solid var(--border2)', borderTop: '3px solid #f59e0b', borderRadius: 8, padding: '12px 14px', textDecoration: 'none' } },
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--bright)', marginBottom: 4 } }, o.flag + ' ' + o.country),
E('div', { style: { fontSize: '0.68rem', fontWeight: 700, color: 'var(--green)', fontFamily: 'var(--font-mono)', marginBottom: 3 } }, 'Date: ' + o.date),
E('div', { style: { fontSize: '0.68rem', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, o.incumbent)
))
)
: E('div', { style: { padding: '11px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginBottom: 22 } }, 'No ongoing national ruling-party elections right now.'),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: '#f59e0b' } }),
activeCardObj.label + ' Feed',
tab !== 'ALL' ? E('button', { type: 'button', onClick: () => setTab('ALL'), className: 'tb-btn', style: { marginLeft: 8, ...YELLOW_BTN } }, '\u00d7 Show All') : null,
activeFeed.length > 0 ? E('span', { className: 'slbl-count' }, String(activeFeed.length)) : null
),
isLoading
? Array.from({ length: 4 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: error
? E('div', { style: { padding: 14, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--red)', fontSize: 'var(--fs-xs)' } }, 'Unable to load election feed right now.')
: activeFeed.length > 0
? activeFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 24, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 } }, 'No reports available in this section.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid #f59e0b' } },
E('div', { className: 'w-head' }, '\ud83c\udf10 Key Incumbent Leaders Watch'),
E('div', { className: 'w-body', style: { padding: 0 } },
COUNTRIES.slice(0, 7).map((c, i) => E('div', {
key: c.id,
style: {
display: 'flex',
justifyContent: 'space-between',
alignItems: 'center',
gap: 8,
padding: '8px 12px',
borderBottom: i < 6 ? '1px solid var(--border)' : 'none',
},
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: '0.75rem', fontWeight: 800, color: 'var(--bright)' } }, c.flag + ' ' + c.name),
E('div', { style: { fontSize: '0.65rem', color: 'var(--muted)' } }, c.role + ': ' + c.leader)
),
E('span', { style: { fontSize: '0.62rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#f59e0b', background: 'var(--bg)', border: '1px solid var(--border2)', padding: '2px 6px', borderRadius: 4, flexShrink: 0 } }, c.id.toUpperCase())
))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83c\udfdb\ufe0f Official ECI Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
ECI_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name + MID_DOT + p.desc), E('span', { style: { color: '#f59e0b', fontWeight: 800 } }, '\u2197')))
)
)
)
)
);
}