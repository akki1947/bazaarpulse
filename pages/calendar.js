import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import anchorEvents from '../data/calendarEvents.json';
import { getWatchedTickers, subscribeWatchlist } from '../lib/watchlist';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const CAL_TABS = [
  { id: 'ALL',          label: 'All Events',          accent: 'var(--blue)' },
  { id: 'holiday',      label: 'NSE/BSE Holidays',    accent: 'var(--red)' },
  { id: 'macro-india',  label: 'India Macro & RBI',   accent: 'var(--cyan)' },
  { id: 'macro-global', label: 'Global / US Fed',     accent: 'var(--yellow)' },
  { id: 'earnings',     label: 'Earnings & F&O',      accent: 'var(--green)' },
];

const HORIZON_TABS = [
  { id: 'upcoming', label: 'Upcoming' },
  { id: '2026',     label: '2026' },
  { id: '2027',     label: '2027' },
  { id: 'all',      label: 'Full Schedule' },
];

function getIstTodayIso() {
  const now = new Date();
  const parts = new Intl.DateTimeFormat('en-CA', {
    timeZone: 'Asia/Kolkata',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).formatToParts(now);
  const y = parts.find(p => p.type === 'year')?.value || '2026';
  const m = parts.find(p => p.type === 'month')?.value || '12';
  const d = parts.find(p => p.type === 'day')?.value || '03';
  return y + '-' + m + '-' + d;
}

function diffDaysFromIst(targetIso, todayIso) {
  const t0 = Date.parse(todayIso + 'T00:00:00Z');
  const t1 = Date.parse(targetIso + 'T00:00:00Z');
  if (Number.isNaN(t0) || Number.isNaN(t1)) return 0;
  return Math.round((t1 - t0) / (1000 * 60 * 60 * 24));
}

function formatEventDate(iso) {
  const d = new Date(iso + 'T00:00:00Z');
  if (Number.isNaN(d.getTime())) return { dayNum: '--', monthShort: '---', weekday: '---', full: iso };
  return {
    dayNum: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: '2-digit' }).format(d),
    monthShort: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'short' }).format(d).toUpperCase(),
    weekday: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short' }).format(d),
    full: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(d),
  };
}

