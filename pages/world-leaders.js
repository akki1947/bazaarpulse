import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());

const LEADER_RX = /\bmodi\b|\btrump\b|\bputin\b|\bxi jinping\b|\bstarmer\b|\bmacron\b|\bmerz\b|\bscholz\b|\bmeloni\b|\blula\b|\bishiba\b|\bcarney\b|\btrudeau\b|\berdogan\b|\bbin salman\b|\bmbs\b|\bzelenskyy\b|\bzelensky\b|\bnetanyahu\b|\bjerome powell\b|\bpowell\b|\blagarde\b|\bsanjay malhotra\b|\bshaktikanta das\b|\bguterres\b|\bajay banga\b|\bgeorgieva\b|\bjaishankar\b|\bnirmala sitharaman\b/i;

const STATEMENT_RX = /\bsays\b|\bsaid\b|\bstates\b|\bstated\b|\bstatement\b|\binterview\b|\bpodcast\b|\bpress conference\b|\bpress briefing\b|\bmedia briefing\b|\baddress\b|\baddressed\b|\bspeech\b|\bremarks\b|\btold\b|\btells\b|\bspeaks\b|\bmann ki baat\b|\bwarns\b|\bwarned\b|\bdeclares\b|\bdeclared\b|\bannounces\b|\bannounced\b|\bkeynote\b|\bsummit\b|\bfireside\b|\btown hall\b|\bposts on x\b|\bposted on x\b|\btweet\b|\btweeted\b|\btruth social\b|\bsocial media\b|\bwrites on x\b|\bwrote on x\b|\bshares on x\b|['"“”]/i;

const JUNK_EXCLUDE_RX = /\bmeme\b|\bmemes\b|\bviral video\b|\bnetizens\b|\btrolls?\b|\bbollywood\b|\bcricket\b|\bipl\b|\bhoroscope\b|\bastrology\b|\bquiz\b|\bwatch:\b|\bphotos:\b|\bin pics\b|\bfashion\b|\boutfit\b|\bbirthday wishes\b/i;

const LEADER_TABS = [
  { id: 'ALL',       label: 'All Statements',          rx: null },
    { id: 'social',    label: 'Official Social Posts',   rx: /\bposts on x\b|\bposted on x\b|\btweet\b|\btweeted\b|\btruth social\b|\bsocial media\b|\bwrites on x\b|\bwrote on x\b|\bshares on x\b|\bon instagram\b|\bon linkedin\b|\breposts\b/i },
    { id: 'interview', label: 'Interviews & Podcasts',   rx: /\binterview\b|\bpodcast\b|\bfireside\b|\btown hall\b|\bexclusive\b|\bin conversation\b|\btells\b|\bspeaks to\b/i },
    { id: 'presser',   label: 'Press Conf. & Speeches',  rx: /\bpress conference\b|\bpress briefing\b|\bmedia briefing\b|\bspeech\b|\baddress\b|\baddressed\b|\bremarks\b|\bkeynote\b|\bsummit\b|\bstatement\b|\bmann ki baat\b|\bhighlights\b|\breaffirms\b/i },
  { id: 'india',     label: 'India & Asia Leaders',    rx: /\bmodi\b|\bjaishankar\b|\bnirmala sitharaman\b|\bsanjay malhotra\b|\bxi jinping\b|\bishiba\b|\bbin salman\b|\bmbs\b/i },
  { id: 'west',      label: 'US, Europe & Global',     rx: /\btrump\b|\bputin\b|\bstarmer\b|\bmacron\b|\bmerz\b|\bscholz\b|\bmeloni\b|\blula\b|\bcarney\b|\bzelenskyy\b|\bzelensky\b|\bnetanyahu\b|\berdogan\b|\bguterres\b/i },
  { id: 'cbanks',    label: 'Central Bank Chiefs',     rx: /\bjerome powell\b|\bpowell\b|\blagarde\b|\bsanjay malhotra\b|\bshaktikanta das\b|\bajay banga\b|\bgeorgieva\b/i },
];

const KEY_LEADERS = [
  { name: 'Narendra Modi',    role: 'PM · India',          rx: /\bmodi\b/i },
  { name: 'Donald Trump',     role: 'President · USA',     rx: /\btrump\b/i },
  { name: 'Vladimir Putin',   role: 'President · Russia',  rx: /\bputin\b/i },
  { name: 'Xi Jinping',       role: 'President · China',   rx: /\bxi jinping\b/i },
  { name: 'Keir Starmer',     role: 'PM · UK',             rx: /\bstarmer\b/i },
  { name: 'Emmanuel Macron',  role: 'President · France',  rx: /\bmacron\b/i },
  { name: 'Jerome Powell',    role: 'Chair · US Fed',      rx: /\bpowell\b/i },
  { name: 'Christine Lagarde',role: 'President · ECB',     rx: /\blagarde\b/i },
  { name: 'S. Jaishankar',    role: 'EAM · India',         rx: /\bjaishankar\b/i },
];

export default function WorldLeadersPage() {
  const [tab, setTab] = useState('ALL');
  const [leaderFilter, setLeaderFilter] = useState(null);
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  // Strict gate: MUST mention a major world leader + explicit statement/interview/podcast/social post + zero junk
  const statementFeed = useMemo(() => {
    return articles.filter(a => {
      const title = a.title || '';
      const full = title + ' ' + (a.desc || '');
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
    return KEY_LEADERS.map(l => ({
      ...l,
      count: statementFeed.filter(a => l.rx.test((a.title || '') + ' ' + (a.desc || ''))).length,
    }));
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

  return E(Layout, { title: 'World Leaders', desc: 'Direct statements, press conferences, interviews, podcasts, and official social posts from major world leaders' },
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
          E('div', { className: 'w-head' }, '🎙️ Filter by World Leader'),
          E('div', { className: 'w-body', style: { padding: 0 } },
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
