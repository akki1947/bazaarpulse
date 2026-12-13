import React, { useState, useMemo } from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const SETUP_GROUPS = [
  { id: 'breakout',   label: 'Breakout',        fg: 'var(--blue)', bg: 'var(--raised)', bd: 'var(--border2)' },
  { id: 'pullback',   label: 'Pullback',        fg: '#075985', bg: '#e0f2fe', bd: '#7dd3fc' },
  { id: 'swing',      label: 'Swing (3-10D)',   fg: '#6b21a8', bg: '#f3e8ff', bd: '#d8b4fe' },
  { id: 'positional', label: 'Positional',      fg: '#166534', bg: '#dcfce7', bd: '#86efac' },
];

const SORT_MODES = [
  { id: 'composite', label: 'Combinational Score' },
  { id: 'rs20d',     label: '20D RS vs NIFTY' },
  { id: 'vol',       label: 'Volume Surge (20D)' },
  { id: 'accum',     label: 'Up/Dn Accumulation' },
  { id: 'catalyst',  label: 'Fundamental Catalysts' },
];

export default function SetupClassifierPanel({ onSelectTicker }) {
  const [expanded, setExpanded] = useState(true);
  const [activeGroup, setActiveGroup] = useState('breakout');
  const [sortBy, setSortBy] = useState('composite');
  const [fnoOnly, setFnoOnly] = useState(false);

  const { data, isLoading } = useSWR('/api/setup-classifier?v=7', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 15 * 60 * 1000,
  });

  const { data: mktData } = useSWR('/api/market?v=5', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 10 * 60 * 1000,
  });

  const allItems = Array.isArray(data?.items) ? data.items : new Array();
  const segmentItems = useMemo(
    () => (fnoOnly ? allItems.filter(x => x.isFnO) : allItems),
    [allItems, fnoOnly]
  );

  const breadth = useMemo(() => {
    if (data?.breadth) return data.breadth;
    if (allItems.length === 0) return null;
    const total = allItems.length;
    const above20 = allItems.filter(x => (x.distFrom20EmaPct ?? 0) >= 0).length;
    const above50 = allItems.filter(x => Array.isArray(x.groups) && (x.groups.includes('pullback') || x.groups.includes('positional') || x.groups.includes('breakout'))).length;
    const above100 = allItems.filter(x => Array.isArray(x.groups) && (x.groups.includes('positional') || x.groups.includes('breakout'))).length;
    const adv = allItems.filter(x => (x.dayChgPct ?? 0) >= 0).length;
    const dec = total - adv;
    const above20EmaPct = Math.round((above20 / total) * 100);
    const above50DmaPct = Math.round((above50 / total) * 100);
    const above100DmaPct = Math.round((above100 / total) * 100);
    const adRatio = dec > 0 ? Number((adv / dec).toFixed(2)) : adv;
    const regime = above50DmaPct >= 62 && above20EmaPct >= 55
      ? { label: 'RISK-ON / EXPANSION', tone: 'bull', note: 'Broad participation favors breakouts & momentum.' }
      : above50DmaPct >= 40
        ? { label: 'SELECTIVE / ROTATION', tone: 'neutral', note: 'Mixed breadth favors RS leaders & 20-EMA pullbacks.' }
        : { label: 'DEFENSIVE / CAUTION', tone: 'bear', note: 'Narrow breadth favors capital preservation & tight risk.' };
    return { above20EmaPct, above50DmaPct, above100DmaPct, advancers: adv, decliners: dec, adRatio, vix: null, regime };
  }, [data, allItems]);

  const groupCounts = useMemo(() => {
    const out = { breakout: 0, pullback: 0, swing: 0, positional: 0 };
    for (const item of segmentItems) {
      for (const g of item.groups || new Array()) {
        if (out[g] !== undefined) out[g] += 1;
      }
    }
    return out;
  }, [segmentItems]);

  const sortedGroupRows = useMemo(() => {
    const filtered = segmentItems.filter(x => Array.isArray(x.groups) && x.groups.includes(activeGroup));
    return [...filtered].sort((a, b) => {
      if (sortBy === 'rs20d') return b.rs20d - a.rs20d;
      if (sortBy === 'vol') return b.volRatio - a.volRatio;
      if (sortBy === 'accum') return (b.upDownVolRatio || 1) - (a.upDownVolRatio || 1);
      if (sortBy === 'catalyst') return b.fundPosCount - a.fundPosCount || b.fundNewsCount - a.fundNewsCount || b.compositeScore - a.compositeScore;
      return b.compositeScore - a.compositeScore || b.rs20d - a.rs20d;
    });
  }, [segmentItems, activeGroup, sortBy]);

  const E = React.createElement;
  const activeMeta = SETUP_GROUPS.find(g => g.id === activeGroup) || SETUP_GROUPS.at(0);
  const sectorRotation = Array.isArray(mktData?.sectorRotation) ? mktData.sectorRotation : new Array();

  const reg = breadth?.regime || { label: 'SELECTIVE / ROTATION', tone: 'neutral', note: '' };
  const regColors = reg.tone === 'bull'
    ? { fg: '#166534', bg: '#dcfce7', bd: '#86efac' }
    : reg.tone === 'bear'
      ? { fg: '#991b1b', bg: '#fee2e2', bd: '#fca5a5' }
      : { fg: 'var(--blue)', bg: 'var(--raised)', bd: 'var(--border2)' };

  return E('div', {
    style: {
      background: 'var(--surface)',
      border: '1px solid var(--border2)',
      borderTop: '3px solid var(--blue)',
      borderRadius: 10,
      padding: '12px 14px',
      marginBottom: 16,
    },
  },
    E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 } },
      E('div', null,
        E('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          E('span', { style: { fontFamily: 'var(--font-display)', fontSize: '0.94rem', fontWeight: 800, color: 'var(--bright)' } }, 'Combinational Setup Sorter (Fundamental + Technical)'),
          E('span', { style: { fontSize: '0.58rem', fontWeight: 800, fontFamily: 'var(--font-mono)', background: 'var(--raised)', color: 'var(--blue)', border: '1px solid var(--border2)', padding: '1px 6px', borderRadius: 4 } }, 'NIFTY 200')
        ),
        E('div', { style: { fontSize: '0.68rem', color: 'var(--muted)', marginTop: 2 } }, 'Objective OHLCV + Catalyst classifier (' + (data?.scannedCount || 72) + ' leaders scanned \u00b7 Not SEBI registered \u00b7 Informational only)')
      ),
      E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' } },
        expanded
          ? E('button', {
              type: 'button',
              onClick: () => setFnoOnly(prev => !prev),
              className: 'fchip ' + (fnoOnly ? 'on' : ''),
              style: fnoOnly
                ? { background: '#0f172a', color: 'var(--blue)', borderColor: 'var(--blue)', fontWeight: 800, fontFamily: 'var(--font-mono)' }
                : { fontWeight: 800, fontFamily: 'var(--font-mono)' },
            }, (fnoOnly ? '\u2713 NSE F&O Only' : 'NSE F&O Only') + ' (' + allItems.filter(x => x.isFnO).length + ')')
          : null,
        E('button', {
          type: 'button',
          onClick: () => setExpanded(prev => !prev),
          className: 'tb-btn',
          style: {
            background: expanded ? 'var(--raised)' : 'var(--blue)',
            color: expanded ? 'var(--bright)' : 'var(--accent-fg)',
            borderColor: 'var(--blue)',
            fontWeight: 800,
            fontSize: '0.70rem',
            padding: '4px 10px',
          },
        }, expanded ? '\u25b2 Collapse Sorter' : ('\u25bc Open Setup Sorter (' + allItems.length + ')'))
      )
    ),
    breadth
      ? E('div', {
          style: {
            background: 'var(--bg)',
            border: '1px solid var(--border)',
            borderRadius: 8,
            padding: '9px 11px',
            marginBottom: 12,
          },
        },
          E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 7 } },
            E('div', { style: { display: 'flex', alignItems: 'center', gap: 7, flexWrap: 'wrap' } },
              E('span', { style: { fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.05em', color: 'var(--muted)' } }, 'MARKET REGIME:'),
              E('span', {
                style: {
                  fontSize: '0.62rem',
                  fontWeight: 800,
                  fontFamily: 'var(--font-mono)',
                  color: regColors.fg,
                  background: regColors.bg,
                  border: '1px solid ' + regColors.bd,
                  padding: '1px 7px',
                  borderRadius: 4,
                },
              }, reg.label),
              E('span', { style: { fontSize: '0.67rem', color: 'var(--muted)' } }, reg.note)
            ),
            breadth.vix
              ? E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.68rem', fontWeight: 800, color: breadth.vix.price >= 18 ? '#dc2626' : 'var(--blue)' } }, 'INDIA VIX: ' + breadth.vix.price + ' (' + (breadth.vix.changePct >= 0 ? '+' : '') + breadth.vix.changePct + '%)')
              : null
          ),
          E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(120px, 1fr))', gap: 8 } },
            [
              { label: 'ABOVE 20-EMA', val: breadth.above20EmaPct + '%', pct: breadth.above20EmaPct, col: breadth.above20EmaPct >= 55 ? '#16a34a' : 'var(--blue)' },
              { label: 'ABOVE 50-DMA', val: breadth.above50DmaPct + '%', pct: breadth.above50DmaPct, col: breadth.above50DmaPct >= 55 ? '#16a34a' : 'var(--blue)' },
              { label: 'ABOVE 100-DMA', val: breadth.above100DmaPct + '%', pct: breadth.above100DmaPct, col: breadth.above100DmaPct >= 55 ? '#16a34a' : '#0284c7' },
              { label: 'ADV / DEC RATIO', val: breadth.advancers + 'A / ' + breadth.decliners + 'D (' + breadth.adRatio + 'x)', pct: Math.min(100, Math.round((breadth.advancers / Math.max(1, breadth.advancers + breadth.decliners)) * 100)), col: breadth.adRatio >= 1 ? '#16a34a' : '#dc2626' },
            ].map((m, idx) => E('div', { key: idx, style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 6, padding: '6px 8px' } },
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
E('span', { style: { fontSize: '0.57rem', fontWeight: 700, color: 'var(--muted)' } }, m.label),
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.70rem', fontWeight: 800, color: m.col } }, m.val)
),
E('div', { style: { height: 4, background: 'var(--bg)', borderRadius: 99, overflow: 'hidden' } },
E('div', { style: { width: m.pct + '%', height: '100%', background: m.col } })
)
))
)
)
: null,
!expanded
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, paddingTop: 2 } },
SETUP_GROUPS.map(g => E('button', {
key: g.id,
type: 'button',
onClick: () => { setActiveGroup(g.id); setExpanded(true); },
className: 'fchip',
style: { fontSize: '0.68rem', padding: '3px 9px' },
}, g.label + ' (' + (groupCounts[g.id] || 0) + ')'))
)
: E(React.Fragment, null,
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12 } },
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
SETUP_GROUPS.map(g => {
const isAct = activeGroup === g.id;
return E('button', {
key: g.id,
type: 'button',
onClick: () => setActiveGroup(g.id),
className: 'fchip ' + (isAct ? 'on' : ''),
style: isAct
? { background: 'var(--blue)', color: 'var(--accent-fg)', borderColor: 'var(--blue)', fontWeight: 800 }
: undefined,
}, g.label + ' (' + (groupCounts[g.id] || 0) + ')');
})
),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
E('span', { style: { fontSize: '0.65rem', fontWeight: 700, color: 'var(--muted)' } }, 'SORT:'),
E('select', {
value: sortBy,
onChange: e => setSortBy(e.target.value),
style: {
background: 'var(--bg)',
color: 'var(--bright)',
border: '1px solid var(--border2)',
borderRadius: 6,
padding: '4px 8px',
fontSize: '0.71rem',
fontWeight: 700,
},
},
SORT_MODES.map(m => E('option', { key: m.id, value: m.id }, m.label))
)
)
),
isLoading && allItems.length === 0
? E('div', { className: 'skel', style: { height: 96 } })
: sortedGroupRows.length > 0
? E('div', { style: { display: 'flex', flexDirection: 'column', gap: 8, maxHeight: 420, overflowY: 'auto', paddingRight: 2 } },
sortedGroupRows.slice(0, 15).map(row => {
const isUp = row.dayChgPct >= 0;
const hasBullCatalyst = row.fundPosCount > 0;
return E('div', {
key: row.symbol,
onClick: () => onSelectTicker && onSelectTicker(row.symbol),
style: {
background: 'var(--bg)',
border: '1px solid var(--border)',
borderLeft: '4px solid ' + (isUp ? '#16a34a' : '#dc2626'),
borderRadius: 7,
padding: '10px 12px',
cursor: 'pointer',
},
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 8, marginBottom: 7 } },
E('div', { style: { minWidth: 0 } },
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 2 } },
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.92rem', fontWeight: 800, color: 'var(--bright)' } }, '$' + row.symbol),
row.isFnO
? E('span', { style: { fontSize: '0.56rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--blue)', background: 'var(--raised)', border: '1px solid var(--border2)', padding: '1px 5px', borderRadius: 4 } }, 'F&O')
: null,
E('span', {
style: {
fontSize: '0.59rem',
fontWeight: 800,
fontFamily: 'var(--font-mono)',
color: activeMeta.fg,
background: activeMeta.bg,
border: '1px solid ' + activeMeta.bd,
padding: '1px 6px',
borderRadius: 4,
},
}, activeMeta.label.toUpperCase()),
row.isSqueeze
? E('span', { style: { fontSize: '0.57rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#0369a1', background: '#e0f2fe', border: '1px solid #7dd3fc', padding: '1px 5px', borderRadius: 4 } }, 'VCP SQUEEZE')
: null,
E('span', {
style: {
fontSize: '0.59rem',
fontWeight: 800,
fontFamily: 'var(--font-mono)',
color: hasBullCatalyst ? '#16a34a' : 'var(--muted)',
background: hasBullCatalyst ? 'rgba(22,163,74,0.12)' : 'var(--raised)',
border: '1px solid ' + (hasBullCatalyst ? 'rgba(22,163,74,0.35)' : 'var(--border2)'),
padding: '1px 6px',
borderRadius: 4,
},
}, row.fundStatus)
),
E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)' } }, row.name + MID_DOT + row.sector)
),
E('div', { style: { textAlign: 'right', flexShrink: 0 } },
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.95rem', fontWeight: 800, color: 'var(--bright)' } }, '\u20b9' + row.ltp.toLocaleString('en-IN')),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.72rem', fontWeight: 800, color: isUp ? '#16a34a' : '#dc2626' } }, (isUp ? '\u25b2 +' : '\u25bc ') + row.dayChgPct + '%')
)
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))', gap: 6, paddingTop: 6, borderTop: '1px solid var(--border)', alignItems: 'center' } },
E('div', null,
E('div', { style: { fontSize: '0.55rem', fontWeight: 700, color: 'var(--muted)' } }, 'SCORE'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.73rem', fontWeight: 800, color: 'var(--blue)' } }, row.compositeScore + '/100')
),
E('div', null,
E('div', { style: { fontSize: '0.55rem', fontWeight: 700, color: 'var(--muted)' } }, 'VOL VS 20D'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.73rem', fontWeight: 800, color: 'var(--bright)' } }, row.volRatio + 'x')
),
E('div', null,
E('div', { style: { fontSize: '0.55rem', fontWeight: 700, color: 'var(--muted)' } }, 'VS 20-EMA'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.73rem', fontWeight: 800, color: 'var(--bright)' } }, row.distFrom20EmaPct !== null ? ((row.distFrom20EmaPct >= 0 ? '+' : '') + row.distFrom20EmaPct + '%') : '--')
),
E('div', null,
E('div', { style: { fontSize: '0.55rem', fontWeight: 700, color: 'var(--muted)' } }, 'RSI (14D)'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.73rem', fontWeight: 800, color: row.rsi14 >= 55 && row.rsi14 <= 75 ? '#16a34a' : 'var(--bright)' } }, row.rsi14 !== null ? row.rsi14 : '--')
),
E('div', null,
E('div', { style: { fontSize: '0.55rem', fontWeight: 700, color: 'var(--muted)' } }, 'UP/DN VOL'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.73rem', fontWeight: 800, color: (row.upDownVolRatio || 1) >= 1.25 ? '#16a34a' : 'var(--bright)' } }, (row.upDownVolRatio || 1) + 'x')
),
E('div', null,
E('div', { style: { fontSize: '0.55rem', fontWeight: 700, color: 'var(--muted)' } }, 'ATR% / CLV'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.73rem', fontWeight: 800, color: 'var(--bright)' } }, (row.atrPct ? row.atrPct + '%' : '--') + ' \u00b7 ' + (row.clvPct ?? 50) + '%')
),
E('div', null,
E('div', { style: { fontSize: '0.55rem', fontWeight: 700, color: 'var(--muted)' } }, '20D RS / LIQ'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.73rem', fontWeight: 800, color: row.rs20d >= 0 ? '#16a34a' : '#dc2626' } }, (row.rs20d >= 0 ? '+' : '') + row.rs20d + '% \u00b7 \u20b9' + (row.turnoverCr || 0) + 'Cr')
),
E('div', { style: { textAlign: 'right' } },
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, color: 'var(--blue)' } }, 'Catalysts \u2192')
)
)
);
})
)
: E('div', { style: { padding: 18, textAlign: 'center', fontSize: '0.74rem', color: 'var(--muted)' } }, 'No NIFTY 200 stocks currently match this combinational setup.')
)
);
}