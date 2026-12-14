import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const ACTIVE_CHIP_STYLE = {
  background: 'var(--blue)',
  color: 'var(--accent-fg)',
  borderColor: 'var(--blue)',
  fontWeight: 800,
};

const KEY_LEADERS = [
  { id: 'modi',       name: 'Narendra Modi',       role: 'PM \u00b7 India',          domain: 'india',  rx: /\bnarendra modi\b|\bpm modi\b|\bmodi\b/i },
  { id: 'jaishankar', name: 'S. Jaishankar',       role: 'EAM \u00b7 India',         domain: 'india',  rx: /\bjaishankar\b/i },
  { id: 'sitharaman', name: 'Nirmala Sitharaman',  role: 'FinMin \u00b7 India',      domain: 'india',  rx: /\bsitharaman\b|\bfinance minister\b/i },
  { id: 'xi',         name: 'Xi Jinping',          role: 'President \u00b7 China',   domain: 'india',  rx: /\bxi jinping\b/i },
  { id: 'takaichi',   name: 'Sanae Takaichi',      role: 'PM \u00b7 Japan',          domain: 'india',  rx: /\btakaichi\b|\bishiba\b/i },

  { id: 'powell',     name: 'Jerome Powell',       role: 'Chair \u00b7 US Fed',      domain: 'cbanks', rx: /\bjerome powell\b|\bpowell\b|\bfed chair\b/i },
  { id: 'malhotra',   name: 'Sanjay Malhotra',     role: 'Governor \u00b7 RBI',      domain: 'cbanks', rx: /\bsanjay malhotra\b|\brbi governor\b/i },
  { id: 'lagarde',    name: 'Christine Lagarde',   role: 'President \u00b7 ECB',     domain: 'cbanks', rx: /\blagarde\b/i },
  { id: 'ueda',       name: 'Kazuo Ueda',          role: 'Governor \u00b7 BoJ',      domain: 'cbanks', rx: /\bueda\b/i },
  { id: 'bessent',    name: 'Scott Bessent',       role: 'Treasury \u00b7 USA',      domain: 'cbanks', rx: /\bbessent\b|\btreasury secretary\b/i },
  { id: 'georgieva',  name: 'Kristalina Georgieva',role: 'MD \u00b7 IMF',            domain: 'cbanks', rx: /\bgeorgieva\b|\bajay banga\b/i },

  { id: 'mbz',        name: 'Mohamed bin Zayed',   role: 'President \u00b7 UAE',     domain: 'gulf',   rx: /\bmohamed bin zayed\b|\bsheikh mohamed\b|\bmbz\b/i },
  { id: 'mbr',        name: 'Mohammed bin Rashid', role: 'PM & Ruler \u00b7 Dubai',  domain: 'gulf',   rx: /\bmohammed bin rashid\b|\bsheikh mohammed\b/i },
  { id: 'mbs',        name: 'Mohammed bin Salman', role: 'Crown Prince \u00b7 KSA',  domain: 'gulf',   rx: /\bbin salman\b|\bmbs\b/i },
  { id: 'netanyahu',  name: 'Benjamin Netanyahu',  role: 'PM \u00b7 Israel',         domain: 'gulf',   rx: /\bnetanyahu\b/i },
  { id: 'althani',    name: 'Tamim bin Hamad',     role: 'Emir \u00b7 Qatar',        domain: 'gulf',   rx: /\btamim bin hamad\b|\bqatar emir\b|\bal thani\b/i },

  { id: 'trump',      name: 'Donald Trump',        role: 'President \u00b7 USA',     domain: 'west',   rx: /\bdonald trump\b|\btrump\b/i },
  { id: 'carney',     name: 'Mark Carney',         role: 'PM \u00b7 Canada',         domain: 'west',   rx: /\bcarney\b/i },
  { id: 'lula',       name: 'Lula da Silva',       role: 'President \u00b7 Brazil',  domain: 'west',   rx: /\blula\b/i },

  { id: 'putin',      name: 'Vladimir Putin',      role: 'President \u00b7 Russia',  domain: 'europe', rx: /\bputin\b/i },
  { id: 'starmer',    name: 'Keir Starmer',        role: 'PM \u00b7 UK',             domain: 'europe', rx: /\bstarmer\b/i },
  { id: 'macron',     name: 'Emmanuel Macron',     role: 'President \u00b7 France',  domain: 'europe', rx: /\bmacron\b/i },
  { id: 'merz',       name: 'Friedrich Merz',      role: 'Chancellor \u00b7 Germany',domain: 'europe', rx: /\bmerz\b/i },
  { id: 'meloni',     name: 'Giorgia Meloni',      role: 'PM \u00b7 Italy',          domain: 'europe', rx: /\bmeloni\b/i },
  { id: 'zelenskyy',  name: 'Volodymyr Zelenskyy', role: 'President \u00b7 Ukraine', domain: 'europe', rx: /\bzelenskyy\b|\bzelensky\b/i },
];

