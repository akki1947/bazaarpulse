import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;

// Strip trailing " - Publisher Name" so "India Today" never falsely tags foreign elections as India
function coreHeadline(title) {
  return (title || '')
    .replace(/\s+-\s+[^-]+$/, '')
    .replace(/^(EXPLAINED|WATCH|LIVE|UPDATE|EXCLUSIVE)\s*[|:-]\s*/i, '')
    .trim();
}

const INDIA_SUBJECT_RX = /\b(lok sabha|rajya sabha|vidhan sabha|assembly election|assembly polls|bypoll|bypolls|by-poll|election commission of india|\beci\b|electoral roll|\bsir\b|bihar|maharashtra|bengal|delhi|tamil nadu|kerala|assam|gujarat|karnataka|uttar pradesh|j&k|jammu|kashmir|madras hc|panchayat|municipal polls)\b/i;

const ELEC_TABS = [
  { id: 'ALL',    label: 'All Results',            fn: () => true },
  { id: 'india',  label: 'India State & Bypolls',  fn: h => INDIA_SUBJECT_RX.test(h) && !/lok sabha|rajya sabha/i.test(h) },
  { id: 'lsrs',   label: 'Lok Sabha & Rajya Sabha',fn: h => /lok sabha|rajya sabha|parliamentary poll|mp seat|constituency/i.test(h) },
  { id: 'global', label: 'Global Elections',       fn: h => !INDIA_SUBJECT_RX.test(h) && /\b(election|elections|poll defeat|poll victory|wins election|vote count|hung parliament|coalition|referendum|senate|midterm|president|prime minister)\b/i.test(h) },
  { id: 'eci',    label: 'ECI & Voter Updates',    fn: h => /\b(eci|election commission|voter|electoral roll|evm|vvpat|model code|turnout|sir appeals|ssr timeline)\b/i.test(h) },
];

