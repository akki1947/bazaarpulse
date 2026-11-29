import { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());

const SECTOR_DEFS = [
  { id: 'fiidii',   label: 'FII / FPI & DII',    icon: '🏛', keys: ['fii', 'fpi', 'dii', 'foreign institutional', 'domestic institutional', 'foreign portfolio'], tickers: [] },
  { id: 'banking',  label: 'Banking & NBFC',     icon: '🏦', keys: ['bank', 'rbi', 'nbfc', 'loan', 'credit', 'hdfc', 'icici', 'sbi'], tickers: ['HDFCBANK', 'ICICIBANK', 'SBIN', 'KOTAKBANK', 'AXISBANK'] },
  { id: 'it',       label: 'IT & Tech',          icon: '💻', keys: ['it ', 'software', 'tcs', 'infosys', 'wipro', 'hcl', 'tech'],     tickers: ['TCS', 'INFY', 'WIPRO', 'HCLTECH', 'TECHM'] },
  { id: 'auto',     label: 'Automobile & EV',    icon: '🚗', keys: ['auto', 'car', 'ev', 'tata motors', 'maruti', 'mahindra', 'vehicle'], tickers: ['MARUTI', 'TATAMOTORS', 'M&M'] },
  { id: 'pharma',   label: 'Pharma & Healthcare',icon: '💊', keys: ['pharma', 'drug', 'fda', 'hospital', 'health', 'sun pharma'],     tickers: ['SUNPHARMA'] },
  { id: 'energy',   label: 'Energy & Oil',       icon: '⚡', keys: ['oil', 'crude', 'ongc', 'reliance', 'power', 'solar', 'gas'],     tickers: ['RELIANCE', 'ONGC', 'NTPC', 'POWERGRID'] },
  { id: 'infra',    label: 'Infra & Defence',    icon: '🏛', keys: ['infra', 'railway', 'defence', 'l&t', 'hal', 'bel', 'capex'],     tickers: ['LT', 'HAL', 'BEL', 'ADANIPORTS'] },
  { id: 'consumer', label: 'FMCG & Consumer',    icon: '🛒', keys: ['fmcg', 'consumer', 'itc', 'zomato', 'retail', 'swiggy'],         tickers: ['ITC', 'ZOMATO', 'SWIGGY', 'TITAN'] },
];

export default function MicroPage() {
  const [selectedSector, setSelectedSector] = useState('ALL');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const sectorStats = useMemo(() => {
    return SECTOR_DEFS.map(sec => {
      const matched = articles.filter(a => {
        const txt = (a.title + ' ' + (a.desc || '')).toLowerCase();
        return sec.keys.some(k => k.length <= 4 ? new RegExp('\\b' + k + '\\b', 'i').test(txt) : txt.includes(k)) || (a.tickers || []).some(t => sec.tickers.includes(t));
      });
      const bull = matched.filter(a => a.sentiment === 'BULLISH').length;
      const bear = matched.filter(a => a.sentiment === 'BEARISH').length;
      const outlook = bull > bear ? 'BULLISH' : bear > bull ? 'BEARISH' : matched.length > 0 ? 'NEUTRAL' : 'QUIET';
      return { ...sec, count: matched.length, bull, bear, outlook, stories: matched };
    });
  }, [articles]);

  const displayedArticles = useMemo(() => {
    if (selectedSector === 'ALL') {
      return articles.filter(a => ['corporate', 'markets', 'banking', 'commodities'].includes(a.category)).slice(0, 35);
    }
    const sec = sectorStats.find(s => s.id === selectedSector);
    return sec ? sec.stories : [];
  }, [articles, selectedSector, sectorStats]);

  const outCol = o => o === 'BULLISH' ? 'var(--green)' : o === 'BEARISH' ? 'var(--red)' : o === 'NEUTRAL' ? 'var(--yellow)' : 'var(--dim)';

  return (
    <Layout title="Micro Economy" desc="Live sector sentiment and corporate news stream computed from real-time feeds">
      <div className="shell">
        <div className="shell-main">
          <div className="slbl">
            <span className="slbl-dot" style={{ background: 'var(--cyan)' }} />
            Live Sector & Corporate Pulse
            <span className="slbl-count">{displayedArticles.length} stories</span>
          </div>

          <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(240px,1fr))', gap: 10, marginBottom: 22 }}>
            {sectorStats.map(s => {
              const active = selectedSector === s.id;
              const col = outCol(s.outlook);
              return (
                <div
                  key={s.id}
                  onClick={() => setSelectedSector(prev => prev === s.id ? 'ALL' : s.id)}
                  style={{
                    background: active ? 'var(--raised)' : 'var(--surface)',
                    border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border)'),
                    borderTop: '2px solid ' + col,
                    padding: '12px 14px',
                    cursor: 'pointer',
                  }}
                >
                  <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8 }}>
                    <span style={{ fontSize: 'var(--fs-base)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' }}>
                      {s.icon} {s.label}
                    </span>
                    <span style={{ fontSize: 'var(--fs-label)', color: col, border: '1px solid ' + col, padding: '2px 6px', borderRadius: 2 }}>
                      {s.outlook}
                    </span>
                  </div>
                  <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-label)', color: 'var(--muted)' }}>
                    <span>{s.count} live stories</span>
                    <span>
                      <span style={{ color: 'var(--green)' }}>▲ {s.bull}</span> · <span style={{ color: 'var(--red)' }}>▼ {s.bear}</span>
                    </span>
                  </div>
                </div>
              );
            })}
          </div>

          <div className="slbl">
            <span className="slbl-dot" style={{ background: 'var(--blue)' }} />
            {selectedSector === 'ALL' ? 'All Corporate & Sector Stories' : 'Filtered Sector Stream'}
            {selectedSector !== 'ALL' && (
              <button onClick={() => setSelectedSector('ALL')} className="tb-btn" style={{ marginLeft: 8 }}>
                × Show All
              </button>
            )}
          </div>

          {isLoading
            ? [1, 2, 3, 4].map(i => <div key={i} className="skel" style={{ height: 80, marginBottom: 10 }} />)
            : displayedArticles.length > 0
              ? displayedArticles.map(a => <ArticleCard key={a.id} article={a} />)
              : <div style={{ padding: 28, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' }}>No live stories for this sector in current window.</div>
          }
        </div>

        <div className="shell-aside">
          <div className="widget">
            <div className="w-head">📊 Live Sector Scorecard</div>
            <div className="w-body" style={{ padding: 0 }}>
              {sectorStats.map(s => (
                <div
                  key={s.id}
                  className={'aside-row ' + (selectedSector === s.id ? 'active' : '')}
                  onClick={() => setSelectedSector(prev => prev === s.id ? 'ALL' : s.id)}
                  style={{ padding: '8px 12px', margin: 0 }}
                >
                  <span>{s.icon} {s.label}</span>
                  <span style={{ color: outCol(s.outlook) }}>{s.outlook} ({s.count})</span>
                </div>
              ))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}