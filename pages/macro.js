import { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import React from 'react';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());

function hasMacroTerm(text, kw) {
  const k = kw.toLowerCase().trim();
  if (!k) return false;
  if (k.length <= 4) {
    const esc = k.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    return new RegExp('\\b' + esc + '\\b', 'i').test(text);
  }
  return text.includes(k);
}

const MACRO_PARAMS = [
  { id: 'ALL',       label: 'All Macro',           keys: [] },
  { id: 'repo',      label: 'RBI & Rates',         keys: ['repo rate', 'mpc', 'monetary policy', 'rate cut', 'rate hike', 'crr', 'liquidity'] },
  { id: 'inflation', label: 'Inflation (CPI/WPI)', keys: ['cpi', 'wpi', 'inflation', 'retail inflation', 'core inflation'] },
  { id: 'growth',    label: 'GDP & Growth',        keys: ['gdp', 'gva', 'iip', 'pmi', 'core sector', 'economic survey'] },
  { id: 'fiscal',    label: 'GST & Fiscal',        keys: ['gst', 'gst collection', 'fiscal deficit', 'union budget', 'capex', 'bond yield'] },
  { id: 'forex',     label: 'Forex & Currency',    keys: ['rupee', 'usd/inr', 'forex reserves', 'current account', 'cad', 'tariff'] },
  { id: 'fiidii',    label: 'FII / DII Flows',     keys: ['fii', 'fpi', 'dii'] },
  { id: 'msme',      label: 'MSME',             keys: ['msme', 'mse', 'sme', 'sme ipo', 'small business', 'micro enterprise', 'medium enterprise', 'udyam', 'mudra', 'sidbi', 'cgtmse'] },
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
      const txt = (a.title + ' ' + (a.desc || '')).toLowerCase();
      return MACRO_PARAMS.slice(1).some(p => p.keys.some(k => hasMacroTerm(txt, k)));
    });
  }, [allArticles]);

  const paramCounts = useMemo(() => {
    const counts = { ALL: macroBase.length };
    for (const p of MACRO_PARAMS.slice(1)) {
      counts[p.id] = macroBase.filter(a => {
        const txt = (a.title + ' ' + (a.desc || '')).toLowerCase();
        return p.keys.some(k => hasMacroTerm(txt, k));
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
      return def.keys.some(k => hasMacroTerm(txt, k));
    });
  }, [macroBase, param]);

  return (
    <Layout title='Macro Economy' desc='High-signal macro triggers moving Indian equities and FII/DII flows: RBI Rates, CPI/WPI, GDP, GST, Forex'>
      <div className='shell'>
        <div className='shell-main'>
          <div className='slbl'><span className='slbl-dot' style={{ background: 'var(--blue)' }} />Market-Moving Macro Stream<span className='slbl-count'>{filtered.length} stories</span></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
            {MACRO_PARAMS.map(p => <button key={p.id} onClick={() => setParam(prev => prev === p.id && p.id !== 'ALL' ? 'ALL' : p.id)} className={'fchip ' + (param === p.id ? 'on' : '')}>{p.label} ({paramCounts[p.id] || 0})</button>)}
          </div>
          {isLoading ? Array.from({ length: 6 }).map((_, i) => <div key={i} className='skel' style={{ height: 85, marginBottom: 10 }} />) : filtered.length > 0 ? filtered.map(a => <ArticleCard key={a.id} article={a} />) : <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' }}>No major macro triggers in the current feed window.</div>}
        </div>
        <div className='shell-aside'>
          <div className='widget'>
            <div className='w-head'>📊 Market Triggers</div>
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