import React, { useState, useMemo, useEffect } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import FilterBar from '../components/ui/FilterBar';
import MarketBrief from '../components/ui/MarketBrief';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';
import catsData from '../data/categories.json';

const fetcher = url => fetch(url).then(r => r.json());

function SkeletonCard() {
  const E = React.createElement;
  return E('div', { style: { padding: '14px 0', borderBottom: '1px solid var(--border)' } },
    E('div', { className: 'skel', style: { height: 10, width: '28%', marginBottom: 8 } }),
    E('div', { className: 'skel', style: { height: 16, width: '92%', marginBottom: 6 } }),
    E('div', { className: 'skel', style: { height: 12, width: '68%', marginBottom: 8 } }),
    E('div', { className: 'skel', style: { height: 10, width: '22%' } })
  );
}

export default function NewsPage() {
  const [sev, setSev] = useState('ALL');
  const [cat, setCat] = useState('ALL');
  const [ticker, setTicker] = useState(null);
  const [sharedQuery, setSharedQuery] = useState('');

  useEffect(() => {
    if (typeof window !== 'undefined') {
      const q = new URLSearchParams(window.location.search).get('q');
      if (q) setSharedQuery(q.trim());
    }
  }, []);

  const { data, error, isLoading } = useSWR('/api/feed', fetcher, {
    refreshInterval: 5 * 60 * 1000,
    revalidateOnFocus: false,
  });

  const articles = useMemo(() => {
    const raw = Array.isArray(data?.articles) ? data.articles : [];
    const sorted = [...raw].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
    const out = [];
    const seen = new Set();
    for (const a of sorted) {
      const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(a);
    }
    return out;
  }, [data]);

  const { counts, mood } = useMemo(() => {
    const c = { ALL: articles.length, CRITICAL: 0, MAJOR: 0, MINOR: 0 };
    let bull = 0;
    let bear = 0;

    articles.forEach(a => {
      c[a.severity] = (c[a.severity] || 0) + 1;
      c[a.category] = (c[a.category] || 0) + 1;
      if (a.sentiment === 'BULLISH') bull++;
      if (a.sentiment === 'BEARISH') bear++;
    });

    return { counts: c, mood: { bull, bear } };
  }, [articles]);

  const filtered = useMemo(() =>
    articles.filter(a =>
      (sev === 'ALL' || a.severity === sev) &&
      (cat === 'ALL' || a.category === cat) &&
      (!ticker || (a.tickers || []).includes(ticker)) &&
      (!sharedQuery || ((a.title || '') + ' ' + (a.desc || '')).toLowerCase().includes(sharedQuery.toLowerCase()))
    ), [articles, sev, cat, ticker, sharedQuery]);

  const trending = useMemo(() => extractTrending(filtered, 4), [filtered]);
  const feedWithoutTrending = useMemo(() => filtered.filter(a => !isTrendingArticle(a, trending.keys)), [filtered, trending]);

  const hasActiveFilter = sev !== 'ALL' || cat !== 'ALL' || Boolean(ticker) || Boolean(sharedQuery);
  const hero = feedWithoutTrending.at(0);
  const rest = feedWithoutTrending.slice(1);
  const bullPct = (mood.bull + mood.bear) ? Math.round((mood.bull / (mood.bull + mood.bear)) * 100) : 50;

  const resetAll = () => {
    setSev('ALL');
    setCat('ALL');
    setTicker(null);
    setSharedQuery('');
  };

  const trendLabel = cat === 'ALL'
    ? 'Trending Across Markets & Economy'
    : ('Trending in ' + (catsData.categories.find(x => x.id === cat)?.label || 'Category'));

  const E = React.createElement;

  return E(Layout, { title: 'News Feed', desc: 'Live India financial news, categorised by sector, sentiment and stock tickers' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E(MarketBrief),
        E('div', { className: 'slbl' },
          E('span', { className: 'slbl-dot' }),
          'Live Intelligence Feed',
          ticker ? E('span', {
            style: {
              fontSize: 'var(--fs-label)',
              color: 'var(--bright)',
              background: 'var(--blue)',
              padding: '2px 8px',
              borderRadius: 3,
              marginLeft: 6,
              fontWeight: 700,
            }
          }, '$' + ticker) : null,
          hasActiveFilter ? E('button', {
            onClick: resetAll,
            style: {
              fontSize: 'var(--fs-label)',
              color: 'var(--blue)',
              background: 'rgba(88,166,255,0.1)',
              border: '1px solid var(--blue)',
              padding: '2px 8px',
              borderRadius: 3,
              marginLeft: 8,
              textTransform: 'uppercase',
              letterSpacing: '0.06em',
            }
          }, '\u00d7 Reset Filters') : null,
          E('span', { className: 'slbl-count' }, filtered.length + ' stories')
        ),

        E(FilterBar, { sev, cat, onSev: setSev, onCat: setCat, counts }),

        !isLoading ? E(TrendingBoard, { items: trending.items, label: trendLabel, accent: 'var(--blue)' }) : null,

        error ? E('div', {
          style: {
            padding: 14,
            background: 'var(--raised)',
            border: '1px solid var(--border)',
            borderLeft: '3px solid var(--red)',
            color: 'var(--red)',
            fontSize: 'var(--fs-sm)',
            marginBottom: 16,
          }
        }, '\u26a0 Feed failed to load. Try refreshing.') : null,

        isLoading
          ? Array.from({ length: 8 }).map((_, i) => E(SkeletonCard, { key: i }))
          : E(React.Fragment, null,
              hero ? E(ArticleCard, {
                article: hero,
                hero: true,
                onTickerClick: t => setTicker(prev => prev === t ? null : t),
              }) : null,
              rest.map(a => E(ArticleCard, {
                key: a.id || a.link,
                article: a,
                onTickerClick: t => setTicker(prev => prev === t ? null : t),
              })),
              !isLoading && filtered.length === 0 ? E('div', { style: { padding: 36, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } },
                'No stories match current filters.',
                E('div', { style: { marginTop: 10 } },
                  E('button', { className: 'tb-btn', onClick: resetAll }, 'Show All Stories')
                )
              ) : null
            )
      ),

      E('div', { className: 'shell-aside' },
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '\ud83e\udde0 AI Sentiment Pulse'),
          E('div', { className: 'w-body' },
            E('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-xs)', fontWeight: 700, marginBottom: 8 } },
              E('span', { style: { color: 'var(--green)' } }, '\u25b2 BULL: ' + mood.bull),
              E('span', { style: { color: 'var(--red)' } }, '\u25bc BEAR: ' + mood.bear)
            ),
            E('div', { style: { height: 6, background: 'var(--raised)', borderRadius: 3, overflow: 'hidden', display: 'flex' } },
              E('div', { style: { width: bullPct + '%', background: 'var(--green)' } }),
              E('div', { style: { flex: 1, background: 'var(--red)' } })
            )
          )
        ),

        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '\ud83d\udcca Priority Breakdown'),
          E('div', { className: 'w-body' },
            [['CRITICAL', 'var(--red)'], ['MAJOR', 'var(--yellow)'], ['MINOR', 'var(--muted)']].map(([s, col]) =>
              E('div', {
                key: s,
                className: 'aside-row ' + (sev === s ? 'active' : ''),
                onClick: () => setSev(prev => prev === s ? 'ALL' : s),
              },
                E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: col } }, s),
                E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--bright)', fontSize: 'var(--fs-sm)' } }, counts[s] || 0)
              )
            )
          )
        ),

        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '\ud83c\uddee\ud83c\uddf3 Top Sectors'),
          E('div', { className: 'w-body' },
            Object.entries(counts)
              .filter(([k]) => !['ALL', 'CRITICAL', 'MAJOR', 'MINOR', 'sports'].includes(k))
              .sort((a, b) => b.at(1) - a.at(1))
              .slice(0, 8)
              .map(([id, cnt]) => {
                const c = catsData.categories.find(x => x.id === id);
                return c ? E('div', {
                  key: id,
                  className: 'aside-row ' + (cat === id ? 'active' : ''),
                  onClick: () => setCat(prev => prev === id ? 'ALL' : id),
                },
                  E('span', { style: { fontSize: 'var(--fs-xs)', color: 'var(--body)', fontWeight: 500 } }, c.icon + ' ' + c.label),
                  E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-xs)', color: 'var(--muted)', fontWeight: 600 } }, cnt)
                ) : null;
              })
          )
        )
      )
    )
  );
}