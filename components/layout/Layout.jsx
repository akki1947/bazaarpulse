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
        <meta name="theme-color" content="#05080c" />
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
        <div style={{maxWidth:1440,margin:'0 auto',display:'flex',flexWrap:'wrap',justifyContent:'space-between',gap:10}}>
          <span style={{color:'var(--body)',fontWeight:600}}>BazaarPulse v3.9</span>
          <span>Not SEBI registered · Not financial advice · Informational only · © 2026</span>
        </div>
      </footer>
    </>
  );
}