import React, { useState, useMemo, useEffect } from 'react';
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

const PARLIAMENT_SEATS = [
  { id: 'rajya-sabha', house: 'UPPER HOUSE', title: 'Total Rajya Sabha Seats', total: '245', detail: '233 Elected + 12 Nominated · Majority: 123' },
  { id: 'lok-sabha',   house: 'LOWER HOUSE', title: 'Total Lok Sabha Seats',   total: '543', detail: '543 Direct Constituencies · Majority: 272' },
];

const COUNTRIES = [
  { id: 'in', flag: '🇮🇳', name: 'India',          role: 'PM',         leader: 'Narendra Modi',            rx: /\bindia\b|lok sabha|vidhan sabha|assembly poll|bypoll/i },
  { id: 'us', flag: '🇺🇸', name: 'United States',  role: 'President',  leader: 'Donald Trump',             rx: /\bu\.?s\.?\b|\bu\.s\.a\.?\b|united states|american election|midterm|u\.?s\.? senate|u\.?s\.? congress/i },
  { id: 'uk', flag: '🇬🇧', name: 'United Kingdom', role: 'PM',         leader: 'Keir Starmer',             rx: /\bu\.?k\.?\b|britain|british|westminster/i },
  { id: 'ca', flag: '🇨🇦', name: 'Canada',         role: 'PM',         leader: 'Mark Carney',              rx: /\bcanada\b|canadian|ottawa/i },
  { id: 'de', flag: '🇩🇪', name: 'Germany',        role: 'Chancellor', leader: 'Friedrich Merz',           rx: /\bgermany\b|german|bundestag/i },
  { id: 'fr', flag: '🇫🇷', name: 'France',         role: 'President',  leader: 'Emmanuel Macron',          rx: /\bfrance\b|french|national assembly/i },
  { id: 'jp', flag: '🇯🇵', name: 'Japan',          role: 'PM',         leader: 'Sanae Takaichi',           rx: /\bjapan\b|japanese|diet election/i },
  { id: 'au', flag: '🇦🇺', name: 'Australia',      role: 'PM',         leader: 'Anthony Albanese',         rx: /\baustralia\b|australian|canberra/i },
  { id: 'nz', flag: '🇳🇿', name: 'New Zealand',    role: 'PM',         leader: 'Christopher Luxon',        rx: /new zealand|\bnz\b|kiwi politics|wellington/i },
  { id: 'br', flag: '🇧🇷', name: 'Brazil',         role: 'President',  leader: 'Luiz Inacio Lula',         rx: /\bbrazil\b|brazilian|brasilia/i },
  { id: 'kr', flag: '🇰🇷', name: 'South Korea',    role: 'President',  leader: 'Lee Jae-myung',            rx: /south korea|korean|seoul/i },
  { id: 'it', flag: '🇮🇹', name: 'Italy',          role: 'PM',         leader: 'Giorgia Meloni',           rx: /\bitaly\b|italian|rome/i },
  { id: 'es', flag: '🇪🇸', name: 'Spain',          role: 'PM',         leader: 'Pedro Sanchez',            rx: /\bspain\b|spanish|madrid/i },
  { id: 'il', flag: '🇮🇱', name: 'Israel',         role: 'PM',         leader: 'Benjamin Netanyahu',       rx: /\bisrael\b|israeli|knesset/i },
  { id: 'bd', flag: '🇧🇩', name: 'Bangladesh',     role: 'Chief Adv.', leader: 'Muhammad Yunus',           rx: /bangladesh|dhaka/i },
  { id: 'lk', flag: '🇱🇰', name: 'Sri Lanka',      role: 'President',  leader: 'Anura Kumara Dissanayake', rx: /sri lanka|colombo/i },
  { id: 'np', flag: '🇳🇵', name: 'Nepal',          role: 'PM',         leader: 'K.P. Sharma Oli',          rx: /\bnepal\b|kathmandu/i },
  { id: 'za', flag: '🇿🇦', name: 'South Africa',   role: 'President',  leader: 'Cyril Ramaphosa',          rx: /south africa|pretoria/i },
  { id: 'mx', flag: '🇲🇽', name: 'Mexico',         role: 'President',  leader: 'Claudia Sheinbaum',        rx: /\bmexico\b|mexican/i },
  { id: 'id', flag: '🇮🇩', name: 'Indonesia',      role: 'President',  leader: 'Prabowo Subianto',         rx: /\bindonesia\b|jakarta/i },
  { id: 'ru', flag: '🇷🇺', name: 'Russia',         role: 'President',  leader: 'Vladimir Putin',           rx: /\brussia\b|russian|moscow/i },
];

const FEED_TABS = [
  { id: 'ALL',         label: 'All' },
  { id: 'indiaState',  label: 'India State & Bypolls' },
  { id: 'lokSabha',    label: 'Lok Sabha' },
  { id: 'rajyaSabha',  label: 'Rajya Sabha' },
  { id: 'usa',         label: 'USA' },
  { id: 'aroundWorld', label: 'Around the World' },
  { id: 'eci',         label: 'Election Commission' },
];

