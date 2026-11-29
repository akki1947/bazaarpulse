import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

const CALL_GROUPS = [
  { id: 'ALL',       label: 'All Calls',  keys: [] },
  { id: 'short',     label: 'Short-Term', keys: ['tomorrow', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'next week', 'this week', 'short-term', 'short term', 'stop loss', 'stop-loss', 'breakout'] },
  { id: 'long',      label: 'Long-Term',  keys: ['long-term', 'long term', 'three-year', '5 years', '2027', 'multi-year', 'target price', 'upside'] },
  { id: 'investing', label: 'Investing',  keys: ['investing', 'portfolio', 'fund managers', 'large-cap', 'mid-cap', 'small-cap', 'dividend', 'value', 'wealth', 'vijay kedia', 'rajeev thakkar', 's. naren'] },
  { id: 'trading',   label: 'Trading',    keys: ['trading', 'intraday', 'ganesh dongre', 'chandan taparia', 'sumeet bagadia', 'kkunal', 'f&o', 'futures', 'options'] },
];

const WORLD_REPORT_KEYS = [
  'imf', 'world bank', 'oecd', 'wef', 'world economic forum', 'goldman sachs', 'morgan stanley', 'jpmorgan',
  'mckinsey', 'unctad', 'wto', 'opec', 'bis', 'federal reserve', 'global outlook', 'world economic outlook',
  'global growth', 'sovereign debt', 'global trade', 'climate finance', 'ai report', 'semiconductor outlook'
];

const CITIZEN_KEYS = [
  'inflation', 'food price', 'protein', 'milk', 'lpg', 'petrol', 'diesel', 'emi', 'home loan', 'gold loan',
  'layoff', 'lay off', 'jobs', 'hiring', 'salary', 'wages', 'income tax', 'gst', 'epfo', 'pf ', 'pension',
  'healthcare', 'hospital', 'education', 'housing', 'rent', 'drought', 'electricity', 'household', 'middle class', 'farmer'
];

const OFFICIAL_REPORTS = [
  { name: 'RBI Bulletin & Reports',    href: PROTO + W3 + 'rbi.org.in/Scripts/BS_ViewBulletin.aspx' },
  { name: 'India Economic Survey',     href: PROTO + 'indiabudget.gov.in/economicsurvey/' },
  { name: 'Union Budget Documents',    href: PROTO + 'indiabudget.gov.in/' },
  { name: 'MoSPI / NSO Macro Data',    href: PROTO + W3 + 'mospi.gov.in/' },
  { name: 'SEBI Research & Reports',   href: PROTO + W3 + 'sebi.gov.in/reports-and-statistics.html' },
  { name: 'NSDL FPI Daily Data',       href: PROTO + 'fpi.nsdl.co.in/web/Reports/Latest.aspx' },
  { name: 'World Bank India Overview', href: PROTO + W3 + 'worldbank.org/en/country/india' },
  { name: 'IMF World Economic Outlook',href: PROTO + W3 + 'imf.org/en/Publications/WEO' },
];

function extractStockCalls(articles) {
  const callRx = /stocks to buy|shares to buy|top.*stocks|target price|stop loss|stop-loss|buy rating|sell rating|upside|downside|brokerage.*picks|ganesh dongre|chandan taparia|sumeet bagadia|jm financial|motilal oswal|elara capital|hsbc|jefferies|nomura|anand rathi|choice broking|vijay kedia|rajeev thakkar|s\\. naren/i;
  const out = [];
  const seen = new Set();
  for (const a of articles) {
    const full = (a.title || '') + ' ' + (a.desc || '');
    if (!callRx.test(full)) continue;
    const lower = full.toLowerCase();
    const action = /\\bsell\\b|downside|reduce|underperform/i.test(full) ? 'SELL' : 'BUY';
    let horizon = 'Investing';
    for (const g of CALL_GROUPS.slice(1)) {
      if (g.keys.some(k => lower.includes(k))) { horizon = g.label; break; }
    }
    const tgtMatch = full.match(/(?:target(?:\\s*price)?|tp)\\s*(?:of|at|:)?\\s*(?:rs\\.?|₹)?\\s*([\\d,]+(?:\\.\\d+)?)/i);
    const target = tgtMatch ? '₹' + tgtMatch.at(1) : null;
    const tickers = Array.isArray(a.tickers) && a.tickers.length > 0 ? a.tickers : [];
    if (tickers.length > 0) {
      for (const t of tickers) {
        const key = t + '-' + action;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ stock: '$' + t, action, horizon, target, source: a.source, link: a.link });
      }
    } else {
      const nameMatch = (a.title || '').match(/\\b([A-Z][A-Za-z&]+(?:\\s+[A-Z][A-Za-z&]+)?)\\s+(?:share price|stock|shares|gets buy|gets sell|target)/);
      if (nameMatch) {
        const stockName = nameMatch.at(1).trim();
        const key = stockName.toUpperCase() + '-' + action;
        if (!seen.has(key)) {
          seen.add(key);
          out.push({ stock: stockName, action, horizon, target, source: a.source, link: a.link });
        }
      }
    }
  }
  return out;
}

