import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => {
  if (!r.ok) throw new Error('Feed request failed');
  return r.json();
});

const MID_DOT = ' \u00b7 ';
const RUPEE = '\u20b9';
const EN_DASH = '\u2013';

const YELLOW_BTN = {
  background: 'var(--blue)',
  color: 'var(--accent-fg)',
  borderColor: 'var(--blue)',
  fontWeight: 800,
};

const FOCUS_CARDS = [
  { id: 'ALL',      badge: 'FULL RISK MONITOR',        label: 'All Global Theaters',     accent: 'var(--blue)' },
  { id: 'india',    badge: 'LOC, LAC & MYANMAR',       label: 'India Borders & Frontiers', accent: 'var(--cyan)' },
  { id: 'hormuz',   badge: 'CRUDE & LNG LIFELINE',     label: 'Strait of Hormuz & Gulf', accent: 'var(--red)' },
  { id: 'redsea',   badge: 'CONTAINER & FREIGHT',      label: 'Red Sea & Bab al-Mandeb', accent: 'var(--orange)' },
  { id: 'major',    badge: '10,000+ ANNUAL CASUALTIES',label: 'Major State Wars',        accent: 'var(--red)' },
  { id: 'civil',    badge: 'EXTREME / HIGH RISK',      label: 'Civil & Insurgency Zones',accent: 'var(--blue)' },
];