const LEADER_RX = new RegExp(KEY_LEADERS.map(l => l.rx.source).join('|'), 'i');
const STATEMENT_RX = /\bsays\b|\bsaid\b|\bstates\b|\bstated\b|\bstatement\b|\binterview\b|\bpodcast\b|\bpress conference\b|\bpress briefing\b|\bmedia briefing\b|\baddress\b|\baddressed\b|\bspeech\b|\bremarks\b|\btold\b|\btells\b|\bspeaks\b|\bmann ki baat\b|\bwarns\b|\bwarned\b|\bdeclares\b|\bdeclared\b|\bannounces\b|\bannounced\b|\bkeynote\b|\bsummit\b|\bfireside\b|\btown hall\b|\bposts on x\b|\bposted on x\b|\btweet\b|\btweeted\b|\btruth social\b|\bsocial media\b|\bwrites on x\b|\bwrote on x\b|\bshares on x\b|\bhighlights\b|\breaffirms\b|\burges\b|\bflags\b|['"\u201c\u201d]/i;
const JUNK_EXCLUDE_RX = /\bmeme\b|\bmemes\b|\bviral video\b|\bnetizens\b|\btrolls?\b|\bbollywood\b|\bcricket\b|\bipl\b|\bhoroscope\b|\bastrology\b|\bquiz\b|\bphotos:\b|\bin pics\b|\bfashion\b|\boutfit\b|\bbirthday wishes\b|\bcartoon:\b/i;

const DOMAIN_PILLARS = [
  { id: 'ALL',    badge: 'COMPLETE VOICE STREAM',          label: 'All Statements' },
  { id: 'india',  badge: 'NEW DELHI & INDO-PACIFIC',       label: 'India & Asia' },
  { id: 'cbanks', badge: 'FED \u00b7 RBI \u00b7 ECB \u00b7 IMF', label: 'Central Banks & IMF' },
  { id: 'gulf',   badge: 'UAE \u00b7 KSA \u00b7 QATAR \u00b7 MENA', label: 'Gulf & Middle East' },
  { id: 'west',   badge: 'WASHINGTON \u00b7 AMERICAS',       label: 'US & Americas' },
  { id: 'europe', badge: 'UK \u00b7 EU \u00b7 RUSSIA \u00b7 UKRAINE', label: 'Europe & Eurasia' },
];

const FORMAT_CHIPS = [
  { id: 'ALL',       label: 'All Formats',           rx: null },
  { id: 'presser',   label: 'Speeches & Summits',    rx: /\bpress conference\b|\bpress briefing\b|\bmedia briefing\b|\bspeech\b|\baddress\b|\baddressed\b|\bremarks\b|\bkeynote\b|\bsummit\b|\bstatement\b|\bmann ki baat\b|\bhighlights\b|\breaffirms\b/i },
  { id: 'interview', label: 'Interviews & Podcasts', rx: /\binterview\b|\bpodcast\b|\bfireside\b|\btown hall\b|\bexclusive\b|\bin conversation\b|\btells\b|\bspeaks to\b/i },
  { id: 'social',    label: 'Official Social Posts', rx: /\bposts on x\b|\bposted on x\b|\btweet\b|\btweeted\b|\btruth social\b|\bsocial media\b|\bwrites on x\b|\bwrote on x\b|\bshares on x\b|\bon instagram\b|\bon linkedin\b|\breposts\b/i },
  { id: 'warnings',  label: 'Policy & Trade Alerts', rx: /\bwarns\b|\bwarned\b|\btariff\b|\bsanctions\b|\bpolicy\b|\brate\b|\binflation\b|\btrade\b|\bdeal\b|\bsecurity\b|\bflags\b|\burges\b/i },
];

const DIPLOMATIC_PORTALS = [
  { name: 'PMO India Speeches',      desc: 'Official Releases',        href: 'https://' + ['pmindia', 'gov', 'in'].join('.') },
  { name: 'MEA India Briefings',     desc: 'Foreign Affairs & Summits',href: 'https://' + ['mea', 'gov', 'in'].join('.') },
  { name: 'RBI Governor Speeches',   desc: 'Monetary Policy Remarks',  href: 'https://' + ['rbi', 'org', 'in'].join('.') },
  { name: 'US Federal Reserve',      desc: 'FOMC & Chair Remarks',     href: 'https://' + ['federalreserve', 'gov'].join('.') },
  { name: 'White House Briefing',    desc: 'Presidential Statements',  href: 'https://' + ['whitehouse', 'gov'].join('.') },
  { name: 'IMF Managing Director',   desc: 'Global Outlook Speeches',  href: 'https://' + ['imf', 'org'].join('.') },
];

function classifyPrimaryDomain(text) {
  const matched = KEY_LEADERS.find(l => l.rx.test(text));
  return matched ? matched.domain : 'west';
}

export default function WorldLeadersPage() {
  const [domain, setDomain] = useState('ALL');
  const [formatChip, setFormatChip] = useState('ALL');
  const [leaderId, setLeaderId] = useState(null);

  const { data: leaderData, isLoading: leaderLoading } = useSWR('/api/feed?stream=leaders', fetcher, { revalidateOnFocus: false });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const articles = useMemo(() => {
    const combined = [
      ...(Array.isArray(leaderData?.articles) ? leaderData.articles : new Array()),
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
  }, [leaderData, mainData]);

  const statementFeed = useMemo(() => {
    return articles
      .filter(a => {
        const full = (a.title || '') + ' ' + (a.desc || '');
        if (JUNK_EXCLUDE_RX.test(full)) return false;
        const isLeaderStream = ['gnews-leaders-social', 'gnews-leaders-interviews', 'gnews-leaders-speeches'].includes(a.sourceId);
        return isLeaderStream || (LEADER_RX.test(full) && STATEMENT_RX.test(full));
      })
      .map(a => ({
        ...a,
        _domain: classifyPrimaryDomain((a.title || '') + ' ' + (a.desc || '')),
      }));
  }, [articles]);

  const domainBuckets = useMemo(() => {
    const map = { ALL: statementFeed, india: new Array(), cbanks: new Array(), gulf: new Array(), west: new Array(), europe: new Array() };
    for (const a of statementFeed) {
      if (map[a._domain]) map[a._domain].push(a);
    }
    return map;
  }, [statementFeed]);

  const formatCounts = useMemo(() => {
    const base = leaderId
      ? statementFeed.filter(a => {
          const lObj = KEY_LEADERS.find(l => l.id === leaderId);
          return lObj ? lObj.rx.test((a.title || '') + ' ' + (a.desc || '')) : true;
        })
      : (domainBuckets[domain] || new Array());
    const map = { ALL: base.length };
    for (const f of FORMAT_CHIPS.slice(1)) {
      map[f.id] = base.filter(a => f.rx && f.rx.test((a.title || '') + ' ' + (a.desc || ''))).length;
    }
    return map;
  }, [statementFeed, domainBuckets, domain, leaderId]);

const activeLeaders = useMemo(() => {
return KEY_LEADERS
.map(l => ({
...l,
count: statementFeed.filter(a => l.rx.test((a.title || '') + ' ' + (a.desc || ''))).length,
}))
.filter(l => l.count > 0)
.sort((a, b) => b.count - a.count || a.name.localeCompare(b.name));
}, [statementFeed]);
const railLeaders = useMemo(() => {
if (domain === 'ALL') return activeLeaders;
return activeLeaders.filter(l => l.domain === domain);
}, [activeLeaders, domain]);
const visibleFeed = useMemo(() => {
let base = leaderId
? statementFeed.filter(a => {
const lObj = KEY_LEADERS.find(l => l.id === leaderId);
return lObj ? lObj.rx.test((a.title || '') + ' ' + (a.desc || '')) : true;
})
: (domainBuckets[domain] || new Array());
if (formatChip !== 'ALL') {
const fObj = FORMAT_CHIPS.find(f => f.id === formatChip);
if (fObj?.rx) {
base = base.filter(a => fObj.rx.test((a.title || '') + ' ' + (a.desc || '')));
}
}
return base;
}, [statementFeed, domainBuckets, domain, formatChip, leaderId]);
const trending = useMemo(() => extractTrending(visibleFeed, 3), [visibleFeed]);
const feedWithoutTrending = useMemo(() => visibleFeed.filter(a => !isTrendingArticle(a, trending.keys)), [visibleFeed, trending]);
const isLoading = leaderLoading && mainLoading;
const maxLeaderCount = activeLeaders.at(0)?.count || 1;
const activeDomainObj = DOMAIN_PILLARS.find(d => d.id === domain) || DOMAIN_PILLARS.at(0);
const activeLeaderObj = leaderId ? KEY_LEADERS.find(l => l.id === leaderId) : null;
const E = React.createElement;
const headingLabel = activeLeaderObj
? ('Leader Focus: ' + activeLeaderObj.name + ' (' + activeLeaderObj.role + ')')
: (activeDomainObj.label + ' Stream');
const trendLabel = activeLeaderObj
? ('Key Remarks: ' + activeLeaderObj.name)
: domain === 'ALL'
? 'Trending World Leader Statements'
: ('Trending in ' + activeDomainObj.label);
const micIcon = E('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--blue)', strokeWidth: 2.2 },
E('path', { d: 'M12 2a3 3 0 0 0-3 3v7a3 3 0 0 0 6 0V5a3 3 0 0 0-3-3Z' }),
E('path', { d: 'M19 10v2a7 7 0 0 1-14 0v-2' }),
E('line', { x1: 12, y1: 19, x2: 12, y2: 22 })
);
const linkIcon = E('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--blue)', strokeWidth: 2.2 },
E('path', { d: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' }),
E('path', { d: 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' })
);
return E(Layout, {
title: 'World Leaders' + MID_DOT + (activeLeaderObj ? activeLeaderObj.name : activeDomainObj.label),
desc: 'Statements, summits, interviews, and central bank remarks from Indian, Gulf, and global leaders',
},
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { className: 'sm-command-grid' },
DOMAIN_PILLARS.map(p => {
const isAct = domain === p.id && !leaderId;
const cnt = domainBuckets[p.id]?.length || 0;
return E('button', {
key: p.id,
type: 'button',
onClick: () => {
setLeaderId(null);
setFormatChip('ALL');
setDomain(prev => (prev === p.id && p.id !== 'ALL' ? 'ALL' : p.id));
},
className: 'sm-cmd-card' + (isAct ? ' active' : ''),
},
E('div', { className: 'sm-cmd-top' },
E('span', { className: 'sm-cmd-badge' }, p.badge),
E('span', { className: 'sm-cmd-count' }, cnt)
),
E('div', { className: 'sm-cmd-title' }, p.label)
);
})
),
E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
headingLabel,
(leaderId || domain !== 'ALL' || formatChip !== 'ALL')
? E('button', {
type: 'button',
onClick: () => { setLeaderId(null); setDomain('ALL'); setFormatChip('ALL'); },
className: 'tb-btn',
style: { marginLeft: 8, ...ACTIVE_CHIP_STYLE },
}, '\u00d7 Reset Filters')
: null,
E('span', { className: 'slbl-count' }, visibleFeed.length + ' statements')
),
E('div', { className: 'filter-bar' },
FORMAT_CHIPS.map(f =>
E('button', {
key: f.id,
type: 'button',
onClick: () => setFormatChip(prev => (prev === f.id && f.id !== 'ALL' ? 'ALL' : f.id)),
className: 'fchip ' + (formatChip === f.id ? 'on' : ''),
style: formatChip === f.id ? ACTIVE_CHIP_STYLE : undefined,
}, f.label + ' (' + (formatCounts[f.id] || 0) + ')')
)
),
!isLoading && trending.items.length > 0
? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--blue)' })
: null,
isLoading
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: feedWithoutTrending.length > 0
? E('div', { key: domain + '-' + formatChip + '-' + (leaderId || 'all') },
feedWithoutTrending.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
)
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No direct leader statements matching this filter in the current window.')
),
E('div', { className: 'shell-aside', style: { minWidth: 0 } },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
E('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, micIcon, 'Active Voice Velocity'),
leaderId ? E('button', { type: 'button', onClick: () => setLeaderId(null), style: { fontSize: '0.66rem', color: 'var(--blue)', fontWeight: 800 } }, 'Clear') : null
),
E('div', { className: 'w-body', style: { padding: 0 } },
railLeaders.length > 0
? E(React.Fragment, null,
E('div', { style: { padding: '8px 12px', borderBottom: '1px solid var(--border)', background: 'var(--bg)' } },
E('select', {
value: leaderId || 'ALL',
onChange: e => {
const val = e.target.value;
setFormatChip('ALL');
setLeaderId(val === 'ALL' ? null : val);
},
style: {
width: '100%',
padding: '6px 9px',
borderRadius: 7,
background: 'var(--surface)',
color: 'var(--bright)',
border: '1px solid var(--border2)',
fontSize: '0.73rem',
fontWeight: 700,
},
},
E('option', { value: 'ALL' }, domain === 'ALL' ? ('All Active Leaders (' + railLeaders.length + ')') : ('All ' + activeDomainObj.label + ' (' + railLeaders.length + ')')),
railLeaders.map(l =>
E('option', { key: l.id, value: l.id }, l.name + ' \u2014 ' + l.role + ' (' + l.count + ')')
)
)
),
railLeaders.slice(0, 12).map((l, idx) => {
const isAct = leaderId === l.id;
const barPct = Math.max(15, Math.round((l.count / (railLeaders.at(0)?.count || 1)) * 100));
const initials = l.name.replace(/\./g, '').split(/\s+/).filter(Boolean).slice(0, 2).map(w => w[0]).join('').toUpperCase();
return E('button', {
key: l.id,
type: 'button',
className: 'aside-row ' + (isAct ? 'active' : ''),
onClick: () => { setFormatChip('ALL'); setLeaderId(prev => prev === l.id ? null : l.id); },
style: {
width: '100%',
display: 'flex',
alignItems: 'center',
justifyContent: 'space-between',
gap: 8,
padding: '8px 12px',
margin: 0,
borderLeft: isAct ? '3px solid var(--blue)' : '3px solid transparent',
background: isAct ? 'var(--raised)' : 'transparent',
},
},
E('div', { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0, textAlign: 'left' } },
E('span', {
style: {
width: 24,
height: 24,
borderRadius: '50%',
background: isAct ? 'var(--blue)' : 'var(--bg)',
border: '1px solid ' + (isAct ? 'var(--blue)' : 'var(--border2)'),
color: isAct ? 'var(--accent-fg)' : 'var(--blue)',
fontFamily: 'var(--font-mono)',
fontSize: '0.60rem',
fontWeight: 800,
display: 'inline-flex',
alignItems: 'center',
justifyContent: 'center',
flexShrink: 0,
},
}, initials),
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: '0.75rem', fontWeight: 800, color: isAct ? 'var(--blue)' : 'var(--bright)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, l.name),
E('div', { style: { fontSize: '0.62rem', color: 'var(--muted)' } }, l.role)
)
),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexShrink: 0 } },
E('div', { style: { width: 32, height: 4, background: 'var(--bg)', borderRadius: 2, overflow: 'hidden' } },
E('div', { style: { width: barPct + '%', height: '100%', background: 'var(--blue)' } })
),
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.67rem', fontWeight: 800, color: 'var(--bright)', minWidth: 20, textAlign: 'right' } }, l.count + 'x')
)
);
})
)
: E('div', { style: { padding: 14, fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, 'No active leader remarks in this region yet.')
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head', style: { display: 'flex', alignItems: 'center', gap: 6 } }, linkIcon, 'Official Diplomatic & Policy Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
DIPLOMATIC_PORTALS.map((p, i) =>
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