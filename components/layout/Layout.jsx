import { useRouter } from 'next/router';
import Head from 'next/head';
import React, { useState, useEffect, useRef } from 'react';
import useSWR, { SWRConfig, useSWRConfig } from 'swr';
import Topbar from './Topbar';
import TickerStrip from './TickerStrip';
import NavBar from './NavBar';
import IndiaPopWidget from '../ui/IndiaPopWidget';

const fetcher = url => fetch(url).then(r => r.json());
const SWR_CACHE_KEY = 'bp-swr-offline-cache-v1';
const E = React.createElement;

function LayoutInner({ children, title, desc, cacheRef }) {
  const router = useRouter();
  const [isDark, setIsDark] = useState(true);
  const [lang, setLang] = useState('en');
  const [visitorCount, setVisitorCount] = useState(null);
  const [isOffline, setIsOffline] = useState(false);
  const { mutate } = useSWRConfig();

  const { data } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false, refreshInterval: 0 });
  const articles = data?.articles || new Array();

  useEffect(() => {
    try {
      const t = localStorage.getItem('bp-theme');
      const l = localStorage.getItem('bp-lang');
      const dark = t !== 'light';
      setIsDark(dark);
      document.documentElement.classList.toggle('light', !dark);
      if (l) setLang(l);
    } catch {}

    try {
      const raw = window.localStorage.getItem(SWR_CACHE_KEY);
      if (raw && cacheRef?.current) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) {
          for (const [k, v] of parsed) {
            if (!cacheRef.current.has(k) && v !== undefined) {
              cacheRef.current.set(k, v);
              mutate(k, v.data !== undefined ? v.data : v, { revalidate: true });
            }
          }
        }
      }
    } catch {}

    const saveCache = () => {
      try {
        if (!cacheRef?.current) return;
        const entries = Array.from(cacheRef.current.entries()).slice(-25);
        window.localStorage.setItem(SWR_CACHE_KEY, JSON.stringify(entries));
      } catch {}
    };

    if (typeof navigator !== 'undefined') {
      setIsOffline(!navigator.onLine);
    }
    const handleOnline = () => setIsOffline(false);
    const handleOffline = () => setIsOffline(true);
    window.addEventListener('online', handleOnline);
    window.addEventListener('offline', handleOffline);
    window.addEventListener('beforeunload', saveCache);

    if ('serviceWorker' in navigator) {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }

    return () => {
      window.removeEventListener('online', handleOnline);
      window.removeEventListener('offline', handleOffline);
      window.removeEventListener('beforeunload', saveCache);
    };
  }, new Array());

  useEffect(() => {
    let active = true;
    try {
      const alreadyCounted = sessionStorage.getItem('bp-session-visited') === '1';
      const url = alreadyCounted ? '/api/visitors' : '/api/visitors?hit=1';
      fetch(url)
        .then(r => r.json())
        .then(d => {
          if (!active) return;
          if (typeof d?.count === 'number') {
            setVisitorCount(d.count);
            try { sessionStorage.setItem('bp-session-visited', '1'); } catch {}
          }
        })
        .catch(() => {});
    } catch {}
    return () => { active = false; };
  }, new Array());

  const toggleTheme = () => {
    const next = !isDark;
    setIsDark(next);
    try { localStorage.setItem('bp-theme', next ? 'dark' : 'light'); } catch {}
    document.documentElement.classList.toggle('light', !next);
  };

  const toggleLang = () => {
    const next = lang === 'en' ? 'hi' : 'en';
    setLang(next);
    try { localStorage.setItem('bp-lang', next); } catch {}
  };

  return E(React.Fragment, null,
    E(Head, null,
      E('title', null, title + ' \u2014 BazaarPulse'),
      E('meta', { name: 'description', content: desc }),
      E('meta', { name: 'viewport', content: 'width=device-width, initial-scale=1, viewport-fit=cover' }),
      E('meta', { property: 'og:title', content: title + ' \u2014 BazaarPulse' }),
      E('meta', { property: 'og:description', content: desc }),
      E('meta', { property: 'og:type', content: 'website' }),
      E('meta', { property: 'og:locale', content: 'en_IN' }),
      E('meta', { property: 'og:site_name', content: 'BazaarPulse' }),
      E('meta', { property: 'og:url', content: 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + (router?.asPath ? router.asPath.split('#')[0] : '') }),
      E('meta', { property: 'og:image', content: 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + '/og-card-v2.png' }),
      E('meta', { property: 'og:image:secure_url', content: 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + '/og-card-v2.png' }),
      E('meta', { property: 'og:image:type', content: 'image/png' }),
      E('meta', { property: 'og:image:width', content: '1200' }),
      E('meta', { property: 'og:image:height', content: '630' }),
      E('meta', { property: 'og:image:alt', content: 'BazaarPulse \u2014 India & Global Markets, Macro & Policy Intelligence Terminal' }),
      E('meta', { itemProp: 'name', content: title + ' \u2014 BazaarPulse' }),
      E('meta', { itemProp: 'description', content: desc }),
      E('meta', { itemProp: 'image', content: 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + '/og-card-v2.png' }),
      E('link', { rel: 'image_src', href: 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + '/og-card-v2.png' }),
      E('meta', { name: 'twitter:card', content: 'summary_large_image' }),
      E('meta', { name: 'twitter:title', content: title + ' \u2014 BazaarPulse' }),
      E('meta', { name: 'twitter:description', content: desc }),
      E('meta', { name: 'twitter:image', content: 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + '/og-card-v2.png' }),
      E('meta', { name: 'twitter:image:alt', content: 'BazaarPulse \u2014 India & Global Markets, Macro & Policy Intelligence Terminal' }),
      E('link', { rel: 'icon', type: 'image/png', sizes: '32x32', href: '/favicon-32x32.png?v=2' }),
      E('link', { rel: 'shortcut icon', href: '/favicon.ico?v=2' }),
      E('link', { rel: 'apple-touch-icon', sizes: '180x180', href: '/apple-touch-icon.png?v=2' }),
      E('link', { rel: 'icon', href: '/icon.svg', type: 'image/svg+xml' }),
      E('meta', { name: 'theme-color', content: 'var(--blue)' }),
      E('meta', { name: 'apple-mobile-web-app-capable', content: 'yes' }),
      E('meta', { name: 'apple-mobile-web-app-status-bar-style', content: 'black-translucent' })
    ),
    E('div', { className: 'sticky-chrome' },
      isOffline
        ? E('div', {
            style: {
              background: 'var(--blue)',
              color: 'var(--accent-fg)',
              fontSize: '0.72rem',
              fontWeight: 800,
              textAlign: 'center',
              padding: '4px 12px',
              letterSpacing: '0.03em',
            },
          }, 'OFFLINE MODE \u2014 Showing last-fetched headlines & saved Reading List')
        : null,
      E(Topbar, { isDark, onThemeToggle: toggleTheme, lang, onLangToggle: toggleLang, articles }),
      E(TickerStrip)
    ),
    E('div', { className: 'bp-workspace-frame' },
      E(NavBar, { lang }),
      E('main', { className: 'main-shell-wrap' }, children)
    ),
    E('footer', { className: 'site-footer' },
      E('div', {
        className: 'footer-inner',
        style: {
          maxWidth: 1440,
          margin: '0 auto',
          paddingLeft: 44,
          display: 'flex',
          flexWrap: 'wrap',
          justifyContent: 'space-between',
          alignItems: 'center',
          gap: 10,
        },
      },
        E('div', { style: { display: 'flex', alignItems: 'center', gap: 12, flexWrap: 'wrap' } },
          E('span', { style: { color: 'var(--body)', fontWeight: 700 } }, 'BazaarPulse v3.35'),
          typeof visitorCount === 'number'
            ? E('span', {
                style: {
                  display: 'inline-flex',
                  alignItems: 'center',
                  gap: 6,
                  background: 'var(--raised)',
                  border: '1px solid var(--border2)',
                  color: 'var(--blue)',
                  fontFamily: 'var(--font-mono)',
                  fontSize: '0.72rem',
                  fontWeight: 800,
                  padding: '2px 9px',
                  borderRadius: 999,
                },
              },
                E('span', { style: { width: 6, height: 6, borderRadius: '50%', background: 'var(--green)' } }),
                'Visitors: ' + visitorCount.toLocaleString('en-IN')
              )
            : null,
          E(IndiaPopWidget)
        ),
        E('span', null, 'Not SEBI registered \u00b7 Not financial advice \u00b7 Informational only \u00b7 \u00a9 2026')
      )
    )
  );
}

export default function Layout({ children, title = 'BazaarPulse', desc = 'India-centric financial intelligence dashboard' }) {
  const cacheRef = useRef(null);
  if (!cacheRef.current) {
    cacheRef.current = new Map();
  }
  return E(SWRConfig, { value: { provider: () => cacheRef.current } },
    E(LayoutInner, { title, desc, cacheRef }, children)
  );
}