function getCountdownBadge(daysDiff) {
  if (daysDiff === 0) return { text: 'TODAY', col: 'var(--green)', bg: 'rgba(63,185,80,0.16)' };
  if (daysDiff === 1) return { text: 'TOMORROW', col: 'var(--yellow)', bg: 'rgba(210,153,34,0.16)' };
  if (daysDiff > 1 && daysDiff <= 7) return { text: 'IN ' + daysDiff + ' DAYS', col: 'var(--blue)', bg: 'rgba(88,166,255,0.14)' };
  if (daysDiff > 7) return { text: 'IN ' + daysDiff + ' DAYS', col: 'var(--body)', bg: 'var(--raised)' };
  return { text: 'COMPLETED', col: 'var(--muted)', bg: 'var(--bg)' };
}
export default function CalendarPage() {
  const router = useRouter();
  const [catTab, setCatTab] = useState('ALL');
  const [horizon, setHorizon] = useState('upcoming');
  const [watchlistOnly, setWatchlistOnly] = useState(false);
  const [watchedTickers, setWatchedTickers] = useState([]);
  const [todayIso, setTodayIso] = useState('2026-12-03');

  useEffect(() => {
    setTodayIso(getIstTodayIso());
    const sync = () => setWatchedTickers(getWatchedTickers());
    sync();
    return subscribeWatchlist(sync);
  }, []);

  const { data, isLoading } = useSWR('/api/calendar', fetcher, {
    revalidateOnFocus: false,
    dedupingInterval: 30 * 60 * 1000,
  });

  const events = useMemo(() => {
    const raw = Array.isArray(data?.events) && data.events.length > 0 ? data.events : anchorEvents;
    return raw.map(ev => {
      const daysDiff = diffDaysFromIst(ev.date, todayIso);
      const dateParts = formatEventDate(ev.date);
      return { ...ev, daysDiff, dateParts };
    });
  }, [data, todayIso]);

  const watchedSet = useMemo(() => new Set(watchedTickers), [watchedTickers]);

  const nextHoliday = useMemo(() => {
    return events.find(e => e.type === 'holiday' && e.daysDiff >= 0) || null;
  }, [events]);

  const nextMacroEvent = useMemo(() => {
    return events.find(e => (e.type === 'macro-india' || e.type === 'macro-global') && e.daysDiff >= 0) || null;
  }, [events]);

  const nextEarningsEvent = useMemo(() => {
    return events.find(e => e.type === 'earnings' && e.daysDiff >= 0) || null;
  }, [events]);

  const countsByTab = useMemo(() => {
    const map = { ALL: 0, holiday: 0, 'macro-india': 0, 'macro-global': 0, earnings: 0 };
    for (const ev of events) {
      if (horizon === 'upcoming' && ev.daysDiff < 0) continue;
      if ((horizon === '2026' || horizon === '2027') && !String(ev.date).startsWith(horizon)) continue;
      if (watchlistOnly && !(Array.isArray(ev.tickers) && ev.tickers.some(t => watchedSet.has(t)))) continue;
      map.ALL++;
      map[ev.type] = (map[ev.type] || 0) + 1;
    }
    return map;
  }, [events, horizon, watchlistOnly, watchedSet]);

  const filteredEvents = useMemo(() => {
    return events.filter(ev => {
      if (catTab !== 'ALL' && ev.type !== catTab) return false;
      if (horizon === 'upcoming' && ev.daysDiff < 0) return false;
      if ((horizon === '2026' || horizon === '2027') && !String(ev.date).startsWith(horizon)) return false;
      if (watchlistOnly && !(Array.isArray(ev.tickers) && ev.tickers.some(t => watchedSet.has(t)))) return false;
      return true;
    });
  }, [events, catTab, horizon, watchlistOnly, watchedSet]);

  const E = React.createElement;

  const typeStyle = type => {
    if (type === 'holiday') return { label: 'MARKET HOLIDAY', col: 'var(--red)', border: 'var(--red)' };
    if (type === 'macro-india') return { label: 'INDIA MACRO / RBI', col: 'var(--cyan)', border: 'var(--cyan)' };
    if (type === 'macro-global') return { label: 'GLOBAL / US FED', col: 'var(--yellow)', border: 'var(--yellow)' };
    return { label: 'EARNINGS & F&O', col: 'var(--green)', border: 'var(--green)' };
  };

  return E(Layout, { title: 'Economic, Earnings & NSE/BSE Holiday Calendar', desc: 'Live NSE/BSE Trading Holidays, RBI MPC, US FOMC, Union Budget, CPI/GDP prints & corporate earnings calendar' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(220px, 1fr))', gap: 12, marginBottom: 18 } },
          [
            { title: 'NEXT NSE/BSE TRADING HOLIDAY', ev: nextHoliday, accent: 'var(--red)' },
            { title: 'NEXT HIGH-IMPACT MACRO / POLICY', ev: nextMacroEvent, accent: 'var(--cyan)' },
            { title: 'NEXT EARNINGS / F&O EXPIRY', ev: nextEarningsEvent, accent: 'var(--green)' },
          ].map((card, idx) => {
            const badge = card.ev ? getCountdownBadge(card.ev.daysDiff) : null;
            return E('div', {
              key: idx,
              style: {
                background: 'var(--surface)',
                border: '1px solid var(--border2)',
                borderTop: '3px solid ' + card.accent,
                borderRadius: 8,
                padding: '12px 14px',
              }
            },
              E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 6 } },
                E('span', { style: { fontSize: '0.66rem', fontWeight: 800, letterSpacing: '0.06em', color: card.accent } }, card.title),
                badge ? E('span', { style: { fontSize: '0.65rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: badge.col, background: badge.bg, padding: '2px 7px', borderRadius: 4 } }, badge.text) : null
              ),
              card.ev
                ? E(React.Fragment, null,
                    E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.35, marginBottom: 4 } }, card.ev.title),
                    E('div', { style: { fontSize: '0.72rem', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, card.ev.dateParts.full + MID_DOT + card.ev.exchange)
                  )
                : E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, 'Loading schedule...')
            );
          })
        ),

        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 } },
          CAL_TABS.map(t => E('button', {
            key: t.id,
            type: 'button',
            onClick: () => setCatTab(t.id),
            className: 'fchip ' + (catTab === t.id ? 'on' : ''),
          }, t.label + ' (' + (countsByTab[t.id] || 0) + ')'))
        ),

        E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 16 } },
          HORIZON_TABS.map(h => E('button', {
            key: h.id,
            type: 'button',
            onClick: () => setHorizon(h.id),
            className: 'tb-btn',
            style: horizon === h.id ? { background: 'var(--blue)', color: 'var(--accent-fg)', borderColor: 'var(--blue)' } : undefined,
          }, h.label)),
          E('button', {
            type: 'button',
            onClick: () => setWatchlistOnly(v => !v),
            className: 'tb-btn',
            style: watchlistOnly
              ? { marginLeft: 'auto', background: 'rgba(198,248,6,0.18)', color: 'var(--blue)', borderColor: 'var(--blue)' }
              : { marginLeft: 'auto' },
          }, (watchlistOnly ? '\u2605 Watchlist Filter ON (' : '\u2606 Filter by My Watchlist (') + watchedTickers.length + ')')
        ),

        E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
          E('span', { className: 'slbl-dot' }),
          'Market, Policy & Holiday Schedule (IST)',
          E('span', { className: 'slbl-count' }, filteredEvents.length + ' events')
        ),

        isLoading && events.length === 0
