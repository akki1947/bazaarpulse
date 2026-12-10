import React, { useState, useEffect, useRef } from 'react';
import IndiaPopWidget from '../ui/IndiaPopWidget';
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

  const SEV_COL = { CRITICAL: 'var(--red)', MAJOR: 'var(--yellow)', MINOR: 'var(--dim)' };

  const searchIcon = E('svg', {
    width: 14,
    height: 14,
    viewBox: '0 0 24 24',
    fill: 'none',
    stroke: 'currentColor',
    strokeWidth: 2.2,
    strokeLinecap: 'round',
    strokeLinejoin: 'round',
    style: { position: 'absolute', left: 10, color: 'var(--muted)', pointerEvents: 'none' },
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

  return E('header', {
    className: 'topbar',
    style: {
      height: 50,
      padding: '0 18px',
      gap: 14,
      borderBottom: '1px solid var(--border)',
    },
  },
    E(Link, {
      href: '/',
      style: { display: 'flex', alignItems: 'center', gap: 10, flexShrink: 0, textDecoration: 'none' },
    },
      E('div', {
        style: {
          width: 32,
          height: 32,
          background: '#f59e0b',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'center',
          borderRadius: 7,
          flexShrink: 0,
        },
      },
        E('span', {
          style: {
            fontFamily: 'var(--font-display)',
            fontWeight: 900,
            fontSize: '1.05rem',
            color: '#111827',
            lineHeight: 1,
            letterSpacing: '-0.03em',
          },
        }, 'B')
      ),
      E('div', { style: { display: 'flex', flexDirection: 'column', gap: 2 } },
        E('div', {
          style: {
            fontFamily: 'var(--font-display)',
            fontWeight: 800,
            fontSize: '1.02rem',
            letterSpacing: '-0.025em',
            color: 'var(--bright)',
            lineHeight: 1,
          },
        }, 'Bazaar', E('span', { style: { color: '#f59e0b' } }, 'Pulse')),
        E('div', {
          style: {
            fontSize: '0.58rem',
            fontWeight: 700,
            letterSpacing: '0.14em',
            textTransform: 'uppercase',
            color: 'var(--muted)',
            lineHeight: 1,
          },
        }, 'India \u00b7 Markets')
      )
    ),
    E('div', { ref: searchRef, className: 'tb-search', style: { flex: 1, maxWidth: 320, position: 'relative' } },
      E('div', { style: { position: 'relative', display: 'flex', alignItems: 'center' } },
        searchIcon,
        E('input', {
          type: 'text',
          placeholder: 'Search news, stocks, sectors...',
          value: query,
          onChange: e => setQuery(e.target.value),
          onFocus: () => query.trim().length >= 2 && setShowRes(true),
          onKeyDown: e => { if (e.key === 'Enter' && query.trim()) { setShowRes(false); router.push('/?q=' + encodeURIComponent(query.trim())); } if (e.key === 'Escape') setShowRes(false); },
          style: {
            height: 32,
            width: '100%',
            paddingLeft: 36,
            paddingRight: query ? 28 : 46,
            borderRadius: 7,
            fontSize: '0.78rem',
            background: 'var(--bg)',
            border: '1px solid var(--border2)',
            color: 'var(--bright)',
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
                right: 8,
                top: '50%',
                transform: 'translateY(-50%)',
                background: 'none',
                border: 'none',
                color: 'var(--muted)',
                fontSize: '0.95rem',
                lineHeight: 1,
              },
            }, '\u00d7')
          : E('kbd', {
              style: {
                position: 'absolute',
                right: 9,
                top: '50%',
                transform: 'translateY(-50%)',
                fontFamily: 'var(--font-mono)',
                fontSize: '0.64rem',
                fontWeight: 700,
                padding: '1px 5px',
                borderRadius: 4,
                background: 'var(--surface)',
                border: '1px solid var(--border2)',
                color: 'var(--muted)',
                pointerEvents: 'none',
              },
            }, '\u2318K')
      ),
      showRes
        ? E('div', {
            className: 'tb-search-dropdown',
            style: {
              position: 'absolute',
              top: 'calc(100% + 6px)',
              left: 0,
              right: 0,
              background: 'var(--surface)',
              border: '1px solid var(--border2)',
              borderRadius: 8,
              boxShadow: '0 12px 28px rgba(0,0,0,0.28)',
              zIndex: 200,
              maxHeight: 360,
              overflowY: 'auto',
            },
          },
            results.length === 0
              ? E('div', { style: { padding: '12px 14px', fontSize: '0.75rem', color: 'var(--muted)', textAlign: 'center' } }, 'No instant matches for "' + query.trim() + '" \u2014 press Enter to filter feed.')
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
                  padding: '10px 12px',
                  borderBottom: '1px solid var(--border)',
                  textDecoration: 'none',
                },
                onMouseEnter: e => (e.currentTarget.style.background = 'var(--raised)'),
                onMouseLeave: e => (e.currentTarget.style.background = 'transparent'),
              },
                E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 4 } },
                  E('span', {
                    style: {
                      fontSize: '0.65rem',
                      color: SEV_COL[a.severity] || 'var(--dim)',
                      fontWeight: 700,
                      textTransform: 'uppercase',
                    },
                  }, a.severity),
                  E('span', {
                    style: {
                      fontSize: '0.65rem',
                      color: 'var(--muted)',
                      background: 'var(--raised)',
                      padding: '1px 5px',
                      borderRadius: 4,
                    },
                  }, a.category),
                  a.sentiment && a.sentiment !== 'NEUTRAL'
                    ? E('span', {
                        style: {
                          fontSize: '0.65rem',
                          color: a.sentiment === 'BULLISH' ? 'var(--green)' : 'var(--red)',
                          fontWeight: 700,
                        },
                      }, a.sentiment === 'BULLISH' ? '\u25b2 BULL' : '\u25bc BEAR')
                    : null,
                  E('span', { style: { marginLeft: 'auto', fontSize: '0.65rem', color: 'var(--muted)' } }, a.source)
                ),
                E('div', { style: { fontSize: '0.78rem', color: 'var(--bright)', lineHeight: 1.4, fontWeight: 600 } }, a.title)
              )
            )
          )
        : null
    ),
