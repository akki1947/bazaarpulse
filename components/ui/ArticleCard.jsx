import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import { formatDistanceToNow } from 'date-fns';
import cats from '../../data/categories.json';
import {
isTickerWatched,
toggleWatchTicker,
subscribeWatchlist,
} from '../../lib/watchlist';
const catMap = Object.fromEntries(cats.categories.map(c => [c.id, c]));
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');
function SentimentBadge({ sentiment }) {
if (!sentiment || sentiment === 'NEUTRAL') return null;
const isBull = sentiment === 'BULLISH';
const style = {
fontSize: 'var(--fs-label)',
fontWeight: 700,
letterSpacing: '0.06em',
padding: '2px 7px',
borderRadius: 3,
color: isBull ? 'var(--green)' : 'var(--red)',
background: isBull ? 'rgba(63,185,80,0.12)' : 'rgba(248,81,73,0.12)',
border: '1px solid ' + (isBull ? 'var(--green)' : 'var(--red)'),
};
return React.createElement('span', { style }, isBull ? '\u25b2 BULLISH' : '\u25bc BEARISH');
}
function TickerPills({ tickers = [], onTickerClick, watchedSet }) {
if (!tickers || tickers.length === 0) return null;
const E = React.createElement;
return E(
'div',
{ style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginTop: 8 } },
tickers.map(t => {
const watched = watchedSet ? watchedSet.has(t) : false;
return E(
'span',
{
key: t,
style: {
display: 'inline-flex',
alignItems: 'center',
background: watched ? 'rgba(198,248,6,0.14)' : 'rgba(88,166,255,0.1)',
border: '1px solid ' + (watched ? 'var(--blue)' : 'rgba(88,166,255,0.35)'),
borderRadius: 4,
overflow: 'hidden',
}
},
E(
'button',
{
type: 'button',
onClick: e => { e.preventDefault(); if (onTickerClick) onTickerClick(t); },
title: 'Filter feed by $' + t,
style: {
fontSize: 'var(--fs-label)',
fontFamily: 'var(--font-mono)',
fontWeight: 700,
color: 'var(--blue)',
background: 'transparent',
border: 'none',
padding: '2px 6px',
},
},
'$' + t
),
E(
'button',
{
type: 'button',
onClick: e => { e.preventDefault(); e.stopPropagation(); toggleWatchTicker(t); },
title: watched ? ('Remove $' + t + ' from Watchlist') : ('Add $' + t + ' to Watchlist'),
'aria-label': watched ? ('Remove $' + t + ' from Watchlist') : ('Add $' + t + ' to Watchlist'),
style: {
fontSize: '0.72rem',
color: watched ? 'var(--yellow)' : 'var(--muted)',
background: 'transparent',
border: 'none',
borderLeft: '1px solid var(--border)',
padding: '2px 5px',
lineHeight: 1,
},
},
watched ? '\u2605' : '\u2606'
)
);
})
);
}
function BrandIcon({ d, fill }) {
return React.createElement(
'svg',
{ width: 13, height: 13, viewBox: '0 0 24 24', fill, style: { display: 'block' } },
React.createElement('path', { d })
);
}
function ShareBar({ title }) {
const slug = encodeURIComponent((title || '').replace(/[^a-zA-Z0-9\s]/g, ' ').trim().split(/\s+/).slice(0, 5).join(' '));
const shareUrl = PROTO + ['bazaarpulse','vercel','app'].join('.') + '/?q=' + slug;
const text = (title || 'BazaarPulse Market Alert') + ' \u2014 via BazaarPulse';
const encUrl = encodeURIComponent(shareUrl);
const encText = encodeURIComponent(text);
const encFull = encodeURIComponent(text + ' ' + shareUrl);
const targets = [
{
id: 'wa',
label: 'Share on WhatsApp',
col: '#25D366',
href: PROTO + ['api','whatsapp','com'].join('.') + '/send?text=' + encFull,
d: 'M12.04 2C6.58 2 2.13 6.45 2.13 11.91c0 1.75.46 3.45 1.32 4.95L2.05 22l5.25-1.38c1.45.79 3.08 1.21 4.74 1.21 5.46 0 9.91-4.45 9.91-9.91C21.95 6.45 17.5 2 12.04 2zm5.82 14.01c-.24.68-1.41 1.3-1.95 1.38-.5.08-1.13.11-1.82-.11-.42-.13-.96-.31-1.65-.61-2.9-1.25-4.79-4.17-4.94-4.36-.14-.19-1.18-1.57-1.18-3 0-1.43.75-2.13 1.01-2.42.27-.29.58-.36.78-.36.19 0 .39 0 .56.01.18.01.42-.07.66.5.24.58.83 2.02.9 2.17.07.14.12.31.02.5-.1.19-.14.31-.29.48-.14.17-.3.38-.43.51-.14.14-.29.3-.13.58.17.29.74 1.22 1.59 1.98 1.09.97 2.01 1.27 2.3 1.42.29.14.46.12.63-.07.17-.19.72-.84.91-1.13.19-.29.39-.24.65-.14.27.1 1.69.8 1.98.94.29.14.48.22.55.34.07.12.07.69-.17 1.37z'
},
{
id: 'tg',
label: 'Share on Telegram',
col: '#26A5E4',
href: PROTO + ['t','me'].join('.') + '/share/url?url=' + encUrl + '&text=' + encText,
d: 'M11.944 0A12 12 0 0 0 0 12a12 12 0 0 0 12 12 12 12 0 0 0 12-12A12 12 0 0 0 12 0a12 12 0 0 0-.056 0zm4.962 7.224c.1-.002.321.023.465.14a.506.506 0 0 1 .171.325c.016.093.036.306.02.472-.18 1.898-.962 6.502-1.36 8.627-.168.9-.499 1.201-.82 1.23-.696.065-1.225-.46-1.9-.902-1.056-.693-1.653-1.124-2.678-1.8-1.185-.78-.417-1.21.258-1.91.177-.184 3.247-2.977 3.307-3.23.007-.032.014-.15-.056-.212s-.174-.041-.249-.024c-.106.024-1.793 1.14-5.061 3.345-.48.33-.913.49-1.302.48-.428-.008-1.252-.241-1.865-.44-.752-.245-1.349-.374-1.297-.789.027-.216.325-.437.893-.663 3.498-1.524 5.83-2.529 6.998-3.014 3.332-1.386 4.025-1.627 4.476-1.635z'
},
{
id: 'fb',
label: 'Share on Facebook',
col: '#1877F2',
href: PROTO + W3 + ['facebook','com'].join('.') + '/sharer/sharer.php?u=' + encUrl,
d: 'M22 12c0-5.52-4.48-10-10-10S2 6.48 2 12c0 4.84 3.44 8.87 8 9.8V15H8v-3h2V9.5C10 7.57 11.57 6 13.5 6H16v3h-2c-.55 0-1 .45-1 1v2h3v3h-3v6.95c5.05-.5 9-4.76 9-9.95z'
},
{
id: 'x',
label: 'Share on X',
col: 'var(--bright)',
href: PROTO + ['x','com'].join('.') + '/intent/tweet?text=' + encText + '&url=' + encUrl,
d: 'M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z'
},
];
const E = React.createElement;
return E(
'div',
{ style: { display: 'inline-flex', alignItems: 'center', gap: 6 } },
targets.map(t =>
E(
'a',
{
key: t.id,
href: t.href,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
title: t.label,
'aria-label': t.label,
onClick: e => {
e.preventDefault();
e.stopPropagation();
if (typeof window !== 'undefined') {
window.open(t.href, '_blank', 'noopener,noreferrer');
}
},
style: {
display: 'inline-flex',
alignItems: 'center',
justifyContent: 'center',
width: 24,
height: 24,
background: 'var(--raised)',
border: '1px solid var(--border)',
borderRadius: 4,
cursor: 'pointer',
},
},
E(BrandIcon, { d: t.d, fill: t.col })
)
)
);
}
export default function ArticleCard({ article, hero = false, onTickerClick }) {
const [open, setOpen] = useState(false);
const [watchedSet, setWatchedSet] = useState(new Set());
const router = useRouter();
const { pathname } = router;
const { title, desc, link, pub, source, category, severity, impact, tickers, sentiment } = article;
useEffect(() => {
const sync = () => {
const next = new Set();
for (const t of (tickers || [])) {
if (isTickerWatched(t)) next.add(t);
}
setWatchedSet(next);
};
sync();
return subscribeWatchlist(sync);
}, [tickers]);
const cat = catMap[category];
const ago = pub ? formatDistanceToNow(new Date(pub), { addSuffix: true }) : '';
const allowRetailImpact = Boolean(impact) && (pathname === '/macro' || pathname.startsWith('/macro/') || pathname === '/government' || pathname.startsWith('/government/'));
const handleTicker = onTickerClick || (t => router.push('/?ticker=' + encodeURIComponent(t)));
const E = React.createElement;
if (hero) {
return E('div', { className: 'hero-card ' + severity },
E('div', { className: 'hero-eye', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 } },
E('span', null, (severity === 'CRITICAL' ? '\u26a1 Breaking' : '\u2605 Top Story') + ' \u00b7 ' + (cat?.icon || '') + ' ' + (cat?.label || '')),
E(SentimentBadge, { sentiment })
),
E('a', { href: link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'hero-title', style: { display: 'block' } }, title),
desc && !desc.toLowerCase().startsWith((title || '').toLowerCase().slice(0, 32)) ? E('div', { className: 'hero-desc' }, desc.slice(0, 240) + (desc.length > 240 ? '\u2026' : '')) : null,
E(TickerPills, { tickers, onTickerClick: handleTicker, watchedSet }),
E('div', { className: 'hero-footer', style: { marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 } },
E('span', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
E('span', { className: 'badge badge-' + severity }, severity),
E('span', { style: { color: 'var(--muted)' } }, source + ' \u00b7 ' + ago)
),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 10 } },
E(ShareBar, { title }),
E('a', { href: link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'hero-read' }, 'Full story \u2192')
)
),
allowRetailImpact ? E('div', { className: 'impact-box ' + severity, style: { marginTop: 12 } },
E('div', { className: 'impact-lbl' }, '\ud83d\udca1 Retail Investor Impact'),
impact
) : null
);
}
return E('div', { className: 'acard' },
E('div', null,
E('div', { className: 'acard-badges' },
E('span', { className: 'badge badge-' + severity }, severity),
E(SentimentBadge, { sentiment }),
cat ? E('span', { className: 'cat-tag' }, cat.icon + ' ' + cat.label) : null,
E('span', { style: { marginLeft: 'auto' }, className: 'acard-meta' }, source + ' \u00b7 ' + ago)
),
E('a', { href: link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'acard-title', style: { display: 'block' } }, title),
desc && desc.length > 20 && !desc.toLowerCase().startsWith((title || '').toLowerCase().slice(0, 32)) ? E('div', { className: 'acard-desc' }, desc.slice(0, 150) + (desc.length > 150 ? '\u2026' : '')) : null,
E(TickerPills, { tickers, onTickerClick: handleTicker, watchedSet })
),
E('div', { style: { marginTop: 'auto' } },
E('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 12, paddingTop: 8, borderTop: '1px solid var(--border)' } },
allowRetailImpact ? E('button', { className: 'impact-toggle', style: { marginTop: 0 }, onClick: () => setOpen(v => !v) },
E('span', null, open ? '\u25b2' : '\u25bc'),
' Retail Impact'
) : E('span', { style: { fontSize: '0.66rem', fontWeight: 700, color: 'var(--dim)', letterSpacing: '0.05em', textTransform: 'uppercase' } }, 'Verified Wire'),
E(ShareBar, { title })
),
allowRetailImpact && open ? E('div', { className: 'impact-box ' + severity },
E('div', { className: 'impact-lbl' }, '\ud83d\udca1 What this means for you'),
impact
) : null
)
);
}