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

const ELEC_TABS = [
  { id: 'ALL',    label: 'All Results',             rx: null },
  { id: 'india',  label: 'India State & Bypolls',   rx: /\bindia\b|assembly|vidhan sabha|bypoll|by-poll|state election|municipal|panchayat|maharashtra|bihar|delhi|bengal|tamil nadu|kerala|assam|\bup\b|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|j&k|jammu/i },
  { id: 'lsrs',   label: 'Lok Sabha & Rajya Sabha', rx: /lok sabha|rajya sabha|general election|indian parliament|nda|india bloc|\bmp\b seat|constituency/i },
  { id: 'global', label: 'Global Elections',        rx: /\b(u\.?s\.?|united states|uk|britain|spain|france|germany|japan|brazil|canada|europe|eu|australia|south korea|taiwan|russia|iran|israel)\b.*(election|vote|poll|president|prime minister|parliament|senate|congress|referendum)|(president|senate|congress|bundestag|westminster|referendum)\b/i },
  { id: 'eci',    label: 'ECI & Voter Updates',     rx: /\beci\b|election commission|voter|electoral roll|evm|vvpat|model code|polling|turnout|schedule/i },
];

const REGIONS = [
  { id: 'india-ls', flag: '🇮🇳', region: 'India · Parliament',     type: 'Lok Sabha / Rajya Sabha', priority: 1, rx: /lok sabha|rajya sabha|indian parliament|general election/i },
  { id: 'india-st', flag: '🇮🇳', region: 'India · State / Bypoll', type: 'Assembly & Bypolls',      priority: 2, rx: /\bindia\b|assembly|vidhan sabha|bypoll|by-poll|maharashtra|bihar|delhi|bengal|tamil nadu|kerala|assam|\bup\b|uttar pradesh|gujarat|karnataka|odisha|haryana|jharkhand|\beci\b|election commission/i },
  { id: 'usa',      flag: '🇺🇸', region: 'United States',          type: 'Federal / Midterm',       priority: 3, rx: /\bu\.?s\.?\b|\bunited states\b|midterm|senate|congress|white house/i },
  { id: 'uk',       flag: '🇬🇧', region: 'United Kingdom',         type: 'Parliamentary',           priority: 4, rx: /\bu\.?k\.?\b|britain|british|westminster|starmer/i },
  { id: 'spain',    flag: '🇪🇸', region: 'Spain',                  type: 'General Election',        priority: 5, rx: /\bspain\b|spanish|sanchez|feijoo|elecciones/i },
  { id: 'france',   flag: '🇫🇷', region: 'France',                 type: 'National Assembly',       priority: 6, rx: /\bfrance\b|french|macron/i },
  { id: 'germany',  flag: '🇩🇪', region: 'Germany',                type: 'Bundestag',               priority: 7, rx: /\bgermany\b|german|bundestag|merz|scholz/i },
  { id: 'japan',    flag: '🇯🇵', region: 'Japan',                  type: 'Diet / General',          priority: 8, rx: /\bjapan\b|japanese|ishiba|takaichi/i },
  { id: 'brazil',   flag: '🇧🇷', region: 'Brazil',                 type: 'Presidential / Congress', priority: 9, rx: /\bbrazil\b|brazilian|lula/i },
  { id: 'canada',   flag: '🇨🇦', region: 'Canada',                 type: 'Federal Election',        priority: 10, rx: /\bcanada\b|canadian|carney|trudeau|poilievre/i },
];

const ECI_PORTALS = [
  { name: 'ECI Election Results',  full: 'Official Live Seat Tally',        href: PROTO + ['results', 'eci', 'gov', 'in'].join('.') },
  { name: 'Election Commission',   full: 'Press Notes & Schedules',         href: PROTO + ['eci', 'gov', 'in'].join('.') },
  { name: 'Voters Service Portal', full: 'EPIC / Electoral Roll Search',    href: PROTO + ['voters', 'eci', 'gov', 'in'].join('.') },
  { name: 'ECI Affidavit Portal',  full: 'Candidate Criminal & Asset Data', href: PROTO + ['affidavit', 'eci', 'gov', 'in'].join('.') },
  { name: 'PRS Election Watch',    full: 'Legislative & Election Analysis', href: PROTO + ['prsindia', 'org'].join('.') },
];