E(IndiaPopWidget),
E('div', { style: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 } },
E('span', {
className: 'tb-clock',
style: {
display: 'inline-flex',
alignItems: 'center',
gap: 5,
padding: '0 6px',
fontFamily: 'var(--font-mono)',
fontSize: '0.73rem',
fontVariantNumeric: 'tabular-nums',
},
},
E('span', { style: { color: 'var(--muted)', fontWeight: 700 } }, 'IST'),
E('span', { style: { color: 'var(--bright)', fontWeight: 700 } }, time)
),
E('span', {
className: 'mkt-status',
style: {
display: 'inline-flex',
alignItems: 'center',
gap: 6,
height: 28,
padding: '0 10px',
borderRadius: 999,
background: status.open ? 'rgba(34,197,94,0.10)' : 'rgba(239,68,68,0.08)',
border: status.open ? '1px solid rgba(34,197,94,0.28)' : '1px solid rgba(239,68,68,0.22)',
color: status.open ? 'var(--green)' : 'var(--red)',
fontFamily: 'var(--font-mono)',
fontSize: '0.68rem',
fontWeight: 700,
},
},
E('span', { className: 'status-dot ' + (status.open ? 'open' : 'closed') }),
status.label
),
E('button', {
type: 'button',
className: 'tb-btn',
onClick: onLangToggle,
title: 'Switch Language',
style: {
height: 30,
padding: '0 10px',
borderRadius: 7,
background: 'var(--bg)',
border: '1px solid var(--border2)',
fontSize: '0.73rem',
fontWeight: 700,
},
}, lang === 'en' ? '\u0939\u093f\u0902' : 'EN'),
E('button', {
type: 'button',
className: 'tb-btn',
onClick: onThemeToggle,
title: 'Toggle Theme',
style: {
height: 30,
padding: '0 10px',
borderRadius: 7,
background: 'var(--bg)',
border: '1px solid var(--border2)',
display: 'inline-flex',
alignItems: 'center',
gap: 5,
fontSize: '0.72rem',
fontWeight: 700,
},
}, isDark ? sunIcon : moonIcon, isDark ? 'LIGHT' : 'DARK')
)
);
}