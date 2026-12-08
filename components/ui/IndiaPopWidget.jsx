import React, { useState, useEffect } from 'react';

const INDIA_BASE = 1482190000;
const WORLD_BASE = 8337150000;
const EPOCH_MS = Date.UTC(2026, 11, 2, 0, 0, 0);
const INDIA_PER_SEC = 0.42;
const WORLD_PER_SEC = 2.35;

export default function IndiaPopWidget() {
  const [counts, setCounts] = useState(null);

  useEffect(() => {
    const calc = () => {
      const elapsedSec = Math.max(0, (Date.now() - EPOCH_MS) / 1000);
      const daySec = (Date.now() - new Date().setHours(0, 0, 0, 0)) / 1000;
      return {
        india: Math.floor(INDIA_BASE + elapsedSec * INDIA_PER_SEC),
        indiaToday: Math.floor(daySec * INDIA_PER_SEC),
        world: Math.floor(WORLD_BASE + elapsedSec * WORLD_PER_SEC),
        worldToday: Math.floor(daySec * WORLD_PER_SEC),
      };
    };
    setCounts(calc());
    const id = setInterval(() => setCounts(calc()), 2000);
    return () => clearInterval(id);
  }, []);

  const indiaStr = counts ? counts.india.toLocaleString('en-IN') : '1,48,21,90,000';
  const indiaDelta = counts ? ('+' + counts.indiaToday.toLocaleString('en-IN')) : '+24,800';
  const worldStr = counts ? counts.world.toLocaleString('en-US') : '8,337,150,000';
  const worldDelta = counts ? ('+' + counts.worldToday.toLocaleString('en-US')) : '+137,000';

  const E = React.createElement;
  return E('div', {
    className: 'pop-fashion-pill',
    title: 'Live Estimated Population Counter (India & World)',
    style: {
      display: 'inline-flex',
      alignItems: 'center',
      padding: '1.5px',
      borderRadius: 999,
      background: 'linear-gradient(120deg, #f97316 0%, #eab308 32%, #10b981 66%, #6366f1 100%)',
      flexShrink: 0,
      fontVariantNumeric: 'tabular-nums',
    },
  },
    E('div', {
      style: {
        display: 'inline-flex',
        alignItems: 'center',
        gap: 10,
        height: 29,
        padding: '0 12px',
        borderRadius: 999,
        background: 'var(--surface)',
      },
    },
      E('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
        E('span', {
          style: {
            fontSize: '0.62rem',
            fontWeight: 800,
            letterSpacing: '0.06em',
            padding: '1px 6px',
            borderRadius: 999,
            background: 'linear-gradient(135deg, rgba(249,115,22,0.16), rgba(34,197,94,0.16))',
            color: '#ea580c',
            border: '1px solid rgba(249,115,22,0.28)',
          },
        }, 'IN'),
        E('span', {
          style: {
            fontFamily: 'var(--font-mono)',
            fontSize: '0.73rem',
            fontWeight: 800,
            color: 'var(--bright)',
          },
        }, indiaStr),
        E('span', {
          style: {
            fontFamily: 'var(--font-mono)',
            fontSize: '0.64rem',
            fontWeight: 700,
            padding: '1px 5px',
            borderRadius: 999,
            background: 'rgba(22, 163, 74, 0.12)',
            color: '#16a34a',
          },
        }, indiaDelta)
      ),
      E('span', {
        style: {
          width: 1,
          height: 15,
          background: 'linear-gradient(180deg, transparent, var(--border2), transparent)',
          flexShrink: 0,
        },
      }),
      E('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
        E('span', {
          style: {
            fontSize: '0.62rem',
            fontWeight: 800,
            letterSpacing: '0.06em',
            padding: '1px 6px',
            borderRadius: 999,
            background: 'linear-gradient(135deg, rgba(99,102,241,0.16), rgba(14,165,233,0.16))',
            color: '#4f46e5',
            border: '1px solid rgba(99,102,241,0.28)',
          },
        }, 'WORLD'),
        E('span', {
          style: {
            fontFamily: 'var(--font-mono)',
            fontSize: '0.73rem',
            fontWeight: 800,
            color: 'var(--bright)',
          },
        }, worldStr),
        E('span', {
          style: {
            fontFamily: 'var(--font-mono)',
fontSize: '0.64rem',
fontWeight: 700,
padding: '1px 5px',
borderRadius: 999,
background: 'rgba(14, 165, 233, 0.12)',
color: '#0284c7',
},
}, worldDelta)
)
)
);
}