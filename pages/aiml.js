import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const AI_PILLARS = [
  { id: 'ALL',        badge: 'FULL AI STREAM',        label: 'All AI & ML',          accent: 'var(--blue)', rx: null },
  { id: 'frontier',   badge: 'FOUNDATION MODELS',     label: 'Frontier LLMs',        accent: 'var(--cyan)',  rx: /\b(openai|chatgpt|gpt-4|gpt-5|anthropic|claude|gemini|deepmind|llama|meta ai|deepseek|xai|grok|mistral|perplexity|cohere|llm|foundation model|reasoning model|agentic ai)\b/i },
  { id: 'chips',      badge: 'SILICON & DATA CENTERS',label: 'Chips & Compute',      accent: 'var(--green)', rx: /\b(nvidia|nvda|gpu|blackwell|cuda|amd|broadcom|tsmc|semiconductor|chipmaker|data center|datacenter|hbm|ai chip|asic|foundry|wafer)\b/i },
  { id: 'indiaai',    badge: 'SOVEREIGN AI MISSION',  label: 'IndiaAI & Sovereign',  accent: 'var(--blue)',      rx: /\b(indiaai|bhashini|meity|sovereign ai|sarvam|krutrim|ola ai|india ai|indian ai|ai mission|gpu cluster india)\b/i },
  { id: 'enterprise', badge: 'IT SERVICES & CLOUD',   label: 'Indian IT & Cloud',    accent: 'var(--cyan)',  rx: /\b(tcs|infosys|topaz|wipro|hcl|hcltech|tech mahindra|ltimindtree|microsoft|copilot|azure ai|aws|bedrock|enterprise ai)\b/i },
  { id: 'policy',     badge: 'GOVERNANCE & SAFETY',   label: 'AI Policy & Safety',   accent: 'var(--red)',   rx: /\b(ai regulation|ai safety|deepfake|copyright|ai act|watermark|governance|alignment|ban|antitrust|lawsuit|privacy)\b/i },
];

