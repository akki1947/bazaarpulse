import Layout from '../components/layout/Layout';

export default function ResearchReportPage() {
  return (
    <Layout title='Research Report' desc='Institutional and macro research reports for Indian investors'>
      <div className='shell'>
        <div className='shell-main'>
          <div className='slbl'><span className='slbl-dot' style={{ background: 'var(--blue)' }} />Research Report<span className='slbl-count'>Ready</span></div>
          <div style={{ background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--blue)', padding: '20px' }}>
            <div style={{ fontSize: 'var(--fs-md)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-display)', marginBottom: 8 }}>Research Report Hub</div>
            <div style={{ fontSize: 'var(--fs-sm)', color: 'var(--muted)', lineHeight: 1.7 }}>This section is initialized and styled in the terminal layout, ready for the research modules and feeds you specify next.</div>
          </div>
        </div>
        <div className='shell-aside'>
          <div className='widget'>
            <div className='w-head'>📑 Section Status</div>
            <div className='w-body' style={{ fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.7 }}>Awaiting your specification for reports, sources, and filters.</div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
