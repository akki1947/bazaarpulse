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
  const nifty = qMap['NIFTY 50'];
  const sensex = qMap['SENSEX'];
  const usdinr = qMap['USD/INR'];
  const gold = qMap['Gold (oz)'];

  const bull = articles.filter(a => a.sentiment === 'BULLISH').length;
  const bear = articles.filter(a => a.sentiment === 'BEARISH').length;

  const tkCounts = {};
  for (const a of articles) {
    for (const t of (a.tickers || [])) tkCounts[t] = (tkCounts[t] || 0) + 1;
  }
  const topTicker = Object.entries(tkCounts).sort((a, b) => b.at(1) - a.at(1)).at(0);
  const topMacro = articles.find(a => a.severity === 'CRITICAL') || articles.find(a => a.category === 'economy') || articles.at(0);

  const bullets = [
    nifty ? ('Equities: NIFTY 50 at ' + nifty.price.toLocaleString('en-IN') + ' (' + (nifty.up ? '+' : '') + nifty.changePct + '%)' + (sensex ? ' · SENSEX ' + sensex.price.toLocaleString('en-IN') : '')) : null,
    (usdinr || gold) ? ('Macro & FX: ' + (usdinr ? 'USD/INR ₹' + usdinr.price : '') + (usdinr && gold ? ' · ' : '') + (gold ? 'Gold $' + gold.price.toLocaleString('en-US') + '/oz' : '')) : null,
    articles.length > 0 ? ('Feed Pulse: ' + articles.length + ' live stories · ' + bull + ' Bullish vs. ' + bear + ' Bearish signals' + (topTicker ? ' · Most Active: $' + topTicker.at(0) + ' (' + topTicker.at(1) + ')' : '')) : null,
    topMacro ? ('Lead Story (' + topMacro.source + '): ' + topMacro.title) : null,
  ].filter(Boolean);

  const E = React.createElement;
  return E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--blue)', padding: '10px 14px', marginBottom: 14 } },
    E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6, fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)' } },
      E('span', { style: { fontWeight: 700, color: 'var(--blue)', letterSpacing: '0.06em' } }, '⚡ TERMINAL MARKET BRIEF'),
      E('span', { style: { color: 'var(--muted)' } }, 'Auto-Compiled · Zero Latency')
    ),
    E('div', { style: { display: 'flex', flexDirection: 'column', gap: 4 } },
      bullets.map((b, i) => E('div', { key: i, style: { fontSize: 'var(--fs-xs)', color: 'var(--body)', lineHeight: 1.45, display: 'flex', gap: 6 } },
        E('span', { style: { color: 'var(--blue)', fontWeight: 700 } }, '›'),
        E('span', null, b)
      ))
    )
  );
}
