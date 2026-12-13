import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';
const NAV_GROUPS = [
{
section: 'BRIEFING',
items: [
{ href: '/',              icon: '\u26a1', en: 'News Wire',     hi: '\u0938\u092e\u093e\u091a\u093e\u0930' },
],
},
{
section: 'MARKETS & ECONOMY',
items: [
{ href: '/stock-market',  icon: '\ud83d\udcc8', en: 'Stock Market',  hi: '\u0936\u0947\u092f\u0930 \u092c\u093e\u091c\u093e\u0930' },
      { href: '/funds',         icon: '\ud83d\udcca', en: 'ETFs & Funds',  hi: '\u0908\u091f\u0940\u090f\u092b \u0914\u0930 \u092b\u0902\u0921' },
{ href: '/macro',         icon: '\ud83c\udfe6', en: 'Macro & RBI',   hi: '\u092e\u0948\u0915\u094d\u0930\u094b' },
{ href: '/micro',         icon: '\ud83d\ude80', en: 'Startups & VC', hi: '\u0938\u094d\u091f\u093e\u0930\u094d\u091f\u0905\u092a\u094d\u0938' },
],
},
{
section: 'POLICY & GEOPOLITICS',
items: [
{ href: '/government',    icon: '\ud83c\udfdb\ufe0f', en: 'Govt & Policy', hi: '\u0938\u0930\u0915\u093e\u0930' },
{ href: '/elections',     icon: '\ud83d\uddf3\ufe0f', en: 'Elections',     hi: '\u091a\u0941\u0928\u093e\u0935' },
{ href: '/world-leaders', icon: '\ud83c\udf10', en: 'World Leaders', hi: '\u0935\u093f\u0936\u094d\u0935 \u0928\u0947\u0924\u093e' },
{ href: '/warzone',       icon: '\u26a0\ufe0f', en: 'War Zone',      hi: '\u092f\u0941\u0926\u094d\u0927 \u0915\u094d\u0937\u0947\u0924\u094d\u0930', alert: true },
],
},
{
section: 'INTELLIGENCE & TOOLS',
items: [
{ href: '/ai',            icon: '\ud83e\udd16', en: 'AI & ML',       hi: '\u090f\u0906\u0908' },
{ href: '/research',      icon: '\ud83d\udcd1', en: 'Reports',       hi: '\u0930\u093f\u092a\u094b\u0930\u094d\u091f' },
{ href: '/utilities',     icon: '\ud83e\uddee', en: 'Utilities',     hi: '\u0909\u092a\u0915\u0930\u0923' },
{ href: '/knowledge',     icon: '\ud83d\udcda', en: 'Knowledge',     hi: '\u091c\u094d\u091e\u093e\u0928' },
],
},
];
export default function NavBar({ lang = 'en' }) {
const { pathname } = useRouter();
const [menuOpen, setMenuOpen] = useState(false);
useEffect(() => {
setMenuOpen(false);
}, [pathname]);
const active = href =>
href === '/'
? pathname === '/'
: pathname.startsWith(href) ||
(href === '/stock-market' && (pathname.startsWith('/ipo') || pathname.startsWith('/calendar'))) ||
(href === '/micro' && pathname.startsWith('/startups'));
const E = React.createElement;
return E(React.Fragment, null,
E('div', { className: 'mob-nav-strip' },
E('button', {
type: 'button',
className: 'mob-menu-btn',
onClick: () => setMenuOpen(prev => !prev),
'aria-expanded': menuOpen,
}, menuOpen ? '\u2715 Close Sections' : '\u2630 Browse All Sections'),
menuOpen
? E('div', { className: 'mob-drawer' },
NAV_GROUPS.flatMap(g => g.items).map(t => {
const isActive = active(t.href);
return E(Link, {
key: t.href,
href: t.href,
onClick: () => setMenuOpen(false),
className: 'mob-drawer-item ' + (isActive ? 'active' : '') + (t.alert ? ' alert' : ''),
},
E('span', { style: { marginRight: 7 } }, t.icon),
lang === 'hi' ? t.hi : t.en
);
})
)
: null
),
E('aside', { className: 'bp-left-rail', 'aria-label': 'Workspace Sections' },
NAV_GROUPS.map((grp, gIdx) =>
E('div', { key: grp.section, className: 'bp-rail-group', style: { marginTop: gIdx > 0 ? 15 : 0 } },
E('div', { className: 'bp-rail-heading' }, grp.section),
grp.items.map(t => {
const isActive = active(t.href);
return E(Link, {
key: t.href,
href: t.href,
className: 'bp-rail-link' + (isActive ? ' active' : '') + (t.alert ? ' alert' : ''),
},
E('span', { className: 'bp-rail-icon' }, t.icon),
E('span', { className: 'bp-rail-text' }, lang === 'hi' ? t.hi : t.en),
t.alert ? E('span', { className: 'bp-rail-pulse' }) : null
);
})
)
),
E('div', { className: 'bp-rail-footer' },
E('div', { style: { fontWeight: 800, color: 'var(--bright)', marginBottom: 2 } }, 'SOVEREIGN DESK'),
E('div', null, 'Multi-Asset Wire · Live Telemetry')
)
)
);
}