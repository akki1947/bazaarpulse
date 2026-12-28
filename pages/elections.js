import React, { useState, useMemo, useEffect } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => {
  if (!r.ok) throw new Error('Feed request failed');
  return r.json();
});

const MID_DOT = ' \u00b7 ';
const TEN_DAYS_MS = 10 * 24 * 60 * 60 * 1000;

const AMBER_BTN = {
  background: 'var(--blue)',
  color: 'var(--accent-fg)',
  borderColor: 'var(--blue)',
  fontWeight: 800,
};

const PRIMARY_PILLARS = [
  { id: 'ALL',        badge: 'COMPLETE POLL STREAM',     label: 'All Elections',     accent: 'var(--blue)' },
  { id: 'indiaState', badge: 'VIDHAN SABHA & BYPOLLS',   label: 'State & Bypolls',   accent: 'var(--cyan)' },
  { id: 'parliament', badge: 'LOK SABHA \u00b7 RAJYA SABHA \u00b7 ECI', label: 'Parliament & ECI', accent: 'var(--green)' },
  { id: 'global',     badge: 'US & INTERNATIONAL POLLS', label: 'Global Elections',  accent: 'var(--blue)' },
];

const ALL_OVERVIEW_CHIPS = [
  { id: 'ALL',       label: 'All Elections',         rx: null },
  { id: 'verdict',   label: 'Verdicts & Counting',   rx: /\b(result|results|vote count|counting|wins|won|sweeps|clinches|mandate|verdict|lead|leads|trailing|majority)\b/i },
  { id: 'campaign',  label: 'Alliances & Campaigns', rx: /\b(alliance|seat sharing|seat-sharing|candidate|ticket|manifesto|rally|campaign|bjp|congress|nda|india bloc|tmc|dmk|aiadmk|tvk|aap|jdu|rjd|sp|bsp|ncp|shiv sena)\b/i },
  { id: 'reforms',   label: 'Reforms & Delimitation',rx: /\b(delimitation|one nation one election|electoral reform|model code|mcc|supreme court|high court|commission)\b/i },
];

const STATE_POLL_CHIPS = [
  { id: 'ALL',       label: 'All State & Bypolls',   rx: null },
  { id: 'assembly',  label: 'Vidhan Sabha Polls',    rx: /\b(vidhan sabha|assembly election|assembly poll|state assembly|state election)\b/i },
  { id: 'bypoll',    label: 'Bypolls',               rx: /\b(bypoll|by-poll|bye-election)\b/i },
  { id: 'campaign',  label: 'Alliances & Campaigns', rx: /\b(alliance|seat sharing|seat-sharing|candidate|ticket|manifesto|rally|campaign|bjp|congress|nda|india bloc|tmc|dmk|aiadmk|tvk|aap|jdu|rjd|sp|bsp|ncp|shiv sena)\b/i },
  { id: 'verdict',   label: 'Verdicts & Counting',   rx: /\b(result|results|vote count|counting|wins|won|sweeps|clinches|mandate|verdict|majority)\b/i },
];

const PARLIAMENT_ECI_CHIPS = [
  { id: 'ALL',       label: 'All Parliament & ECI',  rx: null },
  { id: 'lok',       label: 'Lok Sabha',             rx: /\b(lok sabha|lower house|general election|ls bypoll)\b/i },
  { id: 'rajya',     label: 'Rajya Sabha',           rx: /\b(rajya sabha|upper house|council of states|biennial election)\b/i },
  { id: 'rolls',     label: 'Electoral Rolls & SIR', rx: /\b(electoral roll|voter roll|voter list|epic|sir|special intensive revision|form 6|form 7|delimitation)\b/i },
  { id: 'evm',       label: 'ECI, EVM & Courts',     rx: /\b(eci|election commission|cec|evm|vvpat|model code|mcc|supreme court|high court)\b/i },
];

