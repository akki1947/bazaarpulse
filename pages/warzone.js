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

const WAR_TIERS = [
  {
    id: 'ALL',
    label: 'All Conflict Tiers',
    short: 'All',
    criteria: 'Complete global & regional conflict monitor across all intensity tiers.',
    color: 'var(--blue)',
  },
  {
    id: 'major',
    label: 'Major Wars',
    short: 'Major Wars',
    criteria: 'Conflicts causing 10,000 or more combat-related deaths in the current or previous year.',
    color: 'var(--red)',
  },
  {
    id: 'extreme',
    label: 'Extreme / High Conflict',
    short: 'Extreme / High',
    criteria: 'Areas ranked by severe deadliness, high civilian danger, and large numbers of active armed groups.',
    color: 'var(--orange)',
  },
  {
    id: 'turbulent',
    label: 'Turbulent / Minor Conflicts',
    short: 'Turbulent / Minor',
    criteria: 'Regions experiencing lower-intensity skirmishes, localized insurgencies, or fewer than 1,000 annual battle deaths.',
    color: 'var(--yellow)',
  },
];

const RISK_ZONES = [
  {
    id: 'ALL',
    label: 'All Risk Zones',
    desc: 'All operational risk classifications',
    color: 'var(--blue)',
  },
  {
    id: 'active-war',
    label: 'Active War Zone',
    desc: 'Sustained state/coalition military operations & cross-border strikes',
    color: 'var(--red)',
  },
  {
    id: 'civil-conflict',
    label: 'Civil Conflict',
    desc: 'Armed intra-state war between national forces and organized insurgencies',
    color: 'var(--orange)',
  },
  {
    id: 'civil-unrest',
    label: 'Civil Unrest',
    desc: 'Mass protests, strikes, political standoffs & localized security clampdowns',
    color: 'var(--yellow)',
  },
  {
    id: 'potential-instability',
    label: 'Potential Instability',
    desc: 'Border flashpoints, military standoffs & high-escalation chokepoints',
    color: 'var(--cyan)',
  },
];

