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
  else if (mins < 1110) ist.setDate(ist.getDate() - (ist.getDay() === 1 ? 3 : 1));
  return ist.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

export default function FiiDiiCard() {
  const { data: feed } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const { data: mkt }  = useSWR('/api/market', fetcher, { revalidateOnFocus: false });
  const qMap = Object.fromEntries((mkt?.quotes || []).map(q => [q.name, q]));

  const articles = feed?.articles || [];
  let fii = null;
  let dii = null;
  let dateStr = getLastMarketCloseDate();
  let sourceUrl = null;

  for (const a of articles) {
    const raw = ((a.title || '') + ' ' + (a.desc || '')).replace(/,/g, '');
    if (!/\bfii|\bfpi|\bdii|foreign institutional|domestic institutional/i.test(raw)) continue;

    if (fii === null) {
      const mf = raw.match(/(?:fiis?|fpis?|foreign institutional investors)\\s+(?:have\\s+|remained\\s+)?(?:net\\s+)?(bought|buy|buyers|sold|sell|sellers|pulled out|infused|offloaded|purchasing)[^0-9]{0,30}(?:rs\\.?|₹|inr)?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:cr|crore)/i);
      if (mf) {
        const n = parseFloat(mf.at(2));
        fii = /sold|sell|sellers|pulled|offloaded/i.test(mf.at(1)) ? -n : n;
        sourceUrl = a.link;
        if (a.pub) {
          const d = new Date(a.pub);
          if (!isNaN(d.getTime())) dateStr = d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
        }
      }
    }

    if (dii === null) {
      const md = raw.match(/(?:diis?|domestic institutional investors)\\s+(?:have\\s+|remained\\s+)?(?:net\\s+)?(bought|buy|buyers|sold|sell|sellers|infused|offloaded|purchasing)[^0-9]{0,30}(?:rs\\.?|₹|inr)?\\s*(\\d+(?:\\.\\d+)?)\\s*(?:cr|crore)/i);
      if (md) {
        const n = parseFloat(md.at(2));
        dii = /sold|sell|sellers|offloaded/i.test(md.at(1)) ? -n : n;
        if (!sourceUrl) sourceUrl = a.link;
      }
    }
    if (fii !== null && dii !== null) break;
  }

  const net = (fii !== null && dii !== null) ? Number((fii + dii).toFixed(2)) : (fii !== null ? fii : dii);
  const rows = [
    { label: 'FII Cash*',  val: fii },
    { label: 'DII Cash*',  val: dii },
    { label: 'Net Total',  val: net },
  ];

  const maxAbs = Math.max(1000, ...rows.map(r => Math.abs(r.val || 0)));
  const fmtCr = v => (v === null || v === undefined || isNaN(v)) ? '--' : (v >= 0 ? '+' : '') + v.toLocaleString('en-IN', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
  const fmtAbs = v => '₹' + Math.abs(v).toLocaleString('en-IN') + ' Cr';

  const summaryText = (fii !== null && dii !== null)
    ? 'Close (' + dateStr + '): FIIs net ' + (fii >= 0 ? 'bought ' : 'sold ') + fmtAbs(fii) + ', DIIs net ' + (dii >= 0 ? 'bought ' : 'sold ') + fmtAbs(dii) + ' in cash.'
    : (fii !== null)
      ? 'Close (' + dateStr + '): FIIs net ' + (fii >= 0 ? 'bought ' : 'sold ') + fmtAbs(fii) + ' in cash equities.'
      : 'Close (' + dateStr + '): Provisional FII/DII cash summary awaiting feed sync.';

  const E = React.createElement;
  return E('div', { className: 'widget', style: { borderTop: '2px solid var(--blue)' } },
    E('div', { className: 'w-head', style: { justifyContent: 'space-between', whiteSpace: 'nowrap' } }, E('span', null, '🏛 FII / DII Cash'), E('span', { style: { color: 'var(--muted)' } }, '₹ Cr')),
    E('div', { className: 'w-body' },
      E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 8, paddingBottom: 6, borderBottom: '1px solid var(--border)', fontSize: 'var(--fs-label)', whiteSpace: 'nowrap' } },
        E('span', { style: { color: 'var(--blue)' } }, '📅 ' + dateStr),
        E('span', { style: { color: 'var(--muted)' } }, 'Last Close')
      ),
      rows.map((r, i) => {
        const ok = r.val !== null && r.val !== undefined && !isNaN(r.val);
        const pos = ok && r.val >= 0;
        const pct = ok ? Math.min(100, Math.max(12, Math.round((Math.abs(r.val) / maxAbs) * 100))) : 0;
        return E('div', { key: i, style: { display: 'grid', gridTemplateColumns: '88px 1fr 92px', alignItems: 'center', gap: 8, padding: '7px 0', borderBottom: i < rows.length - 1 ? '1px solid var(--border)' : 'none', fontSize: 'var(--fs-label)', whiteSpace: 'nowrap' } },
          E('span', { style: { color: 'var(--bright)' } }, r.label),
          E('div', { style: { display: 'flex', alignItems: 'center', height: 12, background: 'var(--raised)', borderRadius: 2, overflow: 'hidden', position: 'relative' } },
            E('div', { style: { position: 'absolute', left: '50%', top: 0, bottom: 0, width: 1, background: 'var(--border2)' } }),
            ok && pos ? E('div', { style: { marginLeft: '50%', width: (pct / 2) + '%', height: '100%', background: 'var(--green)' } }) : null,
            ok && !pos ? E('div', { style: { marginLeft: (50 - pct / 2) + '%', width: (pct / 2) + '%', height: '100%', background: 'var(--red)' } }) : null
          ),
          E('span', { style: { textAlign: 'right', color: !ok ? 'var(--muted)' : pos ? 'var(--green)' : 'var(--red)' } }, fmtCr(r.val))
        );
      }),
      E('div', { style: { marginTop: 8, padding: '8px 10px', background: 'var(--raised)', borderLeft: '2px solid var(--blue)', fontSize: 'var(--fs-xs)', color: 'var(--body)', lineHeight: 1.5 } }, summaryText),
      E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, 1fr)', gap: 4, marginTop: 10, paddingTop: 8, borderTop: '1px solid var(--border)', textAlign: 'center', fontSize: 'var(--fs-label)', whiteSpace: 'nowrap' } },
        E('div', { style: { background: 'var(--raised)', padding: '5px 4px', borderRadius: 2 } }, E('div', { style: { color: 'var(--muted)' } }, 'NIFTY'), E('div', { style: { color: 'var(--bright)', marginTop: 2 } }, qMap['NIFTY 50'] ? qMap['NIFTY 50'].price.toLocaleString('en-IN') : '--')),
        E('div', { style: { background: 'var(--raised)', padding: '5px 4px', borderRadius: 2 } }, E('div', { style: { color: 'var(--muted)' } }, 'SENSEX'), E('div', { style: { color: 'var(--bright)', marginTop: 2 } }, qMap['SENSEX'] ? qMap['SENSEX'].price.toLocaleString('en-IN') : '--')),
        E('div', { style: { background: 'var(--raised)', padding: '5px 4px', borderRadius: 2 } }, E('div', { style: { color: 'var(--muted)' } }, 'USD/INR'), E('div', { style: { color: 'var(--yellow)', marginTop: 2 } }, qMap['USD/INR'] ? '₹' + qMap['USD/INR'].price : '--'))
      ),
      E('div', { style: { display: 'flex', justifyContent: 'space-between', marginTop: 8, fontSize: 'var(--fs-label)', whiteSpace: 'nowrap' } },
        sourceUrl ? E('a', { href: sourceUrl, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--blue)' } }, 'Source Report ↗') : E('a', { href: NSE_LINK, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--blue)' } }, 'NSE FII/DII ↗'),
        E('a', { href: NSDL_LINK, target: '_blank', rel: 'noopener noreferrer', style: { color: 'var(--blue)' } }, 'NSDL FPI ↗')
      )
    )
  );
}
