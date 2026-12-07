import React from 'react';

const YELLOW_BTN = {
  background: '#f59e0b',
  color: '#111827',
  borderColor: '#f59e0b',
  fontWeight: 800,
};

export default function CatalystFilterStrip({
  tabs,
  activeTab,
  onTab,
  buckets,
  mood,
  onMood,
  query,
  onQuery,
  bullCount,
  bearCount,
}) {
  const E = React.createElement;

  return E('div', { style: { marginBottom: 16 } },
    E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 } },
      tabs.map(t => E('button', {
        key: t.id,
        type: 'button',
        onClick: () => onTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
        className: 'fchip ' + (activeTab === t.id ? 'on' : ''),
        style: activeTab === t.id ? YELLOW_BTN : undefined,
      }, t.label + ' (' + (buckets[t.id]?.length || 0) + ')'))
    ),
    E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8 } },
      E('input', {
        type: 'text',
        value: query,
        onChange: e => onQuery(e.target.value),
        placeholder: 'Filter catalysts by stock, order win, profit, USFDA...',
        style: {
          flex: '1 1 210px',
          background: 'var(--surface)',
          border: '1px solid var(--border2)',
          color: 'var(--bright)',
          fontFamily: 'var(--font-sans)',
          fontSize: '0.78rem',
          padding: '6px 10px',
          borderRadius: 6,
          outline: 'none',
        }
      }),
      E('button', {
        type: 'button',
        onClick: () => onMood(prev => prev === 'BULLISH' ? 'ALL' : 'BULLISH'),
        className: 'tb-btn',
        style: mood === 'BULLISH'
          ? { background: 'var(--green)', color: '#111827', borderColor: 'var(--green)', fontWeight: 800, fontSize: '0.70rem' }
          : { fontSize: '0.70rem', color: 'var(--green)', borderColor: 'var(--green)' },
      }, '\u25b2 Bullish (' + bullCount + ')'),
      E('button', {
        type: 'button',
        onClick: () => onMood(prev => prev === 'BEARISH' ? 'ALL' : 'BEARISH'),
        className: 'tb-btn',
        style: mood === 'BEARISH'
          ? { background: 'var(--red)', color: '#ffffff', borderColor: 'var(--red)', fontWeight: 800, fontSize: '0.70rem' }
          : { fontSize: '0.70rem', color: 'var(--red)', borderColor: 'var(--red)' },
      }, '\u25bc Bearish (' + bearCount + ')')
    )
  );
}