const THEATERS = [
  {
    id: 'iran-israel-usa',
    region: 'Iran' + EN_DASH + 'Israel' + EN_DASH + 'USA Theater',
    tier: 'major',
    riskZone: 'active-war',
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
    id: 'russia-ukraine',
    region: 'Russia' + EN_DASH + 'Ukraine War',
    tier: 'major',
    riskZone: 'active-war',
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
    id: 'sudan-war',
    region: 'Sudan Civil War',
    tier: 'major',
    riskZone: 'civil-conflict',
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
    id: 'palestine-gaza',
    region: 'Israel' + EN_DASH + 'Palestine (Gaza & West Bank)',
    tier: 'extreme',
    riskZone: 'active-war',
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
    id: 'myanmar-civil',
    region: 'Myanmar Civil War',
    tier: 'extreme',
    riskZone: 'civil-conflict',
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
    id: 'sahel-drc',
    region: 'Sahel & Eastern DR Congo',
    tier: 'extreme',
    riskZone: 'civil-conflict',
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
    id: 'border-in-pk',
    region: 'India' + EN_DASH + 'Pakistan Border (LoC / IB)',
    tier: 'turbulent',
    riskZone: 'potential-instability',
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
tier: 'turbulent',
riskZone: 'potential-instability',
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
id: 'af-pk-durand',
region: 'Afghanistan' + EN_DASH + 'Pakistan (Durand Line) & TTP',
tier: 'turbulent',
riskZone: 'civil-unrest',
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
tier: 'turbulent',
riskZone: 'potential-instability',
impact: 'MEDIUM',
theaterType: 'Border Skirmishes & Maritime Standoff',
parties: ['IDF / Hezbollah (Blue Line)', 'PLA / Taiwan (Strait)'],
summary: 'Localized cross-border artillery/air skirmishes along the 120 km Blue Line and recurring naval/air military drills in the Taiwan Strait.',
indiaImpact: [
{ icon: '\ud83d\udcbb', label: 'Semiconductors', val: 'Tail Risk', note: 'Any Taiwan Strait blockade threatens global chip supply; drives India semiconductor fab push.' },
],
tags: ['Blue Line', 'Taiwan Strait', 'Semiconductors', 'Maritime'],
  },
  { id: 'strait-of-hormuz', region: 'Strait of Hormuz Chokepoint', tier: 'turbulent', riskZone: 'potential-instability', impact: 'CRITICAL', theaterType: 'Strategic Energy Chokepoint', parties: ['Iran (IRGC Navy)', 'US 5th Fleet', 'Commercial Tankers'], summary: 'Naval interdiction alerts and tanker transit risks across the 33 km lane carrying ~20M bpd of crude and Qatari LNG.', indiaImpact: [{ icon: '\ud83d\udee2\ufe0f', label: 'Crude & LNG Lifeline', val: 'Critical', note: 'Over 60% of India crude and ~50% of LNG imports transit Hormuz.' }], tags: ['Strait of Hormuz', 'Persian Gulf', 'Crude Oil', 'LNG'] },
  { id: 'bab-al-mandeb', region: 'Bab al-Mandeb & Red Sea Corridor', tier: 'turbulent', riskZone: 'potential-instability', impact: 'HIGH', theaterType: '26 km Maritime Chokepoint', parties: ['Houthi Forces', 'Coalition Navies', 'Indian Navy Escorts'], summary: 'Anti-ship missile and drone threats at the Red Sea entrance forcing container and tanker fleets around Africa.', indiaImpact: [{ icon: '\ud83d\udea2', label: 'India-Europe Trade', val: '+14 Days', note: 'Rerouting via Cape of Good Hope raises container freight and transit times.' }], tags: ['Bab al-Mandeb', 'Red Sea', 'Houthi', 'Gulf of Aden']
},
];
const IMPACT_MATRIX = [
{ sector: 'Crude Oil & OMCs',   exposure: 'CRITICAL',  note: 'Brent volatility impacts HPCL, BPCL, IOC marketing margins and LPG subsidy outlay.' },
{ sector: 'INR / Forex',        exposure: 'CRITICAL',  note: 'Safe-haven USD demand and oil import bills test RBI forex reserve intervention.' },
{ sector: 'Defence & BRO Infra',exposure: 'POSITIVE',  note: 'HAL, BEL, BDL, Paras Defence, Mazagon Dock benefit from indigenisation & border capex.' },
{ sector: 'Gold & Silver',      exposure: 'POSITIVE',  note: 'Geopolitical risk premium supports domestic MCX Gold and sovereign/ETF flows.' },
{ sector: 'Airlines & Cargo',   exposure: 'HIGH RISK', note: 'Airspace rerouting and ATF fuel spikes pressure IndiGo and international cargo yields.' },
{ sector: 'Shipping & Ports',   exposure: 'HIGH RISK', note: 'Red Sea and Hormuz war-risk insurance premiums raise container freight rates.' },
{ sector: 'Fertilisers & Agri', exposure: 'HIGH RISK', note: 'Urea, DAP, and potash import costs remain sensitive to Black Sea and Gulf disruptions.' },
{ sector: 'IT & Pharma Exports',exposure: 'NEUTRAL',   note: 'USD export revenues act as a partial currency hedge during INR depreciation.' },
];
const WAR_FEED_TABS = [
{ id: 'ALL',    label: 'All Geopolitical' },
{ id: 'india',  label: 'India' },
{ id: 'border', label: 'Border Conflicts' },
  { id: 'hormuz', label: 'Strait of Hormuz' },
  { id: 'mandeb', label: 'Bab al-Mandeb' },
{ id: 'global', label: 'Global Wars & Sanctions' },
];export default function WarzonePage() {
const [expanded, setExpanded] = useState({});
const [tierFilter, setTierFilter] = useState('ALL');
const [riskFilter, setRiskFilter] = useState('ALL');
const [feedTab, setFeedTab] = useState('ALL');
const toggle = id => setExpanded(e => ({ ...e, [id]: !e[id] }));
const { data } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const { data: borderData } = useSWR('/api/feed?stream=border', fetcher, { revalidateOnFocus: false });
const { data: mkt } = useSWR('/api/market', fetcher, { revalidateOnFocus: false });
const qMap = Object.fromEntries((mkt?.quotes || []).map(q => [q.name, q]));
const { data: humData, isLoading: humLoading } = useSWR('/api/humanitarian', fetcher, { revalidateOnFocus: false });
// Dynamic counts computed strictly from tracked datasets (zero hardcoded figures)
const tierCounts = useMemo(() => {
const c = { ALL: THEATERS.length, major: 0, extreme: 0, turbulent: 0 };
for (const t of THEATERS) c[t.tier] = (c[t.tier] || 0) + 1;
return c;
}, []);
const riskCounts = useMemo(() => {
const c = { ALL: THEATERS.length, 'active-war': 0, 'civil-conflict': 0, 'civil-unrest': 0, 'potential-instability': 0 };
for (const t of THEATERS) c[t.riskZone] = (c[t.riskZone] || 0) + 1;
return c;
}, []);
const visibleTheaters = useMemo(() => {
return THEATERS.filter(t =>
(tierFilter === 'ALL' || t.tier === tierFilter) &&
(riskFilter === 'ALL' || t.riskZone === riskFilter)
);
}, [tierFilter, riskFilter]);
// Strict War & Border gatekeeper + mutually exclusive routing across India, Border Conflicts, and Global Wars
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

      if (isHormuz) { buckets.hormuz.push(a); } else if (isMandeb) { buckets.mandeb.push(a); } else if (isIndia) {
        buckets.india.push(a);
      } else if (isBorder) {
        buckets.border.push(a);
      } else {
        buckets.global.push(a);
      }
      buckets.ALL.push(a);
    }

    return buckets;
  }, [borderData, data]);
