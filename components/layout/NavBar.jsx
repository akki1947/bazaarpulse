import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import Link from 'next/link';

const TABS = [
  { href: '/',              en: 'News',          hi: '\u0938\u092e\u093e\u091a\u093e\u0930' },
  { href: '/macro',         en: 'Macro',         hi: '\u092e\u0948\u0915\u094d\u0930\u094b' },
  { href: '/micro',         en: 'Startups',      hi: '\u0938\u094d\u091f\u093e\u0930\u094d\u091f\u0905\u092a\u094d\u0938' },
  { href: '/stock-market',  en: 'Stock Market',  hi: '\u0936\u0947\u092f\u0930 \u092c\u093e\u091c\u093e\u0930' },
  { href: '/elections',     en: 'Elections',     hi: '\u091a\u0941\u0928\u093e\u0935' },
  { href: '/government',    en: 'Govt & Policy', hi: '\u0938\u0930\u0915\u093e\u0930' },
  { href: '/world-leaders', en: 'World Leaders', hi: '\u0935\u093f\u0936\u094d\u0935 \u0928\u0947\u0924\u093e' },
  { href: '/warzone',       en: 'War Zone',      hi: '\u092f\u0941\u0926\u094d\u0927 \u0915\u094d\u0937\u0947\u0924\u094d\u0930', alert: true },
  { href: '/ai',            en: 'AI & ML',       hi: '\u090f\u0906\u0908' },
  { href: '/research',      en: 'Reports',       hi: '\u0930\u093f\u092a\u094b\u0930\u094d\u091f' },
  { href: '/utilities',     en: 'Utilities',     hi: '\u0909\u092a\u0915\u0930\u0923' },
  { href: '/knowledge',     en: 'Knowledge',     hi: '\u091c\u094d\u091e\u093e\u0928' },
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
  return E('div', { className: 'navbar-wrap' },
    E('nav', { className: 'navbar', style: { height: 40, padding: '0 14px', gap: 2 } },
      E('button', {
        type: 'button',
        className: 'mob-menu-btn',
        onClick: () => setMenuOpen(prev => !prev),
        'aria-expanded': menuOpen,
      }, menuOpen ? '\u2715 Close' : '\u2630 Sections'),
      TABS.map(t => {
        const isActive = active(t.href);
        const tabStyle = t.alert
          ? {
              color: isActive ? '#ef4444' : '#dc2626',
              borderBottom: isActive ? '2px solid #ef4444' : '2px solid transparent',
              fontWeight: 800,
              display: 'inline-flex',
              alignItems: 'center',
              gap: 6,
            }
          : {
              borderBottom: isActive ? '2px solid #f59e0b' : '2px solid transparent',
            };
        return E(Link, {
          key: t.href,
          href: t.href,
          className: 'nav-tab ' + (isActive ? 'active' : ''),
          style: tabStyle,
        },
          t.alert
            ? E('span', {
                style: {
                  width: 6,
                  height: 6,
                  borderRadius: '50%',
                  background: '#ef4444',
                  display: 'inline-block',
                },
              })
            : null,
          lang === 'hi' ? t.hi : t.en
        );
      })
    ),
    menuOpen
      ? E('div', { className: 'mob-drawer' },
          TABS.map(t => {
            const isActive = active(t.href);
            return E(Link, {
              key: t.href,
              href: t.href,
              onClick: () => setMenuOpen(false),
              className: 'mob-drawer-item ' + (isActive ? 'active' : '') + (t.alert ? ' alert' : ''),
            }, lang === 'hi' ? t.hi : t.en);
          })
        )
      : null
  );
}