import React from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());

const STATIC = [
  'NIFTY 50','SENSEX','NIFTY Bank','NIFTY IT',
  'S&P 500','NASDAQ','USD/INR','Gold','Crude Brent','Bitcoin',
].map(name => ({ name, price: '\u2014', chg: '\u2014', up: true }));

function fmtPrice(q) {
  const p = q.price;
  if (!p) return '\u2014';
  if (q.type === 'forex')     return p.toFixed(4);
  if (q.type === 'crypto')    return '$' + p.toLocaleString('en-US', { maximumFractionDigits: 0 });
  if (q.type === 'commodity') return '$' + p.toFixed(2);
  if (p >= 10000) return p.toLocaleString('en-IN', { maximumFractionDigits: 0 });
  if (p >= 100)   return p.toLocaleString('en-IN', { maximumFractionDigits: 2 });
  return p.toFixed(2);
}

function fmtChg(q) {
  if (q.changePct == null) return '\u2014';
  const sign = q.changePct >= 0 ? '+' : '';
  return sign + q.changePct.toFixed(2) + '%';
}

export default function TickerStrip() {
  const { data } = useSWR('/api/market', fetcher, {
    refreshInterval: 0,
    revalidateOnFocus: false,
    revalidateOnReconnect: false,
  });

  const items = data?.quotes?.length
    ? data.quotes.map(q => ({ name: q.name, price: fmtPrice(q), chg: fmtChg(q), up: q.up }))
    : STATIC;

  const doubled = [...items, ...items];
  const E = React.createElement;

  return E('div', { className: 'ticker-bar' },
    E('div', { className: 'ticker-label' },
      E('span', { className: 'status-dot open', style: { flexShrink: 0 } }),
      E('span', null, 'MARKETS')
    ),
    E('div', { className: 'ticker-scroll' },
      E('div', { className: 'ticker-track' },
        doubled.map((item, i) => E('div', { key: i, className: 't-item' },
          E('span', { className: 't-name' }, item.name),
          E('span', { className: 't-price' }, item.price),
          E('span', { className: 't-chg ' + (item.up ? 'up' : 'dn') }, item.chg)
        ))
      )
    )
  );
}