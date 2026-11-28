import { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import cats from '../../data/categories.json';

const catMap = Object.fromEntries(cats.categories.map(c => [c.id, c]));

function SentimentBadge({ sentiment }) {
  if (!sentiment || sentiment === 'NEUTRAL') return null;
  const isBull = sentiment === 'BULLISH';
  const style = {
    fontSize: 'var(--fs-label)',
    fontWeight: 700,
    letterSpacing: '0.06em',
    padding: '2px 7px',
    borderRadius: 3,
    color: isBull ? 'var(--green)' : 'var(--red)',
    background: isBull ? 'rgba(63,185,80,0.12)' : 'rgba(248,81,73,0.12)',
    border: '1px solid ' + (isBull ? 'var(--green)' : 'var(--red)'),
  };
  return <span style={style}>{isBull ? '▲ BULLISH' : '▼ BEARISH'}</span>;
}

function TickerPills({ tickers = [], onTickerClick }) {
  if (!tickers || tickers.length === 0) return null;
  const btnStyle = {
    fontSize: 'var(--fs-label)',
    fontFamily: 'var(--font-mono)',
    fontWeight: 700,
    color: 'var(--blue)',
    background: 'rgba(88,166,255,0.1)',
    border: '1px solid rgba(88,166,255,0.35)',
    padding: '2px 7px',
    borderRadius: 3,
  };
  return (
    <div style={{ display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 }}>
      {tickers.map(t => (
        <button
          key={t}
          type="button"
          onClick={e => { e.preventDefault(); if (onTickerClick) onTickerClick(t); }}
          title={'Filter feed by $' + t}
          style={btnStyle}
        >
          ${t}
        </button>
      ))}
    </div>
  );
}

export default function ArticleCard({ article, hero = false, onTickerClick }) {
  const [open, setOpen] = useState(false);
  const { title, desc, link, pub, source, category, severity, impact, tickers, sentiment } = article;
  const cat = catMap[category];
  const ago = pub ? formatDistanceToNow(new Date(pub), { addSuffix: true }) : '';

  if (hero) {
    return (
      <div className={'hero-card ' + severity}>
        <div className="hero-eye" style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 }}>
          <span>{severity === 'CRITICAL' ? '⚡ Breaking' : '★ Top Story'} · {cat?.icon} {cat?.label}</span>
          <SentimentBadge sentiment={sentiment} />
        </div>
        <a href={link} target="_blank" rel="noopener noreferrer" className="hero-title" style={{ display: 'block' }}>
          {title}
        </a>
        {desc && <div className="hero-desc">{desc.slice(0, 240)}{desc.length > 240 ? '…' : ''}</div>}
        <TickerPills tickers={tickers} onTickerClick={onTickerClick} />
        <div className="hero-footer" style={{ marginTop: 12 }}>
          <span style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
            <span className={'badge badge-' + severity}>{severity}</span>
            <span style={{ color: 'var(--muted)' }}>{source} · {ago}</span>
          </span>
          <a href={link} target="_blank" rel="noopener noreferrer" className="hero-read">
            Full story →
          </a>
        </div>
        {impact && (
          <div className={'impact-box ' + severity} style={{ marginTop: 12 }}>
            <div className="impact-lbl">💡 Retail Investor Impact</div>
            {impact}
          </div>
        )}
      </div>
    );
  }

  return (
    <div className="acard">
      <div className="acard-badges">
        <span className={'badge badge-' + severity}>{severity}</span>
        <SentimentBadge sentiment={sentiment} />
        {cat && <span className="cat-tag">{cat.icon} {cat.label}</span>}
        <span style={{ marginLeft: 'auto' }} className="acard-meta">{source} · {ago}</span>
      </div>
      <a href={link} target="_blank" rel="noopener noreferrer" className="acard-title" style={{ display: 'block' }}>
        {title}
      </a>
      {desc && desc.length > 20 && (
        <div className="acard-desc">{desc.slice(0, 160)}{desc.length > 160 ? '…' : ''}</div>
      )}
      <TickerPills tickers={tickers} onTickerClick={onTickerClick} />
      {impact && (
        <>
          <button className="impact-toggle" onClick={() => setOpen(v => !v)}>
            <span>{open ? '▲' : '▼'}</span> Retail Impact
          </button>
          {open && (
            <div className={'impact-box ' + severity}>
              <div className="impact-lbl">💡 What this means for you</div>
              {impact}
            </div>
          )}
        </>
      )}
    </div>
  );
}
