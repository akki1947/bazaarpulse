import Head from 'next/head';
import { useState, useEffect } from 'react';
import useSWR from 'swr';
import Topbar from './Topbar';
import TickerStrip from './TickerStrip';
import NavBar from './NavBar';

const fetcher = url => fetch(url).then(r => r.json());

export default function Layout({ children, title='BazaarPulse', desc='India-centric financial intelligence dashboard' }) {
  const [isDark, setIsDark] = useState(true);
  const [lang,   setLang]   = useState('en');
  const [visitorCount, setVisitorCount] = useState(null);

  const { data } = useSWR('/api/feed', fetcher, { revalidateOnFocus:false, refreshInterval:0 });
  const articles = data?.articles || [];

  useEffect(() => {
    try {
      const t = localStorage.getItem('bp-theme');
      const l = localStorage.getItem('bp-lang');
      const dark = t !== 'light';
      setIsDark(dark);
      document.documentElement.classList.toggle('light', !dark);
      if (l) setLang(l);
    } catch {}
  }, []);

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
  }, []);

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

  return (
    <>
      <Head>
        <title>{title} — BazaarPulse</title>
        <meta name="description" content={desc}/>
        <meta name="viewport" content="width=device-width, initial-scale=1"/>
        <meta property="og:title" content={`${title} — BazaarPulse`}/>
        <meta property="og:description" content={desc}/>
        <link rel="manifest" href="/manifest.json" />
        <meta name="theme-color" content="#f59e0b" />
      </Head>
      <div className="sticky-chrome">
        <Topbar isDark={isDark} onThemeToggle={toggleTheme} lang={lang} onLangToggle={toggleLang} articles={articles}/>
        <TickerStrip/>
        <NavBar lang={lang}/>
      </div>
      <main className="main-shell-wrap">
        {children}
      </main>
      <footer className="site-footer">
        <div style={{maxWidth:1440,margin:'0 auto',paddingLeft:44,display:'flex',flexWrap:'wrap',justifyContent:'space-between',alignItems:'center',gap:10}}>
          <div style={{display:'flex',alignItems:'center',gap:12,flexWrap:'wrap'}}>
            <span style={{color:'var(--body)',fontWeight:700}}>BazaarPulse v3.17</span>
            {typeof visitorCount === 'number' && (
              <span style={{
                display:'inline-flex',
                alignItems:'center',
                gap:6,
                background:'rgba(245,158,11,0.14)',
                border:'1px solid rgba(245,158,11,0.45)',
                color:'#f59e0b',
                fontFamily:'var(--font-mono)',
                fontSize:'0.72rem',
                fontWeight:800,
                padding:'2px 9px',
                borderRadius:999,
              }}>
                <span style={{width:6,height:6,borderRadius:'50%',background:'var(--green)'}}/>
                Visitors: {visitorCount.toLocaleString('en-IN')}
              </span>
            )}
          </div>
          <span>Not SEBI registered · Not financial advice · Informational only · © 2026</span>
        </div>
      </footer>
    </>
  );
}