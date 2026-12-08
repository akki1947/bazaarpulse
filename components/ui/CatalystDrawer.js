import React, { useState, useEffect } from 'react';
import useSWR from 'swr';
import { getWatchedTickers, toggleWatchTicker, subscribeWatchlist } from '../../lib/watchlist';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';
function formatTimeAgo(iso) {
const ts = new Date(iso || 0).getTime();
if (Number.isNaN(ts)) return '';
const mins = Math.max(1, Math.round((Date.now() - ts) / 60000));
if (mins < 60) return mins + 'm ago';
const hrs = Math.round(mins / 60);
if (hrs < 24) return hrs + 'h ago';
return Math.round(hrs / 24) + 'd ago';
}
export default function CatalystDrawer({ symbol, localArticles = new Array(), onClose }) {
const [watched, setWatched] = useState(false);
useEffect(() => {
if (!symbol) return;
const sync = () => setWatched(getWatchedTickers().includes(symbol));
sync();
return subscribeWatchlist(sync);
}, [symbol]);
const { data, isLoading } = useSWR(
symbol ? ('/api/catalyst?symbol=' + encodeURIComponent(symbol)) : null,
fetcher,
{ refreshInterval: 30 * 1000, revalidateOnFocus: true, dedupingInterval: 15 * 1000 }
);
if (!symbol) return null;
const E = React.createElement;
const q = data?.quote || null;
const catalysts = Array.isArray(data?.catalysts) && data.catalysts.length > 0
? data.catalysts
: localArticles.slice(0, 6).map((a, idx) => ({
id: a.id || idx,
title: a.title,
link: a.link,
source: a.source || 'Feed',
pub: a.pub,
tag: 'MARKET NEWS',
tagColor: '#f59e0b',
sentiment: a.sentiment || 'NEUTRAL',
}));
const isUp = q ? q.change >= 0 : true;
const volHot = q && q.volRatio >= 1.5;
return E('div', {
style: {
background: 'var(--raised)',
border: '1px solid #f59e0b',
borderTop: '4px solid #f59e0b',
borderRadius: 10,
padding: '14px 16px',
marginBottom: 18,
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', flexWrap: 'wrap', gap: 10, marginBottom: 10 } },
E('div', { style: { minWidth: 0 } },
E('div', { style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 8, marginBottom: 3 } },
E('span', { style: { fontSize: '0.66rem', fontWeight: 800, color: '#f59e0b', letterSpacing: '0.08em', textTransform: 'uppercase' } }, '\u26a1 WHY IS THIS STOCK MOVING?'),
q?.exchange ? E('span', { style: { fontSize: '0.62rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--muted)', background: 'var(--surface)', border: '1px solid var(--border2)', padding: '1px 6px', borderRadius: 4 } }, q.exchange) : null
),
E('div', { style: { fontFamily: 'var(--font-display)', fontSize: '1.08rem', fontWeight: 800, color: 'var(--bright)' } },
'$' + symbol + (data?.companyName && data.companyName !== symbol ? (MID_DOT + data.companyName) : '')
)
),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
E('button', {
type: 'button',
onClick: () => toggleWatchTicker(symbol, { symbol, name: data?.companyName || symbol, exchange: q?.exchange || 'NSE' }),
className: 'tb-btn',
style: watched
? { background: '#f59e0b', color: '#111827', borderColor: '#f59e0b', fontWeight: 800, fontSize: '0.70rem' }
: { fontSize: '0.70rem' },
}, watched ? '\u2605 Watching' : '+ Watchlist'),
E('button', {
type: 'button',
onClick: onClose,
className: 'tb-btn',
style: { fontSize: '0.70rem', color: '#f59e0b', borderColor: '#f59e0b' },
}, '\u00d7 Close')
)
),
isLoading && !q
? E('div', { className: 'skel', style: { height: 56, marginBottom: 10 } })
: q
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(135px, 1fr))', gap: 8, marginBottom: 10 } },
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderRadius: 7, padding: '8px 10px' } },
E('div', { style: { fontSize: '0.62rem', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.05em' } }, 'LAST PRICE (LTP)'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '1.05rem', fontWeight: 800, color: 'var(--bright)' } }, '\u20b9' + q.price.toLocaleString('en-IN')),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.70rem', fontWeight: 800, color: isUp ? 'var(--green)' : 'var(--red)' } },
(isUp ? '\u25b2 +' : '\u25bc ') + q.change.toFixed(2) + ' (' + (isUp ? '+' : '') + q.changePct.toFixed(2) + '%)'
)
),
E('div', { style: { background: 'var(--surface)', border: '1px solid ' + (volHot ? '#f59e0b' : 'var(--border2)'), borderRadius: 7, padding: '8px 10px' } },
E('div', { style: { fontSize: '0.62rem', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.05em' } }, 'VOLUME SPIKE'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '1.05rem', fontWeight: 800, color: volHot ? '#f59e0b' : 'var(--bright)' } }, q.volRatio + 'x Avg'),
E('div', { style: { fontSize: '0.66rem', color: 'var(--muted)' } }, volHot ? 'Unusual institutional activity' : 'Normal 20D volume')
),
(q.dayLow !== null && q.dayHigh !== null)
? E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderRadius: 7, padding: '8px 10px' } },
E('div', { style: { fontSize: '0.62rem', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.05em' } }, 'DAY RANGE'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.84rem', fontWeight: 800, color: 'var(--bright)', marginTop: 2 } },
'\u20b9' + q.dayLow.toLocaleString('en-IN') + ' - \u20b9' + q.dayHigh.toLocaleString('en-IN')
),
(q.low30d !== null && q.high30d !== null)
? E('div', { style: { fontSize: '0.64rem', color: 'var(--muted)', marginTop: 2 } }, '30D: ' + q.low30d.toLocaleString('en-IN') + ' - ' + q.high30d.toLocaleString('en-IN'))
: null
)
: null
)
: null,
data?.whySummary
? E('div', {
style: {
background: 'var(--surface)',
border: '1px solid var(--border2)',
borderLeft: '3px solid #f59e0b',
borderRadius: 6,
padding: '8px 11px',
fontSize: 'var(--fs-xs)',
color: 'var(--bright)',
lineHeight: 1.45,
marginBottom: catalysts.length > 0 ? 10 : 0,
}
}, data.whySummary)
: null,
catalysts.length > 0
? E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 7, padding: '6px 11px' } },
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, color: 'var(--muted)', letterSpacing: '0.07em', textTransform: 'uppercase', padding: '4px 0 6px', borderBottom: '1px solid var(--border)' } }, 'Recent Company Catalysts & Filings'),
catalysts.slice(0, 5).map((c, idx, arr) =>
E('a', {
key: c.id || idx,
href: c.link,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
style: {
display: 'block',
padding: '8px 0',
borderBottom: idx < arr.length - 1 ? '1px solid var(--border)' : 'none',
}
},
E('div', { style: { display: 'flex', alignItems: 'center', flexWrap: 'wrap', gap: 6, marginBottom: 3 } },
E('span', { style: { fontSize: '0.60rem', fontWeight: 800, letterSpacing: '0.05em', color: '#111827', background: c.tagColor || '#f59e0b', padding: '1px 6px', borderRadius: 3 } }, c.tag),
E('span', { style: { fontSize: '0.64rem', color: 'var(--muted)' } }, c.source + MID_DOT + formatTimeAgo(c.pub))
),
E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.38 } }, c.title)
)
)
)
: null
);
}