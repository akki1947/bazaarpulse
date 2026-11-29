import React from 'react';
import useSWR from 'swr';

const fetcher = url => fetch(url).then(r => r.json());

export default function FiiDiiCard() {
  const { data } = useSWR('/api/fiidii', fetcher, { revalidateOnFocus: false });
  const { data: mkt } = useSWR('/api/market', fetcher, { revalidateOnFocus: false });
  const qMap = Object.fromEntries((mkt?.quotes || []).map(q => [q.name, q]));
  const rows = data?.rows || [];
  const maxAbs = Math.max(1000, ...rows.map(r => Math.abs(r.val || 0)));

  const fmtCr = v => (v === null || v === undefined || isNaN(v))
    ? 'Awaiting Close'
    : (v >= 0 ? '+' : '') + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });

  return React.createElement(
    'div',
    { className: 'widget', style: { borderTop: '2px solid var(--blue)' } },
    React.createElement(
      'div',
      { className: 'w-head', style: { justifyContent: 'space-between' } },
      React.createElement('span', null, '🏛 FII / DII: Net Buy/(Sell)'),
      React.createElement('span', { style: { color: 'var(--muted)' } }, '(₹ Cr)')
    ),
    React.createElement(
      'div',
      { className: 'w-body' },
      React.createElement(
        'div',
        { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10, paddingBottom: 6, borderBottom: '1px solid var(--border)' } },
        React.createElement('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--blue)' } }, '📅 ' + (data?.date || 'Last Trading Day')),
        React.createElement('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, 'Last Close')
      ),
      rows.map((r, i) => {
        const hasVal = r.val !== null && r.val !== undefined && !isNaN(r.val);
        const isPos = hasVal && r.val >= 0;
        const barPct = hasVal ? Math.min(100, Math.max(10, Math.round((Math.abs(r.val) / maxAbs) * 100))) : 0;
        return React.createElement(
          'div',
          { key: i, style: { display: 'grid', gridTemplateColumns: '1.35fr 1fr 1fr', alignItems: 'center', gap: 6, padding: '7px 0', borderBottom: i < rows.length - 1 ? '1px solid var(--border)' : 'none' } },
          React.createElement('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--bright)' } }, r.label),
          React.createElement(
            'div',
            { style: { display: 'flex', alignItems: 'center', height: 14, background: 'var(--raised)', borderRadius: 2, overflow: 'hidden', position: 'relative' } },
            React.createElement('div', { style: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: 'var(--border2)' } }),
            hasVal && isPos ? React.createElement('div', { style: { marginLeft: '50%', width: (barPct / 2) + '%', height: '100%', background: 'var(--green)' } }) : null,
            hasVal && !isPos ? React.createElement('div', { style: { marginLeft: (50 - barPct / 2) + '%', width: (barPct / 2) + '%', height: '100%', background: 'var(--red)' } }) : null
          ),
          React.createElement('span', { style: { textAlign: 'right', fontSize: 'var(--fs-label)', color: !hasVal ? 'var(--muted)' : isPos ? 'var(--green)' : 'var(--red)' } }, fmtCr(r.val))
        );
      }),
      React.createElement(
        'div',
        { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', textAlign: 'center' } },
        React.createElement(
          'div',
          { style: { background: 'var(--raised)', padding: '5px 4px', borderRadius: 2 } },
          React.createElement('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, 'NIFTY'),
          React.createElement('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--bright)', marginTop: 2 } }, qMap['NIFTY 50'] ? qMap['NIFTY 50'].price.toLocaleString('en-IN') : '--')
        ),
        React.createElement(
          'div',
          { style: { background: 'var(--raised)', padding: '5px 4px', borderRadius: 2 } },
          React.createElement('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, 'INDIA VIX'),
          React.createElement('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--yellow)', marginTop: 2 } }, data?.vix ? data.vix.price : '--')
        ),
        React.createElement(
          'div',
          { style: { background: 'var(--raised)', padding: '5px 4px', borderRadius: 2 } },
          React.createElement('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, 'SENSEX'),
          React.createElement('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--bright)', marginTop: 2 } }, qMap['SENSEX'] ? qMap['SENSEX'].price.toLocaleString('en-IN') : '--')
        )
      ),
      React.createElement(
        'div',
        { style: { display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 'var(--fs-label)' } },
        React.createElement('a', { href: data?.nseUrl, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--blue)' } }, 'NSE Cash/F&O ↗'),
        React.createElement('a', { href: data?.nsdlUrl, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--blue)' } }, 'NSDL FPI ↗')
      )
    )
  );
}