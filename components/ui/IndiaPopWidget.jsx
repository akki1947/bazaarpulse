import React, { useState, useEffect } from 'react';

const BASE_EPOCH_MS = Date.UTC(2026, 6, 1, 0, 0, 0);
const IND_BASE = 1476625576;
const IND_SEC  = 36050 / 86400;
const WLD_BASE = 8306500000;
const WLD_SEC  = 198500 / 86400;

export default function IndiaPopWidget() {
  const [nowMs, setNowMs] = useState(null);
  useEffect(() => {
    setNowMs(Date.now());
    const id = setInterval(() => setNowMs(Date.now()), 1000);
    return () => clearInterval(id);
  }, []);

  const ms = nowMs || Date.now();
  const elapsed = (ms - BASE_EPOCH_MS) / 1000;
  const indPop = Math.floor(IND_BASE + elapsed * IND_SEC);
  const wldPop = Math.floor(WLD_BASE + elapsed * WLD_SEC);
  const ist = new Date(new Date(ms).toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const secToday = ist.getHours() * 3600 + ist.getMinutes() * 60 + ist.getSeconds();
  const indToday = Math.floor(secToday * IND_SEC);
  const wldToday = Math.floor(secToday * WLD_SEC);

  const E = React.createElement;
  return E('div', { style: { display: 'inline-flex', alignItems: 'center', gap: 10, background: 'var(--raised)', border: '1px solid var(--border)', borderLeft: '2px solid var(--green)', padding: '4px 10px', borderRadius: 3, fontFamily: 'var(--font-mono)', whiteSpace: 'nowrap', flexShrink: 0 } },
    E('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
      E('span', { style: { width: 6, height: 6, borderRadius: '50%', background: 'var(--green)', display: 'inline-block' } }),
      E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, '🇮🇳 India Population:'),
      E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)' } }, indPop.toLocaleString('en-IN')),
      E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--green)' } }, '(+' + indToday.toLocaleString('en-IN') + ')')
    ),
    E('span', { style: { color: 'var(--border2)' } }, '|'),
    E('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 5 } },
      E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, '🌍 World:'),
      E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)' } }, wldPop.toLocaleString('en-US')),
      E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--cyan)' } }, '(+' + wldToday.toLocaleString('en-US') + ')')
    )
  );
}