const AI_ENTITIES = [
  { id: 'nvidia',    label: 'Nvidia',        keys: ['nvidia', 'nvda', 'gpu', 'blackwell', 'cuda'] },
  { id: 'openai',    label: 'OpenAI',        keys: ['openai', 'chatgpt', 'gpt'] },
  { id: 'google',    label: 'Google AI',     keys: ['gemini', 'deepmind', 'google ai', 'alphabet'] },
  { id: 'anthropic', label: 'Anthropic',     keys: ['anthropic', 'claude'] },
  { id: 'microsoft', label: 'Microsoft',     keys: ['microsoft', 'msft', 'copilot', 'azure ai'] },
  { id: 'meta',      label: 'Meta AI',       keys: ['meta ai', 'llama', 'zuckerberg'] },
  { id: 'deepseek',  label: 'DeepSeek',      keys: ['deepseek'] },
  { id: 'xai',       label: 'xAI / Grok',    keys: ['xai', 'grok', 'elon musk'] },
  { id: 'amd',       label: 'AMD / TSMC',    keys: ['amd', 'broadcom', 'tsmc', 'semiconductor', 'chipmaker'] },
  { id: 'mistral',   label: 'Mistral / Perp',keys: ['mistral', 'perplexity', 'cohere'] },
  { id: 'indiaai',   label: 'IndiaAI Govt',  keys: ['indiaai', 'bhashini', 'meity', 'sovereign ai'] },
  { id: 'sarvam',    label: 'Sarvam / Krut', keys: ['sarvam', 'krutrim', 'ola ai'] },
  { id: 'tcsinfy',   label: 'TCS / Infosys', keys: ['tcs', 'infosys', 'topaz', 'wisdomnext'] },
  { id: 'wiprohcl',  label: 'Wipro / HCL',   keys: ['wipro', 'hcl', 'tech mahindra'] },
];
export default function AIPage() {
  const [pillar, setPillar] = useState('ALL');
  const [entity, setEntity] = useState(null);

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

  const pillarCounts = useMemo(() => {
    const map = { ALL: aiNews.length };
    for (const p of AI_PILLARS) {
      if (p.id === 'ALL' || !p.rx) continue;
      map[p.id] = aiNews.filter(a => p.rx.test((a.title || '') + ' ' + (a.desc || ''))).length;
    }
    return map;
  }, [aiNews]);

  const rankedEntities = useMemo(() => {
    return AI_ENTITIES
      .map(ent => ({
        ...ent,
        count: aiNews.filter(a => ent.keys.some(k => ((a.title || '') + ' ' + (a.desc || '')).toLowerCase().includes(k))).length,
      }))
      .filter(ent => ent.count > 0)
      .sort((a, b) => b.count - a.count || a.label.localeCompare(b.label));
  }, [aiNews]);

  const aiInsights = useMemo(() => {
    const bull = aiNews.filter(a => a.sentiment === 'BULLISH').length;
    const bear = aiNews.filter(a => a.sentiment === 'BEARISH').length;
    const totalDir = bull + bear;
    const bullPct = totalDir > 0 ? Math.round((bull / totalDir) * 100) : 50;
    const indiaCount = (pillarCounts.indiaai || 0) + (pillarCounts.enterprise || 0);
    const indiaShare = aiNews.length > 0 ? Math.round((indiaCount / aiNews.length) * 100) : 0;
    const topEnt = rankedEntities.at(0) || null;
    return { bull, bear, bullPct, indiaCount, indiaShare, topEnt };
  }, [aiNews, pillarCounts, rankedEntities]);

  const filtered = useMemo(() => {
    if (entity) {
      const def = AI_ENTITIES.find(e => e.id === entity);
      if (!def) return aiNews;
      return aiNews.filter(a => def.keys.some(k => ((a.title || '') + ' ' + (a.desc || '')).toLowerCase().includes(k)));
    }
    if (pillar === 'ALL') return aiNews;
    const pDef = AI_PILLARS.find(p => p.id === pillar);
    if (!pDef || !pDef.rx) return aiNews;
    return aiNews.filter(a => pDef.rx.test((a.title || '') + ' ' + (a.desc || '')));
  }, [aiNews, pillar, entity]);

  const trending = useMemo(() => extractTrending(filtered, 3), [filtered]);
  const feedWithoutTrending = useMemo(() => filtered.filter(a => !isTrendingArticle(a, trending.keys)), [filtered, trending]);
  const isLoading = aiLoading && mainLoading;
  const maxEntityCount = rankedEntities.at(0)?.count || 1;
  const activePillarObj = AI_PILLARS.find(p => p.id === pillar) || AI_PILLARS.at(0);
  const activeEntityObj = entity ? AI_ENTITIES.find(e => e.id === entity) : null;
  const activeTrendLabel = activeEntityObj
    ? ('Top Stories: ' + activeEntityObj.label)
    : pillar === 'ALL'
      ? 'Trending in AI & Semiconductors'
      : ('Trending in ' + activePillarObj.label);

  const E = React.createElement;

  return E(Layout, { title: 'AI & ML' + MID_DOT + (activeEntityObj ? activeEntityObj.label : activePillarObj.label), desc: 'Live Frontier LLMs, AI Semiconductors, IndiaAI Sovereign Mission, and Indian IT Enterprise AI intelligence' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 18 } },
          AI_PILLARS.map(p => {
            const isAct = pillar === p.id && !entity;
            const cnt = pillarCounts[p.id] || 0;
            return E('button', {
              key: p.id,
              type: 'button',
              onClick: () => { setEntity(null); setPillar(p.id); },
              style: {
                textAlign: 'left',
                background: isAct ? 'var(--raised)' : 'var(--surface)',
                border: '1px solid ' + (isAct ? 'var(--blue)' : 'var(--border)'),
                borderTop: '3px solid ' + (isAct ? 'var(--blue)' : p.accent),
                borderRadius: 8,
                padding: '11px 13px',
                transition: 'all 0.15s',
              }
            },
              E('div', { style: { fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.06em', color: isAct ? 'var(--blue)' : 'var(--muted)', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, p.badge),
              E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 } },
                E('span', { style: { fontSize: '0.90rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, p.label),
                E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: isAct ? 'var(--blue)' : 'var(--muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 } }, cnt)
              )
            );
          })
        ),

        E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(210px, 1fr))', gap: 10, marginBottom: 18 } },
          E('div', {
            onClick: () => {
              if (aiInsights.topEnt) {
                setPillar('ALL');
                setEntity(prev => prev === aiInsights.topEnt.id ? null : aiInsights.topEnt.id);
              }
            },
            style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--blue)', borderRadius: 8, padding: '10px 13px', cursor: aiInsights.topEnt ? 'pointer' : 'default' }
          },
            E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'MOST ACTIVE AI / CHIP LEADER'),
            aiInsights.topEnt
              ? E(React.Fragment, null,
                  E('div', { style: { fontSize: '0.86rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--blue)', marginBottom: 2 } }, aiInsights.topEnt.label + ' \u00b7 ' + aiInsights.topEnt.count + ' stories'),
                  E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)' } }, 'Click to isolate coverage \u2192')
                )
              : E('div', { style: { fontSize: '0.75rem', color: 'var(--body)' } }, 'Scanning global & India AI feeds')
),
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--green)', borderRadius: 8, padding: '10px 13px' } },
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'AI & SEMICONDUCTOR MOOD'),
E('div', { style: { fontSize: '0.80rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--bright)', marginBottom: 5 } },
E('span', { style: { color: 'var(--green)' } }, '\u25b2 ' + aiInsights.bull + ' Bullish'),
MID_DOT,
E('span', { style: { color: 'var(--red)' } }, '\u25bc ' + aiInsights.bear + ' Bearish')
),
E('div', { style: { height: 4, background: 'var(--bg)', borderRadius: 2, overflow: 'hidden', display: 'flex' } },
E('div', { style: { width: aiInsights.bullPct + '%', background: 'var(--green)' } }),
E('div', { style: { flex: 1, background: 'var(--red)' } })
)
),
E('div', {
onClick: () => { setEntity(null); setPillar(prev => prev === 'indiaai' ? 'ALL' : 'indiaai'); },
style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--cyan)', borderRadius: 8, padding: '10px 13px', cursor: 'pointer' }
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'INDIA AI & IT ECOSYSTEM PULSE'),
E('div', { style: { fontSize: '0.84rem', fontWeight: 800, color: 'var(--bright)', marginBottom: 2 } }, aiInsights.indiaCount + ' stories (' + aiInsights.indiaShare + '% share)'),
E('div', { style: { fontSize: '0.70rem', color: 'var(--blue)' } }, 'Click for IndiaAI & Sovereign stack \u2192')
)
),
E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
activeEntityObj
? ('Entity Focus: ' + activeEntityObj.label)
: (activePillarObj.label + ' Feed'),
(entity || pillar !== 'ALL')
? E('button', { type: 'button', onClick: () => { setEntity(null); setPillar('ALL'); }, className: 'tb-btn', style: { marginLeft: 8, background: 'var(--blue)', color: 'var(--accent-fg)', borderColor: 'var(--blue)' } }, '\u00d7 Reset Filter')
: null,
E('span', { className: 'slbl-count' }, filtered.length + ' stories')
),
!isLoading ? E(TrendingBoard, { items: trending.items, label: activeTrendLabel, accent: 'var(--blue)' }) : null,
isLoading
? Array.from({ length: 5 }).map((_, i) => E('div', { key: i, className: 'skel', style: { height: 80, marginBottom: 10 } }))
: feedWithoutTrending.length > 0
? feedWithoutTrending.map(a => E(ArticleCard, { key: a.id || a.link, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching AI stories in the current feed window.')
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
E('span', null, '\ud83e\udd16 AI & Chip Velocity Leaderboard'),
entity ? E('button', { type: 'button', onClick: () => setEntity(null), style: { fontSize: '0.66rem', color: 'var(--blue)', fontWeight: 800 } }, 'Clear') : null
),
E('div', { className: 'w-body', style: { padding: 0 } },
rankedEntities.length > 0
? rankedEntities.map((ent, idx) => {
const isAct = entity === ent.id;
const barPct = Math.max(14, Math.round((ent.count / maxEntityCount) * 100));
return E('button', {
key: ent.id,
type: 'button',
className: 'aside-row ' + (isAct ? 'active' : ''),
onClick: () => { setPillar('ALL'); setEntity(prev => prev === ent.id ? null : ent.id); },
style: {
width: '100%',
display: 'flex',
alignItems: 'center',
justifyContent: 'space-between',
gap: 10,
padding: '9px 12px',
margin: 0,
borderLeft: isAct ? '3px solid var(--blue)' : '3px solid transparent',
background: isAct ? 'var(--raised)' : 'transparent',
}
},
E('div', { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
E('span', { style: { fontSize: '0.66rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--muted)', width: 18, textAlign: 'left' } }, '#' + (idx + 1)),
E('span', { style: { fontSize: '0.78rem', fontWeight: 800, color: isAct ? 'var(--blue)' : 'var(--bright)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, ent.label)
),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 } },
E('div', { style: { width: 46, height: 4, background: 'var(--bg)', borderRadius: 2, overflow: 'hidden' } },
E('div', { style: { width: barPct + '%', height: '100%', background: 'var(--blue)' } })
),
E('span', { style: { fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--body)', minWidth: 22, textAlign: 'right' } }, ent.count + 'x')
)
);
})
: E('div', { style: { padding: 14, fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, 'Loading entity mentions...')
)
)
)
)
);
}