import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const KEY_LEADERS = [
  { name: 'Narendra Modi',       role: 'PM' + MID_DOT + 'India',          region: 'india',  rx: /\bmodi\b/i },
  { name: 'Donald Trump',        role: 'President' + MID_DOT + 'USA',     region: 'west',   rx: /\btrump\b/i },
  { name: 'Vladimir Putin',      role: 'President' + MID_DOT + 'Russia',  region: 'west',   rx: /\bputin\b/i },
  { name: 'Xi Jinping',          role: 'President' + MID_DOT + 'China',   region: 'india',  rx: /\bxi jinping\b|\bxi\b/i },
  { name: 'Jerome Powell',       role: 'Chair' + MID_DOT + 'US Fed',      region: 'cbanks', rx: /\bjerome powell\b|\bpowell\b|\bfed chair\b/i },
  { name: 'Christine Lagarde',   role: 'President' + MID_DOT + 'ECB',     region: 'cbanks', rx: /\blagarde\b/i },
  { name: 'Sanjay Malhotra',     role: 'Governor' + MID_DOT + 'RBI',      region: 'cbanks', rx: /\bsanjay malhotra\b|\brbi governor\b/i },
  { name: 'Nirmala Sitharaman',  role: 'FinMin' + MID_DOT + 'India',      region: 'india',  rx: /\bsitharaman\b|\bfinance minister\b/i },
  { name: 'Scott Bessent',       role: 'Treasury' + MID_DOT + 'USA',      region: 'cbanks', rx: /\bbessent\b|\btreasury secretary\b/i },
  { name: 'S. Jaishankar',       role: 'EAM' + MID_DOT + 'India',         region: 'india',  rx: /\bjaishankar\b/i },
  { name: 'Keir Starmer',        role: 'PM' + MID_DOT + 'UK',             region: 'west',   rx: /\bstarmer\b/i },
  { name: 'Emmanuel Macron',     role: 'President' + MID_DOT + 'France',  region: 'west',   rx: /\bmacron\b/i },
  { name: 'Friedrich Merz',      role: 'Chancellor' + MID_DOT + 'Germany',region: 'west',   rx: /\bmerz\b|\bscholz\b/i },
  { name: 'Giorgia Meloni',      role: 'PM' + MID_DOT + 'Italy',          region: 'west',   rx: /\bmeloni\b/i },
  { name: 'Volodymyr Zelenskyy', role: 'President' + MID_DOT + 'Ukraine', region: 'west',   rx: /\bzelenskyy\b|\bzelensky\b/i },
  { name: 'Benjamin Netanyahu',  role: 'PM' + MID_DOT + 'Israel',         region: 'west',   rx: /\bnetanyahu\b/i },
  { name: 'Mohammed bin Salman', role: 'Crown Prince' + MID_DOT + 'KSA',  region: 'india',  rx: /\bbin salman\b|\bmbs\b/i },
  { name: 'Shigeru Ishiba',      role: 'PM' + MID_DOT + 'Japan',          region: 'india',  rx: /\bishiba\b/i },
  { name: 'Kazuo Ueda',          role: 'Governor' + MID_DOT + 'BoJ',      region: 'cbanks', rx: /\bueda\b/i },
  { name: 'Mark Carney',         role: 'PM' + MID_DOT + 'Canada',         region: 'west',   rx: /\bcarney\b|\btrudeau\b/i },
  { name: 'Lula da Silva',       role: 'President' + MID_DOT + 'Brazil',  region: 'west',   rx: /\blula\b/i },
  { name: 'Kristalina Georgieva',role: 'MD' + MID_DOT + 'IMF',            region: 'cbanks', rx: /\bgeorgieva\b|\bajay banga\b|\bguterres\b/i },
];

