import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());

const AI_ENTITIES = [
  { id: 'openai',     label: 'OpenAI',        keys: ['openai', 'chatgpt', 'gpt'] },
  { id: 'anthropic',  label: 'Anthropic',     keys: ['anthropic', 'claude'] },
  { id: 'google',     label: 'Google AI',     keys: ['gemini', 'deepmind', 'google ai', 'alphabet'] },
  { id: 'nvidia',     label: 'Nvidia',        keys: ['nvidia', 'nvda', 'gpu', 'blackwell', 'cuda'] },
  { id: 'microsoft',  label: 'Microsoft',     keys: ['microsoft', 'msft', 'copilot', 'azure ai'] },
  { id: 'meta',       label: 'Meta AI',       keys: ['meta ai', 'llama', 'zuckerberg'] },
  { id: 'deepseek',   label: 'DeepSeek',      keys: ['deepseek'] },
  { id: 'xai',        label: 'xAI / Grok',    keys: ['xai', 'grok', 'elon musk'] },
  { id: 'amd',        label: 'AMD / Chips',   keys: ['amd', 'broadcom', 'tsmc', 'semiconductor', 'chipmaker'] },
  { id: 'mistral',    label: 'Mistral / Perp',keys: ['mistral', 'perplexity', 'cohere'] },
  { id: 'indiaai',    label: 'IndiaAI Govt',  keys: ['indiaai', 'bhashini', 'meity', 'sovereign ai'] },
  { id: 'sarvam',     label: 'Sarvam / Krut', keys: ['sarvam', 'krutrim', 'ola ai'] },
  { id: 'tcsinfy',    label: 'TCS / Infosys', keys: ['tcs', 'infosys', 'topaz', 'wisdomnext'] },
  { id: 'wiprohcl',   label: 'Wipro / HCL',   keys: ['wipro', 'hcl', 'tech mahindra'] },
];

export default function AIPage() {
  const [entity, setEntity] = useState('ALL');
  const { data: aiStream, isLoading: aiLoading } = useSWR('/api/feed?stream=aiml', fetcher, { revalidateOnFocus: false });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const aiNews = useMemo(() => {
    const combined = [
      ...(Array.isArray(aiStream?.articles) ? aiStream.articles : []),
      ...(Array.isArray(mainData?.articles) ? mainData.articles.filter(a => a.category === 'aiml') : []),
    ].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));

    const out = [];
    const seen = new Set();
    for (const a of combined) {
      const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push(a);
    }
    return out;
  }, [aiStream, mainData]);

  const entityCounts = useMemo(() => AI_ENTITIES.map(ent => ({
    ...ent,
    count: aiNews.filter(a => ent.keys.some(k => (a.title + ' ' + (a.desc || '')).toLowerCase().includes(k))).length,
  })), [aiNews]);

  const filtered = useMemo(() => {
    if (entity === 'ALL') return aiNews;
    const def = AI_ENTITIES.find(e => e.id === entity);
    if (!def) return aiNews;
    return aiNews.filter(a => def.keys.some(k => (a.title + ' ' + (a.desc || '')).toLowerCase().includes(k)));
  }, [aiNews, entity]);

  const trending = useMemo(() => extractTrending(filtered, 4), [filtered]);
  const feedWithoutTrending = useMemo(() => filtered.filter(a => !isTrendingArticle(a, trending.keys)), [filtered, trending]);
  const isLoading = aiLoading && mainLoading;
  const activeEntityLabel = entity === 'ALL' ? 'Trending in AI & ML' : ('Trending in ' + (AI_ENTITIES.find(e => e.id === entity)?.label || 'AI'));
  const E = React.createElement;

  return E(Layout, { title: 'AI & ML', desc: 'Live artificial intelligence, LLM, semiconductor and IndiaAI news stream' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { className: 'slbl' },
          E('span', { className: 'slbl-dot', style: { background: 'var(--purple)' } }),
          'Live AI & Semiconductor Pulse',
          E('span', { className: 'slbl-count' }, filtered.length + ' stories')
        ),
        E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
          E('button', { onClick: () => setEntity('ALL'), className: 'fchip ' + (entity === 'ALL' ? 'on' : '') }, 'All AI (' + aiNews.length + ')'),
          entityCounts.map(ent => E('button', {
            key: ent.id,
            onClick: () => setEntity(prev => prev === ent.id ? 'ALL' : ent.id),
            className: 'fchip ' + (entity === ent.id ? 'on' : '')
          }, ent.label + ' (' + ent.count + ')'))
        ),
        !isLoading ? E(TrendingBoard, { items: trending.items, label: activeEntityLabel, accent: 'var(--purple)' }) : null,
        isLoading
          ? Array.from({ length: 5 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 80, marginBottom: 10 } }))
          : feedWithoutTrending.length > 0
            ? feedWithoutTrending.map(a => E(ArticleCard, { key: a.id, article: a }))
            : E('div', { style: { padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching AI stories in the current feed window.')
      ),
      E('div', { className: 'shell-aside' },
        E('div', { className: 'widget' },
          E('div', { className: 'w-head' }, '\ud83e\udd16 Live Entity Mentions'),
          E('div', { className: 'w-body', style: { padding: 0 } },
            entityCounts.map(ent => E('button', {
              key: ent.id,
              type: 'button',
              className: 'aside-row ' + (entity === ent.id ? 'active' : ''),
              onClick: () => setEntity(prev => prev === ent.id ? 'ALL' : ent.id),
              style: { width: '100%', background: 'none', border: 'none', borderBottom: '1px solid var(--border)', padding: '8px 12px', margin: 0 }
            },
              E('span', null, ent.label),
              E('span', null, ent.count)
            ))
          )
        )
      )
    )
  );
}