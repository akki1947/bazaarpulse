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
    className: 'bp-pop-card',
    title: 'Real-Time Estimated Demographic Counter (India & World)',
  },
    E('div', { className: 'bp-pop-title-col' },
      E('span', { className: 'bp-pop-pulse' }),
      E('span', { className: 'bp-pop-heading' }, 'Population Today')
    ),
    E('div', { className: 'bp-pop-metric' },
      E('span', { className: 'bp-pop-region' }, '\ud83c\uddee\ud83c\uddf3 INDIA'),
      E('span', { className: 'bp-pop-num' }, indiaStr),
      E('span', { className: 'bp-pop-delta in' }, '\u25b2 ' + indiaDelta)
    ),
    E('span', { className: 'bp-pop-sep' }),
    E('div', { className: 'bp-pop-metric' },
      E('span', { className: 'bp-pop-region' }, '\ud83c\udf10 WORLD'),
      E('span', { className: 'bp-pop-num' }, worldStr),
      E('span', { className: 'bp-pop-delta wd' }, '\u25b2 ' + worldDelta)
    )
  );
}