? Array.from({ length: 6 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 74, marginBottom: 10 } }))
: filteredEvents.length > 0
? E('div', { style: { display: 'flex', flexDirection: 'column', gap: 10 } },
filteredEvents.map(ev => {
const meta = typeStyle(ev.type);
const badge = getCountdownBadge(ev.daysDiff);
const matchingTickers = (ev.tickers || []).filter(t => watchedSet.has(t));
const isWatchedHit = matchingTickers.length > 0;
return E('div', {
key: ev.id,
style: {
display: 'flex',
alignItems: 'stretch',
gap: 12,
background: isWatchedHit ? 'rgba(198,248,6,0.06)' : 'var(--surface)',
border: '1px solid ' + (isWatchedHit ? 'var(--blue)' : 'var(--border)'),
borderLeft: '4px solid ' + meta.border,
borderRadius: 8,
padding: '10px 14px',
opacity: ev.daysDiff < 0 ? 0.68 : 1,
}
},
E('div', {
style: {
minWidth: 58,
display: 'flex',
flexDirection: 'column',
alignItems: 'center',
justifyContent: 'center',
background: 'var(--bg)',
border: '1px solid var(--border2)',
borderRadius: 6,
padding: '6px 8px',
flexShrink: 0,
}
},
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, color: meta.col, letterSpacing: '0.06em' } }, ev.dateParts.monthShort),
E('span', { style: { fontSize: '1.15rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--bright)', lineHeight: 1.15 } }, ev.dateParts.dayNum),
E('span', { style: { fontSize: '0.64rem', color: 'var(--muted)', textTransform: 'uppercase' } }, ev.dateParts.weekday)
),
E('div', { style: { flex: 1, minWidth: 0 } },
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 4 } },
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, color: meta.col, letterSpacing: '0.06em' } }, meta.label),
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: badge.col, background: badge.bg, padding: '1px 6px', borderRadius: 4 } }, badge.text),
isWatchedHit ? E('span', { style: { fontSize: '0.64rem', fontWeight: 800, color: 'var(--blue)', background: 'rgba(88,166,255,0.14)', padding: '1px 6px', borderRadius: 4 } }, '\u2605 WATCHLIST MATCH') : null,
E('span', { style: { marginLeft: 'auto', fontSize: '0.68rem', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, ev.exchange)
),
ev.link
? E('a', { href: ev.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'block', fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.35, marginBottom: 3 } }, ev.title)
: E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.35, marginBottom: 3 } }, ev.title),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, ev.session),
Array.isArray(ev.tickers) && ev.tickers.length > 0
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 6 } },
ev.tickers.map(tk => E('button', {
key: tk,
type: 'button',
onClick: () => router.push('/?ticker=' + encodeURIComponent(tk)),
style: {
fontSize: '0.68rem',
fontFamily: 'var(--font-mono)',
fontWeight: 700,
color: watchedSet.has(tk) ? 'var(--accent-fg)' : 'var(--blue)',
background: watchedSet.has(tk) ? 'var(--blue)' : 'rgba(88,166,255,0.1)',
border: '1px solid var(--blue)',
borderRadius: 4,
padding: '1px 6px',
}
}, '$' + tk))
)
: null
)
);
})
)
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } },
watchlistOnly
? 'No scheduled calendar events match your current Watchlist tickers in this filter.'
: 'No events found for the selected filter.'
)
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--red)' } },
E('div', { className: 'w-head' }, '\ud83d\udcc5 Upcoming NSE/BSE Holidays'),
E('div', { className: 'w-body' },
events.filter(e => e.type === 'holiday' && e.daysDiff >= 0).slice(0, 6).map(h =>
E('div', {
key: h.id,
onClick: () => { setCatTab('holiday'); setHorizon('upcoming'); },
className: 'aside-row',
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)' } }, h.title),
E('div', { style: { fontSize: '0.68rem', color: 'var(--muted)' } }, h.dateParts.full)
),
E('span', { style: { fontSize: '0.66rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--red)', flexShrink: 0 } }, h.daysDiff === 0 ? 'TODAY' : (h.daysDiff + 'd'))
)
)
)
),
E('div', { className: 'widget', style: { borderTop: '3px solid var(--cyan)' } },
E('div', { className: 'w-head' }, '\ud83c\udfdb\ufe0f Key Central Bank & Policy Dates'),
E('div', { className: 'w-body' },
events.filter(e => (e.type === 'macro-india' || e.type === 'macro-global') && e.daysDiff >= 0).slice(0, 6).map(m =>
E('div', {
key: m.id,
onClick: () => { setCatTab(m.type); setHorizon('upcoming'); },
className: 'aside-row',
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, m.title),
E('div', { style: { fontSize: '0.68rem', color: 'var(--muted)' } }, m.dateParts.full)
),
E('span', { style: { fontSize: '0.66rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--cyan)', flexShrink: 0 } }, m.daysDiff === 0 ? 'TODAY' : (m.daysDiff + 'd'))
)
)
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\u23f0 Indian Market Session Timings (IST)'),
E('div', { className: 'w-body', style: { fontSize: 'var(--fs-xs)', color: 'var(--body)', display: 'flex', flexDirection: 'column', gap: 6 } },
E('div', { style: { display: 'flex', justifyContent: 'space-between' } }, E('span', { style: { color: 'var(--muted)' } }, 'Pre-Open Session'), E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700 } }, '09:00 \u2013 09:15')),
E('div', { style: { display: 'flex', justifyContent: 'space-between' } }, E('span', { style: { color: 'var(--muted)' } }, 'Normal Equity & F&O'), E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--green)' } }, '09:15 \u2013 15:30')),
E('div', { style: { display: 'flex', justifyContent: 'space-between' } }, E('span', { style: { color: 'var(--muted)' } }, 'Closing / Post-Close'), E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700 } }, '15:30 \u2013 16:00')),
E('div', { style: { display: 'flex', justifyContent: 'space-between' } }, E('span', { style: { color: 'var(--muted)' } }, 'MCX Commodity'), E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700 } }, '09:00 \u2013 23:30'))
)
)
)
)
);
}