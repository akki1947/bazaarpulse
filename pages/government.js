import React, { useState, useMemo } from 'react';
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

const POLICY_PILLARS = [
  { id: 'all',        badge: 'COMPLETE STATUTORY STREAM',      label: 'All Policy',        accent: 'var(--blue)' },
  { id: 'budget',     badge: 'UNION BUDGET \u00b7 PARLIAMENT', label: 'Budget & Bills',    accent: 'var(--cyan)' },
  { id: 'regulators', badge: 'RBI \u00b7 SEBI \u00b7 MCA',     label: 'RBI & Regulators',  accent: 'var(--green)' },
  { id: 'mintax',     badge: 'CABINET \u00b7 GST \u00b7 PLI',  label: 'Ministries & Tax',  accent: 'var(--blue)' },
];

const BUDGET_SUB_CHIPS = [
  { id: 'ALL',        label: 'All Budget & Bills',     rx: null },
  { id: 'union',      label: 'Union Budget & Fiscal',  rx: /\b(union budget|budget session|finance bill|fiscal deficit|capex|expenditure|disinvestment|economic survey)\b/i },
  { id: 'parliament', label: 'Lok & Rajya Sabha Bills',rx: /\b(bill|parliament|lok sabha|rajya sabha|ordinance|amendment|standing committee|legislative|\bprs\b|act\b)\b/i },
];

const REGULATOR_SUB_CHIPS = [
  { id: 'ALL',   label: 'All Regulators',          rx: null },
  { id: 'rbi',   label: 'RBI & Banking Norms',     rx: /\b(\brbi\b|reserve bank|repo rate|monetary policy|\bmpc\b|rbi governor|sanjay malhotra|\bcrr\b|\bslr\b|nbfc|banking regulation|fema)\b/i },
  { id: 'sebi',  label: 'SEBI Market Rules',       rx: /\b(\bsebi\b|tuhin kanta pandey|tk pandey|sebi chief|sebi chairman|f&o|mutual fund norm|insider trading|circular)\b/i },
  { id: 'mca',   label: 'MCA, IRDAI & PFRDA',      rx: /\b(\bmca\b|ministry of corporate affairs|irdai|pfrda|cci|competition commission|ibbi|insolvency)\b/i },
];

const MINTAX_SUB_CHIPS = [
  { id: 'ALL',      label: 'All Ministries & Tax',   rx: null },
  { id: 'gst',      label: 'GST Council & Indirect', rx: /\b(\bgst\b|gst council|gst collection|\bcbic\b|customs duty|excise|igst|cgst|sgst)\b/i },
  { id: 'direct',   label: 'Income Tax & CBDT',      rx: /\b(income tax|direct tax|\bcbdt\b|\btds\b|\btcs\b|capital gains|\bltcg\b|\bstcg\b|\bstt\b|taxpayer|\bitr\b|80c)\b/i },
  { id: 'cabinet',  label: 'Cabinet, PLI & Schemes', rx: /\b(cabinet approves|cabinet committee|\bpli\b|\bdpiit\b|ministry of|union minister|\bpib\b|meity|commerce ministry|railways ministry|defence ministry)\b/i },
];

const ALL_SUB_CHIPS = [
  { id: 'ALL',     label: 'All Updates',            rx: null },
  { id: 'cabinet', label: 'Cabinet & PLI Decisions',rx: /\b(cabinet approves|cabinet committee|\bpli\b|scheme|policy|reform|notification|gazette)\b/i },
  { id: 'tax',     label: 'Tax & GST Alerts',       rx: /\b(\bgst\b|income tax|direct tax|\bcbdt\b|\bcbic\b|customs duty|\btds\b|capital gains|\bstt\b)\b/i },
  { id: 'bills',   label: 'Bills & Circulars',      rx: /\b(bill|parliament|lok sabha|rajya sabha|ordinance|circular|guidelines|draft norms)\b/i },
];