const THEATERS = [
  {
    id: 'iran-israel-usa',
    region: 'Iran' + EN_DASH + 'Israel' + EN_DASH + 'USA Theater',
    focus: ['hormuz', 'major'],
    tierLabel: 'Major War',
    riskLabel: 'Active War Zone',
    impact: 'CRITICAL',
    theaterType: 'Inter-State & Regional Theater',
    parties: ['Iran', 'Israel', 'USA', 'Regional Militias'],
    summary: 'Direct missile exchanges, air campaigns, and maritime chokepoint disruption around the Strait of Hormuz driving global crude and freight volatility.',
    indiaImpact: [
      { icon: '\ud83d\udee2\ufe0f', label: 'Crude & Energy', val: 'High Volatility', note: 'India imports ~85% of crude needs; Hormuz risk elevates import bill and OMC margin pressure.' },
      { icon: '\ud83d\udcb1', label: 'INR / Forex', val: 'RBI Watch', note: 'Risk-off FII outflows and higher oil import demand weigh on USD/INR.' },
      { icon: '\u2708\ufe0f', label: 'Aviation & Freight', val: 'Rerouted', note: 'West Asia airspace closures lengthen India' + EN_DASH + 'Europe flight paths and cargo costs.' },
    ],
    tags: ['Hormuz', 'Energy', 'Missiles', 'Sanctions'],
  },
  {
    id: 'strait-of-hormuz',
    region: 'Strait of Hormuz Chokepoint',
    focus: ['hormuz'],
    tierLabel: 'Chokepoint',
    riskLabel: 'Potential Instability',
    impact: 'CRITICAL',
    theaterType: 'Strategic Energy Chokepoint',
    parties: ['Iran (IRGC Navy)', 'US 5th Fleet', 'Commercial Tankers'],
    summary: 'Naval interdiction alerts and tanker transit risks across the 33 km lane carrying ~20M bpd of crude and Qatari LNG.',
    indiaImpact: [
      { icon: '\ud83d\udee2\ufe0f', label: 'Crude & LNG Lifeline', val: 'Critical', note: 'Over 60% of India crude and ~50% of LNG imports transit Hormuz.' },
    ],
    tags: ['Strait of Hormuz', 'Persian Gulf', 'Crude Oil', 'LNG'],
  },
  {
    id: 'bab-al-mandeb',
    region: 'Bab al-Mandeb & Red Sea Corridor',
    focus: ['redsea'],
    tierLabel: 'Chokepoint',
    riskLabel: 'Potential Instability',
    impact: 'HIGH',
    theaterType: '26 km Maritime Chokepoint',
    parties: ['Houthi Forces', 'Coalition Navies', 'Indian Navy Escorts'],
    summary: 'Anti-ship missile and drone threats at the Red Sea entrance forcing container and tanker fleets around Africa.',
    indiaImpact: [
      { icon: '\ud83d\udea2', label: 'India-Europe Trade', val: '+14 Days', note: 'Rerouting via Cape of Good Hope raises container freight and transit times.' },
    ],
    tags: ['Bab al-Mandeb', 'Red Sea', 'Houthi', 'Gulf of Aden'],
  },
  {
    id: 'palestine-gaza',
    region: 'Israel' + EN_DASH + 'Palestine (Gaza & West Bank)',
    focus: ['redsea', 'major'],
    tierLabel: 'Extreme Conflict',
    riskLabel: 'Active War Zone',
    impact: 'HIGH',
    theaterType: 'Asymmetric Urban & Regional Conflict',
    parties: ['Israel (IDF)', 'Hamas', 'Palestinian Armed Factions'],
    summary: 'Severe civilian danger, infrastructure devastation, and active multi-group hostilities spilling into Red Sea shipping lanes and Levant borders.',
    indiaImpact: [
      { icon: '\ud83d\udea2', label: 'Red Sea Shipping', val: 'Rerouted', note: 'Container vessels rerouting via Cape of Good Hope add transit days and freight surcharges.' },
      { icon: '\ud83d\udcb8', label: 'Gulf Remittances', val: 'Monitored', note: 'Regional escalation proximity is closely tracked for Indian diaspora safety in West Asia.' },
    ],
    tags: ['Gaza', 'West Bank', 'Red Sea', 'Humanitarian'],
  },
  {
    id: 'russia-ukraine',
    region: 'Russia' + EN_DASH + 'Ukraine War',
    focus: ['major'],
    tierLabel: 'Major War',
    riskLabel: 'Active War Zone',
    impact: 'HIGH',
    theaterType: 'Conventional Attrition War',
    parties: ['Russia', 'Ukraine', 'NATO / EU'],
    summary: 'High-intensity attritional warfare across eastern and southern fronts with sustained drone/missile strikes on energy grids and Black Sea logistics.',
    indiaImpact: [
      { icon: '\u2697\ufe0f', label: 'Fertilisers', val: 'Supply Tight', note: 'Global potash and urea chains remain sensitive to Black Sea and Baltic sanctions.' },
      { icon: '\ud83d\udee2\ufe0f', label: 'Crude Sourcing', val: 'Discounted', note: 'Discounted Russian crude shipments buffer India against broader energy spikes.' },
      { icon: '\ud83d\udee1\ufe0f', label: 'Defence Spares', val: 'Indigenising', note: 'Accelerates Make-in-India defence manufacturing and supply diversification.' },
    ],
    tags: ['Eastern Europe', 'Grain', 'Energy', 'Sanctions'],
  },
  {
    id: 'border-in-pk',
    region: 'India' + EN_DASH + 'Pakistan Border (LoC / IB)',
    focus: ['india'],
    tierLabel: 'Frontier',
    riskLabel: 'Potential Instability',
    impact: 'HIGH',
    theaterType: '3,323 km Militarised Frontier',
    parties: ['Indian Army & BSF', 'Pakistan Army & Cross-Border Militants'],
    summary: 'Heightened counter-infiltration and anti-drone posture along Jammu, Rajouri, Poonch, and Punjab sectors amid localized ceasefire violations.',
    indiaImpact: [
      { icon: '\ud83d\udee1\ufe0f', label: 'Border Grid', val: 'High Alert', note: 'Anti-drone detection and forward LoC surveillance reinforced across J&K.' },
      { icon: '\ud83d\udcc9', label: 'Bilateral Trade', val: 'Suspended', note: 'Attari' + EN_DASH + 'Wagah formal trade remains halted; zero direct Indian equity shock.' },
    ],
    tags: ['LoC', 'BSF', 'J&K', 'Counter-Infiltration'],
  },
  {
    id: 'border-in-cn',
    region: 'India' + EN_DASH + 'China Border (LAC)',
    focus: ['india'],
    tierLabel: 'Frontier',
    riskLabel: 'Potential Instability',
    impact: 'MEDIUM',
    theaterType: '3,488 km High-Altitude Frontier',
    parties: ['Indian Army & ITBP', 'China (PLA)'],
    summary: 'Coordinated patrolling at Depsang and Demchok buffer zones in Eastern Ladakh alongside rapid all-weather border road and airfield construction.',
    indiaImpact: [
      { icon: '\ud83c\udfd7\ufe0f', label: 'BRO & Defence Capex', val: 'Expanding', note: 'Strategic tunnels, bridges, and border infra boost domestic defence & infra order books.' },
      { icon: '\ud83c\udfed', label: 'Import Scrutiny', val: 'Active', note: 'Press Note 3 FDI rules and PLI manufacturing substitution remain in force.' },
    ],
    tags: ['LAC', 'Ladakh', 'BRO', 'Defence'],
  },
  {
    id: 'myanmar-civil',
    region: 'Myanmar Civil War',
    focus: ['india', 'civil'],
    tierLabel: 'Extreme Conflict',
    riskLabel: 'Civil Conflict',
    impact: 'MEDIUM',
    theaterType: 'Multi-Front Civil Insurgency',
    parties: ['Myanmar Military (SAC)', 'PDF', 'Ethnic Armed Organisations'],
    summary: 'Fragmented multi-actor civil war across Sagaing, Chin, Rakhine, and Shan states with heavy civilian displacement and border town clashes.',
    indiaImpact: [
      { icon: '\ud83d\udea7', label: 'Moreh' + EN_DASH + 'Tamu Trade', val: 'Halted', note: 'Cross-border land trade and Kaladan transit timelines disrupted in Manipur & Mizoram.' },
      { icon: '\ud83d\udee1\ufe0f', label: '1,643 km Frontier', val: 'Fencing', note: 'Free Movement Regime suspended; Assam Rifles surveillance and border fencing accelerated.' },
    ],
    tags: ['Myanmar', 'Moreh', 'Manipur', 'ASEAN'],
  },
  {
    id: 'sudan-war',
    region: 'Sudan Civil War',
    focus: ['major', 'civil'],
    tierLabel: 'Major War',
    riskLabel: 'Civil Conflict',
    impact: 'LOW',
    theaterType: 'Full-Scale Civil War',
    parties: ['Sudanese Armed Forces (SAF)', 'Rapid Support Forces (RSF)'],
    summary: 'Nationwide armed conflict between SAF and RSF causing severe civilian casualties and the world' + "'" + 's largest internal and cross-border displacement crisis.',
    indiaImpact: [
      { icon: '\ud83c\udf31', label: 'Agri Inputs', val: 'Disrupted', note: 'Sudan is a major global source of gum arabic and sesame used in Indian food & pharma.' },
      { icon: '\ud83d\udea2', label: 'Red Sea Coast', val: 'Monitored', note: 'Port Sudan instability adds maritime security risk along the Red Sea corridor.' },
    ],
    tags: ['Darfur', 'Displacement', 'UNHCR', 'Red Sea'],
  },
  {
    id: 'sahel-drc',
    region: 'Sahel & Eastern DR Congo',
    focus: ['civil'],
    tierLabel: 'Extreme Conflict',
    riskLabel: 'Civil Conflict',
    impact: 'LOW',
    theaterType: 'Multi-Group Armed Insurgencies',
    parties: ['National Militaries', 'M23', 'JNIM / ISGS Armed Groups'],
    summary: 'High-fatality insurgencies across Burkina Faso, Mali, Niger, and North/South Kivu in DRC involving numerous armed militias and mass displacement.',
    indiaImpact: [
{ icon: '\u26cf\ufe0f', label: 'Critical Minerals', val: 'Watched', note: 'Cobalt, copper, and gold supply chains in Central Africa face periodic export disruptions.' },
],
tags: ['Sahel', 'DRC', 'Critical Minerals', 'UN Peacekeeping'],
},
{
id: 'af-pk-durand',
region: 'Afghanistan' + EN_DASH + 'Pakistan (Durand Line) & TTP',
focus: ['civil'],
tierLabel: 'Turbulent',
riskLabel: 'Civil Unrest',
impact: 'MEDIUM',
theaterType: 'Cross-Border Skirmishes & Domestic Unrest',
parties: ['Pakistan Security Forces', 'TTP', 'Afghan Border Forces'],
summary: 'Recurring border post skirmishes, Torkham crossing closures, and internal political/economic unrest across Khyber Pakhtunkhwa and Balochistan.',
indiaImpact: [
{ icon: '\ud83d\udea2', label: 'Chabahar Corridor', val: 'Strategic', note: 'Reinforces India' + "'" + 's Iran' + EN_DASH + 'Chabahar route for Afghanistan and Central Asia trade.' },
],
tags: ['Durand Line', 'TTP', 'Torkham', 'Chabahar'],
},
{
id: 'israel-lebanon-blueline',
region: 'Israel' + EN_DASH + 'Lebanon (Blue Line) & Taiwan Strait',
focus: ['hormuz'],
tierLabel: 'Turbulent',
riskLabel: 'Potential Instability',
impact: 'MEDIUM',
theaterType: 'Border Skirmishes & Maritime Standoff',
parties: ['IDF / Hezbollah (Blue Line)', 'PLA / Taiwan (Strait)'],
summary: 'Localized cross-border artillery/air skirmishes along the 120 km Blue Line and recurring naval/air military drills in the Taiwan Strait.',
indiaImpact: [
{ icon: '\ud83d\udcbb', label: 'Semiconductors', val: 'Tail Risk', note: 'Any Taiwan Strait blockade threatens global chip supply; drives India semiconductor fab push.' },
],
tags: ['Blue Line', 'Taiwan Strait', 'Semiconductors', 'Maritime'],
},
];
const IMPACT_MATRIX = [
{ sector: 'Crude Oil & OMCs',    exposure: 'CRITICAL',  note: 'Brent volatility impacts HPCL, BPCL, IOC marketing margins and LPG subsidy outlay.' },
{ sector: 'INR / Forex',         exposure: 'CRITICAL',  note: 'Safe-haven USD demand and oil import bills test RBI forex reserve intervention.' },
{ sector: 'Defence & BRO Infra', exposure: 'POSITIVE',  note: 'HAL, BEL, BDL, Paras Defence, Mazagon Dock benefit from indigenisation & border capex.' },
{ sector: 'Gold & Silver',       exposure: 'POSITIVE',  note: 'Geopolitical risk premium supports domestic MCX Gold and sovereign/ETF flows.' },
{ sector: 'Airlines & Cargo',    exposure: 'HIGH RISK', note: 'Airspace rerouting and ATF fuel spikes pressure IndiGo and international cargo yields.' },
{ sector: 'Shipping & Ports',    exposure: 'HIGH RISK', note: 'Red Sea and Hormuz war-risk insurance premiums raise container freight rates.' },
{ sector: 'Fertilisers & Agri',  exposure: 'HIGH RISK', note: 'Urea, DAP, and potash import costs remain sensitive to Black Sea and Gulf disruptions.' },
{ sector: 'IT & Pharma Exports', exposure: 'NEUTRAL',   note: 'USD export revenues act as a partial currency hedge during INR depreciation.' },
];
const HUM_REGIONAL_IMPACTS = [
  {
    region: 'Sudan & Horn of Africa',
    conflict: 'Sudan Civil War (SAF vs RSF)',
    category: 'idp',
    displaced: '14.3M+ Displaced',
    refugees: '3.2M Cross-Border',
    idpVal: '11.1M Internal',
    indiaImpact: 'Disrupts global gum arabic & sesame supply chains (food/pharma inputs) and raises Red Sea Port Sudan maritime risk.',
  },
  {
    region: 'Gaza, West Bank & Levant',
    conflict: 'Israel-Palestine & Lebanon Escalation',
    category: 'idp',
    displaced: '2.1M+ Displaced',
    refugees: 'UNRWA / Regional',
    idpVal: '1.9M+ Gaza IDPs',
    indiaImpact: 'Spills into Red Sea shipping reroutes (+14 days via Cape of Good Hope) and requires Indian diaspora contingency monitoring in West Asia.',
  },
  {
    region: 'Ukraine & Eastern Europe',
    conflict: 'Russia-Ukraine Conventional War',
    category: 'refugees',
    displaced: '10.6M+ Displaced',
    refugees: '6.8M+ Across Europe',
    idpVal: '3.8M Internal',
    indiaImpact: 'Keeps Black Sea grain, sunflower oil, and potash/urea fertiliser corridors tight while sustaining discounted Russian crude imports to India.',
  },
  {
    region: 'Myanmar & Indo-Myanmar Border',
    conflict: 'Myanmar Multi-Front Civil War',
    category: 'refugees',
    displaced: '3.5M+ Displaced',
    refugees: '1.3M+ Regional',
    idpVal: '3.1M+ Internal',
    indiaImpact: 'Halts Moreh-Tamu overland border trade in Manipur/Mizoram, slows Kaladan transit, and accelerates 1,643 km border fencing.',
  },
  {
    region: 'Afghanistan & Durand Line',
    conflict: 'Regional Instability & Returnee Crisis',
    category: 'refugees',
    displaced: '6.4M+ Displaced',
    refugees: '5.2M+ in Pak/Iran',
    idpVal: '3.2M Internal',
    indiaImpact: 'Torkham border closures heighten strategic reliance on India-Iran Chabahar Port corridor for Central Asian trade.',
  },
  {
    region: 'Sahel & Eastern DR Congo',
    conflict: 'M23 & Sahel Armed Insurgencies',
    category: 'idp',
    displaced: '10.8M+ Displaced',
    refugees: '1.4M Cross-Border',
    idpVal: '9.4M+ Internal',
    indiaImpact: 'Creates supply-chain risk for cobalt, copper, and critical battery minerals sourced from Central Africa.',
  },
];