function buildElectionCards(articles) {
  const cards = [];
  for (const reg of REGIONS) {
    const hit = articles.find(a => reg.rx.test((a.title || '') + ' ' + (a.desc || '')));
    if (!hit) continue;

    const title = hit.title || '';
    const isLive = /counting|leads|leading|trends|live|underway|voting/i.test(title);
    const isDone = /wins|won|victory|defeat|lost|elected|results|verdict|mandate|retains|clinches/i.test(title);
    const status = isLive ? 'LIVE / COUNTING' : isDone ? 'RESULTS OUT' : 'ACTIVE WATCH';

    const winMatch = title.match(/\b((?:[A-Z][A-Za-z0-9&.-]*\s+){1,4})(?:wins|won|leads|leading|defeats|sweeps|secures|bags|retains|clinches)\b/);
    const lossMatch = title.match(/\b((?:[A-Z][A-Za-z0-9&.-]*\s+){1,3})'s\s+(?:election\s+|poll\s+)?defeat/i);

    const keyMetric = winMatch
      ? winMatch[0].trim()
      : lossMatch
        ? lossMatch[1].trim() + ' Defeat'
        : title.split(/[-|–:]/)[0].slice(0, 46).trim();

    const dateStr = hit.pub
      ? new Date(hit.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' })
      : 'Latest';

    cards.push({
      id: reg.id,
      flag: reg.flag,
      region: reg.region,
      type: reg.type,
      priority: reg.priority,
      status,
      keyMetric,
      dateStr,
      source: hit.source || 'Feed',
      link: hit.link || '#',
    });
  }
  return cards.sort((a, b) => a.priority - b.priority);
}

export default function ElectionsPage() {
  const [tab, setTab] = useState('ALL');
  const { data, error, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const elecBase = useMemo(() => {
    return articles.filter(a => {
      if (['gnews-elections-india', 'gnews-elections-global'].includes(a.sourceId)) return true;
      const txt = (a.title || '') + ' ' + (a.desc || '');
      return /\belection\b|\belections\b|election result|vote count|counting of votes|bypoll|by-poll|\beci\b|election commission|wins election|poll defeat|poll victory|voter turnout/i.test(txt);
    });
  }, [articles]);

  const scoreboardCards = useMemo(() => buildElectionCards(elecBase), [elecBase]);

  const counts = useMemo(() => {
    const c = { ALL: elecBase.length };
    for (const t of ELEC_TABS.slice(1)) {
      c[t.id] = elecBase.filter(a => t.rx.test((a.title || '') + ' ' + (a.desc || ''))).length;
    }
    return c;
  }, [elecBase]);

  const filtered = useMemo(() => {
    if (tab === 'ALL') return elecBase;
    const def = ELEC_TABS.find(t => t.id === tab);
    return def?.rx ? elecBase.filter(a => def.rx.test((a.title || '') + ' ' + (a.desc || ''))) : elecBase;
  }, [elecBase, tab]);

  const statusCol = st => st === 'LIVE / COUNTING' ? 'var(--green)' : st === 'RESULTS OUT' ? 'var(--blue)' : 'var(--yellow)';
  const E = React.createElement;

  return E(Layout, { title: 'Election Results', desc: 'India & Global election scoreboard cards, source-attributed results, and official ECI portals' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' },
          E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
          'Ongoing & Recent Elections (India Priority · Key Data Only)',
          E('span', { className: 'slbl-count' }, scoreboardCards.length + ' regions')
        ),
        isLoading
          ? E('div', { className: 'skel', style: { height: 110, marginBottom: 20 } })
          : error
            ? E('div', { style: { padding: 16, background: 'var(--surface)', border: '1px solid var(--border)', color: 'var(--red, #ef4444)', fontSize: 'var(--fs-xs)', marginBottom: 20 } }, 'Unable to load live election feed — check /api/feed or verify directly on results.eci.gov.in.')
            : scoreboardCards.length > 0
              ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(235px,1fr))', gap: 10, marginBottom: 24 } },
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
                      E('span', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, c.flag + ' ' + c.region),
                      E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: statusCol(c.status), border: '1px solid ' + statusCol(c.status), padding: '1px 5px', borderRadius: 2, whiteSpace: 'nowrap' } }, c.status)
                    ),
                    E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', marginBottom: 6 } }, c.type),
                    E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--yellow)', fontFamily: 'var(--font-mono)', marginBottom: 8 } }, c.keyMetric),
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
? filtered.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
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
