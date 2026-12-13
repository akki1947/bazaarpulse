import React, { useState, useEffect, useRef } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';

const E = React.createElement;

export default function Topbar({ isDark, onThemeToggle, lang, onLangToggle, articles = [] }) {
  const [time, setTime] = useState('--:--:--');
  const [status, setStatus] = useState({ open: false, label: 'NSE/BSE CLOSED' });
  const [query, setQuery] = useState('');
  const [results, setResults] = useState([]);
  const [showRes, setShowRes] = useState(false);
  const searchRef = useRef(null);
  const router = useRouter();

  useEffect(() => {
    const tick = () => {
      const now = new Date();
      const ist = new Intl.DateTimeFormat('en-IN', {
        timeZone: 'Asia/Kolkata',
        hour: '2-digit',
        minute: '2-digit',
        second: '2-digit',
        hour12: false,
      }).format(now);
      setTime(ist);
      const d = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
      const mins = d.getHours() * 60 + d.getMinutes();
      const wd = d.getDay();
      const open = wd >= 1 && wd <= 5 && mins >= 555 && mins < 930;
      const pre = wd >= 1 && wd <= 5 && mins >= 540 && mins < 555;
      setStatus({ open, label: open ? 'NSE/BSE OPEN' : pre ? 'PRE-OPEN' : 'NSE/BSE CLOSED' });
    };
    tick();
    const id = setInterval(tick, 1000);
    return () => clearInterval(id);
  }, []);

  useEffect(() => {
    if (!query.trim() || query.length < 2) {
      setResults([]);
      setShowRes(false);
      return;
    }
    const q = query.toLowerCase();
    const hits = articles
      .filter(
        a =>
          a.title?.toLowerCase().includes(q) ||
          a.source?.toLowerCase().includes(q) ||
          a.category?.toLowerCase().includes(q) ||
          (a.tickers || []).some(t => t.toLowerCase().includes(q.replace(/^\$/, '')))
      )
      .slice(0, 6);
    setResults(hits);
    setShowRes(true);
  }, [query, articles]);

  useEffect(() => {
    const handler = e => {
      if (!searchRef.current?.contains(e.target)) setShowRes(false);
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  useEffect(() => {
    const handler = e => {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        searchRef.current?.querySelector('input')?.focus();
      }
    };
    document.addEventListener('keydown', handler);
    return () => document.removeEventListener('keydown', handler);
  }, []);

  const SEV_COL = { CRITICAL: 'var(--red)', MAJOR: 'var(--blue)', MINOR: 'var(--dim)' };
  const cleanTickerCandidate = query.trim().toUpperCase().replace(/^\$/, '');
  const looksLikeTicker = /^[A-Z0-9&-]{2,14}$/.test(cleanTickerCandidate) && !['THE', 'AND', 'FOR', 'NEWS', 'INDIA', 'MARKET', 'STOCK', 'BANK'].includes(cleanTickerCandidate);

  const pulseLogoSvg = E('svg', {
    width: 18,
    height: 18,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: '#ffffff',
    strokeWidth: 2.6,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
    E('polyline', { points: '22 12 18 12 15 21 9 3 6 12 2 12' })
  );

  const searchIcon = E('svg', {
    width: 14,
    height: 14,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    style: { position: 'absolute', left: 12, color: 'rgba(255,255,255,0.85)', pointerEvents: 'none' },
  },
    E('circle', { cx: 11, cy: 11, r: 8 }),
    E('line', { x1: 21, y1: 21, x2: 16.65, y2: 16.65 })
  );

  const sunIcon = E('svg', {
    width: 13,
    height: 13,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
    E('circle', { cx: 12, cy: 12, r: 4 }),
    E('path', { d: 'M12 2v2M12 20v2M4.93 4.93l1.41 1.41M17.66 17.66l1.41 1.41M2 12h2M20 12h2M6.34 17.66l-1.41 1.41M19.07 4.93l-1.41 1.41' })
  );

  const moonIcon = E('svg', {
    width: 13,
    height: 13,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
  },
    E('path', { d: 'M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z' })
  );

  return E('header', { className: 'topbar bp-exec-header' },
    E('div', { className: 'bp-exec-header-inner' },
      E(Link, { href: '/', className: 'bp-brand-zone' },
        E('div', {
          style: {
            width: 34,
            height: 34,
            background: '#1d4ed8',
            border: '1px solid rgba(255,255,255,0.42)',
            display: 'flex',
            alignItems: 'center',
            justifyContent: 'center',
            borderRadius: 8,
            flexShrink: 0,
            boxShadow: '0 3px 10px rgba(15, 23, 42, 0.24)',
          },
        },
          E('span', {
            style: {
              fontFamily: 'var(--font-display)',
              fontWeight: 900,
              fontSize: '1.08rem',
              color: '#ffffff',
              lineHeight: 1,
              letterSpacing: '-0.03em',
            },
          }, 'B')
        ),
        E('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
          E('div', { className: 'bp-brand-title', style: { textShadow: 'none' } },
            E('span', { className: 'bp-word-bazaar' }, 'Bazaar'),
            E('span', { className: 'bp-word-pulse' }, 'Pulse')
          ),
          E('div', { className: 'bp-brand-sub' }, 'India \u00b7 Markets')
        )
      ),
      E('div', { ref: searchRef, className: 'tb-search bp-center-spotlight' },
        E('div', { style: { position: 'relative', display: 'flex', alignItems: 'center', width: '100%' } },
          searchIcon,
          E('input', {
            type: 'text',
            placeholder: 'Search headlines, $TICKER, sectors, RBI...',
            value: query,
            onChange: e => setQuery(e.target.value),
            onFocus: () => query.trim().length >= 2 && setShowRes(true),
            onKeyDown: e => {
              if (e.key === 'Enter' && query.trim()) {
                setShowRes(false);
                if (query.trim().startsWith('$') && looksLikeTicker) {
                  router.push('/stock-market?ticker=' + encodeURIComponent(cleanTickerCandidate));
                } else {
                  router.push('/?q=' + encodeURIComponent(query.trim()));
                }
              }
              if (e.key === 'Escape') setShowRes(false);
            },
          }),
          query
            ? E('button', {
                type: 'button',
                onClick: () => {
                  setQuery('');
                  setShowRes(false);
                },
                style: {
                  position: 'absolute',
                  right: 10,
                  top: '50%',
                  transform: 'translateY(-50%)',
                  background: 'none',
                  border: 'none',
                  color: '#ffffff',
                  fontSize: '0.95rem',
                  lineHeight: 1,
                },
              }, '\u00d7')
            : E('kbd', { className: 'bp-kbd-cap' }, '\u2318K')
        ),
        showRes
          ? E('div', {
              className: 'tb-search-dropdown',
              style: {
                position: 'absolute',
                top: 'calc(100% + 8px)',
                left: 0,
                right: 0,
                background: 'var(--surface)',
                border: '1px solid var(--border2)',
                borderTop: '3px solid var(--blue)',
                borderRadius: 11,
                boxShadow: '0 18px 40px rgba(0,0,0,0.32)',
                zIndex: 250,
                maxHeight: 380,
                overflowY: 'auto',
              },
            },
              looksLikeTicker
                ? E('button', {
                    type: 'button',
                    onClick: () => {
                      setShowRes(false);
                      setQuery('');
                      router.push('/stock-market?ticker=' + encodeURIComponent(cleanTickerCandidate));
                    },
                    style: {
                      width: '100%',
                      textAlign: 'left',
                      padding: '10px 14px',
                      background: 'var(--raised)',
                      border: 'none',
                      borderBottom: '1px solid var(--border)',
                      display: 'flex',
                      alignItems: 'center',
                      justifyContent: 'space-between',
                      color: 'var(--blue)',
                      fontSize: '0.76rem',
                      fontWeight: 800,
                    },
                  },
                    E('span', null, '\ud83d\udcc8 Open $' + cleanTickerCandidate + ' Stock Catalyst & Price Profile'),
                    E('span', null, '\u2192')
                  )
                : null,
              results.length === 0 && !looksLikeTicker
                ? E('div', { style: { padding: '14px', fontSize: '0.76rem', color: 'var(--muted)', textAlign: 'center' } }, 'No instant matches for "' + query.trim() + '" \u2014 press Enter to filter feed.')
                : null,
              results.map(a =>
                E('a', {
                  key: a.id,
                  href: a.link,
                  target: '_blank',
                  rel: 'noopener noreferrer',
                  onClick: () => {
                    setShowRes(false);
                    setQuery('');
                  },
                  style: {
                    display: 'block',
                    padding: '10px 14px',
                    borderBottom: '1px solid var(--border)',
                    textDecoration: 'none',
                  },
                  onMouseEnter: e => (e.currentTarget.style.background = 'var(--raised)'),
                  onMouseLeave: e => (e.currentTarget.style.background = 'transparent'),
                },
                  E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 } },
                    E('span', {
                      style: {
                        fontSize: '0.64rem',
                        color: SEV_COL[a.severity] || 'var(--dim)',
                        fontWeight: 800,
                        textTransform: 'uppercase',
                      },
                    }, a.severity),
E('span', {
style: {
fontSize: '0.64rem',
color: 'var(--muted)',
background: 'var(--raised)',
padding: '1px 6px',
borderRadius: 4,
},
}, a.category),
a.sentiment && a.sentiment !== 'NEUTRAL'
? E('span', {
style: {
fontSize: '0.64rem',
color: a.sentiment === 'BULLISH' ? 'var(--green)' : 'var(--red)',
fontWeight: 800,
},
}, a.sentiment === 'BULLISH' ? '\u25b2 BULL' : '\u25bc BEAR')
: null,
E('span', { style: { marginLeft: 'auto', fontSize: '0.64rem', color: 'var(--muted)' } }, a.source)
),
E('div', { style: { fontSize: '0.79rem', color: 'var(--bright)', lineHeight: 1.4, fontWeight: 600 } }, a.title)
)
)
)
: null
),
E('div', { className: 'bp-right-controls' },
E('div', { className: 'bp-clock-pill' },
E('span', { style: { fontWeight: 700 } }, 'IST'),
E('span', { suppressHydrationWarning: true, style: { fontWeight: 800 } }, time)
),
E('div', { className: 'mkt-status' },
E('span', { className: 'status-dot ' + (status.open ? 'open' : 'closed') }),
status.label
),
E('div', { className: 'bp-seg-group' },
E('button', {
type: 'button',
className: 'bp-seg-btn',
onClick: onLangToggle,
title: 'Switch Language (English / Hindi)',
}, lang === 'en' ? '\u0939\u093f\u0902' : 'EN'),
E('span', { className: 'bp-seg-div' }),
E('button', {
type: 'button',
className: 'bp-seg-btn',
onClick: onThemeToggle,
title: 'Toggle Sovereign Dark / Alabaster Light Theme',
}, isDark ? sunIcon : moonIcon, E('span', null, isDark ? 'LIGHT' : 'DARK'))
)
)
)
);
}