import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

export default function GovernmentPage() {
  const [tab, setTab] = useState('all');
  const { data: govtData, isLoading: govtLoading } = useSWR('/api/feed?stream=govt', fetcher, { revalidateOnFocus: false });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const articles = useMemo(() => {
    const combined = [
      ...(Array.isArray(govtData?.articles) ? govtData.articles : []),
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
  }, [govtData, mainData]);

  const streams = useMemo(() => {
    const textOf = a => (a.title || '') + ' ' + (a.desc || '');
    const isRbi = a => /\brbi\b|reserve bank|repo rate|monetary policy|\bmpc\b|rbi governor|sanjay malhotra|\bcrr\b|\bslr\b|nbfc norm|banking regulation/i.test(textOf(a));
    const isSebi = a => {
      const txt = textOf(a);
      if (!/\bsebi\b|tuhin kanta pandey|tk pandey|sebi chief|sebi chairman/i.test(txt)) return false;
      if (/stocks to buy|share price|target price|files draft documents|files sid|receives sebi nod|gets sebi approval|among \d+ companies to receive sebi/i.test(txt)) return false;
      return /\bsebi\b/i.test(a.title || '');
    };
    const isBudget = a => {
      const txt = textOf(a);
      return a.sourceId === 'gnews-budget-bills' || /union budget|budget session|finance bill|\bbill\b|parliament|lok sabha|rajya sabha|ordinance|amendment|standing committee|legislative|\bprs\b/i.test(txt);
    };
    const isTax = a => {
      const txt = textOf(a);
      return a.sourceId === 'gnews-tax-gst' || /\bgst\b|income tax|direct tax|indirect tax|tax collection|\bcbdt\b|\bcbic\b|customs duty|excise|\btds\b|\btcs\b|capital gains|\bltcg\b|\bstcg\b|\bstt\b|taxpayer|\bitr\b/i.test(txt);
    };
    const isMin = a => {
      if (isBudget(a)) return false;
      const txt = textOf(a);
      return /ministry of|union minister|cabinet approves|cabinet committee|\bpli\b|\bdpiit\b|\bmca\b|\bfinmin\b|\bpib\b|commerce ministry|defence ministry|railways ministry|it ministry|meity/i.test(txt);
    };

    const all = articles.filter(a => !isSebi(a) && (isRbi(a) || isBudget(a) || isMin(a) || isTax(a) || a.sourceId?.startsWith('gnews-govt') || a.category === 'government'));
    return {
      all,
      budget: all.filter(isBudget),
      rbi: all.filter(isRbi),
      ministry: all.filter(isMin),
      tax: all.filter(isTax),
    };
  }, [articles]);

  const TABS = [
    { id: 'all',      label: 'All Policy (' + streams.all.length + ')' },
    { id: 'budget',   label: 'Budget & Bills (' + streams.budget.length + ')' },
    { id: 'rbi',      label: 'RBI (' + streams.rbi.length + ')' },
    { id: 'ministry', label: 'Ministries (' + streams.ministry.length + ')' },
    { id: 'tax',      label: 'Tax & GST (' + streams.tax.length + ')' },
  ];

  const portals = [
    { name: 'Union Budget', full: 'Official Budget Portal',         href: PROTO + ['indiabudget','gov','in'].join('.') },
    { name: 'PRS India',    full: 'Parliamentary Bills Tracker',    href: PROTO + ['prsindia','org'].join('.') },
    { name: 'Lok Sabha',    full: 'Lower House Bills & Debates',    href: PROTO + ['sansad','in'].join('.') + '/ls' },
    { name: 'Rajya Sabha',  full: 'Upper House Bills & Debates',    href: PROTO + ['sansad','in'].join('.') + '/rs' },
    { name: 'RBI',          full: 'Reserve Bank of India',          href: PROTO + W3 + ['rbi','org','in'].join('.') },
    { name: 'SEBI',         full: 'Securities & Exchange Board',    href: PROTO + W3 + ['sebi','gov','in'].join('.') },
    { name: 'FinMin',       full: 'Ministry of Finance',            href: PROTO + ['finmin','nic','in'].join('.') },
    { name: 'PIB',          full: 'Press Information Bureau',       href: PROTO + ['pib','gov','in'].join('.') },
    { name: 'MoSPI',        full: 'Statistics & GDP / CPI Data',    href: PROTO + W3 + ['mospi','gov','in'].join('.') },
    { name: 'GST',          full: 'GST Council & Collections',      href: PROTO + W3 + ['gst','gov','in'].join('.') },
    { name: 'IncomeTax',    full: 'e-Filing & Direct Tax Portal',   href: PROTO + W3 + ['incometax','gov','in'].join('.') },
    { name: 'MCA',          full: 'Ministry of Corporate Affairs',  href: PROTO + W3 + ['mca','gov','in'].join('.') },
  ];

  const activeList = streams[tab] || [];
  const trending = useMemo(() => extractTrending(activeList, 4), [activeList]);
  const feedWithoutTrending = useMemo(() => activeList.filter(a => !isTrendingArticle(a, trending.keys)), [activeList, trending]);
  const isLoading = govtLoading && mainLoading;
  const E = React.createElement;

  const activeTabObj = TABS.find(t => t.id === tab);
  const trendLabel = tab === 'all'
    ? 'Trending in Govt, Budget & Policy'
    : ('Trending in ' + (activeTabObj ? activeTabObj.label.replace(/\s*\(\d+\)/, '') : 'Policy'));

  return E(Layout, { title: 'Govt, Budget & Policy', desc: 'Live Union Budget, Parliamentary Bills, RBI, SEBI, Ministries, and Tax & GST regulatory intelligence stream' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--yellow)' } }), 'Live Budget, Bills & Regulatory Stream', E('span', { className: 'slbl-count' }, activeList.length + ' stories')),
        E('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 } },
          TABS.map(t => E('button', { key: t.id, onClick: () => setTab(prev => prev === t.id && t.id !== 'all' ? 'all' : t.id), className: 'fchip ' + (tab === t.id ? 'on' : '') }, t.label))
        ),
        !isLoading ? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--yellow)' }) : null,
        isLoading
          ? Array.from({ length: 5 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 80, marginBottom: 10 } }))
          : (feedWithoutTrending.length > 0 ? feedWithoutTrending : activeList).length > 0
            ? (feedWithoutTrending.length > 0 ? feedWithoutTrending : activeList).map(a => E(ArticleCard, { key: a.id || a.link, article: a }))
            : E('div', { style: { padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching regulatory or legislative updates in the current feed window.')
      ),
      E('div', { className: 'shell-aside' },
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '\ud83d\udccb Budget & Official Portals'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            portals.map((b, i) => E('a', { key: i, href: b.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, b.name + ' \u00b7 ' + b.full), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
          )
        )
      )
    )
  );
}