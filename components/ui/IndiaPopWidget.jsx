import React, { useState, useEffect } from 'react';

const BASE_EPOCH_MS = Date.UTC(2026, 6, 1, 0, 0, 0);
const BASE_POP = 1476625576;
const PER_SEC = 36050 / 86400;

export default function IndiaPopWidget() {
  const [nowMs, setNowMs] = useState(null);
  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const ms = nowMs || Date.now();
  const livePop = Math.floor(BASE_POP + ((ms - BASE_EPOCH_MS) / 1000) * PER_SEC);
  const ist = new Date(new Date(ms).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const addedToday = Math.floor((ist.getHours() * 3600 + ist.getMinutes() * 60 + ist.getSeconds()) * PER_SEC);

  const E = React.createElement;
  return E('div', { className: 'widget' },
    E('div', { className: 'w-head', style: { justifyContent: 'space-between' } }, E('span', null, '🇮🇳 India Population Today'), E('span', { style: { color: 'var(--green)' } }, 'LIVE')),
    E('div', { className: 'w-body' },
      E('div', { style: { fontSize: 'var(--fs-lg)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-mono)' } }, livePop.toLocaleString('en-IN')),
      E('div', { style: { display: 'flex', justifyContent: 'space-between', marginTop: 6, fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, E('span', null, '+' + addedToday.toLocaleString('en-IN') + ' today'), E('span', null, 'UN Est.'))
    )
  );
}
