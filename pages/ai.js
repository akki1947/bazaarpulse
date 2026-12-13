import React, { useState, useMemo } from 'react';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import TrendingBoard, { extractTrending, isTrendingArticle } from '../components/ui/TrendingBoard';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const AMBER_BTN = {
  background: 'var(--blue)',
  color: 'var(--accent-fg)',
  borderColor: 'var(--blue)',
  fontWeight: 800,
};

const AI_PILLARS = [
  { id: 'ALL',        badge: 'FULL AI STREAM',         label: 'All AI & ML',         accent: 'var(--blue)' },
  { id: 'frontier',   badge: 'FOUNDATION MODELS',      label: 'Frontier LLMs',       accent: 'var(--cyan)' },
  { id: 'chips',      badge: 'SILICON & DATA CENTERS', label: 'Chips & Compute',     accent: 'var(--green)' },
  { id: 'indiaai',    badge: 'SOVEREIGN AI MISSION',   label: 'IndiaAI & Sovereign', accent: 'var(--blue)' },
  { id: 'enterprise', badge: 'IT SERVICES & CLOUD',    label: 'Indian IT & Cloud',   accent: 'var(--cyan)' },
  { id: 'policy',     badge: 'GOVERNANCE & SAFETY',    label: 'AI Policy & Safety',  accent: 'var(--red)' },
];

const LAYER_CHIPS = [
  { id: 'ALL',       label: 'All Signals',           rx: null },
  { id: 'models',    label: 'Models & Agents',       rx: /\b(model|llm|reasoning|agent|agentic|multimodal|open-source|open weights|benchmark|release|launch|version|gpt|claude|gemini|llama|deepseek|grok|mistral)\b/i },
  { id: 'capex',     label: 'Capex, Deals & Chips',  rx: /\b(capex|funding|raises|valuation|data center|datacenter|gpu|chip|semiconductor|foundry|hbm|server|cluster|investment|billion|crore)\b/i },
  { id: 'adoption',  label: 'Enterprise & India',    rx: /\b(enterprise|tcs|infosys|wipro|hcl|tech mahindra|bhashini|indiaai|sarvam|krutrim|bank|healthcare|copilot|cloud|deployment)\b/i },
  { id: 'safety',    label: 'Regulation & Deepfakes',rx: /\b(regulation|safety|deepfake|copyright|ai act|watermark|governance|alignment|ban|antitrust|lawsuit|privacy|meity|rbi)\b/i },
];

const AI_ENTITIES = [
  { id: 'nvidia',    label: 'Nvidia',        role: 'AI Silicon',     keys: ['nvidia', 'nvda', 'gpu', 'blackwell', 'cuda'] },
  { id: 'openai',    label: 'OpenAI',        role: 'Frontier Lab',   keys: ['openai', 'chatgpt', 'gpt'] },
  { id: 'google',    label: 'Google AI',     role: 'Gemini/DeepMind',keys: ['gemini', 'deepmind', 'google ai', 'alphabet'] },
  { id: 'anthropic', label: 'Anthropic',     role: 'Claude Models',  keys: ['anthropic', 'claude'] },
  { id: 'microsoft', label: 'Microsoft',     role: 'Copilot/Azure',  keys: ['microsoft', 'msft', 'copilot', 'azure ai'] },
  { id: 'meta',      label: 'Meta AI',       role: 'Llama Open-Wt',  keys: ['meta ai', 'llama', 'zuckerberg'] },
  { id: 'deepseek',  label: 'DeepSeek',      role: 'Reasoning LLM',  keys: ['deepseek'] },
  { id: 'xai',       label: 'xAI / Grok',    role: 'Frontier Lab',   keys: ['xai', 'grok'] },
  { id: 'amd',       label: 'AMD / TSMC',    role: 'Chips & Foundry',keys: ['amd', 'broadcom', 'tsmc', 'semiconductor', 'chipmaker'] },
  { id: 'mistral',   label: 'Mistral / Perp',role: 'Search & LLM',   keys: ['mistral', 'perplexity', 'cohere'] },
  { id: 'indiaai',   label: 'IndiaAI Govt',  role: 'MeitY Mission',  keys: ['indiaai', 'bhashini', 'meity', 'sovereign ai'] },
  { id: 'sarvam',    label: 'Sarvam / Krut', role: 'Indic LLMs',     keys: ['sarvam', 'krutrim', 'ola ai'] },
  { id: 'tcsinfy',   label: 'TCS / Infosys', role: 'Enterprise AI',  keys: ['tcs', 'infosys', 'topaz', 'wisdomnext'] },
  { id: 'wiprohcl',  label: 'Wipro / HCL',   role: 'IT Services',    keys: ['wipro', 'hcl', 'tech mahindra'] },
];