const WAR_FEED_TABS = [
{ id: 'ALL',    label: 'All Geopolitical' },
{ id: 'india',  label: 'India Frontiers' },
{ id: 'hormuz', label: 'Strait of Hormuz' },
{ id: 'mandeb', label: 'Red Sea / Mandeb' },
{ id: 'border', label: 'Global Borders' },
{ id: 'global', label: 'Wars & Sanctions' },
];export default function WarzonePage() {
const [focus, setFocus] = useState('ALL');
const [expanded, setExpanded] = useState({ 'iran-israel-usa': true });
const [feedTab, setFeedTab] = useState('ALL');
const [showMatrix, setShowMatrix] = useState(false);
  const [humBox, setHumBox] = useState(null);
const toggle = id => setExpanded(e => ({ ...e, [id]: !e[id] }));
const { data } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const { data: borderData } = useSWR('/api/feed?stream=border', fetcher, { revalidateOnFocus: false });
const { data: mkt } = useSWR('/api/market', fetcher, { revalidateOnFocus: false });
const { data: humData, isLoading: humLoading } = useSWR('/api/humanitarian', fetcher, { revalidateOnFocus: false });
const qMap = useMemo(() => Object.fromEntries((mkt?.quotes || []).map(q => [q.name, q])), [mkt]);
const focusCounts = useMemo(() => {
const c = { ALL: THEATERS.length, india: 0, hormuz: 0, redsea: 0, major: 0, civil: 0 };
for (const t of THEATERS) {
for (const f of t.focus) c[f] = (c[f] || 0) + 1;
}
return c;
}, []);
const visibleTheaters = useMemo(() => {
if (focus === 'ALL') return THEATERS;
return THEATERS.filter(t => t.focus.includes(focus));
}, [focus]);
const groupedWarFeed = useMemo(() => {
const combined = [
...(Array.isArray(borderData?.articles) ? borderData.articles : []),
...(Array.isArray(data?.articles) ? data.articles : []),
].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
const buckets = { ALL: [], india: [], border: [], hormuz: [], mandeb: [], global: [] };
const seen = new Set();
const NOISE_EXCLUDE_RX = /\b(delimitation|constitution|lok sabha|rajya sabha|bill|quota|parliament|assembly|election|bypoll|eurozone|gdp|inflation|repo rate|interest rate|ecb|lagarde|powell|ipo|dividend|stock split|bonus share|target price|stocks to buy|mutual fund|earnings|quarterly|cricket|ipl|bollywood)\b/i;
const TITLE_WAR_BORDER_RX = /\b(war|wars|warfare|border|borders|cross-border|ceasefire|line of control|\bloc\b|\blac\b|line of actual control|infiltration|shelling|skirmish|clash|clashes|military|army|navy|air force|\biaf\b|\bbsf\b|itbp|troops|soldier|soldiers|missile|missiles|airstrike|airstrikes|drone strike|artillery|insurgency|militant|militants|terror|sanctions|blockade|hormuz|bab al-mandeb|bab el-mandeb|mandeb|red sea|houthi|gulf of aden|nato|pentagon|idf|hezbollah|hamas|taliban|ttp|junta|rsf|m23|durand line|blue line|taiwan strait)\b/i;
const INDIA_TITLE_RX = /\b(india|indian|new delhi|ladakh|galwan|depsang|demchok|arunachal|jammu|kashmir|j&k|poonch|rajouri|kupwara|baramulla|manipur|mizoram|moreh|wagah|attari|bsf|itbp|indian army|iaf|indian navy|drdo|mea|jaishankar|chabahar)\b/i;
const BORDER_TITLE_RX = /\b(border|borders|cross-border|line of control|\bloc\b|\blac\b|line of actual control|infiltration|ceasefire|clash|clashes|skirmish|durand line|blue line|torkham|taiwan strait|ladakh|galwan|depsang|demchok|moreh)\b/i;
for (const a of combined) {
const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
if (!k || seen.has(k)) continue;
const title = String(a.title || '');
if (NOISE_EXCLUDE_RX.test(title)) continue;
if (!TITLE_WAR_BORDER_RX.test(title)) continue;
const isHormuz = a.sourceId === 'gnews-chokepoint-hormuz' || /\b(strait of hormuz|hormuz|bandar abbas|persian gulf tanker|gulf of oman tanker)\b/i.test(title);
const isMandeb = a.sourceId === 'gnews-chokepoint-mandeb' || /\b(bab al-mandeb|bab el-mandeb|mandeb|red sea|houthi|houthis|gulf of aden|hodeidah)\b/i.test(title);
const isIndia = a.sourceId === 'gnews-border-india' || INDIA_TITLE_RX.test(title);
const isBorder = a.sourceId === 'gnews-border-global' || BORDER_TITLE_RX.test(title);
seen.add(k);
if (isHormuz) { buckets.hormuz.push(a); }
else if (isMandeb) { buckets.mandeb.push(a); }
else if (isIndia) { buckets.india.push(a); }
else if (isBorder) { buckets.border.push(a); }
else { buckets.global.push(a); }
buckets.ALL.push(a);
}
return buckets;
}, [borderData, data]);
const activeWarNews = (groupedWarFeed[feedTab] || []).slice(0, 24);
const brentQuote = qMap['Crude Brent'] || qMap['Brent Crude'];
const goldQuote = qMap['Gold'] || qMap['Gold (oz)'];
const impactCols = { 'CRITICAL': 'var(--red)', 'HIGH RISK': 'var(--red)', 'POSITIVE': 'var(--green)', 'NEUTRAL': 'var(--blue)' };
const E = React.createElement;
return E(Layout, { title: 'War Zone & Geopolitical Risk Monitor', desc: 'Live Humanitarian & Displacement Tracker, Strait of Hormuz & Red Sea chokepoints, India border flashpoints, and market exposure matrix' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
FOCUS_CARDS.map(fc => {
const isAct = focus === fc.id;
const cnt = focusCounts[fc.id] || 0;
return E('button', {
key: fc.id,
type: 'button',
onClick: () => setFocus(prev => prev === fc.id && fc.id !== 'ALL' ? 'ALL' : fc.id),
style: {
textAlign: 'left',
background: isAct ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (isAct ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid ' + (isAct ? 'var(--blue)' : fc.accent),
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.06em', color: isAct ? 'var(--blue)' : 'var(--muted)', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, fc.badge),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 } },
E('span', { style: { fontSize: '0.90rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, fc.label),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: isAct ? 'var(--blue)' : 'var(--muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 } }, cnt)
)
);
})
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 20 } },
E('div', {
onClick: () => setFocus('hormuz'),
style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--red)', borderRadius: 8, padding: '10px 13px', cursor: 'pointer' }
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'CRUDE & HORMUZ RISK GAUGE'),
E('div', { style: { fontSize: '0.86rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--red)', marginBottom: 2 } },
brentQuote ? ('Brent USD ' + brentQuote.price + ' (' + (brentQuote.changePct >= 0 ? '+' : '') + brentQuote.changePct + '%)') : 'Hormuz & Red Sea Alert'
),
E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)' } }, '60%+ India crude & 50% LNG transit Hormuz')
),
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--blue)', borderRadius: 8, padding: '10px 13px' } },
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'SAFE-HAVEN & INR HEDGE'),
E('div', { style: { fontSize: '0.84rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--blue)', marginBottom: 2 } },
(goldQuote ? ('Gold $' + goldQuote.price) : 'MCX Gold Watch') + MID_DOT + (qMap['USD/INR'] ? (RUPEE + qMap['USD/INR'].price) : 'INR Watch')
),
E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)' } }, 'Live bullion & FX stress barometer')
),
E('div', {
onClick: () => setShowMatrix(v => !v),
style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--green)', borderRadius: 8, padding: '10px 13px', cursor: 'pointer' }
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'INDIAN EQUITY SECTOR IMPACT'),
E('div', { style: { fontSize: '0.82rem', fontWeight: 800, color: 'var(--bright)', marginBottom: 2 } }, 'Winners: Defence, Gold ' + MID_DOT + ' Risk: OMCs'),
E('div', { style: { fontSize: '0.70rem', color: 'var(--blue)', fontWeight: 700 } }, showMatrix ? 'Hide 8-Sector Matrix \u25b2' : 'View 8-Sector Exposure Matrix \u25bc')
)
),
showMatrix
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(225px, 1fr))', gap: 8, marginBottom: 20, padding: 12, background: 'var(--raised)', border: '1px solid var(--border2)', borderRadius: 8 } },
IMPACT_MATRIX.map((item, i) => E('div', { key: i, style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '10px 12px', borderTop: '2px solid ' + (impactCols[item.exposure] || 'var(--dim)') } },
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: 'var(--bright)' } }, item.sector),
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, textTransform: 'uppercase', color: impactCols[item.exposure] || 'var(--dim)' } }, item.exposure)
),
E('div', { style: { fontSize: '0.72rem', color: 'var(--muted)', lineHeight: 1.45 } }, item.note)
))
)
: null,
E('div', { className: 'slbl' },
  E('span', { className: 'slbl-dot', style: { background: 'var(--red)' } }),
  'Humanitarian & Displacement Tracker (Click Any Box for Region Impact)',
  humBox ? E('button', { type: 'button', onClick: () => setHumBox(null), className: 'tb-btn', style: { marginLeft: 8, ...YELLOW_BTN } }, '\u00d7 Close Breakdown') : null,
  E('span', { className: 'slbl-count' }, 'UNHCR' + MID_DOT + 'UN OCHA')
),
humLoading
  ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 20 } },
      Array.from({ length: 3 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 82 } }))
    )
  : E(React.Fragment, null,
      E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 8, marginBottom: 12 } },
        [
          { id: 'total',    label: 'GLOBAL DISPLACED (' + (humData?.unhcr?.year || 'UNHCR') + ')', val: humData?.unhcr?.globalTotal || '122.6M+',    col: 'var(--red)',    sub: 'View all conflict regions \u25bc' },
          { id: 'refugees', label: 'CROSS-BORDER REFUGEES',                                       val: humData?.unhcr?.globalRefugees || '43.4M+', col: 'var(--orange)', sub: 'View border & trade routes \u25bc' },
          { id: 'idp',      label: 'INTERNALLY DISPLACED',                                        val: humData?.unhcr?.globalIdps || '72.1M+',     col: 'var(--blue)',       sub: 'View internal crisis zones \u25bc' },
        ].map(card => {
          const isOpenBox = humBox === card.id;
          return E('button', {
            key: card.id,
            type: 'button',
            onClick: () => setHumBox(prev => prev === card.id ? null : card.id),
            style: {
              textAlign: 'left',
              background: isOpenBox ? 'var(--raised)' : 'var(--surface)',
              border: '1px solid ' + (isOpenBox ? 'var(--blue)' : 'var(--border2)'),
              borderTop: '3px solid ' + (isOpenBox ? 'var(--blue)' : card.col),
              borderRadius: 8,
              padding: '10px 12px',
              transition: 'all 0.15s',
            }
          },
            E('div', { style: { fontSize: '0.62rem', fontWeight: 800, color: 'var(--muted)' } }, card.label),
            E('div', { style: { fontSize: 'var(--fs-lg)', fontWeight: 800, color: card.col, fontFamily: 'var(--font-mono)', marginTop: 2 } }, card.val),
            E('div', { style: { fontSize: '0.66rem', color: isOpenBox ? 'var(--blue)' : 'var(--muted)', fontWeight: 700, marginTop: 3 } }, isOpenBox ? 'Hide region impact \u25b2' : card.sub)
          );
        })
      ),
      humBox
        ? E('div', { style: { background: 'var(--raised)', border: '1px solid var(--blue)', borderRadius: 8, padding: '12px 14px', marginBottom: 14 } },
            E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 } },
              E('span', { style: { fontSize: '0.68rem', fontWeight: 800, color: 'var(--blue)', letterSpacing: '0.07em', textTransform: 'uppercase' } },
                humBox === 'refugees'
                  ? 'Cross-Border Refugee Flows & Regional Supply Impact'
                  : humBox === 'idp'
                    ? 'Internal Displacement Zones & Domestic Corridor Impact'
                    : 'Conflict-Wise Displacement & India Strategic Impact'
              ),
              E('button', { type: 'button', onClick: () => setHumBox(null), style: { fontSize: '0.68rem', color: 'var(--blue)', fontWeight: 800 } }, '\u00d7 Close')
            ),
            E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(235px, 1fr))', gap: 8 } },
              HUM_REGIONAL_IMPACTS
                .filter(r => humBox === 'total' || r.category === humBox)
                .map((r, idx) =>
                  E('div', { key: idx, style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--red)', borderRadius: 6, padding: '10px 12px' } },
                    E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6, marginBottom: 3 } },
                      E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: 'var(--bright)' } }, r.region),
                      E('span', { style: { fontSize: '0.66rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--blue)' } },
                        humBox === 'refugees' ? r.refugees : humBox === 'idp' ? r.idpVal : r.displaced
                      )
                    ),
                    E('div', { style: { fontSize: '0.66rem', fontWeight: 700, color: 'var(--red)', marginBottom: 5 } }, r.conflict),
                    E('div', { style: { fontSize: '0.71rem', color: 'var(--body)', lineHeight: 1.45 } }, r.indiaImpact)
                  )
                )
            )
          )
        : null,
      humData?.reports?.length > 0
