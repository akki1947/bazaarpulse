import React, { useState } from 'react';
import { formatDistanceToNow } from 'date-fns';
import cats from '../../data/categories.json';

const catMap = Object.fromEntries(cats.categories.map(c => [c.id, c]));
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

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
  return React.createElement('span', { style }, isBull ? '▲ BULLISH' : '▼ BEARISH');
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
  return React.createElement(
    'div',
    { style: { display: 'flex', flexWrap: 'wrap', gap: 5, marginTop: 8 } },
    tickers.map(t =>
      React.createElement(
        'button',
        {
          key: t,
          type: 'button',
          onClick: e => { e.preventDefault(); if (onTickerClick) onTickerClick(t); },
          title: 'Filter feed by $' + t,
          style: btnStyle,
        },
        '$' + t
      )
    )
  );
}

function ShareBar({ title, link }) {
  const shareUrl = link || (PROTO + 'bazaarpulse.vercel.app');
  const text = (title || 'BazaarPulse Market Alert') + ' — via BazaarPulse';
  const encUrl = encodeURIComponent(shareUrl);
  const encText = encodeURIComponent(text);
  const encFull = encodeURIComponent(text + ' ' + shareUrl);

  const targets = [
        { id: 'wa', label: 'WhatsApp', short: 'WA', col: '#25D366', href: PROTO + ['api','whatsapp','com'].join('.') + '/send?text=' + encFull },
    { id: 'tg', label: 'Telegram', short: 'TG', col: '#26A5E4', href: PROTO + 't.me/share/url?url=' + encUrl + '&text=' + encText },
        { id: 'fb', label: 'Facebook', short: 'FB', col: '#1877F2', href: PROTO + W3 + ['facebook','com'].join('.') + '/sharer/sharer.php?u=' + encUrl },
    { id: 'x',  label: 'X',        short: 'X',  col: 'var(--bright)', href: PROTO + '://x.com' + encText + '&url=' + encUrl },
  ];

  return React.createElement(
    'div',
    { style: { display: 'inline-flex', alignItems: 'center', gap: 5, flexWrap: 'wrap' } },
    React.createElement('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, 'Share:'),
    targets.map(t =>
      React.createElement(
        'a',
        {
          key: t.id,
          href: t.href,
          target: '_blank',
          rel: 'noopener noreferrer',
          title: 'Share on ' + t.label,
          onClick: e => e.stopPropagation(),
          style: {
            fontSize: 'var(--fs-label)',
            fontFamily: 'var(--font-mono)',
            fontWeight: 700,
            color: t.col,
            background: 'var(--raised)',
            border: '1px solid var(--border)',
            padding: '2px 6px',
            borderRadius: 3,
            textDecoration: 'none',
            lineHeight: 1.2,
          },
        },
        t.short
      )
    )
  );
}

export default function ArticleCard({ article, hero = false, onTickerClick }) {
  const [open, setOpen] = useState(false);
  const { title, desc, link, pub, source, category, severity, impact, tickers, sentiment } = article;
  const cat = catMap[category];
  const ago = pub ? formatDistanceToNow(new Date(pub), { addSuffix: true }) : '';
  const E = React.createElement;

  if (hero) {
    return E('div', { className: 'hero-card ' + severity },
      E('div', { className: 'hero-eye', style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 } },
        E('span', null, (severity === 'CRITICAL' ? '⚡ Breaking' : '★ Top Story') + ' · ' + (cat?.icon || '') + ' ' + (cat?.label || '')),
        E(SentimentBadge, { sentiment })
      ),
      E('a', { href: link, target: '_blank', rel: 'noopener noreferrer', className: 'hero-title', style: { display: 'block' } }, title),
      desc ? E('div', { className: 'hero-desc' }, desc.slice(0, 240) + (desc.length > 240 ? '…' : '')) : null,
      E(TickerPills, { tickers, onTickerClick }),
      E('div', { className: 'hero-footer', style: { marginTop: 12, display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8 } },
        E('span', { style: { display: 'flex', alignItems: 'center', gap: 8 } },
          E('span', { className: 'badge badge-' + severity }, severity),
          E('span', { style: { color: 'var(--muted)' } }, source + ' · ' + ago)
        ),
        E('div', { style: { display: 'flex', alignItems: 'center', gap: 12 } },
          E(ShareBar, { title, link }),
          E('a', { href: link, target: '_blank', rel: 'noopener noreferrer', className: 'hero-read' }, 'Full story →')
        )
      ),
      impact ? E('div', { className: 'impact-box ' + severity, style: { marginTop: 12 } },
        E('div', { className: 'impact-lbl' }, '💡 Retail Investor Impact'),
        impact
      ) : null
    );
  }

  return E('div', { className: 'acard' },
    E('div', { className: 'acard-badges' },
      E('span', { className: 'badge badge-' + severity }, severity),
      E(SentimentBadge, { sentiment }),
      cat ? E('span', { className: 'cat-tag' }, cat.icon + ' ' + cat.label) : null,
      E('span', { style: { marginLeft: 'auto' }, className: 'acard-meta' }, source + ' · ' + ago)
    ),
    E('a', { href: link, target: '_blank', rel: 'noopener noreferrer', className: 'acard-title', style: { display: 'block' } }, title),
    desc && desc.length > 20 ? E('div', { className: 'acard-desc' }, desc.slice(0, 160) + (desc.length > 160 ? '…' : '')) : null,
    E(TickerPills, { tickers, onTickerClick }),
    E('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 8, marginTop: 10, paddingTop: 6, borderTop: '1px solid var(--border)' } },
      impact ? E('button', { className: 'impact-toggle', style: { marginTop: 0 }, onClick: () => setOpen(v => !v) },
        E('span', null, open ? '▲' : '▼'),
        ' Retail Impact'
      ) : E('span', null),
      E(ShareBar, { title, link })
    ),
    impact && open ? E('div', { className: 'impact-box ' + severity },
      E('div', { className: 'impact-lbl' }, '💡 What this means for you'),
      impact
    ) : null
  );
}