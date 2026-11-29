import React from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const W3 = ['w','w','w','.'].join('');
const NSE_LINK = 'https:' + SL + SL + W3 + 'nseindia.in/reports/fii-dii';
const NSDL_LINK = 'https:' + SL + SL + W3 + 'fpi.nsdl.co.in/web/Reports/Latest.aspx';

function getLastMarketCloseDate() {
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const mins = ist.getHours() * 60 + ist.getMinutes();
  if (ist.getDay() === 0) ist.setDate(ist.getDate() - 2);
  else if (ist.getDay() === 6) ist.setDate(ist.getDate() - 1);
  else if (!(mins >= 1110)) ist.setDate(ist.getDate() - (ist.getDay() === 1 ? 3 : 1));
  return ist.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

export default function FiiDiiCard() {
  const { data: feed } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const { data: mkt }  = useSWR('/api/market', fetcher, { revalidateOnFocus: false });
  const qMap = Object.fromEntries((mkt?.quotes || []).map(q => [q.name, q]));
  const dateStr = getLastMarketCloseDate();

  const fiiStories = (feed?.articles || [])
    .filter(a => /\bfii|\bfpi|\bdii|foreign institutional|domestic institutional/i.test((a.title || '') + ' ' + (a.desc || '')))
    .slice(0, 3);

  const E = React.createElement;
  return E('div', { className: 'widget', style: { borderTop: '2px solid var(--blue)' } },
    E('div', { className: 'w-head', style: { justifyContent: 'space-between', whiteSpace: 'nowrap' } },
      E('span', null, '🏛 FII / DII Institutional Pulse'),
      E('span', { style: { color: 'var(--blue)' } }, 'Last Close')
    ),
    E('div', { className: 'w-body' },
      E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingBottom: 6, borderBottom: '1px solid var(--border)', fontSize: 'var(--fs-label)', whiteSpace: 'nowrap' } },
        E('span', { style: { color: 'var(--muted)' } }, 'Last Trading Session'),
        E('span', { style: { color: 'var(--bright)', fontWeight: 700 } }, dateStr)
      ),
      E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginBottom: 10, textAlign: 'center', fontSize: 'var(--fs-label)', whiteSpace: 'nowrap' } },
        E('div', { style: { background: 'var(--raised)', padding: '6px 4px', borderRadius: 2 } }, E('div', { style: { color: 'var(--muted)' } }, 'NIFTY 50'), E('div', { style: { color: 'var(--bright)', fontWeight: 700, marginTop: 2 } }, qMap['NIFTY 50'] ? qMap['NIFTY 50'].price.toLocaleString('en-IN') : 'NSE')),
        E('div', { style: { background: 'var(--raised)', padding: '6px 4px', borderRadius: 2 } }, E('div', { style: { color: 'var(--muted)' } }, 'SENSEX'), E('div', { style: { color: 'var(--bright)', fontWeight: 700, marginTop: 2 } }, qMap['SENSEX'] ? qMap['SENSEX'].price.toLocaleString('en-IN') : 'BSE')),
        E('div', { style: { background: 'var(--raised)', padding: '6px 4px', borderRadius: 2 } }, E('div', { style: { color: 'var(--muted)' } }, 'USD / INR'), E('div', { style: { color: 'var(--yellow)', fontWeight: 700, marginTop: 2 } }, qMap['USD/INR'] ? '₹' + qMap['USD/INR'].price : 'FX'))
      ),
      fiiStories.length > 0 ? E('div', { style: { marginBottom: 10 } },
        fiiStories.map((st, i) => E('a', { key: st.id || i, href: st.link, target: '_blank', rel: 'noopener noreferrer', style: { display: 'block', padding: '6px 0', borderBottom: !(i >= fiiStories.length - 1) ? '1px solid var(--border)' : 'none', fontSize: 'var(--fs-xs)', color: 'var(--body)', lineHeight: 1.4 } }, st.title))
      ) : null,
      E('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 6, fontSize: 'var(--fs-label)', whiteSpace: 'nowrap' } },
        E('a', { href: NSE_LINK, target: '_blank', rel: 'noopener noreferrer', className: 'tb-btn', style: { textAlign: 'center', color: 'var(--blue)', borderColor: 'var(--blue)' } }, 'NSE FII/DII Report ↗'),
        E('a', { href: NSDL_LINK, target: '_blank', rel: 'noopener noreferrer', className: 'tb-btn', style: { textAlign: 'center', color: 'var(--green)', borderColor: 'var(--green)' } }, 'NSDL FPI Data ↗')
      )
    )
  );
}