const GLOBAL_REGION_CHIPS = [
  { id: 'ALL',      label: 'All Regions',           rx: null },
  { id: 'us',       label: 'United States',         rx: /\b(u\.?s\.?\b|u\.s\.a\.|united states|american|midterm|senate|congress|white house|presidential|primary|primaries|trump|democrat|republican)\b/i },
  { id: 'europe',   label: 'UK & Europe',           rx: /\b(u\.?k\.?\b|britain|british|westminster|germany|german|bundestag|france|french|spain|spanish|italy|italian|european|eu|serbia|hungary|poland)\b/i },
  { id: 'apac',     label: 'Asia-Pacific',          rx: /\b(japan|japanese|south korea|korean|australia|australian|new zealand|kiwi|indonesia|bangladesh|sri lanka|nepal|taiwan|philippines)\b/i },
  { id: 'americas', label: 'Americas, MENA & Global', rx: /\b(canada|canadian|brazil|brazilian|mexico|mexican|argentina|israel|israeli|iran|saudi|uae|turkey|egypt|south africa|zambia|kenya|nigeria|africa|middle east|latin america)\b/i },
];
const PARLIAMENT_COMPOSITION = [
  { house: 'LOK SABHA (LOWER HOUSE)', total: '543', majority: '272', note: '543 Direct Elected Constituencies' },
  { house: 'RAJYA SABHA (UPPER HOUSE)', total: '245', majority: '123', note: '233 State/UT Elected + 12 Nominated' },
];

const ECI_PORTALS = [
  { name: 'ECI Results Portal',    desc: 'Constituency Tally',      href: 'https://' + ['results', 'eci', 'gov', 'in'].join('.') },
  { name: 'Election Commission',   desc: 'Press Notes & Schedules', href: 'https://' + ['eci', 'gov', 'in'].join('.') },
  { name: 'Voters Service Portal', desc: 'EPIC & Electoral Roll',   href: 'https://' + ['voters', 'eci', 'gov', 'in'].join('.') },
  { name: 'ECI Affidavit Portal',  desc: 'Candidate Disclosures',   href: 'https://' + ['affidavit', 'eci', 'gov', 'in'].join('.') },
  { name: 'PRS Legislative Watch', desc: 'Parliament & Poll Data',  href: 'https://' + ['prsindia', 'org'].join('.') },
];

const COUNTRIES = [
  { id: 'in', flag: '\ud83c\uddee\ud83c\uddf3', name: 'India',          rx: /\bindia\b|lok sabha|vidhan sabha|assembly poll|bypoll/i },
  { id: 'us', flag: '\ud83c\uddfa\ud83c\uddf8', name: 'United States',  rx: /\bu\.?s\.?\b|\bu\.s\.a\.?\b|united states|american election|midterm|u\.?s\.? senate|u\.?s\.? congress/i },
  { id: 'uk', flag: '\ud83c\uddec\ud83c\udde7', name: 'United Kingdom', rx: /\bu\.?k\.?\b|britain|british|westminster/i },
  { id: 'ca', flag: '\ud83c\udde8\ud83c\udde6', name: 'Canada',         rx: /\bcanada\b|canadian|ottawa/i },
  { id: 'de', flag: '\ud83c\udde9\ud83c\uddea', name: 'Germany',        rx: /\bgermany\b|german|bundestag/i },
  { id: 'fr', flag: '\ud83c\uddeb\ud83c\uddf7', name: 'France',         rx: /\bfrance\b|french|national assembly/i },
  { id: 'jp', flag: '\ud83c\uddef\ud83c\uddf5', name: 'Japan',          rx: /\bjapan\b|japanese|diet election/i },
  { id: 'au', flag: '\ud83c\udde6\ud83c\uddfa', name: 'Australia',      rx: /\baustralia\b|australian|canberra/i },
  { id: 'nz', flag: '\ud83c\uddf3\ud83c\uddff', name: 'New Zealand',    rx: /new zealand|\bnz\b|kiwi politics|wellington/i },
  { id: 'br', flag: '\ud83c\udde7\ud83c\uddf7', name: 'Brazil',         rx: /\bbrazil\b|brazilian|brasilia/i },
  { id: 'kr', flag: '\ud83c\uddf0\ud83c\uddf7', name: 'South Korea',    rx: /south korea|korean|seoul/i },
  { id: 'it', flag: '\ud83c\uddee\ud83c\uddf9', name: 'Italy',          rx: /\bitaly\b|italian|rome/i },
  { id: 'es', flag: '\ud83c\uddea\ud83c\uddf8', name: 'Spain',          rx: /\bspain\b|spanish|madrid/i },
  { id: 'il', flag: '\ud83c\uddee\ud83c\uddf1', name: 'Israel',         rx: /\bisrael\b|israeli|knesset/i },
  { id: 'bd', flag: '\ud83c\udde7\ud83c\udde9', name: 'Bangladesh',     rx: /bangladesh|dhaka/i },
  { id: 'lk', flag: '\ud83c\uddf1\ud83c\uddf0', name: 'Sri Lanka',      rx: /sri lanka|colombo/i },
  { id: 'np', flag: '\ud83c\uddf3\ud83c\uddf5', name: 'Nepal',          rx: /\bnepal\b|kathmandu/i },
  { id: 'za', flag: '\ud83c\uddff\ud83c\udde6', name: 'South Africa',   rx: /south africa|pretoria/i },
  { id: 'mx', flag: '\ud83c\uddf2\ud83c\uddfd', name: 'Mexico',         rx: /\bmexico\b|mexican/i },
  { id: 'id', flag: '\ud83c\uddee\ud83c\udde9', name: 'Indonesia',      rx: /\bindonesia\b|jakarta/i },
  { id: 'ru', flag: '\ud83c\uddf7\ud83c\uddfa', name: 'Russia',         rx: /\brussia\b|russian|moscow/i },
];