const AI_PORTALS = [
  { name: 'IndiaAI Mission (MeitY)',   desc: 'Compute & Datasets',     href: 'https://indiaai.gov.in' },
  { name: 'Bhashini National AI',      desc: 'Indic Language Stack',   href: 'https://bhashini.gov.in' },
  { name: 'RBI FREE-AI Framework',     desc: 'Financial AI Governance',href: 'https://rbi.org.in' },
  { name: 'Hugging Face Models',       desc: 'Open-Weights Hub',       href: 'https://huggingface.co' },
  { name: 'arXiv cs.AI Research',      desc: 'Latest AI Papers',       href: 'https://arxiv.org' },
];

function classifyPrimaryAiPillar(text) {
  if (/\b(indiaai|bhashini|meity|sovereign ai|sarvam|krutrim|ola ai|india ai|indian ai|ai mission|gpu cluster india)\b/i.test(text)) return 'indiaai';
  if (/\b(ai regulation|ai safety|deepfake|copyright|ai act|watermark|governance|alignment|ban|antitrust|lawsuit|privacy)\b/i.test(text)) return 'policy';
  if (/\b(nvidia|nvda|gpu|blackwell|cuda|amd|broadcom|tsmc|semiconductor|chipmaker|data center|datacenter|hbm|ai chip|asic|foundry|wafer)\b/i.test(text)) return 'chips';
  if (/\b(tcs|infosys|topaz|wipro|hcl|hcltech|tech mahindra|ltimindtree|microsoft|copilot|azure ai|aws|bedrock|enterprise ai)\b/i.test(text)) return 'enterprise';
  return 'frontier';
}

