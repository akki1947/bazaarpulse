import React, { useMemo } from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());

export default function MarketRegimePanel() {
  const { data: scanData, isLoading: scanLoading } = useSWR('/api/setup-classifier?v=8', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 15 * 60 * 1000,
  });

  const { data: mktData, isLoading: mktLoading } = useSWR('/api/market?v=8', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 10 * 60 * 1000,
  });

  const allItems = Array.isArray(scanData?.items) ? scanData.items : new Array();

  const breadth = useMemo(() => {
    if (scanData?.breadth) return scanData.breadth;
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
      ? { label: 'RISK-ON / EXPANSION', tone: 'bull', note: 'Broad institutional participation favors breakouts & momentum.' }
      : above50DmaPct >= 40
        ? { label: 'SELECTIVE / ROTATION', tone: 'neutral', note: 'Mixed breadth favors RS leaders & 20-EMA pullbacks.' }
        : { label: 'DEFENSIVE / CAUTION', tone: 'bear', note: 'Narrow breadth favors capital preservation & tight risk.' };
    return { above20EmaPct, above50DmaPct, above100DmaPct, advancers: adv, decliners: dec, adRatio, vix: null, regime };
  }, [scanData, allItems]);

  const sectorRotation = Array.isArray(mktData?.sectorRotation) ? mktData.sectorRotation : new Array();
  const E = React.createElement;

  const reg = breadth?.regime || { label: 'SELECTIVE / ROTATION', tone: 'neutral', note: '' };
  const regColors = reg.tone === 'bull'
    ? { fg: '#166534', bg: '#dcfce7', bd: '#86efac' }
    : reg.tone === 'bear'
      ? { fg: '#991b1b', bg: '#fee2e2', bd: '#fca5a5' }
      : { fg: 'var(--blue)', bg: 'var(--raised)', bd: 'var(--border2)' };

  const quadrants = ['Leading', 'Improving', 'Weakening', 'Lagging'];

  return E('div', { style: { display: 'flex', flexDirection: 'column', gap: 14 } },
    E('div', {
      style: {
        background: 'var(--surface)',
        border: '1px solid var(--border2)',
        borderTop: '3px solid var(--cyan)',
        borderRadius: 10,
        padding: '14px',
      },
    },
      E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 10 } },
        E('div', null,
          E('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexWrap: 'wrap' } },
            E('span', { style: { fontFamily: 'var(--font-display)', fontSize: '0.96rem', fontWeight: 800, color: 'var(--bright)' } }, 'NIFTY 200 Market Regime & Internal Breadth'),
            breadth
              ? E('span', {
                  style: {
                    fontSize: '0.62rem',
                    fontWeight: 800,
                    fontFamily: 'var(--font-mono)',
                    color: regColors.fg,
                    background: regColors.bg,
                    border: '1px solid ' + regColors.bd,
                    padding: '2px 8px',
                    borderRadius: 4,
                  },
                }, reg.label)
              : null
          ),
          E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)', marginTop: 3 } }, breadth ? reg.note : 'Computing live moving-average breadth across NIFTY 200 leaders...')
        ),
        breadth?.vix
          ? E('div', { style: { textAlign: 'right', fontFamily: 'var(--font-mono)' } },
              E('div', { style: { fontSize: '0.58rem', fontWeight: 700, color: 'var(--muted)' } }, 'INDIA VIX REGIME'),
              E('div', { style: { fontSize: '0.84rem', fontWeight: 800, color: breadth.vix.price >= 18 ? '#dc2626' : 'var(--blue)' } }, breadth.vix.price + ' (' + (breadth.vix.changePct >= 0 ? '+' : '') + breadth.vix.changePct + '%)')
            )
          : null
      ),
      scanLoading && !breadth
        ? E('div', { className: 'skel', style: { height: 74 } })
        : breadth
          ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10 } },
              [
                { label: 'ABOVE 20-EMA (SWING)', val: breadth.above20EmaPct + '%', pct: breadth.above20EmaPct, col: breadth.above20EmaPct >= 55 ? '#16a34a' : 'var(--blue)' },
                { label: 'ABOVE 50-DMA (TREND)', val: breadth.above50DmaPct + '%', pct: breadth.above50DmaPct, col: breadth.above50DmaPct >= 55 ? '#16a34a' : 'var(--blue)' },
                { label: 'ABOVE 100-DMA (MACRO)', val: breadth.above100DmaPct + '%', pct: breadth.above100DmaPct, col: breadth.above100DmaPct >= 55 ? '#16a34a' : '#0284c7' },
                { label: 'ADVANCE / DECLINE', val: breadth.advancers + 'A / ' + breadth.decliners + 'D (' + breadth.adRatio + 'x)', pct: Math.min(100, Math.round((breadth.advancers / Math.max(1, breadth.advancers + breadth.decliners)) * 100)), col: breadth.adRatio >= 1 ? '#16a34a' : '#dc2626' },
              ].map((m, idx) => E('div', { key: idx, style: { background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 11px' } },
                E('div', { style: { fontSize: '0.60rem', fontWeight: 700, color: 'var(--muted)', marginBottom: 4 } }, m.label),
                E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.88rem', fontWeight: 800, color: m.col, marginBottom: 6 } }, m.val),
                E('div', { style: { height: 5, background: 'var(--surface)', borderRadius: 99, overflow: 'hidden' } },
                  E('div', { style: { width: m.pct + '%', height: '100%', background: m.col } })
                )
              ))
            )
          : null
    ),
    E('div', {
      style: {
        background: 'var(--surface)',
        border: '1px solid var(--border2)',
        borderTop: '3px solid var(--blue)',
        borderRadius: 10,
        padding: '14px',
      },
    },
      E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 10 } },
        E('div', null,
          E('div', { style: { fontFamily: 'var(--font-display)', fontSize: '0.96rem', fontWeight: 800, color: 'var(--bright)' } }, 'NSE Sector Rotation Matrix (10D vs 30D RS vs NIFTY 50)'),
          E('div', { style: { fontSize: '0.69rem', color: 'var(--muted)', marginTop: 2 } }, 'Institutional quadrant positioning across 9 NSE sectoral indices (Informational only · Not SEBI registered)')
        ),
        E('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
          quadrants.map(q => E('span', { key: q, style: { fontSize: '0.62rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--muted)', background: 'var(--bg)', border: '1px solid var(--border)', padding: '2px 7px', borderRadius: 4 } }, q + ': ' + sectorRotation.filter(s => s.quadrant === q).length))
        )
      ),
      mktLoading && sectorRotation.length === 0
        ? E('div', { className: 'skel', style: { height: 120 } })
        : sectorRotation.length > 0
          ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(195px, 1fr))', gap: 8 } },
              sectorRotation.map(sec => {
                const qMeta = sec.quadrant === 'Leading'
                  ? { fg: '#166534', bg: '#dcfce7', bd: '#86efac', hint: '30D+ & 10D+ Outperformer' }
                  : sec.quadrant === 'Improving'
                    ? { fg: '#075985', bg: '#e0f2fe', bd: '#7dd3fc', hint: '30D- Turning Up (10D+)' }
                    : sec.quadrant === 'Weakening'
                      ? { fg: 'var(--blue)', bg: 'var(--raised)', bd: 'var(--border2)', hint: '30D+ Losing Near-Term Pace' }
                      : { fg: '#991b1b', bg: '#fee2e2', bd: '#fca5a5', hint: '30D- & 10D- Underperformer' };
                return E('div', { key: sec.name, style: { background: 'var(--bg)', border: '1px solid var(--border)', borderRadius: 8, padding: '9px 11px' } },
                  E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
                    E('span', { style: { fontSize: '0.80rem', fontWeight: 800, color: 'var(--bright)' } }, sec.name),
E('span', { style: { fontSize: '0.58rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: qMeta.fg, background: qMeta.bg, border: '1px solid ' + qMeta.bd, padding: '1px 6px', borderRadius: 4 } }, sec.quadrant.toUpperCase())
),
E('div', { style: { fontSize: '0.64rem', color: 'var(--muted)', marginBottom: 6 } }, qMeta.hint),
E('div', { style: { display: 'flex', justifyContent: 'space-between', fontFamily: 'var(--font-mono)', fontSize: '0.69rem', paddingTop: 5, borderTop: '1px solid var(--border)' } },
E('span', null, '10D RS: ', E('strong', { style: { color: sec.rs10 >= 0 ? '#16a34a' : '#dc2626' } }, (sec.rs10 >= 0 ? '+' : '') + sec.rs10 + '%')),
E('span', null, '30D RS: ', E('strong', { style: { color: sec.rs30 >= 0 ? '#16a34a' : '#dc2626' } }, (sec.rs30 >= 0 ? '+' : '') + sec.rs30 + '%'))
)
);
})
)
: E('div', { style: { padding: 16, textAlign: 'center', fontSize: '0.74rem', color: 'var(--muted)' } }, 'Sector rotation series loading...')
)
);
}