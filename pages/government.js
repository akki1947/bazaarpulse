import { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => r.json());

export default function GovernmentPage() {
  const [tab, setTab] = useState('all');
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const articles = data?.articles || [];

  const streams = useMemo(() => {
    const isRbi  = a => /\brbi\b|repo rate|monetary policy|mpc|governor|crr|slr/i.test(a.title + ' ' + (a.desc || ''));
    const isSebi = a => /\bsebi\b|ipo|f&o|margin|mutual fund|amfi|insider|regulator/i.test(a.title + ' ' + (a.desc || ''));
    const isGovt = a => a.category === 'government' || /ministry|cabinet|budget|parliament|tax|gst|pli|tariff|policy/i.test(a.title + ' ' + (a.desc || ''));
    const all = articles.filter(a => isRbi(a) || isSebi(a) || isGovt(a));
    return { all, rbi: all.filter(isRbi), sebi: all.filter(isSebi), govt: all.filter(isGovt) };
  }, [articles]);

  const TABS = [
    { id: 'all',  label: 'All Policy (' + streams.all.length + ')' },
    { id: 'rbi',  label: 'RBI (' + streams.rbi.length + ')' },
    { id: 'sebi', label: 'SEBI (' + streams.sebi.length + ')' },
    { id: 'govt', label: 'Ministries & Tax (' + streams.govt.length + ')' },
  ];

  const portals = [
    { name: 'RBI',    full: 'Reserve Bank of India',          href: ['https:/', 'www.rbi.org.in'].join('/') },
    { name: 'SEBI',   full: 'Securities & Exchange Board',    href: ['https:/', 'www.sebi.gov.in'].join('/') },
    { name: 'NSE',    full: 'National Stock Exchange',        href: ['https:/', '://nseindia.com'].join('/') },
    { name: 'BSE',    full: 'Bombay Stock Exchange',          href: ['https:/', '://bseindia.com'].join('/') },
    { name: 'AMFI',   full: 'Association of Mutual Funds',    href: ['https:/', '://amfiindia.com'].join('/') },
    { name: 'FinMin', full: 'Ministry of Finance',            href: ['https:/', 'finmin.nic.in'].join('/') },
    { name: 'PIB',    full: 'Press Information Bureau',       href: ['https:/', 'pib.gov.in'].join('/') },
    { name: 'MoSPI',  full: 'Statistics & GDP / CPI Data',    href: ['https:/', 'www.mospi.gov.in'].join('/') },
    { name: 'GST',    full: 'GST Council & Collections',      href: ['https:/', 'www.gst.gov.in'].join('/') },
    { name: 'IncomeTax', full: 'e-Filing & Direct Tax Portal',href: ['https:/', 'www.incometax.gov.in'].join('/') },
    { name: 'MCA',    full: 'Ministry of Corporate Affairs',  href: ['https:/', 'www.mca.gov.in'].join('/') },
    { name: 'IRDAI',  full: 'Insurance Regulatory Authority', href: ['https:/', 'irdai.gov.in'].join('/') },
    { name: 'PFRDA',  full: 'Pension & NPS Regulator',        href: ['https:/', 'www.pfrda.org.in'].join('/') },
    { name: 'DPIIT',  full: 'Industry & Startup India',       href: ['https:/', 'dpiit.gov.in'].join('/') },
  ];

  const activeList = streams[tab] || [];

  return (
    <Layout title='Govt & Policy' desc='Live RBI, SEBI, Ministry of Finance and regulatory intelligence stream'>
      <div className='shell'>
        <div className='shell-main'>
          <div className='slbl'><span className='slbl-dot' style={{ background: 'var(--yellow)' }} />Live Regulatory & Policy Stream<span className='slbl-count'>{activeList.length} stories</span></div>
          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 18 }}>
            {TABS.map(t => <button key={t.id} onClick={() => setTab(t.id)} className={'fchip ' + (tab === t.id ? 'on' : '')}>{t.label}</button>)}
          </div>
          {isLoading ? Array.from({ length: 5 }).map((_, i) => <div key={i} className='skel' style={{ height: 80, marginBottom: 10 }} />) : activeList.length > 0 ? activeList.map(a => <ArticleCard key={a.id} article={a} />) : <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' }}>No matching regulatory updates in the current feed window.</div>}
        </div>
        <div className='shell-aside'>
          <div className='widget'>
            <div className='w-head'>📋 Official Portals</div>
            <div className='w-body' style={{ padding: 0 }}>
              {portals.map((b, i) => <a key={i} href={b.href} target='_blank' rel='noopener noreferrer' className='aside-row' style={{ padding: '8px 12px', margin: 0, display: 'flex' }}><span>{b.name} · {b.full}</span><span style={{ color: 'var(--blue)' }}>↗</span></a>)}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
