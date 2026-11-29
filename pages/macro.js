import { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());

const MACRO_PARAMS = [
  { id: 'ALL',       label: 'All Macro',           keys: [] },
  { id: 'repo',      label: 'RBI & Repo Rate',     keys: ['rbi', 'repo rate', 'mpc', 'monetary policy', 'crr', 'slr', 'liquidity'] },
  { id: 'inflation', label: 'Inflation (CPI/WPI)', keys: ['cpi', 'wpi', 'inflation', 'food price', 'wholesale price', 'retail inflation'] },
  { id: 'growth',    label: 'GDP & IIP Growth',    keys: ['gdp', 'iip', 'industrial output', 'industrial production', 'pmi', 'growth rate'] },
  { id: 'fiscal',    label: 'GST & Fiscal Deficit',keys: ['gst', 'fiscal deficit', 'budget', 'capex', 'tax collection', 'finmin'] },
  { id: 'forex',     label: 'Forex & Rupee',       keys: ['forex', 'fx reserves', 'rupee', 'inr', 'dollar', 'current account', 'cad', 'trade deficit'] },
];

const MPC_CALENDAR = (() => {
  const now = new Date();
  const yr = now.getFullYear();
  const months = ['Feb', 'Apr', 'Jun', 'Aug', 'Oct', 'Dec'];
  const upcoming = [];
  for (let y = yr; y <= yr + 1; y++) {
    for (const m of months) {
      const d = new Date(m + ' 7, ' + y);
      if (d >= now && upcoming.length < 3) {
        upcoming.push({
          date: m + ' ' + y + ' Window',
          note: upcoming.length === 0 ? 'Next scheduled RBI Monetary Policy Committee (MPC) review.' : 'Scheduled RBI MPC policy review.',
          upcoming: upcoming.length === 0,
        });
      }
    }
  }
  return upcoming;
})();

export default function MacroPage() {
  const [param, setParam] = useState('ALL');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const allArticles = data?.articles || [];

  const macroBase = useMemo(() => {
    return allArticles.filter(a => {
      if (['economy', 'banking', 'forex', 'government'].includes(a.category)) return true;
      const txt = (a.title + ' ' + (a.desc || '')).toLowerCase();
      return MACRO_PARAMS.slice(1).some(p => p.keys.some(k => txt.includes(k)));
    });
  }, [allArticles]);

  const paramCounts = useMemo(() => {
    const counts = { ALL: macroBase.length };
    for (const p of MACRO_PARAMS.slice(1)) {
      counts[p.id] = macroBase.filter(a => {
        const txt = (a.title + ' ' + (a.desc || '')).toLowerCase();
        return p.keys.some(k => txt.includes(k));
      }).length;
    }
    return counts;
  }, [macroBase]);

  const filtered = useMemo(() => {
    if (param === 'ALL') return macroBase;
    const def = MACRO_PARAMS.find(p => p.id === param);
    if (!def) return macroBase;
    return macroBase.filter(a => {
      const txt = (a.title + ' ' + (a.desc || '')).toLowerCase();
      return def.keys.some(k => txt.includes(k));
    });
  }, [macroBase, param]);

  return (
    <Layout title='Macro Economy' desc='Live parameter-filtered macro news: RBI Repo Rate, CPI/WPI Inflation, GDP, IIP, GST and Forex'>
      <div className='shell'>
        <div className='shell-main'>
          <div className='slbl'><span className='slbl-dot' style={{ background: 'var(--blue)' }} />Macro Parameter News Stream<span className='slbl-count'>{filtered.length} stories</span></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
            {MACRO_PARAMS.map(p => <button key={p.id} onClick={() => setParam(prev => prev === p.id && p.id !== 'ALL' ? 'ALL' : p.id)} className={'fchip ' + (param === p.id ? 'on' : '')}>{p.label} ({paramCounts[p.id] || 0})</button>)}
          </div>
          {isLoading ? Array.from({ length: 6 }).map((_, i) => <div key={i} className='skel' style={{ height: 85, marginBottom: 10 }} />) : filtered.length > 0 ? filtered.map(a => <ArticleCard key={a.id} article={a} />) : <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' }}>No live macro updates for this parameter in the current feed window.</div>}
        </div>
        <div className='shell-aside'>
          <div className='widget'>
            <div className='w-head'>📊 Macro Parameters</div>
            <div className='w-body' style={{ padding: 0 }}>
              {MACRO_PARAMS.slice(1).map(p => <div key={p.id} className={'aside-row ' + (param === p.id ? 'active' : '')} onClick={() => setParam(prev => prev === p.id ? 'ALL' : p.id)} style={{ padding: '8px 12px', margin: 0 }}><span>{p.label}</span><span>{paramCounts[p.id] || 0}</span></div>)}
            </div>
          </div>
          <div className='widget'>
            <div className='w-head'>📅 Upcoming RBI MPC</div>
            <div className='w-body' style={{ padding: 0 }}>
              {MPC_CALENDAR.map((m, i) => <div key={i} style={{ padding: '9px 12px', borderBottom: '1px solid var(--border)' }}><div style={{ fontSize: 'var(--fs-xs)', fontWeight: 700, color: m.upcoming ? 'var(--blue)' : 'var(--bright)' }}>{m.date}</div><div style={{ fontSize: 'var(--fs-xs)', color: 'var(--muted)', marginTop: 2 }}>{m.note}</div></div>)}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
