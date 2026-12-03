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
    className: 'pop-3d-stage',
    style: {
      display: 'flex',
      alignItems: 'center',
      gap: 10,
      padding: '4px 11px',
      background: 'linear-gradient(180deg, var(--raised) 0%, var(--bg) 100%)',
      border: '1px solid var(--border2)',
      borderTop: '1px solid rgba(255,255,255,0.18)',
      borderBottom: '3px solid var(--border2)',
      borderRadius: 8,
      boxShadow: '0 4px 10px rgba(0,0,0,0.28), inset 0 1px 0 rgba(255,255,255,0.12)',
      transform: 'perspective(520px) rotateX(4deg)',
      transformStyle: 'preserve-3d',
      flexShrink: 0,
    }
  },
    E('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
      E('span', {
        style: {
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 30% 30%, #86efac, var(--green))',
          boxShadow: '0 0 8px var(--green)',
          flexShrink: 0,
        }
      }),
      E('span', { style: { fontSize: '0.68rem', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.04em', textTransform: 'uppercase' } }, 'IN'),
      E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.76rem', fontWeight: 800, color: 'var(--bright)', textShadow: '0 1px 1px rgba(0,0,0,0.35)' } }, indiaStr),
      E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.66rem', fontWeight: 700, color: 'var(--green)' } }, '(' + indiaDelta + ')')
    ),
    E('span', { style: { width: 1, height: 16, background: 'var(--border2)', flexShrink: 0 } }),
    E('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
      E('span', {
        style: {
          width: 8,
          height: 8,
          borderRadius: '50%',
          background: 'radial-gradient(circle at 30% 30%, #93c5fd, var(--blue))',
          boxShadow: '0 0 8px var(--blue)',
          flexShrink: 0,
        }
      }),
      E('span', { style: { fontSize: '0.68rem', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.04em', textTransform: 'uppercase' } }, 'World'),
      E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.76rem', fontWeight: 800, color: 'var(--bright)', textShadow: '0 1px 1px rgba(0,0,0,0.35)' } }, worldStr),
      E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.66rem', fontWeight: 700, color: 'var(--green)' } }, '(' + worldDelta + ')')
    )
  );
}