export default function AIPage() {
  const [pillar, setPillar] = useState('ALL');
  const [layerChip, setLayerChip] = useState('ALL');
  const [entity, setEntity] = useState(null);

  const { data: aiStream, isLoading: aiLoading } = useSWR('/api/feed?stream=aiml', fetcher, { revalidateOnFocus: false });
  const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });

  const aiNews = useMemo(() => {
    const combined = [
      ...(Array.isArray(aiStream?.articles) ? aiStream.articles : new Array()),
      ...(Array.isArray(mainData?.articles) ? mainData.articles.filter(a => a.category === 'aiml') : new Array()),
    ].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));

    const out = new Array();
    const seen = new Set();
    for (const a of combined) {
      const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
      if (!k || seen.has(k)) continue;
      seen.add(k);
      out.push({
        ...a,
        _pillar: classifyPrimaryAiPillar((a.title || '') + ' ' + (a.desc || '')),
      });
    }
    return out;
  }, [aiStream, mainData]);

  const pillarBuckets = useMemo(() => {
    const map = { ALL: aiNews, frontier: new Array(), chips: new Array(), indiaai: new Array(), enterprise: new Array(), policy: new Array() };
    for (const a of aiNews) {
      if (map[a._pillar]) map[a._pillar].push(a);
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
    const indiaCount = pillarBuckets.indiaai.length + pillarBuckets.enterprise.length;
    const indiaShare = aiNews.length > 0 ? Math.round((indiaCount / aiNews.length) * 100) : 0;
    const topEnt = rankedEntities.at(0) || null;
    return { bull, bear, bullPct, indiaCount, indiaShare, topEnt };
  }, [aiNews, pillarBuckets, rankedEntities]);

  const baseForChips = useMemo(() => {
    if (entity) {
      const def = AI_ENTITIES.find(e => e.id === entity);
      if (!def) return aiNews;
      return aiNews.filter(a => def.keys.some(k => ((a.title || '') + ' ' + (a.desc || '')).toLowerCase().includes(k)));
    }
    return pillarBuckets[pillar] || aiNews;
  }, [aiNews, pillarBuckets, pillar, entity]);

  const layerCounts = useMemo(() => {
    const map = { ALL: baseForChips.length };
    for (const l of LAYER_CHIPS.slice(1)) {
      map[l.id] = baseForChips.filter(a => l.rx && l.rx.test((a.title || '') + ' ' + (a.desc || ''))).length;
    }
    return map;
  }, [baseForChips]);

  const filtered = useMemo(() => {
    if (layerChip === 'ALL') return baseForChips;
    const lDef = LAYER_CHIPS.find(l => l.id === layerChip);
    if (!lDef || !lDef.rx) return baseForChips;
    return baseForChips.filter(a => lDef.rx.test((a.title || '') + ' ' + (a.desc || '')));
  }, [baseForChips, layerChip]);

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

  const cpuIcon = E('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--blue)', strokeWidth: 2.2 },
    E('rect', { x: 4, y: 4, width: 16, height: 16, rx: 2 }),
    E('rect', { x: 9, y: 9, width: 6, height: 6 }),
    E('path', { d: 'M9 1v3M15 1v3M9 20v3M15 20v3M20 9h3M20 14h3M1 9h3M1 14h3' })
  );

  const linkIcon = E('svg', { width: 13, height: 13, viewBox: '0 0 24 24', fill: 'none', stroke: 'var(--blue)', strokeWidth: 2.2 },
    E('path', { d: 'M10 13a5 5 0 0 0 7.54.54l3-3a5 5 0 0 0-7.07-7.07l-1.72 1.71' }),
    E('path', { d: 'M14 11a5 5 0 0 0-7.54-.54l-3 3a5 5 0 0 0 7.07 7.07l1.71-1.71' })
  );

  return E(Layout, {
    title: 'AI & ML' + MID_DOT + (activeEntityObj ? activeEntityObj.label : activePillarObj.label),
desc: 'Mutually exclusive Frontier LLMs, AI Semiconductors, IndiaAI Sovereign Mission, and Indian IT Enterprise AI intelligence',
},
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 16 } },
AI_PILLARS.map(p => {
const isAct = pillar === p.id && !entity;
const cnt = pillarBuckets[p.id]?.length || 0;
return E('button', {
key: p.id,
type: 'button',
onClick: () => { setEntity(null); setLayerChip('ALL'); setPillar(p.id); },
style: {
textAlign: 'left',
background: isAct ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (isAct ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid ' + (isAct ? 'var(--blue)' : p.accent),
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
},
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
setLayerChip('ALL');
setEntity(prev => prev === aiInsights.topEnt.id ? null : aiInsights.topEnt.id);
}
},
style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--blue)', borderRadius: 8, padding: '10px 13px', cursor: aiInsights.topEnt ? 'pointer' : 'default' },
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
onClick: () => { setEntity(null); setLayerChip('ALL'); setPillar(prev => prev === 'indiaai' ? 'ALL' : 'indiaai'); },
style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--cyan)', borderRadius: 8, padding: '10px 13px', cursor: 'pointer' },
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 4 } }, 'INDIA AI & IT ECOSYSTEM PULSE'),
E('div', { style: { fontSize: '0.84rem', fontWeight: 800, color: 'var(--bright)', marginBottom: 2 } }, aiInsights.indiaCount + ' stories (' + aiInsights.indiaShare + '% share)'),
E('div', { style: { fontSize: '0.70rem', color: 'var(--blue)' } }, 'Click for IndiaAI & Sovereign stack \u2192')
)
),
E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
activeEntityObj ? ('Entity Focus: ' + activeEntityObj.label) : (activePillarObj.label + ' Feed'),
(entity || pillar !== 'ALL' || layerChip !== 'ALL')
? E('button', {
type: 'button',
onClick: () => { setEntity(null); setPillar('ALL'); setLayerChip('ALL'); },
className: 'tb-btn',
style: { marginLeft: 8, ...AMBER_BTN },
}, '\u00d7 Reset Filters')
: null,
E('span', { className: 'slbl-count' }, filtered.length + ' stories')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
LAYER_CHIPS.map(l =>
E('button', {
key: l.id,
type: 'button',
onClick: () => setLayerChip(prev => (prev === l.id && l.id !== 'ALL' ? 'ALL' : l.id)),
className: 'fchip ' + (layerChip === l.id ? 'on' : ''),
style: layerChip === l.id ? AMBER_BTN : undefined,
}, l.label + ' (' + (layerCounts[l.id] || 0) + ')')
)
),
!isLoading && trending.items.length > 0 ? E(TrendingBoard, { items: trending.items, label: activeTrendLabel, accent: 'var(--blue)' }) : null,
isLoading
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 80, marginBottom: 10 } }))
: feedWithoutTrending.length > 0
? feedWithoutTrending.map(a => E(ArticleCard, { key: a.id || a.link, article: a }))
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No matching AI stories in this filter window.')
),
E('div', { className: 'shell-aside', style: { minWidth: 0 } },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
E('span', { style: { display: 'inline-flex', alignItems: 'center', gap: 6 } }, cpuIcon, 'AI & Chip Velocity'),
entity ? E('button', { type: 'button', onClick: () => setEntity(null), style: { fontSize: '0.66rem', color: 'var(--blue)', fontWeight: 800 } }, 'Clear') : null
),
E('div', { className: 'w-body', style: { padding: 0 } },
rankedEntities.length > 0
? rankedEntities.slice(0, 8).map((ent, idx) => {
const isAct = entity === ent.id;
const barPct = Math.max(14, Math.round((ent.count / maxEntityCount) * 100));
return E('button', {
key: ent.id,
type: 'button',
className: 'aside-row ' + (isAct ? 'active' : ''),
onClick: () => { setPillar('ALL'); setLayerChip('ALL'); setEntity(prev => prev === ent.id ? null : ent.id); },
style: {
width: '100%',
display: 'flex',
alignItems: 'center',
justifyContent: 'space-between',
gap: 8,
padding: '9px 12px',
margin: 0,
borderLeft: isAct ? '3px solid var(--blue)' : '3px solid transparent',
background: isAct ? 'var(--raised)' : 'transparent',
},
},
E('div', { style: { minWidth: 0, textAlign: 'left' } },
E('div', { style: { fontSize: '0.76rem', fontWeight: 800, color: isAct ? 'var(--blue)' : 'var(--bright)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, '#' + (idx + 1) + ' ' + ent.label),
E('div', { style: { fontSize: '0.63rem', color: 'var(--muted)' } }, ent.role)
),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 } },
E('div', { style: { width: 38, height: 4, background: 'var(--bg)', borderRadius: 2, overflow: 'hidden' } },
E('div', { style: { width: barPct + '%', height: '100%', background: 'var(--blue)' } })
),
E('span', { style: { fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--bright)', minWidth: 20, textAlign: 'right' } }, ent.count + 'x')
)
);
})
: E('div', { style: { padding: 14, fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, 'Loading entity mentions...')
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head', style: { display: 'flex', alignItems: 'center', gap: 6 } }, linkIcon, 'Sovereign AI & Frontier Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
AI_PORTALS.map((p, i) =>
E('a', {
key: i,
href: p.href,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
className: 'aside-row',
style: { padding: '8px 12px', margin: 0, display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8 },
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: '0.75rem', fontWeight: 700, color: 'var(--bright)' } }, p.name),
E('div', { style: { fontSize: '0.64rem', color: 'var(--muted)' } }, p.desc)
),
E('span', { style: { color: 'var(--blue)', fontWeight: 800, flexShrink: 0 } }, '\u2197')
)
)
)
)
)
)
);
}