export default function ResearchReportPage() {
  const [activeTab, setActiveTab] = useState('calls');
  const [group, setGroup] = useState('ALL');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const allCalls = useMemo(() => extractStockCalls(articles), [articles]);
  const counts = useMemo(() => {
    const c = { ALL: allCalls.length };
    for (const g of CALL_GROUPS.slice(1)) {
      c[g.id] = allCalls.filter(x => x.horizon === g.label).length;
    }
    return c;
  }, [allCalls]);

  const visibleCalls = useMemo(() => {
    if (group === 'ALL') return allCalls;
    const def = CALL_GROUPS.find(g => g.id === group);
    return def ? allCalls.filter(x => x.horizon === def.label) : allCalls;
  }, [allCalls, group]);

  const worldBuzzingReports = useMemo(() => {
    return articles.filter(a => {
      const txt = ((a.title || '') + ' ' + (a.desc || '')).toLowerCase();
      return WORLD_REPORT_KEYS.some(k => txt.includes(k));
    }).slice(0, 20);
  }, [articles]);

  const { indiaLinks, worldLinks } = useMemo(() => {
    const matched = articles.filter(a => CITIZEN_KEYS.some(k => ((a.title || '') + ' ' + (a.desc || '')).toLowerCase().includes(k)));
    const indRx = /\bindia\b|indian|rbi|sebi|rupee|inr|mumbai|delhi|bengaluru|states|centre|modi|epfo|upi|rabi|monsoon|lakh|crore/i;
    const ind = [], wld = [];
    for (const a of matched) {
      if (indRx.test((a.title || '') + ' ' + (a.desc || ''))) ind.push(a);
      else wld.push(a);
    }
    return { indiaLinks: ind.slice(0, 15), worldLinks: wld.slice(0, 15) };
  }, [articles]);

  const E = React.createElement;
  const renderLinkList = (list, emptyMsg) => E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', padding: '4px 14px', marginBottom: 24 } },
    list.length > 0 ? list.map((item, i) => E('div', { key: item.id || i, style: { padding: '9px 0', borderBottom: i < list.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 } },
      E('div', null,
        E('a', { href: item.link, target: '_blank', rel: 'noopener noreferrer', style: { fontSize: 'var(--fs-sm)', fontWeight: 600, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, item.title),
        E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', marginTop: 3 } }, item.source + ' · ' + (item.pub ? new Date(item.pub).toLocaleDateString('en-IN') : 'Latest'))
      ),
      E('a', { href: item.link, target: '_blank', rel: 'noopener noreferrer', style: { fontSize: 'var(--fs-label)', color: 'var(--blue)', flexShrink: 0 } }, 'Link ↗')
    )) : E('div', { style: { padding: 14, color: 'var(--muted)', fontSize: 'var(--fs-xs)' } }, emptyMsg)
  );

  const SUB_TABS = [
    { id: 'calls',     label: '📈 Veteran Buy/Sell Calls (' + allCalls.length + ')' },
    { id: 'worldrep',  label: '🌐 Critical World Reports (' + worldBuzzingReports.length + ')' },
    { id: 'household', label: '🏠 Household & Citizen Impact (' + (indiaLinks.length + worldLinks.length) + ')' },
  ];

  return E(Layout, { title: 'Research Report', desc: 'Veteran stock buy/sell calls, critical global research reports, and household impact links' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16, paddingBottom: 10, borderBottom: '1px solid var(--border)' } },
          SUB_TABS.map(t => E('button', { key: t.id, onClick: () => setActiveTab(t.id), className: 'fchip ' + (activeTab === t.id ? 'on' : '') }, t.label))
        ),
        activeTab === 'calls' ? E('div', null,
          E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'Veteran & Brokerage Stock Calls (Stock & Call Only)', E('span', { className: 'slbl-count' }, 'Last Market Close')),
          E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 14 } },
            CALL_GROUPS.map(g => E('button', { key: g.id, onClick: () => setGroup(prev => prev === g.id && g.id !== 'ALL' ? 'ALL' : g.id), className: 'fchip ' + (group === g.id ? 'on' : '') }, g.label + ' (' + (counts[g.id] || 0) + ')'))
          ),
          isLoading ? E('div', { className: 'skel', style: { height: 120 } }) : visibleCalls.length > 0 ? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill,minmax(220px,1fr))', gap: 10 } },
            visibleCalls.map((c, idx) => E('a', { key: idx, href: c.link, target: '_blank', rel: 'noopener noreferrer', style: { display: 'block', background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid ' + (c.action === 'BUY' ? 'var(--green)' : 'var(--red)'), padding: '12px 14px' } },
              E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 } },
                E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-mono)' } }, c.stock),
                E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: c.action === 'BUY' ? 'var(--green)' : 'var(--red)', border: '1px solid ' + (c.action === 'BUY' ? 'var(--green)' : 'var(--red)'), padding: '2px 6px', borderRadius: 2 } }, c.action)
              ),
              E('div', { style: { display: 'flex', justifyContent: 'space-between', fontSize: 'var(--fs-label)', color: 'var(--muted)' } },
                E('span', null, c.horizon + (c.target ? ' · Target ' + c.target : '')),
                E('span', { style: { color: 'var(--blue)' } }, c.source + ' ↗')
              )
            ))
          ) : E('div', { style: { padding: 24, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No extracted stock calls for this horizon in current close window.')
        ) : null,
        activeTab === 'worldrep' ? E('div', null,
          E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--purple)' } }), 'Critical & Buzzing World Research Reports', E('span', { className: 'slbl-count' }, worldBuzzingReports.length + ' links')),
          renderLinkList(worldBuzzingReports, 'No critical global research reports in current feed window.')
        ) : null,
        activeTab === 'household' ? E('div', null,
          E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--orange)' } }), '🇮🇳 India Citizen & Household Impact Reports', E('span', { className: 'slbl-count' }, indiaLinks.length + ' links')),
          renderLinkList(indiaLinks, 'No matching India household reports in current feed.'),
          E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--cyan)' } }), '🌍 World Citizen & Cost-of-Living Reports', E('span', { className: 'slbl-count' }, worldLinks.length + ' links')),
          renderLinkList(worldLinks, 'No matching global citizen reports in current feed.')
        ) : null
      ),
      E('div', { className: 'shell-aside' },
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '📊 Call Horizons'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            CALL_GROUPS.slice(1).map(g => E('button', { key: g.id, type: 'button', className: 'aside-row ' + (group === g.id ? 'active' : ''), onClick: () => { setActiveTab('calls'); setGroup(prev => prev === g.id ? 'ALL' : g.id); }, style: { width: '100%', background: 'none', border: 'none', borderBottom: '1px solid var(--border)', padding: '8px 12px', margin: 0 } }, E('span', null, g.label), E('span', null, counts[g.id] || 0)))
          )
        ),
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '📑 Official Research Portals'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            OFFICIAL_REPORTS.map((r, i) => E('a', { key: i, href: r.href, target: '_blank', rel: 'noopener noreferrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, r.name), E('span', { style: { color: 'var(--blue)' } }, '↗')))
          )
        )
      )
    )
  );
}
