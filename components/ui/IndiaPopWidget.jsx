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
  return E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 10, background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--green)', padding: '8px 14px', marginBottom: 14, fontFamily: 'var(--font-mono)' } },
    E('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
      E('span', { style: { width: 7, height: 7, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' } }),
      E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, '🇮🇳 INDIA POPULATION TODAY:'),
      E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 700, color: 'var(--bright)' } }, livePop.toLocaleString('en-IN'))
    ),
    E('div', { style: { display: 'flex', alignItems: 'center', gap: 12, fontSize: 'var(--fs-label)' } },
      E('span', { style: { color: 'var(--green)' } }, '+' + addedToday.toLocaleString('en-IN') + ' today'),
      E('span', { style: { color: 'var(--muted)' } }, 'UN WPP Est.')
    )
  );
}