const INDIA_RX = /\bindia\b|indian|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|\bup\b|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|\bgoa\b|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal|vidhan sabha|lok sabha|rajya sabha|\beci\b/i;
const LOCAL_RX = /\b(municipal|civic body|panchayat|mayor|mayoral|council|councillor|ward poll|local body|local government|school board|county|gubernatorial|sarpanch|youth parliament|scba|aaep)\b/i;
const NOISE_RX = /\b(cricket|ipl|bollywood|box office|horoscope|astrology|stock split|dividend|sensex|nifty|stocks fall|shares fall|investment pledges|global summit|excise policy|liquor stocks|quarterly results|ipo)\b/i;

function classifyArticle(a) {
  const title = String(a.title || '');
  const txt = (title + ' ' + String(a.desc || '')).toLowerCase();
  if (NOISE_RX.test(title) || /\b(19\d{2}|200\d|201\d|202[0-4])\s+(?:general\s+)?election\b/i.test(title)) return null;

  const isForeignCountry = /\b(new zealand|nz|kiwi|australia|australian|victoria|spain|spanish|pedro sanchez|uk|britain|british|welsh|scottish|canada|canadian|germany|german|france|french|japan|japanese|brazil|brazilian|south korea|korean|zambia|serbia|israel|israeli|bangladesh|sri lanka|nepal|pakistan|european|eu|u\.?s\.?\b|u\.s\.a\.|united states|american)\b/i.test(title);
  const isIndiaSignal = INDIA_RX.test(title) || /\b(india|indian|madras hc|bombay hc|delhi hc|calcutta hc|karnataka hc|allahabad hc|supreme court|bjp|congress|tmc|dmk|tvk|aap|nda|india bloc|cec|eci|sir)\b/i.test(title);

  if (!isForeignCountry && (isIndiaSignal || /\belection commission of india|\beci\b|\bcec\b/i.test(txt)) &&
      /\beci\b|election commission|chief election commissioner|\bcec\b|electoral roll|voter roll|voter list|\bevm\b|\bvvpat\b|model code of conduct|\bepic\b|\bsir\b|special intensive revision|form 6|form 7|delimitation|rajya sabha|council of states|lok sabha|ls bypoll|general election/i.test(title)) {
    return 'parliament';
  }

  const isIndianStateOrBypoll = /\b(vidhan sabha|assembly election|assembly poll|state assembly|state election|bypoll|by-poll|bye-election|constituency|constituencies|maharashtra|bihar|delhi|west bengal|bengal|tamil nadu|kerala|assam|puducherry|pondicherry|andhra|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|rajasthan|madhya pradesh|punjab|telangana|jammu|kashmir|chhattisgarh|uttarakhand|himachal|goa|manipur|meghalaya|mizoram|nagaland|tripura|sikkim|arunachal)\b/i.test(title);
  if (!isForeignCountry && (/\b(vidhan sabha|assembly election|assembly poll|state assembly|state election|bypoll|by-poll|bye-election|election|elections|poll|polls|verdict|mandate|manifesto|seat sharing|delimitation)\b/i.test(title) && (isIndianStateOrBypoll || isIndiaSignal))) {
    return 'indiaState';
  }

  const isElectionTopic = /\b(election|elections|election result|vote count|voting|ballot|parliament|presidential|prime minister|general poll|referendum|hung parliament|bypoll|by-election|midterm|poll defeat|poll victory)\b/i.test(title);
  if (!isIndiaSignal && isElectionTopic) {
    return 'global';
  }

  return null;
}