const PORTALS = [
  { name: 'Union Budget', full: 'Official Budget Portal',         href: 'https://indiabudget.gov.in' },
  { name: 'PRS India',    full: 'Parliamentary Bills Tracker',    href: 'https://prsindia.org' },
  { name: 'Lok Sabha',    full: 'Lower House Bills & Debates',    href: 'https://sansad.in' },
  { name: 'Rajya Sabha',  full: 'Upper House Bills & Debates',    href: 'https://sansad.in' },
  { name: 'RBI',          full: 'Reserve Bank of India',          href: 'https://rbi.org.in' },
  { name: 'SEBI',         full: 'Securities & Exchange Board',    href: 'https://sebi.gov.in' },
  { name: 'FinMin',       full: 'Ministry of Finance',            href: 'https://finmin.nic.in' },
  { name: 'PIB',          full: 'Press Information Bureau',       href: 'https://pib.gov.in' },
  { name: 'MoSPI',        full: 'Statistics & GDP / CPI Data',    href: 'https://mospi.gov.in' },
  { name: 'GST Council',  full: 'GST Council & Collections',      href: 'https://gst.gov.in' },
  { name: 'Income Tax',   full: 'e-Filing & Direct Tax Portal',   href: 'https://incometax.gov.in' },
  { name: 'MCA',          full: 'Ministry of Corporate Affairs',  href: 'https://mca.gov.in' },
];

const NOISE_EXCLUDE_RX = /\b(stocks to buy|share price|target price|files draft documents|files sid|receives sebi nod|gets sebi approval|among \d+ companies to receive sebi|ipo allotment|gmp|cricket|ipl|bollywood|horoscope|box office)\b/i;

function classifyPolicyPillar(a) {
  const title = String(a.title || '');
  const txt = title + ' ' + String(a.desc || '');
  if (NOISE_EXCLUDE_RX.test(txt)) return null;

  const isBudget = a.sourceId === 'gnews-budget-bills' || /\b(union budget|budget session|finance bill|\bbill\b|parliament|lok sabha|rajya sabha|ordinance|amendment|standing committee|legislative|\bprs\b)\b/i.test(txt);
  const isRegulator = /\b(\brbi\b|reserve bank|repo rate|monetary policy|\bmpc\b|rbi governor|sanjay malhotra|\bcrr\b|\bslr\b|nbfc|banking regulation|\bsebi\b|tuhin kanta pandey|tk pandey|sebi chief|sebi chairman|\bmca\b|irdai|pfrda|cci|ibbi)\b/i.test(txt);
  const isMinTax = a.sourceId === 'gnews-tax-gst' || /\b(\bgst\b|income tax|direct tax|indirect tax|tax collection|\bcbdt\b|\bcbic\b|customs duty|excise|\btds\b|\btcs\b|capital gains|\bltcg\b|\bstcg\b|\bstt\b|taxpayer|\bitr\b|ministry of|union minister|cabinet approves|cabinet committee|\bpli\b|\bdpiit\b|\bfinmin\b|\bpib\b|commerce ministry|defence ministry|railways ministry|it ministry|meity)\b/i.test(txt);

  if (isBudget) return 'budget';
  if (isRegulator) return 'regulators';
  if (isMinTax || a.sourceId?.startsWith('gnews-govt') || a.category === 'government') return 'mintax';
  return null;
}

