import React, { useState, useEffect } from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

function getIstMarketState() {
  const now = new Date();
  const dateLabel = new Intl.DateTimeFormat('en-IN', {
    timeZone: 'Asia/Kolkata',
    weekday: 'short',
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(now);
  const d = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const mins = d.getHours() * 60 + d.getMinutes();
  const wd = d.getDay();
  const isOpen = wd >= 1 && wd <= 5 && mins >= 555 && mins < 930;
  const isPre = wd >= 1 && wd <= 5 && mins >= 540 && mins < 555;
  return {
    dateLabel,
    isOpen,
    sessionText: isOpen ? 'NSE/BSE OPEN' : isPre ? 'NSE/BSE PRE-OPEN' : 'NSE/BSE CLOSED',
  };
}

function buildIndexLine(label, q, isOpen) {
  if (!q || !q.price) return null;
  const priceStr = q.price.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  const pct = Number(q.changePct || 0);
  const absPct = Math.abs(pct).toFixed(2);
  const pts = q.change != null ? Math.abs(Number(q.change)).toLocaleString('en-IN', { maximumFractionDigits: 2 }) : null;
  const verb = pct > 0.05 ? 'rises' : pct < -0.05 ? 'falls' : 'trades flat';
  const sign = pct >= 0 ? '+' : '-';
  const openStr = q.open ? q.open.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : null;
  const prevStr = q.prevClose ? q.prevClose.toLocaleString('en-IN', { maximumFractionDigits: 2 }) : null;
  const statusVerb = isOpen ? 'Trading at ' : 'Closed at ';

  let line = label + ' ' + verb + ' ' + (pts ? (pts + ' pts (') : '(') + sign + absPct + '%) ' + MID_DOT + statusVerb + priceStr;
  if (openStr && prevStr) {
    line += ' (Open: ' + openStr + ' | Prev Close: ' + prevStr + ')';
  } else if (prevStr) {
    line += ' (Prev Close: ' + prevStr + ')';
  }
  return { line, up: pct >= 0 };
}

export default function MarketBrief() {
  const { data: mkt } = useSWR('/api/market', fetcher, { revalidateOnFocus: false });
  const [istState, setIstState] = useState(null);

  useEffect(() => {
    setIstState(getIstMarketState());
  }, []);

  const quotes = mkt?.quotes || [];
  const qMap = Object.fromEntries(quotes.map(q => [q.name, q]));
  const nifty = qMap['NIFTY 50'];
  const sensex = qMap['SENSEX'];

  if (!nifty && !sensex) return null;

  const isOpen = istState ? istState.isOpen : false;
  const dateStr = istState ? istState.dateLabel : 'Today';
  const sessionStr = istState ? istState.sessionText : 'NSE/BSE';

  const niftyInfo = buildIndexLine('NIFTY 50', nifty, isOpen);
  const sensexInfo = buildIndexLine('SENSEX', sensex, isOpen);
  const E = React.createElement;

  return E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--blue)', borderRadius: 6, padding: '10px 14px', marginBottom: 14 } },
    E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 7, fontSize: 'var(--fs-label)' } },
      E('span', { style: { fontWeight: 800, color: 'var(--blue)', letterSpacing: '0.06em' } }, '\u26a1 MARKET BRIEF' + MID_DOT + dateStr),
      E('span', { style: { fontWeight: 800, color: isOpen ? 'var(--green)' : 'var(--muted)', background: 'var(--bg)', border: '1px solid var(--border2)', padding: '2px 8px', borderRadius: 4 } }, sessionStr)
    ),
    E('div', { style: { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 'var(--fs-xs)', color: 'var(--body)', lineHeight: 1.45 } },
      niftyInfo ? E('div', { style: { display: 'flex', alignItems: 'baseline', gap: 7 } },
        E('span', { style: { color: niftyInfo.up ? 'var(--green)' : 'var(--red)', fontWeight: 800 } }, niftyInfo.up ? '\u25b2' : '\u25bc'),
        E('span', { style: { fontWeight: 600, color: 'var(--bright)' } }, niftyInfo.line)
      ) : null,
sensexInfo ? E('div', { style: { display: 'flex', alignItems: 'baseline', gap: 7 } },
E('span', { style: { color: sensexInfo.up ? 'var(--green)' : 'var(--red)', fontWeight: 800 } }, sensexInfo.up ? '\u25b2' : '\u25bc'),
E('span', { style: { fontWeight: 600, color: 'var(--bright)' } }, sensexInfo.line)
) : null
)
);
}