function getRecentWinners(articles) {
  const now = Date.now();
  const list = new Array();
  const seen = new Set();
  for (const a of articles) {
    const pubMs = a.pub ? new Date(a.pub).getTime() : 0;
    if (!pubMs || (now - pubMs) > TEN_DAYS_MS) continue;
    const title = String(a.title || '');
    const full = title + ' ' + String(a.desc || '');
    if (LOCAL_RX.test(full)) continue;
    const isResult = /\b(election results?|vote count|wins election|won election|elected president|elected prime minister|re-elected|sweeps election|clinches majority|hung parliament)\b/i.test(title);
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
seen.add(country.id);
list.push({
id: String(country.id),
flag: String(country.flag),
country: String(country.name),
winner: String(winnerLabel),
source: String(a.source || 'News Report'),
link: String(a.link || '#'),
});
}
return list;
}
export default function ElectionsPage() {
const [pillar, setPillar] = useState('ALL');
const [subChip, setSubChip] = useState('ALL');
const [fallbackArticles, setFallbackArticles] = useState(null);
const { data, error, isLoading } = useSWR('/api/feed?stream=elections&v=39', fetcher, { revalidateOnFocus: false, refreshInterval: 300000 });
const { data: mainData } = useSWR('/api/feed?v=39', fetcher, { revalidateOnFocus: false, refreshInterval: 300000 });
useEffect(() => {
if (!isLoading && Array.isArray(data?.articles) && data.articles.length === 0 && !fallbackArticles) {
fetch('/api/feed?v=39').then(r => r.json()).then(d => {
if (Array.isArray(d?.articles) && d.articles.length > 0) setFallbackArticles(d.articles);
}).catch(() => {});
}
}, [isLoading, data, fallbackArticles]);
const sortedArticles = useMemo(() => {
const raw = [
...(Array.isArray(data?.articles) ? data.articles : new Array()),
...(Array.isArray(mainData?.articles) ? mainData.articles : new Array()),
...(Array.isArray(fallbackArticles) ? fallbackArticles : new Array()),
];
return [...raw].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
}, [data, mainData, fallbackArticles]);
const grouped = useMemo(() => {
const buckets = { ALL: new Array(), indiaState: new Array(), parliament: new Array(), global: new Array() };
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
const activeChips = pillar === 'global' ? GLOBAL_REGION_CHIPS : pillar === 'indiaState' ? STATE_POLL_CHIPS : pillar === 'parliament' ? PARLIAMENT_ECI_CHIPS : ALL_OVERVIEW_CHIPS;
const chipCounts = useMemo(() => {
const base = grouped[pillar] || new Array();
const map = { ALL: base.length };
for (const c of activeChips.slice(1)) {
map[c.id] = base.filter(a => c.rx && c.rx.test((a.title || '') + ' ' + (a.desc || ''))).length;
}
return map;
}, [grouped, pillar, activeChips]);
const filteredFeed = useMemo(() => {
const base = grouped[pillar] || new Array();
if (subChip === 'ALL') return base;
const chipObj = activeChips.find(c => c.id === subChip);
if (!chipObj || !chipObj.rx) return base;
return base.filter(a => chipObj.rx.test((a.title || '') + ' ' + (a.desc || '')));
}, [grouped, pillar, subChip, activeChips]);
const trending = useMemo(() => extractTrending(filteredFeed, 3), [filteredFeed]);
const feedClean = useMemo(() => filteredFeed.filter(a => !isTrendingArticle(a, trending.keys)), [filteredFeed, trending]);
const activePillarObj = PRIMARY_PILLARS.find(p => p.id === pillar) || PRIMARY_PILLARS.at(0);
const E = React.createElement;
return E(Layout, {
title: 'Elections' + MID_DOT + activePillarObj.label,
desc: 'Verified India Assembly polls, Lok Sabha, Rajya Sabha, Election Commission updates, and Global election coverage',
},
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
PRIMARY_PILLARS.map(p => {
const isAct = pillar === p.id;
const cnt = grouped[p.id]?.length || 0;
return E('button', {
key: p.id,
type: 'button',
onClick: () => {
setSubChip('ALL');
setPillar(prev => (prev === p.id && p.id !== 'ALL' ? 'ALL' : p.id));
},
style: {
textAlign: 'left',
background: isAct ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (isAct ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid ' + (isAct ? 'var(--blue)' : p.accent),
borderRadius: 8,
padding: '11px 12px',
transition: 'all 0.15s',
},
},
E('div', { style: { fontSize: '0.60rem', fontWeight: 800, letterSpacing: '0.06em', color: isAct ? 'var(--blue)' : 'var(--muted)', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, p.badge),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 } },
E('span', { style: { fontSize: '0.88rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, p.label),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: isAct ? 'var(--blue)' : 'var(--muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 } }, cnt)
)
);
})
),
E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
activePillarObj.label + ' Stream',
(pillar !== 'ALL' || subChip !== 'ALL')
? E('button', {
type: 'button',
onClick: () => { setPillar('ALL'); setSubChip('ALL'); },
className: 'tb-btn',
style: { marginLeft: 8, ...AMBER_BTN },
}, '\u00d7 Reset Filters')
: null,
E('span', { className: 'slbl-count' }, filteredFeed.length + ' stories')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
activeChips.map(c =>
E('button', {
key: c.id,
type: 'button',
onClick: () => setSubChip(prev => (prev === c.id && c.id !== 'ALL' ? 'ALL' : c.id)),
className: 'fchip ' + (subChip === c.id ? 'on' : ''),
style: subChip === c.id ? AMBER_BTN : undefined,
}, c.label + ' (' + (chipCounts[c.id] || 0) + ')')
)
),
!isLoading && trending.items.length > 0
? E(TrendingBoard, { items: trending.items, label: 'Key Headlines in ' + activePillarObj.label, accent: 'var(--blue)' })
: null,
isLoading
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: error
? E('div', { style: { padding: 14, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--red)', fontSize: 'var(--fs-xs)' } }, 'Unable to load election feed right now.')
: feedClean.length > 0
? feedClean.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8 } }, 'No reports matching this sub-topic in the current feed window.')
),
E('div', { className: 'shell-aside', style: { minWidth: 0 } },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head', style: { display: 'flex', alignItems: 'center', gap: 6 } }, E('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--blue)', strokeWidth: 2.2 }, E('path', { d: 'M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3' })), 'India Parliament Strength'),
E('div', { className: 'w-body', style: { padding: 0 } },
PARLIAMENT_COMPOSITION.map((h, i) =>
E('div', {
key: i,
style: {
padding: '10px 12px',
borderBottom: i < PARLIAMENT_COMPOSITION.length - 1 ? '1px solid var(--border)' : 'none',
},
},
E('div', { style: { fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.05em', color: 'var(--muted)', marginBottom: 3 } }, h.house),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8 } },
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '1.05rem', fontWeight: 800, color: 'var(--bright)' } }, h.total + ' Seats'),
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.72rem', fontWeight: 800, color: 'var(--blue)' } }, 'Majority: ' + h.majority)
),
E('div', { style: { fontSize: '0.66rem', color: 'var(--muted)', marginTop: 2 } }, h.note)
)
)
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head', style: { display: 'flex', alignItems: 'center', gap: 6 } }, E('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--blue)', strokeWidth: 2.2 }, E('path', { d: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' }), E('path', { d: 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' })), 'Official ECI & Legislative Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
ECI_PORTALS.map((p, i) =>
E('a', {
key: i,
href: p.href,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
className: 'aside-row',
style: { padding: '8px 12px', margin: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--bright)' } }, p.name),
E('div', { style: { fontSize: '0.64rem', color: 'var(--muted)' } }, p.desc)
),
E('span', { style: { color: 'var(--blue)', fontWeight: 800, flexShrink: 0 } }, '\u2197')
)
)
)
)
)
)
);
}