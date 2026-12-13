import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const ETF_CATS = ['ALL', 'Index', 'Sectoral', 'Gold & Silver', 'Global', 'Liquid'];
const MF_CATS = ['ALL', 'Flexi Cap', 'Large & Mid', 'Mid Cap', 'Small Cap', 'Multi-Asset', 'Index Fund'];

const MF_NEWS_RX = /\b(mutual fund|mutual funds|amfi|sip inflow|sip inflows|nfo|new fund offer|etf|etfs|nifty bees|gold etf|silver etf|index fund|expense ratio|sebi.*fund|aum|fund house|asset management)\b/i;

export default function FundsPage() {
  const [view, setView] = useState('etfs');
  const [etfCat, setEtfCat] = useState('ALL');
  const [highLiqOnly, setHighLiqOnly] = useState(false);
  const [etfSort, setEtfSort] = useState('aum');
  const [mfCat, setMfCat] = useState('ALL');
  const [mfSort, setMfSort] = useState('ret1y');

  const { data: fundsData, isLoading: fundsLoading } = useSWR('/api/funds?v=3', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 15 * 60 * 1000,
  });

  const { data: feedData, isLoading: feedLoading } = useSWR('/api/feed?v=35', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 10 * 60 * 1000,
  });

  const etfs = Array.isArray(fundsData?.etfs) ? fundsData.etfs : new Array();
  const mutualFunds = Array.isArray(fundsData?.mutualFunds) ? fundsData.mutualFunds : new Array();

  const filteredEtfs = useMemo(() => {
    const base = etfs.filter(e => {
      if (etfCat !== 'ALL' && e.category !== etfCat) return false;
      if (highLiqOnly && (e.turnoverCr || 0) < 3) return false;
      return true;
    });
    return [...base].sort((a, b) => {
      if (etfSort === 'turnover') return (b.turnoverCr ?? 0) - (a.turnoverCr ?? 0);
      if (etfSort === 'ret1m') return (b.ret1mPct ?? -999) - (a.ret1mPct ?? -999);
      if (etfSort === 'ret3m') return (b.ret3mPct ?? -999) - (a.ret3mPct ?? -999);
      if (etfSort === 'ret6m') return (b.ret6mPct ?? -999) - (a.ret6mPct ?? -999);
      if (etfSort === 'ret1y') return (b.ret1yPct ?? -999) - (a.ret1yPct ?? -999);
      return (b.aumCr ?? 0) - (a.aumCr ?? 0);
    });
  }, [etfs, etfCat, highLiqOnly, etfSort]);

  const filteredMfs = useMemo(() => {
    const base = mutualFunds.filter(m => mfCat === 'ALL' || m.category === mfCat);
    return [...base].sort((a, b) => {
      if (mfSort === 'aum') return (b.aumCr ?? 0) - (a.aumCr ?? 0);
      if (mfSort === 'ret1m') return (b.ret1mPct ?? -999) - (a.ret1mPct ?? -999);
      if (mfSort === 'ret3m') return (b.ret3mPct ?? -999) - (a.ret3mPct ?? -999);
      if (mfSort === 'ret6m') return (b.ret6mPct ?? -999) - (a.ret6mPct ?? -999);
      return (b.ret1yPct ?? -999) - (a.ret1yPct ?? -999);
    });
  }, [mutualFunds, mfCat, mfSort]);

  const mfNewsArticles = useMemo(() => {
    const all = Array.isArray(feedData?.articles) ? feedData.articles : new Array();
    return all.filter(a => MF_NEWS_RX.test((a.title || '') + ' ' + (a.desc || '')));
  }, [feedData]);

  const E = React.createElement;

  const topTabs = [
    { id: 'etfs', label: 'NSE ETF Screener', badge: 'NSE LISTED ETFS', count: etfs.length },
    { id: 'mf',   label: 'Direct Mutual Funds', badge: 'OFFICIAL AMFI NAV', count: mutualFunds.length },
    { id: 'news', label: 'AMFI, SIP & NFO Wire', badge: 'FUND FLOWS & SEBI', count: mfNewsArticles.length },
  ];

  const renderPct = val => {
    if (val === null || val === undefined) return E('span', { style: { color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, '--');
    const up = val >= 0;
    return E('span', {
      style: {
        fontFamily: 'var(--font-mono)',
        fontWeight: 800,
        color: up ? 'var(--green)' : 'var(--red)',
      },
    }, (up ? '+' : '') + val + '%');
  };

  return E(Layout, {
    title: 'ETFs & Mutual Funds',
    desc: 'Live NSE ETF screener and official AMFI Direct Mutual Fund NAV, AUM, Expense Ratio, and return tracker.',
  },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
          topTabs.map(t => {
            const act = view === t.id;
            return E('button', {
              key: t.id,
              type: 'button',
              onClick: () => setView(t.id),
              style: {
                textAlign: 'left',
                background: act ? 'var(--raised)' : 'var(--surface)',
                border: '1px solid ' + (act ? 'var(--blue)' : 'var(--border)'),
                borderTop: '3px solid ' + (act ? 'var(--blue)' : 'var(--border2)'),
                borderRadius: 10,
                padding: '12px 14px',
                cursor: 'pointer',
              },
            },
              E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 5 } },
                E('span', { style: { fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.06em', color: act ? 'var(--blue)' : 'var(--muted)' } }, t.badge),
                E('span', { style: { fontSize: '0.72rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--bright)' } }, t.count)
              ),
              E('div', { style: { fontFamily: 'var(--font-display)', fontSize: '0.96rem', fontWeight: 800, color: 'var(--bright)' } }, t.label)
            );
          })
        ),
        E('div', { className: 'slbl' },
          E('span', { className: 'slbl-dot' }),
          view === 'etfs'
            ? 'NSE Listed ETF Screener'
            : view === 'mf'
              ? 'AMFI Direct Mutual Funds'
              : 'AMFI SIP Flows, NFO Launches & SEBI Fund Circulars',
          E('span', { className: 'slbl-count' },
            (view === 'etfs' ? filteredEtfs.length : view === 'mf' ? filteredMfs.length : mfNewsArticles.length) + ' items'
          )
        ),
        view === 'etfs'
          ? E(React.Fragment, null,
              E('div', { className: 'filter-bar' },
                ETF_CATS.map(c =>
                  E('button', {
                    key: c,
                    type: 'button',
                    onClick: () => setEtfCat(c),
                    className: 'fchip ' + (etfCat === c ? 'on' : ''),
                  }, c === 'ALL' ? ('All ETFs (' + etfs.length + ')') : c)
                ),
                E('span', { className: 'fdiv' }),
                E('button', {
                  type: 'button',
                  onClick: () => setHighLiqOnly(prev => !prev),
                  className: 'fchip ' + (highLiqOnly ? 'on' : ''),
                }, (highLiqOnly ? '\u2713 ' : '') + 'Liquid (\u2265 \u20b93Cr/d)'),
                E('div', { style: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 } },
                  E('span', { style: { fontSize: '0.65rem', fontWeight: 700, color: 'var(--muted)' } }, 'SORT:'),
                  E('select', {
                    value: etfSort,
                    onChange: e => setEtfSort(e.target.value),
                    style: {
                      background: 'var(--surface)',
                      color: 'var(--bright)',
                      border: '1px solid var(--border2)',
                      borderRadius: 7,
                      padding: '4px 8px',
                      fontSize: '0.72rem',
                      fontWeight: 700,
                    },
                  },
                    E('option', { value: 'aum' }, 'AUM (\u20b9 Cr)'),
                    E('option', { value: 'turnover' }, '20D Turnover (\u20b9 Cr)'),
                    E('option', { value: 'ret1m' }, '1M Return %'),
                    E('option', { value: 'ret3m' }, '3M Return %'),
                    E('option', { value: 'ret6m' }, '6M Return %'),
                    E('option', { value: 'ret1y' }, '1Y Return %')
                  )
                )
              ),
              fundsLoading && etfs.length === 0
                ? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 82, marginBottom: 10 } }))
                : E('div', { style: { display: 'flex', flexDirection: 'column', gap: 9 } },
                    filteredEtfs.map(etf => {
                      const up = etf.dayChgPct >= 0;
                      const liqBg = etf.liqTier === 'HIGH LIQ' ? 'rgba(34,197,94,0.14)' : 'var(--raised)';
                      const liqCol = etf.liqTier === 'HIGH LIQ' ? 'var(--green)' : 'var(--muted)';
                      return E('div', {
                        key: etf.symbol,
                        style: {
                          background: 'var(--surface)',
                          border: '1px solid var(--border)',
                          borderLeft: '4px solid ' + (up ? 'var(--green)' : 'var(--red)'),
                          borderRadius: 10,
                          padding: '12px 14px',
                        },
                      },
                        E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 8 } },
                          E('div', null,
                            E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 } },
                              E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.94rem', fontWeight: 800, color: 'var(--bright)' } }, '$' + etf.symbol),
                                                            E('span', {
                                style: {
                                  fontSize: '0.58rem',
                                  fontWeight: 800,
fontFamily: 'var(--font-mono)',
padding: '2px 6px',
borderRadius: 4,
background: liqBg,
color: liqCol,
border: '1px solid var(--border2)',
},
}, etf.liqTier)
),
E('div', { style: { fontSize: '0.73rem', color: 'var(--muted)' } }, etf.name + MID_DOT + 'Tracks: ' + etf.benchmark)
),
E('div', { style: { textAlign: 'right', flexShrink: 0 } },
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.96rem', fontWeight: 800, color: 'var(--bright)' } }, '\u20b9' + etf.ltp.toLocaleString('en-IN')),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.72rem', fontWeight: 800, color: up ? 'var(--green)' : 'var(--red)' } }, (up ? '\u25b2 +' : '\u25bc ') + etf.dayChgPct + '%')
)
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' } },
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, 'CATEGORY'),
E('div', { style: { fontSize: '0.75rem', fontWeight: 800, color: 'var(--bright)' } }, etf.category)
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, 'EXPENSE RATIO'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.76rem', fontWeight: 800, color: 'var(--cyan)' } }, etf.terPct != null ? etf.terPct + '%' : '--')
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, 'AUM'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.76rem', fontWeight: 800, color: 'var(--bright)' } }, '\u20b9' + Number(etf.aumCr || 0).toLocaleString('en-IN') + ' Cr')
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '20D TURNOVER'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.76rem', fontWeight: 800, color: 'var(--blue)' } }, '\u20b9' + etf.turnoverCr + ' Cr/d')
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '1M RETURN'),
E('div', { style: { fontSize: '0.76rem' } }, renderPct(etf.ret1mPct))
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '3M RETURN'),
E('div', { style: { fontSize: '0.76rem' } }, renderPct(etf.ret3mPct))
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '6M RETURN'),
E('div', { style: { fontSize: '0.76rem' } }, renderPct(etf.ret6mPct))
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '1Y RETURN'),
E('div', { style: { fontSize: '0.76rem' } }, renderPct(etf.ret1yPct))
)
)
);
})
)
)
: view === 'mf'
? E(React.Fragment, null,
E('div', { className: 'filter-bar' },
MF_CATS.map(c =>
E('button', {
key: c,
type: 'button',
onClick: () => setMfCat(c),
className: 'fchip ' + (mfCat === c ? 'on' : ''),
}, c === 'ALL' ? ('All Direct Funds (' + mutualFunds.length + ')') : c)
),
E('div', { style: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 6 } },
E('span', { style: { fontSize: '0.65rem', fontWeight: 700, color: 'var(--muted)' } }, 'SORT:'),
E('select', {
value: mfSort,
onChange: e => setMfSort(e.target.value),
style: {
background: 'var(--surface)',
color: 'var(--bright)',
border: '1px solid var(--border2)',
borderRadius: 7,
padding: '4px 8px',
fontSize: '0.72rem',
fontWeight: 700,
},
},
E('option', { value: 'ret1y' }, '1Y Return %'),
E('option', { value: 'ret6m' }, '6M Return %'),
E('option', { value: 'ret3m' }, '3M Return %'),
E('option', { value: 'ret1m' }, '1M Return %'),
E('option', { value: 'aum' }, 'AUM (\u20b9 Cr)')
)
)
),
fundsLoading && mutualFunds.length === 0
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 82, marginBottom: 10 } }))
: E('div', { style: { display: 'flex', flexDirection: 'column', gap: 9 } },
filteredMfs.map((mf, idx) => {
const up = mf.dayChgPct >= 0;
return E('div', {
key: mf.code,
style: {
background: 'var(--surface)',
border: '1px solid var(--border)',
borderLeft: '4px solid var(--blue)',
borderRadius: 10,
padding: '12px 14px',
},
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 8 } },
E('div', null,
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 } },
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.68rem', fontWeight: 800, color: 'var(--blue)', background: 'var(--raised)', padding: '1px 6px', borderRadius: 4 } }, '#' + (idx + 1)),
E('span', { style: { fontSize: '0.66rem', fontWeight: 700, color: 'var(--muted)' } }, mf.amc + MID_DOT + 'AMFI #' + mf.code)
),
E('div', { style: { fontFamily: 'var(--font-display)', fontSize: '0.92rem', fontWeight: 800, color: 'var(--bright)' } }, mf.name)
),
E('div', { style: { textAlign: 'right', flexShrink: 0 } },
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.94rem', fontWeight: 800, color: 'var(--bright)' } }, 'NAV \u20b9' + mf.nav.toLocaleString('en-IN')),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.68rem', fontWeight: 700, color: up ? 'var(--green)' : 'var(--red)' } }, (up ? '+' : '') + mf.dayChgPct + '% (' + mf.navDate + ')')
)
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(84px, 1fr))', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)' } },
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, 'CATEGORY'),
E('div', { style: { fontSize: '0.75rem', fontWeight: 800, color: 'var(--bright)' } }, mf.category)
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, 'EXPENSE RATIO'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.76rem', fontWeight: 800, color: 'var(--cyan)' } }, mf.terPct != null ? mf.terPct + '%' : '--')
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, 'AUM'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.76rem', fontWeight: 800, color: 'var(--bright)' } }, '\u20b9' + Number(mf.aumCr || 0).toLocaleString('en-IN') + ' Cr')
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '1M RETURN'),
E('div', { style: { fontSize: '0.76rem' } }, renderPct(mf.ret1mPct))
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '3M RETURN'),
E('div', { style: { fontSize: '0.76rem' } }, renderPct(mf.ret3mPct))
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '6M RETURN'),
E('div', { style: { fontSize: '0.76rem' } }, renderPct(mf.ret6mPct))
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)' } }, '1Y RETURN'),
E('div', { style: { fontSize: '0.76rem' } }, renderPct(mf.ret1yPct))
)
)
);
})
)
)
: feedLoading && mfNewsArticles.length === 0
? Array.from({ length: 4 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: mfNewsArticles.length > 0
? mfNewsArticles.map(a => E(ArticleCard, { key: a.id, article: a }))
: E('div', { style: { padding: 24, textAlign: 'center', fontSize: '0.80rem', color: 'var(--muted)', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 10 } }, 'No live AMFI / SIP / NFO headlines in the current feed window yet.'),
E('div', { style: { marginTop: 18, padding: '10px 14px', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, fontSize: '0.68rem', color: 'var(--muted)', lineHeight: 1.5 } },
'Regulatory Notice: ETF prices & AUM sourced from NSE/AMFI disclosures and Direct Mutual Fund NAVs sourced from official AMFI India data for informational and educational tracking only. BazaarPulse is not a SEBI-registered Investment Adviser or Mutual Fund Distributor.'
)
),
E('div', { className: 'shell-aside' },
(() => {
  const activeList = view === 'mf' ? mutualFunds : etfs;
  const catMap = new Map();
  for (const item of activeList) {
    const c = item.category || 'Other';
    const prev = catMap.get(c) || { cat: c, count: 0, aum: 0, sum1y: 0, valid1y: 0 };
    prev.count += 1;
    prev.aum += Number(item.aumCr || 0);
    if (typeof item.ret1yPct === 'number') {
      prev.sum1y += item.ret1yPct;
      prev.valid1y += 1;
    }
    catMap.set(c, prev);
  }
  const catRows = Array.from(catMap.values())
    .map(r => ({
      cat: r.cat,
      count: r.count,
      aum: r.aum,
      avg1y: r.valid1y > 0 ? Number((r.sum1y / r.valid1y).toFixed(2)) : null,
    }))
    .sort((a, b) => (b.avg1y ?? -999) - (a.avg1y ?? -999));

  return catRows.length > 0
    ? E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
        E('div', { className: 'w-head' }, '\ud83d\udcc8 1 Year Alpha & AUM'),
        E('div', { className: 'w-body' },
          catRows.map(r => {
            const isSel = view === 'mf' ? mfCat === r.cat : etfCat === r.cat;
            return E('div', {
              key: r.cat,
              onClick: () => {
                if (view === 'mf') setMfCat(prev => (prev === r.cat ? 'ALL' : r.cat));
                else {
                  setView('etfs');
                  setEtfCat(prev => (prev === r.cat ? 'ALL' : r.cat));
                }
              },
              className: 'aside-row ' + (isSel ? 'active' : ''),
            },
              E('div', null,
                E('div', { style: { fontWeight: 800, color: 'var(--bright)' } }, r.cat + ' (' + r.count + ')'),
                E('div', { style: { fontSize: '0.64rem', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, 'AUM \u20b9' + r.aum.toLocaleString('en-IN') + ' Cr')
              ),
              r.avg1y !== null
                ? E('span', {
                    style: {
                      fontFamily: 'var(--font-mono)',
                      fontSize: '0.74rem',
                      fontWeight: 800,
                      color: r.avg1y >= 0 ? 'var(--green)' : 'var(--red)',
                    },
                  }, (r.avg1y >= 0 ? '+' : '') + r.avg1y + '%')
                : E('span', { style: { color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, '--')
            );
          })
        )
      )
    : null;
})(),
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head' }, '\ud83c\udfdb\ufe0f Official Portals'),
E('div', { className: 'w-body' },
[
{ label: 'AMFI Official Daily NAVs', url: 'https://amfiindia.com' },
{ label: 'AMFI Monthly SIP Inflow Data', url: 'https://amfiindia.com' },
{ label: 'NSE Live ETF Market Watch', url: 'https://nseindia.com' },
{ label: 'SEBI Mutual Fund Circulars', url: 'https://sebi.gov.in' },
].map((p, idx) =>
E('a', {
key: idx,
href: p.url,
target: '_blank',
rel: 'noopener noreferrer',
className: 'aside-row',
},
E('span', null, p.label),
E('span', { style: { color: 'var(--blue)', fontWeight: 800 } }, '\u2197')
)
)
)
)
)
)
);
}