const activeWarNews = (groupedWarFeed[feedTab] || []).slice(0, 24);
const brentQuote = qMap['Crude Brent'] || qMap['Brent Crude'];
const goldQuote = qMap['Gold'] || qMap['Gold (oz)'];
const tierMeta = id => WAR_TIERS.find(x => x.id === id) || WAR_TIERS.at(0);
const riskMeta = id => RISK_ZONES.find(x => x.id === id) || RISK_ZONES.at(0);
const impactCols = { 'CRITICAL': 'var(--red)', 'HIGH RISK': 'var(--red)', 'POSITIVE': 'var(--green)', 'NEUTRAL': 'var(--yellow)', 'AT RISK': 'var(--yellow)', 'WATCH': 'var(--dim)' };
const E = React.createElement;
return E(Layout, { title: 'War Zone & Risk Monitor', desc: 'Major Wars, Extreme/High Conflicts, Turbulent/Minor Conflicts, Risk Zones, and live geopolitical feeds' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
// 1. Dynamic War Zone Intensity Classification Cards (Major Wars | Extreme/High | Turbulent/Minor)
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--red)' } }),
'War Zone Classification (Click to Filter)',
E('span', { className: 'slbl-count' }, THEATERS.length + ' theaters')
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 20 } },
WAR_TIERS.slice(1).map(wt => {
const active = tierFilter === wt.id;
const cnt = tierCounts[wt.id] || 0;
return E('button', {
key: wt.id,
onClick: () => setTierFilter(prev => prev === wt.id ? 'ALL' : wt.id),
style: {
textAlign: 'left',
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? wt.color : 'var(--border)'),
borderTop: '3px solid ' + wt.color,
borderRadius: 8,
padding: '13px 15px',
transition: 'all 0.15s',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 8, marginBottom: 6 } },
E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, wt.label),
E('span', { style: { fontSize: '1.35rem', fontWeight: 800, color: wt.color, fontFamily: 'var(--font-mono)', lineHeight: 1 } }, cnt)
),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.5, fontFamily: 'var(--font-sans)', fontWeight: 400 } }, wt.criteria)
);
})
),
// 2. Risk Zone Matrix (Active War Zone | Civil Conflict | Civil Unrest | Potential Instability)
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--orange)' } }),
'Risk Zone Matrix',
(tierFilter !== 'ALL' || riskFilter !== 'ALL')
? E('button', { onClick: () => { setTierFilter('ALL'); setRiskFilter('ALL'); }, className: 'tb-btn', style: { marginLeft: 8 } }, '\u00d7 Reset Filters')
: null,
E('span', { className: 'slbl-count' }, visibleTheaters.length + ' shown')
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(175px, 1fr))', gap: 8, marginBottom: 22 } },
RISK_ZONES.slice(1).map(rz => {
const active = riskFilter === rz.id;
const cnt = riskCounts[rz.id] || 0;
return E('button', {
key: rz.id,
onClick: () => setRiskFilter(prev => prev === rz.id ? 'ALL' : rz.id),
style: {
textAlign: 'left',
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? rz.color : 'var(--border)'),
borderLeft: '3px solid ' + rz.color,
borderRadius: 6,
padding: '10px 12px',
transition: 'all 0.15s',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: active ? rz.color : 'var(--bright)', textTransform: 'uppercase', letterSpacing: '0.04em' } }, rz.label),
E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 800, color: rz.color, fontFamily: 'var(--font-mono)' } }, cnt)
),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', lineHeight: 1.45, fontFamily: 'var(--font-sans)', fontWeight: 400 } }, rz.desc)
);
})
),
// 3. Filtered Theater & Border Flashpoint Cards
visibleTheaters.length > 0
? visibleTheaters.map(c => {
const isOpen = expanded[c.id];
const tm = tierMeta(c.tier);
const rm = riskMeta(c.riskZone);
const impactCol = c.impact === 'CRITICAL' ? 'var(--red)' : c.impact === 'HIGH' ? 'var(--orange)' : c.impact === 'MEDIUM' ? 'var(--yellow)' : 'var(--dim)';
return E('div', { key: c.id, style: { marginBottom: 10, background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '4px solid ' + tm.color, borderRadius: 8, overflow: 'hidden' } },
E('div', { style: { padding: '14px 16px', cursor: 'pointer', display: 'flex', alignItems: 'flex-start', gap: 12 }, onClick: () => toggle(c.id) },
E('div', { style: { flex: 1 } },
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 6 } },
E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, c.region),
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, textTransform: 'uppercase', color: tm.color, background: 'var(--raised)', padding: '2px 7px', borderRadius: 4, border: '1px solid ' + tm.color } }, tm.short),
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, textTransform: 'uppercase', color: rm.color, background: 'var(--raised)', padding: '2px 7px', borderRadius: 4, border: '1px solid ' + rm.color } }, rm.label),
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, textTransform: 'uppercase', color: impactCol, marginLeft: 'auto' } }, 'India Impact: ' + c.impact)
),
E('div', { style: { fontSize: 'var(--fs-sm)', color: 'var(--body)', lineHeight: 1.55, marginBottom: 6 } }, c.summary),
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5 } },
E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, c.theaterType + MID_DOT),
c.parties.map(p => E('span', { key: p, style: { fontSize: 'var(--fs-label)', background: 'var(--raised)', color: 'var(--muted)', padding: '2px 6px', borderRadius: 4, border: '1px solid var(--border)' } }, p))
)
),
E('span', { style: { fontSize: 'var(--fs-sm)', color: 'var(--muted)', flexShrink: 0, marginTop: 2 } }, isOpen ? '\u25b2' : '\u25bc')
),
isOpen ? E('div', { style: { borderTop: '1px solid var(--border)', padding: '14px 16px', background: 'var(--raised)' } },
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: 'var(--blue)', letterSpacing: '0.1em', textTransform: 'uppercase', marginBottom: 10 } }, 'India Strategic & Market Impact'),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(210px,1fr))', gap: 8, marginBottom: 10 } },
c.indiaImpact.map((imp, i) => E('div', { key: i, style: { padding: '10px 12px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6 } },
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 } },
E('span', null, imp.icon),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)' } }, imp.label),
E('span', { style: { marginLeft: 'auto', fontSize: 'var(--fs-xs)', fontWeight: 700, color: impactCol } }, imp.val)
),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.5 } }, imp.note)
))
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5 } },
c.tags.map(tag => E('span', { key: tag, style: { fontSize: 'var(--fs-label)', background: 'var(--surface)', color: 'var(--blue)', padding: '2px 7px', borderRadius: 4, border: '1px solid var(--border)' } }, tag))
)
) : null
);
})
: E('div', { style: { padding: 24, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)', marginBottom: 20 } }, 'No tracked theaters match the combined War Tier & Risk Zone filter.'),
// 4. Live Humanitarian & Displacement Tracker (UNHCR & UN OCHA)
E('div', { className: 'slbl', style: { marginTop: 24 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--red)' } }),
'Live Humanitarian & Displacement Tracker',
E('span', { className: 'slbl-count' }, 'UNHCR' + MID_DOT + 'OCHA')
),
humLoading
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(280px,1fr))', gap: 10, marginBottom: 24 } },
Array.from({ length: 3 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 110 } }))
)
: E(React.Fragment, null,
humData?.unhcr?.globalTotal ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3,1fr)', gap: 8, marginBottom: 12 } },
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '10px 12px' } },
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, 'GLOBAL DISPLACED (' + humData.unhcr.year + ')'),
E('div', { style: { fontSize: 'var(--fs-lg)', fontWeight: 700, color: 'var(--red)', fontFamily: 'var(--font-mono)', marginTop: 2 } }, humData.unhcr.globalTotal)
),
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '10px 12px' } },
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, 'CROSS-BORDER REFUGEES'),
E('div', { style: { fontSize: 'var(--fs-lg)', fontWeight: 700, color: 'var(--orange)', fontFamily: 'var(--font-mono)', marginTop: 2 } }, humData.unhcr.globalRefugees)
),
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '10px 12px' } },
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, 'INTERNALLY DISPLACED'),
E('div', { style: { fontSize: 'var(--fs-lg)', fontWeight: 700, color: 'var(--yellow)', fontFamily: 'var(--font-mono)', marginTop: 2 } }, humData.unhcr.globalIdps)
)
) : null,
humData?.reports?.length > 0 ? E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '12px 14px', marginBottom: 24 } },
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: 'var(--red)', textTransform: 'uppercase', marginBottom: 10 } }, '\ud83d\udea8 Latest UN OCHA / ReliefWeb Field Dispatches'),
humData.reports.map(r => E('div', { key: r.id, style: { padding: '8px 0', borderBottom: '1px solid var(--border)', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 } },
E('div', null,
E('a', { href: r.url, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, r.title),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', marginTop: 3 } }, r.country + MID_DOT + r.source + MID_DOT + new Date(r.date).toLocaleDateString('en-IN'))
),
E('a', { href: r.url, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { fontSize: 'var(--fs-label)', color: 'var(--blue)', flexShrink: 0 } }, 'Report \u2197')
))
) : null
),
// 5. India Market Impact Matrix
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--orange)' } }),
'India Market Exposure Matrix'
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 8, marginBottom: 24 } },
IMPACT_MATRIX.map((item, i) => E('div', { key: i, style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '12px 14px', borderTop: '2px solid ' + (impactCols[item.exposure] || 'var(--dim)') } },
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 } },
E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, item.sector),
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, textTransform: 'uppercase', color: impactCols[item.exposure] || 'var(--dim)' } }, item.exposure)
),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.5 } }, item.note)
))
),
// 6. Strict Non-Overlapping Live Geopolitical & Border Conflict Feed
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
'Live Geopolitical & Border Conflict Feed',
E('span', { className: 'slbl-count' }, activeWarNews.length + ' stories')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 } },
WAR_FEED_TABS.map(t => E('button', {
key: t.id,
onClick: () => setFeedTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (feedTab === t.id ? 'on' : '')
}, t.label + ' (' + (groupedWarFeed[t.id]?.length || 0) + ')'))
),
activeWarNews.length > 0
? activeWarNews.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: [1, 2, 3].map(i => E('div', { key: i, style: { padding: '12px 0', borderBottom: '1px solid var(--border)' } },
E('div', { className: 'skel', style: { height: 10, width: '90%', marginBottom: 8 } }),
E('div', { className: 'skel', style: { height: 10, width: '60%' } })
))
),
// Right Sidebar
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83c\udf96\ufe0f War Intensity Tiers'),
E('div', { className: 'w-body', style: { padding: 0 } },
WAR_TIERS.slice(1).map(wt => E('div', {
key: wt.id,
className: 'aside-row ' + (tierFilter === wt.id ? 'active' : ''),
onClick: () => setTierFilter(prev => prev === wt.id ? 'ALL' : wt.id),
style: { padding: '9px 12px', margin: 0, cursor: 'pointer' }
},
E('span', null, wt.short),
E('span', { style: { color: wt.color, fontWeight: 700 } }, tierCounts[wt.id] || 0)
))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\udee1\ufe0f Risk Zone Breakdown'),
E('div', { className: 'w-body', style: { padding: 0 } },
RISK_ZONES.slice(1).map(rz => E('div', {
key: rz.id,
className: 'aside-row ' + (riskFilter === rz.id ? 'active' : ''),
onClick: () => setRiskFilter(prev => prev === rz.id ? 'ALL' : rz.id),
style: { padding: '9px 12px', margin: 0, cursor: 'pointer' }
},
E('span', null, rz.label),
E('span', { style: { color: rz.color, fontWeight: 700 } }, riskCounts[rz.id] || 0)
))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83d\udee2\ufe0f Live Market Watch'),
E('div', { className: 'w-body', style: { padding: 0 } },
[
{ label: 'Crude Brent', val: brentQuote ? ('USD ' + brentQuote.price) : 'Live', note: 'Live Brent benchmark', col: 'var(--red)' },
{ label: 'Gold (oz)',   val: goldQuote ? ('USD ' + goldQuote.price) : 'Live', note: 'Safe haven demand', col: 'var(--green)' },
{ label: 'INR / USD',   val: qMap['USD/INR'] ? (RUPEE + qMap['USD/INR'].price) : 'Live', note: 'Live FX spot rate', col: 'var(--red)' },
{ label: 'NIFTY 50',    val: qMap['NIFTY 50'] ? ((qMap['NIFTY 50'].changePct >= 0 ? '+' : '') + qMap['NIFTY 50'].changePct + '%') : 'Live', note: 'Live index change', col: (qMap['NIFTY 50']?.changePct || 0) >= 0 ? 'var(--green)' : 'var(--red)' },
].map((w, i) => E('div', { key: i, style: { padding: '8px 12px', borderBottom: '1px solid var(--border)' } },
E('div', { style: { display: 'flex', justifyContent: 'space-between' } },
E('span', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, w.label),
E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: w.col, fontFamily: 'var(--font-mono)' } }, w.val)
),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)', marginTop: 2 } }, w.note)
))
)
),
E('div', { style: { padding: 12, background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.8 } },
E('div', { style: { color: 'var(--bright)', fontWeight: 700, marginBottom: 4, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 'var(--fs-label)' } }, 'Methodology & Disclaimer'),
'Conflict intensity tiers follow standard battle-death thresholds (Major: 10,000+/yr; Extreme/High: high civilian & multi-actor danger; Turbulent/Minor: <1,000/yr & border skirmishes). Informational only.'
)
)
)
);
}