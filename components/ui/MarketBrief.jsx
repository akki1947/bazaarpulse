import React from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());

export default function MarketBrief() {
  const { data: mkt }  = useSWR('/api/market', fetcher, { revalidateOnFocus: false });
  const { data: feed } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const quotes = mkt?.quotes || [];
  const articles = feed?.articles || [];
  if (quotes.length === 0 && articles.length === 0) return null;

  const qMap = Object.fromEntries(quotes.map(q => [q.name, q]));
  const nifty  = qMap['NIFTY 50'];
  const sensex = qMap['SENSEX'];
  const bank   = qMap['NIFTY Bank'];
  const usdinr = qMap['USD/INR'];
  const gold   = qMap['Gold (oz)'];
  const brent  = qMap['Crude Brent'];

  const bull = articles.filter(a => a.sentiment === 'BULLISH').length;
  const bear = articles.filter(a => a.sentiment === 'BEARISH').length;

  const tkCounts = {};
  for (const a of articles) {
    for (const t of (a.tickers || [])) tkCounts[t] = (tkCounts[t] || 0) + 1;
  }
  const topTickers = Object.entries(tkCounts).sort((a, b) => b.at(1) - a.at(1)).slice(0, 3);

  // Score articles specifically for core Indian market, RBI, macro, and institutional relevance
  const highSignalRx = /\bnifty\b|\bsensex\b|\brbi\b|repo rate|inflation|\bgdp\b|\bgst\b|\bfii\b|\bdii\b|\bsebi\b|\bipo\b|rupee|rate cut|budget/i;
  const indiaMarketArticles = articles.filter(a => highSignalRx.test((a.title || '') + ' ' + (a.desc || '')));
  const leadStory = indiaMarketArticles.find(a => a.severity === 'CRITICAL') || indiaMarketArticles.find(a => a.severity === 'MAJOR') || indiaMarketArticles.at(0) || articles.at(0);
  const secondStory = indiaMarketArticles.find(a => a.id !== leadStory?.id && (a.severity === 'CRITICAL' || a.severity === 'MAJOR')) || indiaMarketArticles.at(1);

  const E = React.createElement;
  return E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--blue)', padding: '10px 14px', marginBottom: 14 } },
    E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 7, fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)' } },
      E('span', { style: { fontWeight: 700, color: 'var(--blue)', letterSpacing: '0.06em' } }, '⚡ TERMINAL MARKET BRIEF'),
      E('span', { style: { color: 'var(--muted)' } }, 'High-Signal Desk · ' + articles.length + ' Feeds')
    ),
    E('div', { style: { display: 'flex', flexDirection: 'column', gap: 5, fontSize: 'var(--fs-xs)', color: 'var(--body)', lineHeight: 1.45 } },
      nifty ? E('div', { style: { display: 'flex', gap: 6 } }, E('span', { style: { color: 'var(--blue)', fontWeight: 700 } }, '›'), E('span', null, 'Indices: NIFTY 50 at ' + nifty.price.toLocaleString('en-IN') + ' (' + (nifty.up ? '+' : '') + nifty.changePct + '%)' + (sensex ? ' · SENSEX ' + sensex.price.toLocaleString('en-IN') : '') + (bank ? ' · Bank Nifty ' + bank.price.toLocaleString('en-IN') : ''))) : null,
      (usdinr || gold || brent) ? E('div', { style: { display: 'flex', gap: 6 } }, E('span', { style: { color: 'var(--blue)', fontWeight: 700 } }, '›'), E('span', null, 'FX & Commodities: ' + [usdinr ? 'USD/INR ₹' + usdinr.price : null, gold ? 'Gold $' + gold.price.toLocaleString('en-US') + '/oz' : null, brent ? 'Brent $' + brent.price : null].filter(Boolean).join(' · '))) : null,
      articles.length > 0 ? E('div', { style: { display: 'flex', gap: 6 } }, E('span', { style: { color: 'var(--blue)', fontWeight: 700 } }, '›'), E('span', null, 'Market Sentiment: ' + bull + ' Bullish vs. ' + bear + ' Bearish' + (topTickers.length > 0 ? ' · Top Buzzing: ' + topTickers.map(t => '$' + t.at(0) + ' (' + t.at(1) + ')').join(', ') : ''))) : null,
      leadStory ? E('div', { style: { display: 'flex', gap: 6 } }, E('span', { style: { color: 'var(--green)', fontWeight: 700 } }, '›'), E('a', { href: leadStory.link, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--bright)', fontWeight: 600 } }, 'Top Trigger (' + leadStory.source + '): ' + leadStory.title + ' ↗')) : null,
      secondStory ? E('div', { style: { display: 'flex', gap: 6 } }, E('span', { style: { color: 'var(--yellow)', fontWeight: 700 } }, '›'), E('a', { href: secondStory.link, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--body)' } }, 'Key Watch (' + secondStory.source + '): ' + secondStory.title + ' ↗')) : null
    )
  );
}
