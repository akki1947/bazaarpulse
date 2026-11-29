import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());

const KEY_LEADERS = [
  { name: 'Narendra Modi',      role: 'PM · India',          region: 'india',  rx: /\bmodi\b/i },
  { name: 'Donald Trump',       role: 'President · USA',     region: 'west',   rx: /\btrump\b/i },
  { name: 'Vladimir Putin',     role: 'President · Russia',  region: 'west',   rx: /\bputin\b/i },
  { name: 'Xi Jinping',         role: 'President · China',   region: 'india',  rx: /\bxi jinping\b|\bxi\b/i },
  { name: 'Jerome Powell',      role: 'Chair · US Fed',      region: 'cbanks', rx: /\bjerome powell\b|\bpowell\b|\bfed chair\b/i },
  { name: 'Christine Lagarde',  role: 'President · ECB',     region: 'cbanks', rx: /\blagarde\b/i },
  { name: 'Sanjay Malhotra',    role: 'Governor · RBI',      region: 'cbanks', rx: /\bsanjay malhotra\b|\brbi governor\b/i },
  { name: 'Nirmala Sitharaman', role: 'FinMin · India',      region: 'india',  rx: /\bsitharaman\b|\bfinance minister\b/i },
  { name: 'Scott Bessent',      role: 'Treasury · USA',      region: 'cbanks', rx: /\bbessent\b|\btreasury secretary\b/i },
  { name: 'S. Jaishankar',      role: 'EAM · India',         region: 'india',  rx: /\bjaishankar\b/i },
  { name: 'Keir Starmer',       role: 'PM · UK',             region: 'west',   rx: /\bstarmer\b/i },
  { name: 'Emmanuel Macron',    role: 'President · France',  region: 'west',   rx: /\bmacron\b/i },
  { name: 'Friedrich Merz',     role: 'Chancellor · Germany',region: 'west',   rx: /\bmerz\b|\bscholz\b/i },
  { name: 'Giorgia Meloni',     role: 'PM · Italy',          region: 'west',   rx: /\bmeloni\b/i },
  { name: 'Volodymyr Zelenskyy',role: 'President · Ukraine', region: 'west',   rx: /\bzelenskyy\b|\bzelensky\b/i },
  { name: 'Benjamin Netanyahu', role: 'PM · Israel',         region: 'west',   rx: /\bnetanyahu\b/i },
  { name: 'Mohammed bin Salman',role: 'Crown Prince · KSA',  region: 'india',  rx: /\bbin salman\b|\bmbs\b/i },
  { name: 'Shigeru Ishiba',     role: 'PM · Japan',          region: 'india',  rx: /\bishiba\b/i },
  { name: 'Kazuo Ueda',         role: 'Governor · BoJ',      region: 'cbanks', rx: /\bueda\b/i },
  { name: 'Mark Carney',        role: 'PM · Canada',         region: 'west',   rx: /\bcarney\b|\btrudeau\b/i },
  { name: 'Lula da Silva',      role: 'President · Brazil',  region: 'west',   rx: /\blula\b/i },
  { name: 'Kristalina Georgieva',role:'MD · IMF',            region: 'cbanks', rx: /\bgeorgieva\b|\bajay banga\b|\bguterres\b/i },
];

const LEADER_RX = new RegExp(KEY_LEADERS.map(l => l.rx.source).join('|'), 'i');