const LEADER_RX = new RegExp(KEY_LEADERS.map(l => l.rx.source).join('|'), 'i');
const STATEMENT_RX = /\bsays\b|\bsaid\b|\bstates\b|\bstated\b|\bstatement\b|\binterview\b|\bpodcast\b|\bpress conference\b|\bpress briefing\b|\bmedia briefing\b|\baddress\b|\baddressed\b|\bspeech\b|\bremarks\b|\btold\b|\btells\b|\bspeaks\b|\bmann ki baat\b|\bwarns\b|\bwarned\b|\bdeclares\b|\bdeclared\b|\bannounces\b|\bannounced\b|\bkeynote\b|\bsummit\b|\bfireside\b|\btown hall\b|\bposts on x\b|\bposted on x\b|\btweet\b|\btweeted\b|\btruth social\b|\bsocial media\b|\bwrites on x\b|\bwrote on x\b|\bshares on x\b|\bhighlights\b|\breaffirms\b|\burges\b|\bflags\b|['"\u201c\u201d]/i;
const JUNK_EXCLUDE_RX = /\bmeme\b|\bmemes\b|\bviral video\b|\bnetizens\b|\btrolls?\b|\bbollywood\b|\bcricket\b|\bipl\b|\bhoroscope\b|\bastrology\b|\bquiz\b|\bphotos:\b|\bin pics\b|\bfashion\b|\boutfit\b|\bbirthday wishes\b|\bcartoon:\b/i;

const LEADER_TABS = [
  { id: 'ALL',       label: 'All',              rx: null },
  { id: 'social',    label: 'Social Posts',     rx: /\bposts on x\b|\bposted on x\b|\btweet\b|\btweeted\b|\btruth social\b|\bsocial media\b|\bwrites on x\b|\bwrote on x\b|\bshares on x\b|\bon instagram\b|\bon linkedin\b|\breposts\b/i },
  { id: 'interview', label: 'Interviews',       rx: /\binterview\b|\bpodcast\b|\bfireside\b|\btown hall\b|\bexclusive\b|\bin conversation\b|\btells\b|\bspeaks to\b/i },
  { id: 'presser',   label: 'Speeches & Press', rx: /\bpress conference\b|\bpress briefing\b|\bmedia briefing\b|\bspeech\b|\baddress\b|\baddressed\b|\bremarks\b|\bkeynote\b|\bsummit\b|\bstatement\b|\bmann ki baat\b|\bhighlights\b|\breaffirms\b/i },
  { id: 'cbanks',    label: 'Central Banks',    rx: /\bjerome powell\b|\bpowell\b|\bfed chair\b|\blagarde\b|\bsanjay malhotra\b|\brbi governor\b|\bsitharaman\b|\bfinance minister\b|\bbessent\b|\btreasury secretary\b|\bueda\b|\bgeorgieva\b|\bajay banga\b/i },
  { id: 'india',     label: 'India & Asia',     rx: /\bmodi\b|\bjaishankar\b|\bsitharaman\b|\bsanjay malhotra\b|\bxi jinping\b|\bishiba\b|\bbin salman\b|\bmbs\b/i },
  { id: 'west',      label: 'US & Global',      rx: /\btrump\b|\bputin\b|\bstarmer\b|\bmacron\b|\bmerz\b|\bscholz\b|\bmeloni\b|\blula\b|\bcarney\b|\bzelenskyy\b|\bzelensky\b|\bnetanyahu\b|\berdogan\b|\bguterres\b/i },
];

export default function WorldLeadersPage() {
  const [tab, setTab] = useState('ALL');
  const [leaderFilter, setLeaderFilter] = useState(null);
  const { data: leaderData, isLoading: leaderLoading } = useSWR('/api/feed?stream=leaders', fetcher, { revalidateOnFocus: false });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const articles = useMemo(() => {
    const combined = [
      ...(Array.isArray(leaderData?.articles) ? leaderData.articles : []),
      ...(Array.isArray(mainData?.articles) ? mainData.articles : []),
    ].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));

    const out = [];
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
    return articles.filter(a => {
      const full = (a.title || '') + ' ' + (a.desc || '');
      if (JUNK_EXCLUDE_RX.test(full)) return false;
      const isLeaderStream = ['gnews-leaders-social', 'gnews-leaders-interviews', 'gnews-leaders-speeches'].includes(a.sourceId);
      return isLeaderStream || (LEADER_RX.test(full) && STATEMENT_RX.test(full));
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

  const trending = useMemo(() => extractTrending(visibleFeed, 4), [visibleFeed]);
  const feedWithoutTrending = useMemo(() => visibleFeed.filter(a => !isTrendingArticle(a, trending.keys)), [visibleFeed, trending]);
  const isLoading = leaderLoading && mainLoading;
  const E = React.createElement;

  const trendLabel = leaderFilter
    ? ('Trending Statements: ' + leaderFilter)
    : tab === 'ALL'
      ? 'Trending World Leader Statements'
      : ('Trending in ' + (LEADER_TABS.find(t => t.id === tab)?.label || 'Leaders'));

  return E(Layout, { title: 'World Leaders', desc: 'Direct statements, press conferences, interviews, podcasts, and official social posts from global geopolitical & financial leaders' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' },
          E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
          'World Leaders Statements & Feeds',
          leaderFilter ? E('button', { onClick: () => setLeaderFilter(null), className: 'tb-btn', style: { marginLeft: 8 } }, '\u00d7 ' + leaderFilter) : null,
          E('span', { className: 'slbl-count' }, visibleFeed.length + ' statements')
        ),
        E('div', { className: 'wl-tabs-row' },
          LEADER_TABS.map(t => E('button', {
            key: t.id,
            onClick: () => { setLeaderFilter(null); setTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id); },
            className: 'fchip ' + (tab === t.id && !leaderFilter ? 'on' : ''),
          }, t.label + ' (' + (counts[t.id] || 0) + ')'))
        ),
        E('div', { className: 'wl-mob-leader-select' },
          E('select', {
            value: leaderFilter || '',
            onChange: e => {
              const v = e.target.value;
              setTab('ALL');
              setLeaderFilter(v || null);
            },
            'aria-label': 'Filter by World Leader',
          },
            E('option', { value: '' }, 'Filter by Specific Leader (All ' + KEY_LEADERS.length + ')'),
leaderCounts.map(l => E('option', { key: l.name, value: l.name }, l.name + ' (' + l.role + ') \u2014 ' + l.count))
)
),
!isLoading ? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--blue)' }) : null,
isLoading
? Array.from({ length: 5 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: feedWithoutTrending.length > 0
? feedWithoutTrending.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No direct leader statements, interviews, podcasts, or official social posts in this filter window.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83c\udf99\ufe0f Global Leaders & Central Bankers (' + KEY_LEADERS.length + ')'),
E('div', { className: 'w-body', style: { padding: 0, maxHeight: 520, overflowY: 'auto' } },
leaderCounts.map(l => E('div', {
key: l.name,
className: 'aside-row ' + (leaderFilter === l.name ? 'active' : ''),
onClick: () => { setTab('ALL'); setLeaderFilter(prev => prev === l.name ? null : l.name); },
style: { padding: '8px 12px', margin: 0 }
},
E('span', null, l.name + MID_DOT, E('span', { style: { color: 'var(--muted)', fontSize: 'var(--fs-label)' } }, l.role)),
E('span', { style: { color: l.count > 0 ? 'var(--blue)' : 'var(--muted)', fontWeight: 700 } }, l.count)
))
)
)
)
)
);
}