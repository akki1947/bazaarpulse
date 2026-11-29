import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

export default function GovernmentPage() {
  const [tab, setTab] = useState('all');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const streams = useMemo(() => {
    const isRbi  = a => /\brbi\b|repo rate|monetary policy|mpc|governor|crr|slr/i.test((a.title || '') + ' ' + (a.desc || ''));
    const isSebi = a => /\bsebi\b|ipo|f&o|margin|mutual fund|amfi|insider|regulator/i.test((a.title || '') + ' ' + (a.desc || ''));
    const isTax  = a => /\bgst\b|income tax|direct tax|indirect tax|tax collection|cbdt|cbic|customs duty|excise|tds|tcs|capital gains|ltcg|stcg|stt/i.test((a.title || '') + ' ' + (a.desc || ''));
    const isMin  = a => a.category === 'government' || /ministry|cabinet|union budget|parliament|pli|ordinance|centre|govt policy|dpiit|mca/i.test((a.title || '') + ' ' + (a.desc || ''));
    const all = articles.filter(a => isRbi(a) || isSebi(a) || isMin(a) || isTax(a));
    return { all, rbi: all.filter(isRbi), sebi: all.filter(isSebi), ministry: all.filter(isMin), tax: all.filter(isTax) };
  }, [articles]);

  const TABS = [
    { id: 'all',      label: 'All Policy (' + streams.all.length + ')' },
    { id: 'rbi',      label: 'RBI (' + streams.rbi.length + ')' },
    { id: 'sebi',     label: 'SEBI (' + streams.sebi.length + ')' },
    { id: 'ministry', label: 'Ministries (' + streams.ministry.length + ')' },
    { id: 'tax',      label: 'Tax & GST (' + streams.tax.length + ')' },
  ];

  const portals = [
    { name: 'RBI',       full: 'Reserve Bank of India',          href: PROTO + W3 + 'rbi.org.in' },
    { name: 'SEBI',      full: 'Securities & Exchange Board',    href: PROTO + W3 + 'sebi.gov.in' },
    { name: 'NSE',       full: 'National Stock Exchange',        href: PROTO + W3 + 'nseindia.in' },
    { name: 'BSE',       full: 'Bombay Stock Exchange',          href: PROTO + W3 + 'bseindia.com' },
    { name: 'AMFI',      full: 'Association of Mutual Funds',    href: PROTO + W3 + 'amfiindia.com' },
    { name: 'FinMin',    full: 'Ministry of Finance',            href: PROTO + 'finmin.nic.in' },
    { name: 'PIB',       full: 'Press Information Bureau',       href: PROTO + 'pib.gov.in' },
    { name: 'MoSPI',     full: 'Statistics & GDP / CPI Data',    href: PROTO + W3 + 'mospi.gov.in' },
    { name: 'GST',       full: 'GST Council & Collections',      href: PROTO + W3 + 'gst.gov.in' },
    { name: 'IncomeTax', full: 'e-Filing & Direct Tax Portal',   href: PROTO + W3 + 'incometax.gov.in' },
    { name: 'MCA',       full: 'Ministry of Corporate Affairs',  href: PROTO + W3 + 'mca.gov.in' },
    { name: 'IRDAI',     full: 'Insurance Regulatory Authority', href: PROTO + 'irdai.gov.in' },
    { name: 'PFRDA',     full: 'Pension & NPS Regulator',        href: PROTO + W3 + 'pfrda.org.in' },
    { name: 'DPIIT',     full: 'Industry & Startup India',       href: PROTO + 'dpiit.gov.in' },
  ];

  const activeList = streams[tab] || [];
  const E = React.createElement;

  return E(Layout, { title: 'Govt & Policy', desc: 'Live RBI, SEBI, Ministries, and Tax & GST regulatory intelligence stream' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--yellow)' } }), 'Live Regulatory & Policy Stream', E('span', { className: 'slbl-count' }, activeList.length + ' stories')),
        E('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 } },
          TABS.map(t => E('button', { key: t.id, onClick: () => setTab(t.id), className: 'fchip ' + (tab === t.id ? 'on' : '') }, t.label))
        ),
        isLoading ? Array.from({ length: 5 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 80, marginBottom: 10 } })) : activeList.length > 0 ? activeList.map(a => E(ArticleCard, { key: a.id, article: a })) : E('div', { style: { padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching regulatory updates in the current feed window.')
      ),
      E('div', { className: 'shell-aside' },
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '📋 Official Portals'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            portals.map((b, i) => E('a', { key: i, href: b.href, target: '_blank', rel: 'noopener noreferrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, b.name + ' · ' + b.full), E('span', { style: { color: 'var(--blue)' } }, '↗')))
          )
        )
      )
    )
  );
}