const ECI_PORTALS = [
  { name: 'ECI Results Portal',    desc: 'Live Constituency Tally',    href: PROTO + ['results', 'eci', 'gov', 'in'].join('.') },
  { name: 'Election Commission',   desc: 'Press Notes & Schedules',    href: PROTO + ['eci', 'gov', 'in'].join('.') },
  { name: 'Voters Service Portal', desc: 'EPIC & Electoral Roll',      href: PROTO + ['voters', 'eci', 'gov', 'in'].join('.') },
  { name: 'ECI Affidavit Portal',  desc: 'Candidate Disclosures',      href: PROTO + ['affidavit', 'eci', 'gov', 'in'].join('.') },
  { name: 'PRS Election Watch',    desc: 'Parliament & Poll Analysis', href: PROTO + ['prsindia', 'org'].join('.') },
];

const INDIA_RX = /\bindia\b|indian|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|\bup\b|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|\bgoa\b|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal|vidhan sabha|lok sabha|rajya sabha|\beci\b/i;
const LOCAL_RX = /\b(municipal|civic body|panchayat|mayor|mayoral|council|councillor|ward poll|local body|local government|school board|county|gubernatorial|sarpanch|youth parliament|scba|aaep)\b/i;

function classifyArticle(a) {
  const titleRaw = a.title || '';
  const title = titleRaw.toLowerCase();
  const txt = (title + ' ' + (a.desc || '')).toLowerCase();

  const isForeignCountry = /\b(new zealand|nz|kiwi|australia|australian|victoria|spain|spanish|pedro sanchez|uk|britain|british|welsh|scottish|canada|canadian|germany|german|france|french|japan|japanese|brazil|brazilian|south korea|korean|zambia|serbia|israel|israeli|bangladesh|sri lanka|nepal|pakistan|european|eu)\b/i.test(title);
  const isIndiaSignal = INDIA_RX.test(title) || /\b(india|indian|madras hc|bombay hc|delhi hc|calcutta hc|karnataka hc|allahabad hc|supreme court|gba|abhishek banerjee|bjp|congress|tmc|dmk|tvk|aap|nda|india bloc|cec|eci|sir)\b/i.test(title);

  // 1. Election Commission (Strictly India + ECI only)
  if (!isForeignCountry && (isIndiaSignal || /\belection commission of india|\beci\b|\bcec\b|\bsir\b/i.test(txt)) &&
      /\beci\b|election commission|chief election commissioner|\bcec\b|electoral roll|voter roll|voter list|\bevm\b|\bvvpat\b|model code of conduct|\bepic\b|\bsir\b|special intensive revision|form 6|form 7|delimitation|election body/i.test(title)) {
    return 'eci';
  }

  // 2. Rajya Sabha (Strictly Indian Upper House)
  if (!isForeignCountry && /\b(rajya sabha|council of states)\b/i.test(title)) {
    return 'rajyaSabha';
  }

  // 3. Lok Sabha (Strictly Indian Lower House / General Election)
  if (!isForeignCountry && /\b(lok sabha|ls bypoll|general election)\b/i.test(title) && isIndiaSignal) {
    return 'lokSabha';
  }

  // 4. USA (Strictly actual US elections — excludes Trump commenting on foreign elections like Spain)
  const isActualUsElection = /\b(u\.?s\.?\s+(?:election|elections|midterm|mid-term|senate|house|congress|presidential|primary|primaries|vote|voting|ballot)|american\s+(?:election|elections|midterm|voters)|white house\s+(?:race|election)|electoral college)\b/i.test(title);
  if (!isForeignCountry && !isIndiaSignal && isActualUsElection) {
    return 'usa';
  }

  // 5. India State & Bypolls (Strictly Indian state assemblies, state polls & bypolls)
  const isIndianStateOrBypoll = /\b(vidhan sabha|assembly election|assembly poll|state assembly|state election|bypoll|by-poll|bye-election|constituency|constituencies|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|goa|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal)\b/i.test(title);
  if (!isForeignCountry && (isIndianStateOrBypoll || (isIndiaSignal && /\b(election|elections|poll|polls|verdict|mandate)\b/i.test(title)))) {
    return 'indiaState';
  }

  // 6. Around the World (Any election coverage outside India and USA)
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

    const dateExec = /\b((?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*\s+\d{1,2}(?:,\s*\d{4})?|\d{1,2}\s+(?:Jan|Feb|Mar|Apr|May|Jun|Jul|Aug|Sep|Oct|Nov|Dec)[a-z]*(?:\s+\d{4})?)\b/i.exec(full);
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
}
export default function ElectionsPage() {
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
const buckets = { ALL: [], indiaState: [], lokSabha: [], rajyaSabha: [], usa: [], aroundWorld: [], eci: [] };
const seen = new Set();
for (const a of sortedArticles) {
const key = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 55) || (a.link || '').trim();
if (!key || seen.has(key)) continue;
const bucket = classifyArticle(a);
if (!bucket) continue;
seen.add(key);
buckets[bucket].push(a);
buckets.ALL.push(a);
}
return buckets;
}, [sortedArticles]);
const recentWinners = useMemo(() => getRecentWinners(sortedArticles), [sortedArticles]);
const ongoingPolls = useMemo(() => getOngoingNationalPolls(sortedArticles), [sortedArticles]);
const activeFeed = grouped[tab] || [];
const E = React.createElement;
return E(Layout, { title: 'Elections', desc: 'India Parliament seat composition, recent national election winners, ongoing polls, and verified election coverage' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--yellow)' } }), 'Parliament of India'),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(250px, 1fr))', gap: 10, marginBottom: 22 } },
PARLIAMENT_SEATS.map(s => E('div', { key: s.id, style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--blue)', borderRadius: 6, padding: '12px 14px', display: 'flex', flexDirection: 'column', gap: 4 } },
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, letterSpacing: '0.04em', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, s.house),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 } },
E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, s.title),
E('span', { style: { fontSize: '1.35rem', fontWeight: 800, color: 'var(--yellow)', fontFamily: 'var(--font-mono)', lineHeight: 1 } }, s.total)
),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, s.detail)
))
),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'Recent Election Winners (Last 10 Days)', recentWinners.length > 0 && E('span', { className: 'slbl-count' }, String(recentWinners.length))),
isLoading
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginBottom: 22 } }, Array.from({ length: 2 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 82, borderRadius: 6 } })))
: recentWinners.length > 0
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginBottom: 22 } },
recentWinners.map(w => E('a', { key: w.id, href: w.link, target: 'blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'var(--surface)', border: '1px solid var(--border)', borderTop: '3px solid var(--green)', borderRadius: 6, padding: '12px 14px', textDecoration: 'none' } },
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, letterSpacing: '0.04em', color: 'var(--muted)', fontFamily: 'var(--font-mono)', marginBottom: 4 } }, (w.flag + ' ' + w.country).toUpperCase()),
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.3, marginBottom: 4, fontFamily: 'var(--font-sans)' } }, w.winner),
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--yellow)', fontFamily: 'var(--font-mono)' } }, w.party)
))
)
: E('div', { style: { padding: '12px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginBottom: 22 } }, 'No national election winners declared in the last 10 days.'),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }), 'Ongoing National Elections', ongoingPolls.length > 0 && E('span', { className: 'slbl-count' }, String(ongoingPolls.length))),
isLoading
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginBottom: 24 } }, Array.from({ length: 2 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 82, borderRadius: 6 } })))
: ongoingPolls.length > 0
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(220px, 1fr))', gap: 10, marginBottom: 24 } },
ongoingPolls.map(o => E('a', { key: o.id, href: o.link, target: 'blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'flex', flexDirection: 'column', justifyContent: 'space-between', background: 'var(--surface)', border: '1px solid var(--border)', borderTop: '3px solid var(--blue)', borderRadius: 6, padding: '12px 14px', textDecoration: 'none' } },
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)', marginBottom: 4 } }, o.flag + ' ' + o.country),
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--green)', fontFamily: 'var(--font-mono)', marginBottom: 3 } }, 'Date: ' + o.date),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, o.incumbent)
))
)
: E('div', { style: { padding: '12px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginBottom: 24 } }, 'No ongoing national ruling-party elections right now.'),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }), 'Election Feed', activeFeed.length > 0 && E('span', { className: 'slbl-count' }, String(activeFeed.length))),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 } },
FEED_TABS.map(t => E('button', { key: t.id, onClick: () => setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id), className: 'fchip ' + (tab === t.id ? 'on' : '') }, t.label + ' (' + (grouped[t.id]?.length || 0) + ')'))
),
isLoading
? Array.from({ length: 4 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: error
? E('div', { style: { padding: 14, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, color: 'var(--red, #ef4444)', fontSize: 'var(--fs-xs)' } }, 'Unable to load election feed right now.')
: activeFeed.length > 0
? activeFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 24, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6 } }, 'No reports available in this section.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, 'Sections'),
E('div', { className: 'w-body', style: { padding: 0 } },
FEED_TABS.slice(1).map(t => E('div', { key: t.id, className: 'aside-row ' + (tab === t.id ? 'active' : ''), onClick: () => setTab(prev => prev === t.id ? 'ALL' : t.id), style: { padding: '8px 12px', margin: 0, cursor: 'pointer' } }, E('span', null, t.label), E('span', null, grouped[t.id]?.length || 0)))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, 'Official ECI Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
ECI_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name + ' · ' + p.desc), E('span', { style: { color: 'var(--blue)' } }, '↗')))
)
)
)
)
);
}







