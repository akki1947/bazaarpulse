import React, { useState } from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());

const STATIC = [
  'NIFTY 50', 'SENSEX', 'NIFTY Bank', 'NIFTY IT',
  'S&P 500', 'NASDAQ', 'USD/INR', 'Gold', 'Crude Brent', 'Bitcoin',
].map(name => ({ name, price: '\u2014', chgText: '0.00%', tone: 'flat' }));

function fmtPrice(q) {
  const p = q.price;
  if (!p) return '\u2014';
  if (q.type === 'forex')     return p.toFixed(4);
  if (q.type === 'crypto')    return '$' + p.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (q.type === 'commodity') return '$' + p.toFixed(2);
  if (p >= 10000) return p.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  if (p >= 100)   return p.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return p.toFixed(2);
}

function fmtChgText(q) {
  if (q.changePct == null) return '0.00%';
  const pct = Number(q.changePct.toFixed(2));
  const sign = pct > 0 ? '+' : '';
  if (q.change != null && Number.isFinite(Number(q.change)) && Number(q.change) !== 0) {
    const absChg = Number(q.change).toFixed(2);
    return (Number(q.change) > 0 ? '+' : '') + absChg + ' (' + sign + pct.toFixed(2) + '%)';
  }
  return sign + pct.toFixed(2) + '%';
}

export default function TickerStrip() {
  const [paused, setPaused] = useState(false);

  const { data } = useSWR('/api/market', fetcher, {
    refreshInterval: 0,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });

  const items = data?.quotes?.length
    ? data.quotes.map(q => {
        const val = q.changePct == null ? 0 : Number(q.changePct.toFixed(2));
        const tone = val > 0 ? 'up' : val < 0 ? 'dn' : 'flat';
        return { name: q.name, price: fmtPrice(q), chgText: fmtChgText(q), tone };
      })
    : STATIC;

  const doubled = [...items, ...items];
  const E = React.createElement;

  return E('div', {
    className: 'ticker-bar',
    style: {
      height: 44,
      background: 'var(--bg)',
      borderBottom: '1px solid var(--border)',
      padding: '0 8px',
      display: 'flex',
      alignItems: 'center',
      position: 'relative',
    },
  },
    E('div', {
      className: 'ticker-scroll',
      style: {
        flex: 1,
        overflow: 'hidden',
        paddingRight: 36,
        WebkitMaskImage: 'linear-gradient(to right, transparent 0%, #000 18px, #000 calc(100% - 44px), transparent 100%)',
        maskImage: 'linear-gradient(to right, transparent 0%, #000 18px, #000 calc(100% - 44px), transparent 100%)',
      },
    },
      E('div', {
        className: 'ticker-track',
        style: {
          display: 'flex',
          alignItems: 'center',
          gap: 10,
          padding: '5px 0',
          animationPlayState: paused ? 'paused' : 'running',
        },
      },
        doubled.map((item, i) => {
          const spineCol = item.tone === 'up' ? '#16a34a' : item.tone === 'dn' ? '#dc2626' : '#64748b';
          const textCol  = item.tone === 'up' ? '#16a34a' : item.tone === 'dn' ? '#dc2626' : 'var(--muted)';

          return E('div', {
            key: i,
            style: {
              display: 'inline-flex',
              alignItems: 'center',
              gap: 10,
              height: 32,
              padding: '0 13px 0 11px',
              background: 'var(--surface)',
              border: '1px solid var(--border)',
              borderLeft: '4px solid ' + spineCol,
              borderRadius: 6,
              boxShadow: '0 1px 2px rgba(0, 0, 0, 0.04)',
              whiteSpace: 'nowrap',
              fontVariantNumeric: 'tabular-nums',
            },
          },
            E('span', {
              style: {
                fontFamily: 'var(--font-sans)',
                fontSize: '0.73rem',
                fontWeight: 800,
                letterSpacing: '0.02em',
                color: 'var(--bright)',
                textTransform: 'uppercase',
              },
            }, item.name),
            E('span', {
              style: {
                fontFamily: 'var(--font-mono)',
                fontSize: '0.75rem',
                fontWeight: 600,
                color: 'var(--body)',
              },
            }, item.price),
            E('span', {
              style: {
                fontFamily: 'var(--font-mono)',
                fontSize: '0.73rem',
                fontWeight: 700,
                color: textCol,
              },
            }, item.chgText)
          );
        })
      )
    ),
    E('button', {
      type: 'button',
      onClick: () => setPaused(p => !p),
      title: paused ? 'Resume Ticker' : 'Pause Ticker',
      style: {
        position: 'absolute',
        right: 10,
        top: '50%',
        transform: 'translateY(-50%)',
        width: 24,
        height: 24,
        borderRadius: '50%',
        background: '#f59e0b',
        border: '2px solid var(--surface)',
        color: '#ffffff',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        boxShadow: '0 2px 6px rgba(245, 158, 11, 0.45)',
        zIndex: 5,
      },
    },
      paused
        ? E('svg', { width: 10, height: 10, viewBox: '0 0 24 24', fill: 'currentColor' },
            E('polygon', { points: '6 4 20 12 6 20 6 4' })
          )
        : E('svg', { width: 10, height: 10, viewBox: '0 0 24 24', fill: 'currentColor' },
            E('rect', { x: 6, y: 5, width: 4, height: 14, rx: 1 }),
            E('rect', { x: 14, y: 5, width: 4, height: 14, rx: 1 })
          )
    )
  );
}