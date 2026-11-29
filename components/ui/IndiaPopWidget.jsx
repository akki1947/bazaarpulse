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
  return E('div', { style: { display: 'inline-flex', alignItems: 'center', gap: 8, background: 'var(--raised)', border: '1px solid var(--border)', borderLeft: '2px solid var(--green)', padding: '4px 10px', borderRadius: 3, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', flexShrink: 0 } },
    E('span', { style: { width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' } }),
    E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, '🇮🇳 India Population:'),
    E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)' } }, livePop.toLocaleString('en-IN')),
    E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--green)' } }, '(+' + addedToday.toLocaleString('en-IN') + ')')
  );
}
