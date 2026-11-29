import { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import React from 'react';
import FilterBar from '../components/ui/FilterBar';
import FiiDiiCard from '../components/ui/FiiDiiCard';
import IndiaPopWidget from '../components/ui/IndiaPopWidget';
import catsData from '../data/categories.json';

const fetcher = url => fetch(url).then(r => r.json());

function SkeletonCard() {
  return (
    <div style={{ padding: '14px 0', borderBottom: '1px solid var(--border)' }}>
      <div className="skel" style={{ height: 10, width: '28%', marginBottom: 8 }} />
      <div className="skel" style={{ height: 16, width: '92%', marginBottom: 6 }} />
      <div className="skel" style={{ height: 12, width: '68%', marginBottom: 8 }} />
      <div className="skel" style={{ height: 10, width: '22%' }} />
    </div>
  );
}

export default function NewsPage() {
  const [sev, setSev] = useState('ALL');
  const [cat, setCat] = useState('ALL');
  const [ticker, setTicker] = useState(null);

  const { data, error, isLoading } = useSWR('/api/feed', fetcher, {
    refreshInterval: 5 * 60 * 1000,
    revalidateOnFocus: false,
  });

  const articles = data?.articles || [];

  const { counts, trendingTickers, mood } = useMemo(() => {
    const c = { ALL: articles.length, CRITICAL: 0, MAJOR: 0, MINOR: 0 };
    const tMap = {};
    let bull = 0;
    let bear = 0;

    articles.forEach(a => {
      c[a.severity] = (c[a.severity] || 0) + 1;
      c[a.category] = (c[a.category] || 0) + 1;
      if (a.sentiment === 'BULLISH') bull++;
      if (a.sentiment === 'BEARISH') bear++;
      (a.tickers || []).forEach(tk => {
        tMap[tk] = (tMap[tk] || 0) + 1;
      });
    });

    const topTickers = Object.entries(tMap)
      .sort((a, b) => b.at(1) - a.at(1))
      .slice(0, 10);

    return { counts: c, trendingTickers: topTickers, mood: { bull, bear } };
  }, [articles]);

  const filtered = useMemo(() =>
    articles.filter(a =>
      (sev === 'ALL' || a.severity === sev) &&
      (cat === 'ALL' || a.category === cat) &&
      (!ticker || (a.tickers || []).includes(ticker))
    ), [articles, sev, cat, ticker]);

  const hasActiveFilter = sev !== 'ALL' || cat !== 'ALL' || Boolean(ticker);
  const hero = filtered.at(0);
  const rest = filtered.slice(1);
  const bullPct = (mood.bull + mood.bear) ? Math.round((mood.bull / (mood.bull + mood.bear)) * 100) : 50;

  const resetAll = () => {
    setSev('ALL');
    setCat('ALL');
    setTicker(null);
  };

  return (
    <Layout title="News Feed" desc="Live India financial news, categorised by sector, sentiment and stock tickers">
      <div className="shell">
        <div className="shell-main">
          <div className="slbl">
            <span className="slbl-dot" />
            Live Intelligence Feed
            {ticker && (
              <span style={{
                fontSize: 'var(--fs-label)',
                color: 'var(--bright)',
                background: 'var(--blue)',
                padding: '2px 8px',
                borderRadius: 3,
                marginLeft: 6,
                fontWeight: 700,
              }}>
                ${ticker}
              </span>
            )}
            {hasActiveFilter && (
              <button
                onClick={resetAll}
                style={{
                  fontSize: 'var(--fs-label)',
                  color: 'var(--blue)',
                  background: 'rgba(88,166,255,0.1)',
                  border: '1px solid var(--blue)',
                  padding: '2px 8px',
                  borderRadius: 3,
                  marginLeft: 8,
                  textTransform: 'uppercase',
                  letterSpacing: '0.06em',
                }}
              >
                × Reset Filters
              </button>
            )}
            <span className="slbl-count">{filtered.length} stories</span>
          </div>

          <FilterBar sev={sev} cat={cat} onSev={setSev} onCat={setCat} counts={counts} />

          {error && (
            <div style={{
              padding: 14,
              background: 'var(--raised)',
              border: '1px solid var(--border)',
              borderLeft: '3px solid var(--red)',
              color: 'var(--red)',
              fontSize: 'var(--fs-sm)',
              marginBottom: 16,
            }}>
              ⚠ Feed failed to load. Try refreshing.
            </div>
          )}

          {isLoading
            ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
            : (
              <>
                {hero && (
                  <ArticleCard
                    article={hero}
                    hero
                    onTickerClick={t => setTicker(prev => prev === t ? null : t)}
                  />
                )}
                {rest.map(a => (
                  <ArticleCard
                    key={a.id}
                    article={a}
                    onTickerClick={t => setTicker(prev => prev === t ? null : t)}
                  />
                ))}
                {!isLoading && filtered.length === 0 && (
                  <div style={{ padding: 36, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' }}>
                    No stories match current filters.
                    <div style={{ marginTop: 10 }}>
                      <button className="tb-btn" onClick={resetAll}>
                        Show All Stories
                      </button>
                    </div>
                  </div>
                )}
              </>
            )
          }
        </div>

        <div className="shell-aside">
          {React.createElement(FiiDiiCard)}
          {React.createElement(IndiaPopWidget)}
          <div className="widget">
            <div className="w-head">🧠 AI Sentiment Pulse</div>
            <div className="w-body">
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-xs)', fontWeight: 700, marginBottom: 8 }}>
                <span style={{ color: 'var(--green)' }}>▲ BULL: {mood.bull}</span>
                <span style={{ color: 'var(--red)' }}>▼ BEAR: {mood.bear}</span>
              </div>
              <div style={{ height: 6, background: 'var(--raised)', borderRadius: 3, overflow: 'hidden', display: 'flex' }}>
                <div style={{ width: bullPct + '%', background: 'var(--green)' }} />
                <div style={{ flex: 1, background: 'var(--red)' }} />
              </div>
            </div>
          </div>

          {trendingTickers.length > 0 && (
            <div className="widget">
              <div className="w-head">🏷️ Buzzing Stocks (Click to Filter)</div>
              <div className="w-body" style={{ display: 'flex', flexWrap: 'wrap', gap: 6 }}>
                {trendingTickers.map(([tk, cnt]) => {
                  const active = ticker === tk;
                  return (
                    <button
                      key={tk}
                      onClick={() => setTicker(prev => prev === tk ? null : tk)}
                      style={{
                        fontSize: 'var(--fs-label)',
                        fontFamily: 'var(--font-mono)',
                        fontWeight: 700,
                        padding: '4px 8px',
                        borderRadius: 3,
                        border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border2)'),
                        background: active ? 'var(--blue)' : 'var(--raised)',
                        color: active ? '#05080c' : 'var(--bright)',
                      }}
                    >
                      ${tk} <span style={{ opacity: 0.75 }}>({cnt})</span>
                    </button>
                  );
                })}
              </div>
            </div>
          )}

          <div className="widget">
            <div className="w-head">📊 Priority Breakdown</div>
            <div className="w-body">
              {[['CRITICAL', 'var(--red)'], ['MAJOR', 'var(--yellow)'], ['MINOR', 'var(--muted)']].map(([s, col]) => (
                <div
                  key={s}
                  className={'aside-row ' + (sev === s ? 'active' : '')}
                  onClick={() => setSev(prev => prev === s ? 'ALL' : s)}
                >
                  <span style={{ fontSize: 'var(--fs-label)', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: col }}>{s}</span>
                  <span style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--bright)', fontSize: 'var(--fs-sm)' }}>{counts[s] || 0}</span>
                </div>
              ))}
            </div>
          </div>

          <div className="widget">
            <div className="w-head">🇮🇳 Top Sectors</div>
            <div className="w-body">
              {Object.entries(counts)
                .filter(([k]) => !['ALL', 'CRITICAL', 'MAJOR', 'MINOR', 'sports'].includes(k))
                .sort((a, b) => b.at(1) - a.at(1))
                .slice(0, 8)
                .map(([id, cnt]) => {
                  const c = catsData.categories.find(x => x.id === id);
                  return c ? (
                    <div
                      key={id}
                      className={'aside-row ' + (cat === id ? 'active' : '')}
                      onClick={() => setCat(prev => prev === id ? 'ALL' : id)}
                    >
                      <span style={{ fontSize: 'var(--fs-xs)', color: 'var(--body)', fontWeight: 500 }}>{c.icon} {c.label}</span>
                      <span style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-xs)', color: 'var(--muted)', fontWeight: 600 }}>{cnt}</span>
                    </div>
                  ) : null;
                })}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
