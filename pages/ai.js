import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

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
  const { data, isLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
  const aiNews = useMemo(() => (data?.articles || []).filter(a => a.category === 'aiml'), [data]);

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

  return (
    <Layout title='AI & ML' desc='Live artificial intelligence, LLM, semiconductor and IndiaAI news stream'>
      <div className='shell'>
        <div className='shell-main'>
          <div className='slbl'><span className='slbl-dot' style={{ background: 'var(--purple)' }} />Live AI & Semiconductor Pulse<span className='slbl-count'>{filtered.length} stories</span></div>
          <div style={{ display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 }}>
            {React.createElement('button', { onClick: () => setEntity('ALL'), className: 'fchip ' + (entity === 'ALL' ? 'on' : '') }, 'All AI (' + aiNews.length + ')')}
            {entityCounts.map(ent => React.createElement('button', { key: ent.id, onClick: () => setEntity(prev => prev === ent.id ? 'ALL' : ent.id), className: 'fchip ' + (entity === ent.id ? 'on' : '') }, ent.label + ' (' + ent.count + ')'))}
          </div>
          {isLoading ? Array.from({ length: 5 }).map((_, i) => <div key={i} className='skel' style={{ height: 80, marginBottom: 10 }} />) : filtered.length > 0 ? filtered.map(a => <ArticleCard key={a.id} article={a} />) : <div style={{ padding: 32, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' }}>No matching AI stories in the current feed window.</div>}
        </div>
        <div className='shell-aside'>
          <div className='widget'>
            <div className='w-head'>🤖 Live Entity Mentions</div>
            <div className='w-body' style={{ padding: 0 }}>
              {entityCounts.map(ent => React.createElement('button', { key: ent.id, type: 'button', className: 'aside-row ' + (entity === ent.id ? 'active' : ''), onClick: () => setEntity(prev => prev === ent.id ? 'ALL' : ent.id), style: { width: '100%', background: 'none', border: 'none', borderBottom: '1px solid var(--border)', padding: '8px 12px', margin: 0 } }, React.createElement('span', null, ent.label), React.createElement('span', null, ent.count)))}
            </div>
          </div>
        </div>
      </div>
    </Layout>
  );
}
