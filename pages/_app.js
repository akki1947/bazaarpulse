import { useEffect } from 'react';
import '../styles/globals.css';
import Head from 'next/head';

export default function App({ Component, pageProps }) {
  useEffect(() => {
    if (typeof window !== 'undefined' && 'serviceWorker' in navigator && process.env.NODE_ENV === 'production') {
      navigator.serviceWorker.register('/sw.js').catch(() => {});
    }
  }, []);

  return (
    <>
      <Head>
        <meta charSet="utf-8" />
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <meta name="theme-color" content="var(--blue)" />
        <meta name="robots" content="index, follow" />
        <meta name="author" content="BazaarPulse" />
        <meta property="og:site_name" content="BazaarPulse" />
        <meta property="og:type" content="website" />
        <meta property="og:image" content="https://vercel.app" />
        <meta name="twitter:card" content="summary_large_image" />
        <meta name="twitter:site" content="@bazaarpulse" />
        <meta name="twitter:image" content="https://vercel.app" />
        <link rel="canonical" href="https://vercel.app" />
        <link rel="icon" href="/favicon.ico" />
      </Head>
      <Component {...pageProps} />
    </>
  );
}