? E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--red)', borderRadius: 8, padding: '11px 14px', marginBottom: 22 } },
E('div', { style: { fontSize: '0.66rem', fontWeight: 800, color: 'var(--red)', letterSpacing: '0.06em', textTransform: 'uppercase', marginBottom: 8 } }, '\ud83d\udea8 Latest UN OCHA / ReliefWeb Field Dispatches'),
humData.reports.slice(0, 4).map((r, idx) =>
E('div', { key: r.id || idx, style: { padding: '7px 0', borderBottom: idx < Math.min(3, humData.reports.length - 1) ? '1px solid var(--border)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 } },
E('div', { style: { minWidth: 0 } },
E('a', { href: r.url, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--bright)' } }, r.title),
E('div', { style: { fontSize: '0.68rem', color: 'var(--muted)', marginTop: 2 } }, r.country + MID_DOT + r.source + MID_DOT + new Date(r.date).toLocaleDateString('en-IN'))
),
E('a', { href: r.url, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { fontSize: '0.70rem', fontWeight: 700, color: 'var(--blue)', flexShrink: 0 } }, 'Report \u2197')
)
)
)
: null
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
'Active Flashpoints & India Strategic Impact',
focus !== 'ALL' ? E('button', { type: 'button', onClick: () => setFocus('ALL'), className: 'tb-btn', style: { marginLeft: 8, ...YELLOW_BTN } }, '\u00d7 Show All') : null,
E('span', { className: 'slbl-count' }, visibleTheaters.length + ' theaters')
),
visibleTheaters.map(c => {
const isOpen = !!expanded[c.id];
const impactCol = c.impact === 'CRITICAL' ? 'var(--red)' : c.impact === 'HIGH' ? 'var(--orange)' : c.impact === 'MEDIUM' ? 'var(--blue)' : 'var(--muted)';
return E('div', { key: c.id, style: { marginBottom: 10, background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '4px solid ' + impactCol, borderRadius: 8, overflow: 'hidden' } },
E('div', { style: { padding: '12px 15px', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', gap: 12 }, onClick: () => toggle(c.id) },
E('div', { style: { flex: 1 } },
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 5 } },
E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, c.region),
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, textTransform: 'uppercase', color: 'var(--blue)', background: 'var(--raised)', padding: '2px 7px', borderRadius: 4, border: '1px solid var(--border2)' } }, c.tierLabel),
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, textTransform: 'uppercase', color: impactCol, marginLeft: 'auto' } }, 'India Impact: ' + c.impact)
),
E('div', { style: { fontSize: 'var(--fs-sm)', color: 'var(--body)', lineHeight: 1.5, marginBottom: 6 } }, c.summary),
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5 } },
E('span', { style: { fontSize: '0.68rem', color: 'var(--muted)' } }, c.theaterType + MID_DOT),
c.parties.map(p => E('span', { key: p, style: { fontSize: '0.66rem', background: 'var(--raised)', color: 'var(--muted)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--border)' } }, p))
)
),
E('span', { style: { fontSize: 'var(--fs-sm)', color: 'var(--blue)', flexShrink: 0, marginTop: 2 } }, isOpen ? '\u25b2' : '\u25bc')
),
isOpen ? E('div', { style: { borderTop: '1px solid var(--border)', padding: '12px 15px', background: 'var(--raised)' } },
E('div', { style: { fontSize: '0.66rem', fontWeight: 800, color: 'var(--blue)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 8 } }, 'India Strategic & Market Impact'),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(210px, 1fr))', gap: 8 } },
c.indiaImpact.map((imp, i) => E('div', { key: i, style: { padding: '9px 11px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6 } },
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 } },
E('span', null, imp.icon),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)' } }, imp.label),
E('span', { style: { marginLeft: 'auto', fontSize: '0.68rem', fontWeight: 800, color: impactCol } }, imp.val)
),
E('div', { style: { fontSize: '0.72rem', color: 'var(--muted)', lineHeight: 1.45 } }, imp.note)
))
)
) : null
);
}),
E('div', { className: 'slbl', style: { marginTop: 22 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
'Live Geopolitical & Border Conflict Feed',
E('span', { className: 'slbl-count' }, activeWarNews.length + ' stories')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 } },
WAR_FEED_TABS.map(t => E('button', {
key: t.id,
onClick: () => setFeedTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (feedTab === t.id ? 'on' : ''),
style: feedTab === t.id ? YELLOW_BTN : undefined,
}, t.label + ' (' + (groupedWarFeed[t.id]?.length || 0) + ')'))
),
activeWarNews.length > 0
? activeWarNews.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: [1, 2, 3].map(i => E('div', { key: i, className: 'skel', style: { height: 78, marginBottom: 10 } }))
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head' }, '\ud83d\udee2\ufe0f Geopolitical Market Watch'),
E('div', { className: 'w-body', style: { padding: 0 } },
[
{ label: 'Crude Brent', val: brentQuote ? ('USD ' + brentQuote.price) : 'Live', note: 'Hormuz & OMC sensitivity', col: 'var(--red)' },
{ label: 'Gold (oz)',   val: goldQuote ? ('USD ' + goldQuote.price) : 'Live', note: 'Safe-haven risk premium', col: 'var(--green)' },
{ label: 'USD / INR',   val: qMap['USD/INR'] ? (RUPEE + qMap['USD/INR'].price) : 'Live', note: 'RBI forex watch level', col: 'var(--blue)' },
{ label: 'NIFTY 50',    val: qMap['NIFTY 50'] ? ((qMap['NIFTY 50'].changePct >= 0 ? '+' : '') + qMap['NIFTY 50'].changePct + '%') : 'Live', note: 'Domestic equity benchmark', col: (qMap['NIFTY 50']?.changePct || 0) >= 0 ? 'var(--green)' : 'var(--red)' },
].map((w, i) => E('div', { key: i, style: { padding: '9px 12px', borderBottom: '1px solid var(--border)' } },
E('div', { style: { display: 'flex', justifyContent: 'space-between' } },
E('span', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, w.label),
E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 800, color: w.col, fontFamily: 'var(--font-mono)' } }, w.val)
),
E('div', { style: { fontSize: '0.68rem', color: 'var(--muted)', marginTop: 2 } }, w.note)
))
)
),
E('div', { className: 'widget', style: { borderTop: '3px solid var(--red)' } },
E('div', { className: 'w-head' }, '\ud83c\udfaf Theater Quick Filter'),
E('div', { className: 'w-body', style: { padding: 0 } },
FOCUS_CARDS.map(fc => E('div', {
key: fc.id,
className: 'aside-row ' + (focus === fc.id ? 'active' : ''),
onClick: () => setFocus(fc.id),
style: { padding: '9px 12px', margin: 0, cursor: 'pointer', borderLeft: focus === fc.id ? '3px solid var(--blue)' : '3px solid transparent' }
},
E('span', null, fc.label),
E('span', { style: { color: 'var(--blue)', fontWeight: 800, fontFamily: 'var(--font-mono)' } }, focusCounts[fc.id] || 0)
))
)
),
E('div', { style: { padding: 12, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.8 } },
E('div', { style: { color: 'var(--bright)', fontWeight: 700, marginBottom: 4, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 'var(--fs-label)' } }, 'Methodology & Disclaimer'),
'Conflict intensity thresholds follow standard annual battle-death classifications. Humanitarian data sourced from UNHCR & UN OCHA ReliefWeb. Informational only.'
)
)
)
);
}