export default function GovernmentPage() {
  const [pillar, setPillar] = useState('all');
  const [subChip, setSubChip] = useState('ALL');

  const { data: govtData, isLoading: govtLoading } = useSWR('/api/feed?stream=govt&v=39', fetcher, { revalidateOnFocus: false, refreshInterval: 300000 });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed?v=39', fetcher, { revalidateOnFocus: false, refreshInterval: 300000 });

  const articles = useMemo(() => {
    const combined = [
      ...(Array.isArray(govtData?.articles) ? govtData.articles : new Array()),
      ...(Array.isArray(mainData?.articles) ? mainData.articles : new Array()),
    ].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));

    const out = new Array();
    const seen = new Set();
    for (const a of combined) {
      const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(a);
    }
    return out;
  }, [govtData, mainData]);

  const streams = useMemo(() => {
    const map = { all: new Array(), budget: new Array(), regulators: new Array(), mintax: new Array() };
    for (const a of articles) {
      const p = classifyPolicyPillar(a);
      if (!p) continue;
      map[p].push(a);
      map.all.push(a);
    }
    return map;
  }, [articles]);

  const activeChips = pillar === 'budget'
    ? BUDGET_SUB_CHIPS
    : pillar === 'regulators'
      ? REGULATOR_SUB_CHIPS
      : pillar === 'mintax'
        ? MINTAX_SUB_CHIPS
        : ALL_SUB_CHIPS;

  const chipCounts = useMemo(() => {
    const base = streams[pillar] || new Array();
    const map = { ALL: base.length };
    for (const c of activeChips.slice(1)) {
      map[c.id] = base.filter(a => c.rx && c.rx.test((a.title || '') + ' ' + (a.desc || ''))).length;
    }
    return map;
  }, [streams, pillar, activeChips]);

  const activeList = useMemo(() => {
    const base = streams[pillar] || new Array();
    if (subChip === 'ALL') return base;
    const def = activeChips.find(c => c.id === subChip);
    if (!def || !def.rx) return base;
    return base.filter(a => def.rx.test((a.title || '') + ' ' + (a.desc || '')));
  }, [streams, pillar, subChip, activeChips]);

  const trending = useMemo(() => extractTrending(activeList, 4), [activeList]);
  const feedWithoutTrending = useMemo(() => activeList.filter(a => !isTrendingArticle(a, trending.keys)), [activeList, trending]);
  const isLoading = govtLoading && mainLoading;
  const activePillarObj = POLICY_PILLARS.find(p => p.id === pillar) || POLICY_PILLARS.at(0);

  const E = React.createElement;
  const trendLabel = pillar === 'all'
    ? 'Trending in Govt, Budget & Policy'
    : ('Trending in ' + activePillarObj.label);

  const scaleIcon = E('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--blue)', strokeWidth: 2.2 },
    E('path', { d: 'M3 21h18M3 10h18M5 6l7-3 7 3M4 10v11M20 10v11M8 14v3M12 14v3M16 14v3' })
  );

  return E(Layout, {
    title: 'Govt & Policy' + MID_DOT + activePillarObj.label,
    desc: 'Mutually exclusive Union Budget, Parliamentary Bills, RBI, SEBI, Ministries, and Tax & GST regulatory intelligence stream',
  },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(4, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
          POLICY_PILLARS.map(p => {
            const isAct = pillar === p.id;
            const cnt = streams[p.id]?.length || 0;
            return E('button', {
              key: p.id,
              type: 'button',
              onClick: () => {
                setSubChip('ALL');
                setPillar(prev => (prev === p.id && p.id !== 'all' ? 'all' : p.id));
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
(pillar !== 'all' || subChip !== 'ALL')
? E('button', {
type: 'button',
onClick: () => { setPillar('all'); setSubChip('ALL'); },
className: 'tb-btn',
style: { marginLeft: 8, ...AMBER_BTN },
}, '\u00d7 Reset Filters')
: null,
E('span', { className: 'slbl-count' }, activeList.length + ' stories')
),
E('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 } },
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
!isLoading && trending.items.length > 0 ? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--blue)' }) : null,
isLoading
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 80, marginBottom: 10 } }))
: (feedWithoutTrending.length > 0 ? feedWithoutTrending : activeList).length > 0
? (feedWithoutTrending.length > 0 ? feedWithoutTrending : activeList).map(a => E(ArticleCard, { key: a.id || a.link, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching regulatory or legislative updates in the current feed window.')
),
E('div', { className: 'shell-aside', style: { minWidth: 0 } },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head', style: { display: 'flex', alignItems: 'center', gap: 6 } }, scaleIcon, 'Official Statutory & Budget Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
PORTALS.map((b, i) =>
E('a', {
key: i,
href: b.href,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
className: 'aside-row',
style: { padding: '8px 12px', margin: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--bright)' } }, b.name),
E('div', { style: { fontSize: '0.64rem', color: 'var(--muted)' } }, b.full)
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