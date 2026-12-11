import React, { useState, useMemo } from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const SETUP_GROUPS = [
  { id: 'breakout',   label: 'Breakout',        fg: '#92400e', bg: '#fef3c7', bd: '#fcd34d' },
  { id: 'pullback',   label: 'Pullback',        fg: '#075985', bg: '#e0f2fe', bd: '#7dd3fc' },
  { id: 'swing',      label: 'Swing (3-10D)',   fg: '#6b21a8', bg: '#f3e8ff', bd: '#d8b4fe' },
  { id: 'positional', label: 'Positional',      fg: '#166534', bg: '#dcfce7', bd: '#86efac' },
];

const SORT_MODES = [
  { id: 'composite', label: 'Combinational Score' },
  { id: 'rs20d',     label: '20D RS vs NIFTY' },
  { id: 'vol',       label: 'Volume Surge (20D)' },
  { id: 'catalyst',  label: 'Fundamental Catalysts' },
];

export default function SetupClassifierPanel({ onSelectTicker }) {
  const [expanded, setExpanded] = useState(true);
  const [activeGroup, setActiveGroup] = useState('swing');
  const [sortBy, setSortBy] = useState('composite');
  const [fnoOnly, setFnoOnly] = useState(false);

  const { data, isLoading } = useSWR('/api/setup-classifier?v=4', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 15 * 60 * 1000,
  });

  const allItems = Array.isArray(data?.items) ? data.items : new Array();
  const segmentItems = useMemo(
    () => (fnoOnly ? allItems.filter(x => x.isFnO) : allItems),
    [allItems, fnoOnly]
  );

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

  return E('div', {
    style: {
      background: 'var(--surface)',
      border: '1px solid var(--border2)',
      borderTop: '3px solid #f59e0b',
      borderRadius: 10,
      padding: '12px 14px',
      marginBottom: 16,
    },
  },
    E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 8 } },
      E('div', null,
        E('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
          E('span', { style: { fontFamily: 'var(--font-display)', fontSize: '0.92rem', fontWeight: 800, color: 'var(--bright)' } }, 'Combinational Setup Sorter (Fundamental + Technical)'),
          E('span', { style: { fontSize: '0.58rem', fontWeight: 800, fontFamily: 'var(--font-mono)', background: 'rgba(245,158,11,0.15)', color: '#f59e0b', border: '1px solid rgba(245,158,11,0.4)', padding: '1px 6px', borderRadius: 4 } }, 'NIFTY 200')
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
                ? { background: '#0f172a', color: '#f59e0b', borderColor: '#f59e0b', fontWeight: 800, fontFamily: 'var(--font-mono)' }
                : { fontWeight: 800, fontFamily: 'var(--font-mono)' },
            }, (fnoOnly ? '\u2713 NSE F&O Only' : 'NSE F&O Only') + ' (' + allItems.filter(x => x.isFnO).length + ')')
          : null,
        E('button', {
          type: 'button',
          onClick: () => setExpanded(prev => !prev),
          className: 'tb-btn',
          style: {
            background: expanded ? 'var(--raised)' : '#f59e0b',
            color: expanded ? 'var(--bright)' : '#111827',
            borderColor: '#f59e0b',
            fontWeight: 800,
            fontSize: '0.70rem',
            padding: '4px 10px',
          },
        }, expanded ? '\u25b2 Collapse Sorter' : ('\u25bc Open Setup Sorter (' + allItems.length + ')'))
      )
    ),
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
          E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'space-between', gap: 8, marginBottom: 12, paddingTop: 4 } },
            E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6 } },
              SETUP_GROUPS.map(g => {
                const isAct = activeGroup === g.id;
                return E('button', {
                  key: g.id,
                  type: 'button',
                  onClick: () => setActiveGroup(g.id),
                  className: 'fchip ' + (isAct ? 'on' : ''),
                  style: isAct
                    ? { background: '#f59e0b', color: '#111827', borderColor: '#f59e0b', fontWeight: 800 }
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
                              ? E('span', { style: { fontSize: '0.56rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#f59e0b', background: 'rgba(245,158,11,0.14)', border: '1px solid rgba(245,158,11,0.4)', padding: '1px 5px', borderRadius: 4 } }, 'F&O')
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
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(88px, 1fr))', gap: 6, paddingTop: 6, borderTop: '1px solid var(--border)', alignItems: 'center' } },
E('div', null,
E('div', { style: { fontSize: '0.55rem', fontWeight: 700, color: 'var(--muted)' } }, 'SCORE'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.73rem', fontWeight: 800, color: '#f59e0b' } }, row.compositeScore + '/100')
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
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, color: '#d97706' } }, 'Catalysts \u2192')
)
)
);
})
)
: E('div', { style: { padding: 18, textAlign: 'center', fontSize: '0.74rem', color: 'var(--muted)' } }, 'No NIFTY 200 stocks currently match this combinational setup.')
)
);
}