import React, { useMemo } from 'react';
import { formatDistanceToNow } from 'date-fns';

const STOP_WORDS = new Set([
  'the','and','for','with','from','that','this','have','has','had','will','would','could','should',
  'into','over','after','before','amid','says','said','say','new','top','india','indian','market',
  'markets','news','live','update','updates','latest','today','report','reports','why','how','what',
  'when','where','who','more','most','some','many','very','just','also','than','then','them','they',
  'their','there','here','about','against','between','under','during','without','within','through',
  'across','around','into','onto','upon','per','via','are','was','were','been','being','its','our'
]);

function normalizeTitleKey(title = '') {
  return String(title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50);
}

function tokenizeHeadline(title = '') {
  return String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 3 && !STOP_WORDS.has(w));
}

export function extractTrending(articles = [], maxItems = 4) {
  if (!Array.isArray(articles) || articles.length < 3) {
    return { items: [], keys: new Set() };
  }

  const now = Date.now();
  const tokenDocFreq = new Map();
  const docs = articles.map((a, idx) => {
    const tokens = Array.from(new Set(tokenizeHeadline(a.title)));
    for (const tk of tokens) {
      tokenDocFreq.set(tk, (tokenDocFreq.get(tk) || 0) + 1);
    }
    const pubMs = a.pub ? new Date(a.pub).getTime() : now;
    const ageHours = Math.max(0.5, (now - pubMs) / 3600000);
    return { article: a, idx, tokens, ageHours, key: normalizeTitleKey(a.title) };
  });

  const scored = docs.map(d => {
    let clusterSupport = 0;
    const supportingSources = new Set([d.article.source]);

    for (const other of docs) {
      if (other.idx === d.idx) continue;
      let overlap = 0;
      for (const tk of d.tokens) {
        if ((tokenDocFreq.get(tk) || 0) >= 2 && other.tokens.includes(tk)) {
          overlap++;
        }
      }
      if (overlap >= 2) {
        clusterSupport++;
        if (other.article.source) supportingSources.add(other.article.source);
      }
    }

    const sevWeight = d.article.severity === 'CRITICAL' ? 4.5 : d.article.severity === 'MAJOR' ? 2.2 : 0.6;
    const tickerBonus = Array.isArray(d.article.tickers) && d.article.tickers.length > 0 ? 1.2 : 0;
    const recencyFactor = 1 / Math.pow(1 + d.ageHours / 12, 0.85);
    const sourceCount = supportingSources.size;
    const score = ((sourceCount * 3.0) + (clusterSupport * 1.1) + sevWeight + tickerBonus) * recencyFactor;

    return {
      article: d.article,
      key: d.key,
      sourceCount,
      clusterSupport,
      score,
    };
  });

  scored.sort((a, b) => b.score - a.score);

  const picked = [];
  const usedKeys = new Set();
  const usedTokenSets = [];

  for (const item of scored) {
    if (picked.length >= maxItems) break;
    if (!item.key || usedKeys.has(item.key)) continue;

    const candTokens = tokenizeHeadline(item.article.title);
    const isNearDuplicate = usedTokenSets.some(prev => {
      let common = 0;
      for (const t of candTokens) if (prev.includes(t)) common++;
      return common >= 3;
    });
    if (isNearDuplicate) continue;

    usedKeys.add(item.key);
    if (item.article.id) usedKeys.add(String(item.article.id));
    usedTokenSets.push(candTokens);
    picked.push(item);
  }

  return { items: picked, keys: usedKeys };
}

export function isTrendingArticle(article, trendingKeys) {
  if (!article || !trendingKeys || trendingKeys.size === 0) return false;
  if (article.id && trendingKeys.has(String(article.id))) return true;
  const k = normalizeTitleKey(article.title);
  return Boolean(k && trendingKeys.has(k));
}

export default function TrendingBoard({ items = [], label = 'Trending Now', accent = 'var(--blue)' }) {
  if (!Array.isArray(items) || items.length === 0) return null;
  const E = React.createElement;

  return E('div', {
    style: {
      background: 'var(--surface)',
      border: '1px solid var(--border)',
      borderTop: '3px solid ' + accent,
      borderRadius: 8,
      padding: '12px 14px',
      marginBottom: 18,
    }
  },
    E('div', { style: { display: 'flex', alignItems: 'center', justifyContent: 'space-between', marginBottom: 10, gap: 8 } },
      E('div', { style: { display: 'flex', alignItems: 'center', gap: 7 } },
        E('span', { style: { fontSize: 'var(--fs-sm)' } }, '\ud83d\udd25'),
        E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, label),
        E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: accent, background: 'var(--raised)', border: '1px solid var(--border2)', padding: '1px 7px', borderRadius: 4, fontFamily: 'var(--font-mono)' } }, 'HIGH VELOCITY')
      ),
      E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, 'Top ' + items.length + ' surging')
    ),
    E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(240px, 1fr))', gap: 8 } },
      items.map((entry, idx) => {
        const a = entry.article;
        const ago = a.pub ? formatDistanceToNow(new Date(a.pub), { addSuffix: true }) : '';
        const isBull = a.sentiment === 'BULLISH';
        const isBear = a.sentiment === 'BEARISH';
        return E('a', {
          key: a.id || a.link || idx,
          href: a.link,
          target: '_blank',
          rel: 'noreferrer noopener',
          referrerPolicy: 'no-referrer',
          style: {
            display: 'flex',
            flexDirection: 'column',
            justifyContent: 'space-between',
            background: 'var(--raised)',
            border: '1px solid var(--border)',
            borderRadius: 6,
            padding: '10px 12px',
            textDecoration: 'none',
            transition: 'border-color 0.15s',
          }
        },
          E('div', null,
            E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, marginBottom: 5, flexWrap: 'wrap' } },
              E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 800, color: accent, fontFamily: 'var(--font-mono)' } }, '#' + (idx + 1)),
              entry.sourceCount > 1
                ? E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: 'var(--green)', background: 'rgba(63,185,80,0.12)', padding: '1px 6px', borderRadius: 3 } }, entry.sourceCount + ' outlets')
                : E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: a.severity === 'CRITICAL' ? 'var(--red)' : 'var(--yellow)' } }, a.severity),
              (isBull || isBear)
                ? E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: isBull ? 'var(--green)' : 'var(--red)', marginLeft: 'auto' } }, isBull ? '\u25b2' : '\u25bc')
                : null
            ),
            E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.42, fontFamily: 'var(--font-sans)', marginBottom: 6 } }, a.title)
          ),
          E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--fs-label)', color: 'var(--muted)', paddingTop: 5, borderTop: '1px solid var(--border)' } },
            E('span', null, a.source + ' \u00b7 ' + ago),
            E('span', { style: { color: 'var(--blue)', fontWeight: 700 } }, '\u2197')
          )
        );
      })
    )
  );
}