const STATEMENT_RX = /\bsays\b|\bsaid\b|\bstates\b|\bstated\b|\bstatement\b|\binterview\b|\bpodcast\b|\bpress conference\b|\bpress briefing\b|\bmedia briefing\b|\baddress\b|\baddressed\b|\bspeech\b|\bremarks\b|\btold\b|\btells\b|\bspeaks\b|\bmann ki baat\b|\bwarns\b|\bwarned\b|\bdeclares\b|\bdeclared\b|\bannounces\b|\bannounced\b|\bkeynote\b|\bsummit\b|\bfireside\b|\btown hall\b|\bposts on x\b|\bposted on x\b|\btweet\b|\btweeted\b|\btruth social\b|\bsocial media\b|\bwrites on x\b|\bwrote on x\b|\bshares on x\b|\bhighlights\b|\breaffirms\b|\burges\b|\bflags\b|['"“”]/i;

const JUNK_EXCLUDE_RX = /\bmeme\b|\bmemes\b|\bviral video\b|\bnetizens\b|\btrolls?\b|\bbollywood\b|\bcricket\b|\bipl\b|\bhoroscope\b|\bastrology\b|\bquiz\b|\bphotos:\b|\bin pics\b|\bfashion\b|\boutfit\b|\bbirthday wishes\b|\bcartoon:\b/i;

const LEADER_TABS = [
  { id: 'ALL',       label: 'All Statements',          rx: null },
  { id: 'social',    label: 'Official Social Posts',   rx: /\bposts on x\b|\bposted on x\b|\btweet\b|\btweeted\b|\btruth social\b|\bsocial media\b|\bwrites on x\b|\bwrote on x\b|\bshares on x\b|\bon instagram\b|\bon linkedin\b|\breposts\b/i },
  { id: 'interview', label: 'Interviews & Podcasts',   rx: /\binterview\b|\bpodcast\b|\bfireside\b|\btown hall\b|\bexclusive\b|\bin conversation\b|\btells\b|\bspeaks to\b/i },
  { id: 'presser',   label: 'Press Conf. & Speeches',  rx: /\bpress conference\b|\bpress briefing\b|\bmedia briefing\b|\bspeech\b|\baddress\b|\baddressed\b|\bremarks\b|\bkeynote\b|\bsummit\b|\bstatement\b|\bmann ki baat\b|\bhighlights\b|\breaffirms\b/i },
  { id: 'cbanks',    label: 'Central Bank & FinMin',   rx: /\bjerome powell\b|\bpowell\b|\bfed chair\b|\blagarde\b|\bsanjay malhotra\b|\brbi governor\b|\bsitharaman\b|\bfinance minister\b|\bbessent\b|\btreasury secretary\b|\bueda\b|\bgeorgieva\b|\bajay banga\b/i },
  { id: 'india',     label: 'India & Asia Leaders',    rx: /\bmodi\b|\bjaishankar\b|\bsitharaman\b|\bsanjay malhotra\b|\bxi jinping\b|\bishiba\b|\bbin salman\b|\bmbs\b/i },
  { id: 'west',      label: 'US, Europe & Global',     rx: /\btrump\b|\bputin\b|\bstarmer\b|\bmacron\b|\bmerz\b|\bscholz\b|\bmeloni\b|\blula\b|\bcarney\b|\bzelenskyy\b|\bzelensky\b|\bnetanyahu\b|\berdogan\b|\bguterres\b/i },
];

export default function WorldLeadersPage() {
  const [tab, setTab] = useState('ALL');
  const [leaderFilter, setLeaderFilter] = useState(null);
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const statementFeed = useMemo(() => {
    return articles.filter(a => {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (JUNK_EXCLUDE_RX.test(full)) return false;
      return LEADER_RX.test(full) && STATEMENT_RX.test(full);
    });
  }, [articles]);

  const counts = useMemo(() => {
    const c = { ALL: statementFeed.length };
    for (const t of LEADER_TABS.slice(1)) {
      c[t.id] = statementFeed.filter(a => t.rx.test((a.title || '') + ' ' + (a.desc || ''))).length;
    }
    return c;
  }, [statementFeed]);

  const leaderCounts = useMemo(() => {
    return KEY_LEADERS
      .map(l => ({
        ...l,
        count: statementFeed.filter(a => l.rx.test((a.title || '') + ' ' + (a.desc || ''))).length,
      }))
      .sort((a, b) => b.count - a.count);
  }, [statementFeed]);

  const visibleFeed = useMemo(() => {
    let base = statementFeed;
    if (tab !== 'ALL') {
      const def = LEADER_TABS.find(t => t.id === tab);
      if (def?.rx) base = base.filter(a => def.rx.test((a.title || '') + ' ' + (a.desc || '')));
    }
    if (leaderFilter) {
      const lDef = KEY_LEADERS.find(l => l.name === leaderFilter);
      if (lDef) base = base.filter(a => lDef.rx.test((a.title || '') + ' ' + (a.desc || '')));
    }
    return base;
  }, [statementFeed, tab, leaderFilter]);

  const E = React.createElement;

  return E(Layout, { title: 'World Leaders', desc: 'Direct statements, press conferences, interviews, podcasts, and official social posts from global geopolitical & financial leaders' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
'World Leaders: Press Conferences, Interviews, Podcasts & Social Posts',
leaderFilter ? E('button', { onClick: () => setLeaderFilter(null), className: 'tb-btn', style: { marginLeft: 8 } }, '× ' + leaderFilter) : null,
E('span', { className: 'slbl-count' }, visibleFeed.length + ' statements')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
LEADER_TABS.map(t => E('button', { key: t.id, onClick: () => { setLeaderFilter(null); setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id); }, className: 'fchip ' + (tab === t.id && !leaderFilter ? 'on' : '') }, t.label + ' (' + (counts[t.id] || 0) + ')'))
),
isLoading
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: visibleFeed.length > 0
? visibleFeed.map(a => E(ArticleCard, { key: a.id, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No direct leader statements, interviews, podcasts, or official social posts in this filter window.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '🎙️ Global Leaders & Central Bankers (' + KEY_LEADERS.length + ')'),
E('div', { className: 'w-body', style: { padding: 0, maxHeight: 520, overflowY: 'auto' } },
leaderCounts.map(l => E('div', {
key: l.name,
className: 'aside-row ' + (leaderFilter === l.name ? 'active' : ''),
onClick: () => { setTab('ALL'); setLeaderFilter(prev => prev === l.name ? null : l.name); },
style: { padding: '8px 12px', margin: 0 }
},
E('span', null, l.name + ' · ', E('span', { style: { color: 'var(--muted)', fontSize: 'var(--fs-label)' } }, l.role)),
E('span', { style: { color: l.count > 0 ? 'var(--blue)' : 'var(--muted)', fontWeight: 700 } }, l.count)
))
)
)
)
)
);
}