// India priority + Top 10 world economies (strictly matched against core headline without publisher suffix)
const REGIONS = [
  { id: 'india',   code: 'IND', region: 'India',          type: 'Assembly / Bypolls / ECI',  priority: 1,  rx: INDIA_SUBJECT_RX },
  { id: 'usa',     code: 'USA', region: 'United States',  type: 'Federal / Midterm',         priority: 2,  rx: /\b(u\.?s\.?\s+election|united states\s+election|midterm|u\.?s\.?\s+senate|congressional\s+election)\b/i },
  { id: 'china',   code: 'CHN', region: 'China',          type: 'National People’s Congress',priority: 3,  rx: /\b(china\s+election|chinese\s+election|national people's congress)\b/i },
  { id: 'germany', code: 'DEU', region: 'Germany',        type: 'Bundestag',                 priority: 4,  rx: /\b(germany\s+election|german\s+election|bundestag)\b/i },
  { id: 'japan',   code: 'JPN', region: 'Japan',          type: 'Diet / General',            priority: 5,  rx: /\b(japan\s+election|japanese\s+election|diet\s+election)\b/i },
  { id: 'uk',      code: 'GBR', region: 'United Kingdom', type: 'Parliamentary',             priority: 6,  rx: /\b(u\.?k\.?\s+election|british\s+election|westminster\s+election|by-election)\b/i },
  { id: 'france',  code: 'FRA', region: 'France',         type: 'National Assembly',         priority: 7,  rx: /\b(france\s+election|french\s+election|national assembly\s+election)\b/i },
  { id: 'italy',   code: 'ITA', region: 'Italy',          type: 'Parliamentary',             priority: 8,  rx: /\b(italy\s+election|italian\s+election|italian\s+referendum)\b/i },
  { id: 'brazil',  code: 'BRA', region: 'Brazil',         type: 'Presidential / Congress',   priority: 9,  rx: /\b(brazil\s+election|brazilian\s+election)\b/i },
  { id: 'canada',  code: 'CAN', region: 'Canada',         type: 'Federal Election',          priority: 10, rx: /\b(canada\s+election|canadian\s+election)\b/i },
];

const ECI_PORTALS = [
  { name: 'ECI Election Results',    full: 'Official Live Seat Tally',       href: PROTO + ['results','eci','gov','in'].join('.') },
  { name: 'Election Commission',     full: 'Press Notes & Schedules',        href: PROTO + ['eci','gov','in'].join('.') },
  { name: 'Voters Service Portal',   full: 'EPIC / Electoral Roll Search',   href: PROTO + ['voters','eci','gov','in'].join('.') },
  { name: 'ECI Affidavit Portal',    full: 'Candidate Criminal & Asset Data',href: PROTO + ['affidavit','eci','gov','in'].join('.') },
  { name: 'PRS Election Watch',      full: 'Legislative & Election Analysis',href: PROTO + ['prsindia','org'].join('.') },
];

function buildElectionCards(articles) {
  const cards = [];
  for (const reg of REGIONS) {
    const hit = articles.find(a => reg.rx.test(coreHeadline(a.title)));
    if (!hit) continue;
    const h = coreHeadline(hit.title);
    const isLive = /\b(counting|leads|leading|trends|live|underway|voting|bypolls)\b/i.test(h);
    const isDone = /\b(wins|won|victory|defeat|lost|elected|results|verdict|mandate|hung parliament)\b/i.test(h);
    const status = isLive ? 'LIVE / COUNTING' : isDone ? 'RESULTS OUT' : 'ECI / SCHEDULE';

    // Clean concise summary label without mid-word apostrophe cuts
    const cleanSnippet = h.length > 54 ? h.slice(0, 52).replace(/\s+\S*$/, '') + '…' : h;
    const dateStr = hit.pub ? new Date(hit.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : 'Latest';

    cards.push({
      id: reg.id,
      code: reg.code,
      region: reg.region,
      type: reg.type,
      priority: reg.priority,
      status,
      keyMetric: cleanSnippet,
      dateStr,
      source: hit.source,
      link: hit.link,
    });
  }
  return cards.sort((a, b) => a.priority - b.priority);
}

export default function ElectionsPage() {
  const [tab, setTab] = useState('ALL');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const elecBase = useMemo(() => {
    return articles.filter(a => {
      if (a.sourceId === 'gnews-budget-bills' || a.source === 'Union Budget & Parliament Bills') return false;
      const h = coreHeadline(a.title);
      if (['gnews-elections-india', 'gnews-elections-global'].includes(a.sourceId)) return true;
      return /\b(election|elections|election result|vote count|counting of votes|bypoll|bypolls|by-poll|eci|election commission|wins election|poll defeat|poll victory|voter turnout|hung parliament)\b/i.test(h);
    });
  }, [articles]);

  const scoreboardCards = useMemo(() => buildElectionCards(elecBase), [elecBase]);

  const counts = useMemo(() => {
    const c = { ALL: elecBase.length };
    for (const t of ELEC_TABS.slice(1)) {
      c[t.id] = elecBase.filter(a => t.fn(coreHeadline(a.title))).length;
    }
    return c;
  }, [elecBase]);

  const filtered = useMemo(() => {
    if (tab === 'ALL') return elecBase;
    const def = ELEC_TABS.find(t => t.id === tab);
    return def ? elecBase.filter(a => def.fn(coreHeadline(a.title))) : elecBase;
  }, [elecBase, tab]);

  const statusCol = st => st === 'LIVE / COUNTING' ? 'var(--green)' : st === 'RESULTS OUT' ? 'var(--blue)' : 'var(--yellow)';
  const E = React.createElement;

  return E(Layout, { title: 'Election Results', desc: 'India & Top 10 Economies election scoreboard cards, source-attributed results, and official ECI portals' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' },
          E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
          'Ongoing & Recent Elections',
          E('span', { className: 'slbl-count' }, scoreboardCards.length + ' active')
        ),
        isLoading
          ? E('div', { className: 'skel', style: { height: 110, marginBottom: 20 } })
          : scoreboardCards.length > 0
            ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(250px,1fr))', gap: 10, marginBottom: 24 } },
                scoreboardCards.map(c => E('a', {
                  key: c.id,
                  href: c.link,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  style: {
                    display: 'block',
                    background: 'var(--surface)',
                    border: '1px solid var(--border)',
                    borderTop: '3px solid ' + statusCol(c.status),
                    padding: '11px 13px',
                  }
                },
                  E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, gap: 6 } },
                    E('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6, fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } },
                      E('span', { style: { fontSize: 'var(--fs-label)', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--blue)', background: 'rgba(88,166,255,0.12)', border: '1px solid rgba(88,166,255,0.35)', padding: '1px 5px', borderRadius: 2 } }, c.code),
                      c.region
                    ),
                    E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: statusCol(c.status), border: '1px solid ' + statusCol(c.status), padding: '1px 5px', borderRadius: 2, whiteSpace: 'nowrap' } }, c.status)
                  ),
                  E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', marginBottom: 6 } }, c.type),
                  E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 600, color: 'var(--bright)', lineHeight: 1.4, marginBottom: 8 } }, c.keyMetric),
                  E('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-label)', color: 'var(--muted)', paddingTop: 6, borderTop: '1px solid var(--border)' } },
                    E('span', null, '📅 ' + c.dateStr),
                    E('span', { style: { color: 'var(--blue)' } }, c.source + ' ↗')
                  )
                ))
              )
: E('div', { style: { padding: 16, background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--muted)', fontSize: 'var(--fs-xs)', marginBottom: 20 } }, 'No active election scoreboard entries in current feed window — verify directly on results.eci.gov.in.'),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'Election Coverage & Counting Feed', E('span', { className: 'slbl-count' }, filtered.length + ' reports')),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
ELEC_TABS.map(t => E('button', { key: t.id, onClick: () => setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id), className: 'fchip ' + (tab === t.id ? 'on' : '') }, t.label + ' (' + (counts[t.id] || 0) + ')'))
),
isLoading
? Array.from({ length: 4 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: filtered.length > 0
? filtered.map(a => E(ArticleCard, { key: a.id, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching election reports in this category.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '📊 Election Streams'),
E('div', { className: 'w-body', style: { padding: 0 } },
ELEC_TABS.slice(1).map(t => E('div', { key: t.id, className: 'aside-row ' + (tab === t.id ? 'active' : ''), onClick: () => setTab(prev => prev === t.id ? 'ALL' : t.id), style: { padding: '8px 12px', margin: 0 } }, E('span', null, t.label), E('span', null, counts[t.id] || 0)))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '🏛️ Official ECI & Electoral Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
ECI_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noopener noreferrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name + ' · ' + p.full), E('span', { style: { color: 'var(--blue)' } }, '↗')))
)
)
)
)
);
}
