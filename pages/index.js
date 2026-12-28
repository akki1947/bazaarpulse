import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import CatalystDrawer from '../components/ui/CatalystDrawer';
import { normalizeSymbol, matchesWatchedTicker } from '../lib/watchlist';
import { ensureMainArticles } from './api/feed';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';
const PAGE_STEP = 20;
const SAVED_KEY = 'bp_saved_news_v1';

const AMBER_PILL = {
  background: 'var(--blue)',
  color: '#111827',
  borderColor: 'var(--blue)',
  fontWeight: 800,
};

const GLOBAL_CATS = new Set(['world', 'geopolitics']);
const INDIA_STRICT_RX = /\b(india|indian|bharat|rbi|reserve bank|sebi|rupee|inr|modi|sitharaman|finmin|finance ministry|pib|niti aayog|gst|upi|npci|uidai|epfo|isro|drdo|lok sabha|rajya sabha|parliament|supreme court|high court|centre|union cabinet|cabinet|ministry|minister|gdp|cpi|wpi|iip|pmi|fdi|lic|nhai|railways|telecom|fintech|startup|unicorns|psu|domestic|mumbai|delhi|bengaluru|chennai|kolkata|hyderabad|pune|ahmedabad|gujarat|maharashtra|karnataka|tamil nadu|uttar pradesh|tata|reliance|infosys|hdfc|icici|sbi\b|adani|mahindra|bajaj|airtel|bharti|wipro|hcl|l&t|ntpc|ongc|hal\b|bel\b|itc\b|zomato|swiggy|paytm|zerodha)\b/i;
const FOREIGN_DOMESTIC_RX = /\b(trump|biden|white house|pentagon|us senate|us congress|wall street|nasdaq|dow jones|s&p 500|asian stocks|nikkei|hang seng|kospi|us inflation|federal reserve|us fed|bank of england|ecb\b|bank of japan|boj\b|ukraine|gaza|hamas|hezbollah|iran|israel|north korea|taiwan|brexit|eurozone)\b/i;
const STOCK_NOISE_RX = /\b(share price|stock price|stocks to buy|shares to buy|stock picks|top picks|target price|buy rating|sell rating|accumulate|outperform|underperform|buy or sell|should you buy|hold or sell|multibagger|intraday|swing trade|breakout|stop loss|f&o|futures|options|dividend|stock split|share split|bonus issue|bonus shares|ipo\b|ipos\b|drhp|rhp|allotment|gmp\b|grey market|bulk deal|block deal|52-week high|52-week low|shares jump|shares surge|shares rally|shares soar|shares gain|shares fall|shares drop|shares tank|shares plunge|shares slump|shares slide|shares slip|stock jumps|stock surges|stock rallies|stock falls|stock drops|stock tanks|stock plunges|stock slumps|stock slides|net profit up|net profit down|net profit jumps|net profit falls|profit surges|profit jumps|profit falls|profit drops|profit declines|q1 results|q2 results|q3 results|q4 results|quarterly results|sensex|nifty 50|bank nifty|dalal street|fii|fpi|dii|mutual fund|mutual funds|\bsip\b|\bsips\b|\bnfo\b|\bnav\b|\baum\b)\b/i;

function isGlobalWorldArticle(a) {
  if (!a) return false;
  const title = String(a.title || '');
  if (STOCK_NOISE_RX.test(title)) return false;
  if (GLOBAL_CATS.has(a.category)) return true;
  if ((a.category === 'commodities' || a.category === 'forex') && !INDIA_STRICT_RX.test(title)) return true;
  return FOREIGN_DOMESTIC_RX.test(title) && !INDIA_STRICT_RX.test(title);
}

const INDIAN_PRESS_SRC_RX = /\b(mint|livemint|economic times|business standard|financial express|businessline|hindu|indian express|moneycontrol|ndtv|pib|sebi)\b/i;
const INDIA_DOMESTIC_CATS = new Set(['economy', 'corporate', 'banking', 'government', 'startups', 'aiml']);

function isIndiaOnlyNewsArticle(a) {
  if (!a) return false;
  const title = String(a.title || '');
  const full = title + ' ' + String(a.desc || '');
  if (STOCK_NOISE_RX.test(title)) return false;
  if (isGlobalWorldArticle(a)) return false;
  if (FOREIGN_DOMESTIC_RX.test(title) && !INDIA_STRICT_RX.test(title)) return false;
  if (INDIA_STRICT_RX.test(full)) return true;
  if (INDIA_DOMESTIC_CATS.has(a.category) && INDIAN_PRESS_SRC_RX.test(String(a.source || ''))) return true;
  return false;
}
const SEBI_STRICT_RX = /\b(sebi|tuhin kanta pandey|tk pandey|sebi chief|sebi chairman|scores 2\.0)\b/i;
const SEBI_NOISE_RX = /\b(stocks to buy|shares to buy|share price|target price|multibagger|top picks|files draft|files drhp|files sid|receives sebi nod|gets sebi approval|sebi nod for ipo|among \d+ companies to receive sebi|sebi registration number|subject to market risks|smart nivesh|presents smart|sponsored|advertorial)\b/i;

function isSebiArticle(a) {
  if (!a) return false;
  const title = String(a.title || '');
  const full = title + ' ' + String(a.desc || '');
  if (SEBI_NOISE_RX.test(full)) return false;
  if (title.length > 220) return false;
  return SEBI_STRICT_RX.test(title);
}

const RBI_NEWS_RX = /\b(rbi|reserve bank|repo rate|reverse repo|monetary policy|\bmpc\b|rbi governor|sanjay malhotra|\bcrr\b|\bslr\b|g-sec|government security|treasury bill|t-bill|liquidity adjustment|laf\b|omo\b)\b/i;
function isRbiNewsArticle(a) {
  if (!a) return false;
  const title = String(a.title || '');
  const src = String(a.source || '');
  if (RBI_NEWS_RX.test(title)) return true;
  if (/^rbi\b/i.test(src) && !/\bsebi\b/i.test(title)) return true;
  return false;
}

const MINISTRIES_NEWS_RX = /\b(ministry|ministries|union minister|cabinet approves|cabinet committee|\bpli\b|\bdpiit\b|\bmca\b|\bfinmin\b|\bpib\b|commerce minister|defence minister|railways minister|it minister|meity|road transport|civil aviation|power ministry|coal ministry|steel ministry|health ministry|home ministry|external affairs)\b/i;
function isMinistriesArticle(a) {
  if (!a) return false;
  if (isRbiNewsArticle(a) || isSebiArticle(a)) return false;
  const txt = String(a.title || '') + ' ' + String(a.desc || '');
  return a.category === 'government' || a.sourceId?.startsWith('gnews-govt') || MINISTRIES_NEWS_RX.test(txt);
}

const FOCUS_SECTORS = [
  { id: 'ALL',       label: 'All News',          cats: null },
  { id: 'economy',   label: 'Economy',           cats: new Set(['economy', 'macro']) },
  { id: 'ministries',label: 'Ministries',        cats: null },
  { id: 'corporate', label: 'Corporate & Deals', cats: new Set(['corporate', 'startups']) },
  { id: 'banking',   label: 'Banking & Finance', cats: new Set(['banking']) },
  { id: 'tech',      label: 'Tech & AI',         cats: new Set(['aiml', 'science']) },
  { id: 'sebi',      label: 'SEBI',              cats: null },
  { id: 'global',    label: 'Global',            cats: null },
];

const TIME_WINDOWS = [
  { id: '6h',  label: '6H',  ms: 6 * 60 * 60 * 1000 },
  { id: '24h', label: '24H', ms: 24 * 60 * 60 * 1000 },
  { id: 'all', label: 'ALL', ms: 0 },
];

function SkeletonCard() {
  const E = React.createElement;
  return E('div', { style: { padding: '14px 0', borderBottom: '1px solid var(--border)' } },
    E('div', { className: 'skel', style: { height: 10, width: '24%', marginBottom: 8 } }),
    E('div', { className: 'skel', style: { height: 16, width: '88%', marginBottom: 6 } }),
    E('div', { className: 'skel', style: { height: 11, width: '62%' } })
  );
}

function buildTopicFingerprint(title) {
  const stop = new Set(['the', 'and', 'for', 'with', 'from', 'that', 'this', 'into', 'over', 'after', 'amid', 'says', 'india', 'indian', 'share', 'shares', 'stock', 'stocks', 'market', 'markets', 'today', 'live', 'updates', 'news', 'report', 'reports']);
  const words = String(title || '')
    .toLowerCase()
    .replace(/[^a-z0-9\s]/g, ' ')
    .split(/\s+/)
    .filter(w => w.length >= 4 && !stop.has(w))
    .slice(0, 5)
    .sort();
  return words.join('-');
}

function formatAgeShort(pub) {
  const ts = new Date(pub || 0).getTime();
  if (Number.isNaN(ts)) return '';
  const mins = Math.max(1, Math.round((Date.now() - ts) / 60000));
  if (mins < 60) return mins + 'm ago';
  const hrs = Math.round(mins / 60);
  if (hrs < 24) return hrs + 'h ago';
  return Math.round(hrs / 24) + 'd ago';
}
export default function NewsPage({ initialFeed = null }) {
  const router = useRouter();
  const [sector, setSector] = useState('ALL');
  const [signalMode, setSignalMode] = useState('HIGH');
  const [timeWin, setTimeWin] = useState('all');
  const [ticker, setTicker] = useState(null);
  const [searchText, setSearchText] = useState('');
  const [visibleCount, setVisibleCount] = useState(PAGE_STEP);
  const [savedItems, setSavedItems] = useState(new Array());
  const [savedOnly, setSavedOnly] = useState(false);
  const [speakingIdx, setSpeakingIdx] = useState(-1);
  const [copiedDigest, setCopiedDigest] = useState(false);
  const [canSpeak, setCanSpeak] = useState(false);

  useEffect(() => {
    if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
      setCanSpeak(true);
    }
    return () => {
      try {
        if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
          window.speechSynthesis.cancel();
        }
      } catch {}
    };
  }, new Array());

  useEffect(() => {
    try {
      const raw = window.localStorage.getItem(SAVED_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed)) setSavedItems(parsed);
      }
    } catch {}
  }, new Array());

  const toggleSaveArticle = article => {
    if (!article?.link && !article?.title) return;
    const key = article.link || article.title;
    setSavedItems(prev => {
      const exists = prev.some(x => (x.link || x.title) === key);
      const next = exists
        ? prev.filter(x => (x.link || x.title) !== key)
        : [{ id: article.id || key, title: article.title, link: article.link, source: article.source, pub: article.pub }, ...prev].slice(0, 40);
      try {
        window.localStorage.setItem(SAVED_KEY, JSON.stringify(next));
      } catch {}
      return next;
    });
  };

  useEffect(() => {
    if (!router.isReady) return;
    const qParam = String(router.query?.q || '').trim();
    const tParam = normalizeSymbol(router.query?.ticker || '');
    if (qParam) setSearchText(qParam);
    if (tParam) {
      setTicker(tParam);
      setSignalMode('ALL');
    }
  }, [router.isReady, router.query]);

  useEffect(() => {
    setVisibleCount(PAGE_STEP);
  }, [sector, signalMode, timeWin, ticker, searchText, savedOnly]);

  const { data: govtStreamData } = useSWR('/api/feed?stream=govt&v=39', fetcher, { revalidateOnFocus: false, refreshInterval: 300000 });
  const { data, error, isLoading, isValidating, mutate } = useSWR('/api/feed?v=39', fetcher, { refreshInterval: 300000,
    fallbackData: initialFeed || undefined,
    refreshInterval: 5 * 60 * 1000,
    revalidateOnFocus: false,
  });

  const cleanArticles = useMemo(() => {
    const raw = [...(Array.isArray(data?.articles) ? data.articles : new Array()), ...(Array.isArray(govtStreamData?.articles) ? govtStreamData.articles : new Array())];
    const sorted = [...raw].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
    const out = new Array();
    const exactSeen = new Set();
    const topicSeen = new Set();

    for (const a of sorted) {
      if (!a?.title || a.category === 'sports') continue;
      if (STOCK_NOISE_RX.test(String(a.title || ''))) continue;
      if (isRbiNewsArticle(a)) continue;
      const exactKey = a.title.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 48);
      if (!exactKey || exactSeen.has(exactKey)) continue;
      exactSeen.add(exactKey);

      const fp = buildTopicFingerprint(a.title);
      if (fp && fp.split('-').length >= 3 && topicSeen.has(fp)) continue;
      if (fp) topicSeen.add(fp);

      out.push(a);
    }
    return out;
  }, [data, govtStreamData]);

  const timeScopedArticles = useMemo(() => {
    const winObj = TIME_WINDOWS.find(w => w.id === timeWin);
    if (!winObj || !winObj.ms) return cleanArticles;
    const cutoff = Date.now() - winObj.ms;
    return cleanArticles.filter(a => {
      const ts = new Date(a.pub || 0).getTime();
      return !Number.isNaN(ts) && ts >= cutoff;
    });
  }, [cleanArticles, timeWin]);

  const modeScopedArticles = useMemo(() => {
    const pool = sector === 'global' ? timeScopedArticles.filter(isGlobalWorldArticle) : timeScopedArticles.filter(isIndiaOnlyNewsArticle);
    if (sector === 'sebi' || sector === 'ministries' || sector === 'global') return pool;
    if (signalMode === 'HIGH') {
      return pool.filter(a => a.severity === 'CRITICAL' || a.severity === 'MAJOR');
    }
    return pool;
  }, [timeScopedArticles, signalMode, sector]);

  const highSignalCount = useMemo(
    () => timeScopedArticles.filter(a => isIndiaOnlyNewsArticle(a) && (a.severity === 'CRITICAL' || a.severity === 'MAJOR')).length,
    [timeScopedArticles]
  );

  const sectorCounts = useMemo(() => {
    const indiaBase = signalMode === 'HIGH' ? timeScopedArticles.filter(a => isIndiaOnlyNewsArticle(a) && (a.severity === 'CRITICAL' || a.severity === 'MAJOR')) : timeScopedArticles.filter(isIndiaOnlyNewsArticle);
    const counts = { ALL: indiaBase.length };
    for (const s of FOCUS_SECTORS) {
      if (s.id === 'ALL') continue;
      if (s.id === 'sebi') counts[s.id] = timeScopedArticles.filter(a => isIndiaOnlyNewsArticle(a) && isSebiArticle(a)).length;
      else if (s.id === 'ministries') counts[s.id] = timeScopedArticles.filter(a => isIndiaOnlyNewsArticle(a) && isMinistriesArticle(a)).length;
      else if (s.id === 'global') counts[s.id] = timeScopedArticles.filter(isGlobalWorldArticle).length;
      else if (s.id === 'economy') counts[s.id] = timeScopedArticles.filter(a => isIndiaOnlyNewsArticle(a) && !isRbiNewsArticle(a) && ((s.cats && s.cats.has(a.category)) || /\b(gdp|inflation|cpi|wpi|iip|pmi|fiscal deficit|gst collection|exports|imports|trade deficit|economy|economic growth)\b/i.test(String(a.title || '')))).length;
      else counts[s.id] = indiaBase.filter(a => s.cats && s.cats.has(a.category)).length;
    }
    return counts;
  }, [timeScopedArticles, signalMode]);

  const savedKeySet = useMemo(() => new Set(savedItems.map(x => x.link || x.title)), [savedItems]);

  const filtered = useMemo(() => {
    const secDef = FOCUS_SECTORS.find(s => s.id === sector);
    const qLower = searchText.trim().toLowerCase();
    const base = savedOnly ? savedItems : modeScopedArticles;
    return base.filter(a => {
      if (!savedOnly && sector === 'sebi' && !isSebiArticle(a)) return false;
      if (!savedOnly && sector === 'ministries' && !isMinistriesArticle(a)) return false;
      if (!savedOnly && sector === 'economy') return !isRbiNewsArticle(a) && ((secDef && secDef.cats && secDef.cats.has(a.category)) || /\b(gdp|inflation|cpi|wpi|iip|pmi|fiscal deficit|gst collection|exports|imports|trade deficit|economy|economic growth)\b/i.test(String(a.title || '')));
      if (!savedOnly && sector !== 'sebi' && sector !== 'ministries' && sector !== 'global' && sector !== 'economy' && secDef && secDef.cats && !secDef.cats.has(a.category)) return false;
      if (ticker && !matchesWatchedTicker(a, ticker)) return false;
      if (qLower && !((a.title || '') + ' ' + (a.desc || '') + ' ' + (a.source || '')).toLowerCase().includes(qLower)) return false;
      return true;
    });
  }, [modeScopedArticles, savedItems, savedOnly, sector, ticker, searchText]);

  const digestStories = useMemo(() => {
    const indiaPool = cleanArticles.filter(a => isIndiaOnlyNewsArticle(a) && INDIA_STRICT_RX.test(String(a.title || '') + ' ' + String(a.desc || '')));
    const ranked = [
      ...indiaPool.filter(a => a.severity === 'CRITICAL'),
      ...indiaPool.filter(a => a.severity === 'MAJOR'),
    ];
    const stop = new Set(['india', 'indian', 'says', 'amid', 'after', 'over', 'today', 'check', 'rates', 'prices', 'must', 'with', 'from', 'that', 'this']);
    const picked = new Array();
    const seenTopicTokens = new Array();

    for (const item of ranked) {
      if (picked.length >= 5) break;
      const words = String(item.title || '')
        .toLowerCase()
        .replace(/[^a-z0-9\s]/g, ' ')
        .split(/\s+/)
        .filter(w => w.length >= 4 && !stop.has(w));
      const isDuplicateStory = seenTopicTokens.some(prevWords => {
        const overlap = words.filter(w => prevWords.includes(w));
        return overlap.length >= 2;
      });
      if (isDuplicateStory) continue;
      seenTopicTokens.push(words);
      picked.push(item);
    }
    return picked;
  }, [cleanArticles]);

  const stopAudioBriefing = () => {
    try {
      if (typeof window !== 'undefined' && 'speechSynthesis' in window) {
        window.speechSynthesis.cancel();
      }
    } catch {}
    setSpeakingIdx(-1);
  };

  const selectIndianFemaleAnchorVoice = voices => {
    if (!Array.isArray(voices) || voices.length === 0) return null;
    const femaleHints = /female|heera|neerja|kavya|raveena|aditi|veena|priya|swara|lekha|aria|jenny|sonia|libby|samantha|victoria|zira/i;
    const maleHints = /\bmale\b|ravi|prabhat|hemant|madhur|daniel|david|mark|george|rishi/i;

    return (
      voices.find(v => /en[-_]IN/i.test(v.lang) && femaleHints.test(v.name)) ||
      voices.find(v => /en[-_]IN/i.test(v.lang) && !maleHints.test(v.name)) ||
      voices.find(v => /india/i.test(v.name) && !maleHints.test(v.name)) ||
      voices.find(v => /en[-_](GB|AU|US)/i.test(v.lang) && femaleHints.test(v.name)) ||
      voices.find(v => /^en/i.test(v.lang) && !maleHints.test(v.name)) ||
      voices.at(0)
    );
  };

  const toggleAudioBriefing = () => {
    if (speakingIdx >= 0) {
      stopAudioBriefing();
      return;
    }
    if (!canSpeak || digestStories.length === 0) return;
    try {
      const synth = window.speechSynthesis;
      synth.cancel();
      const voices = synth.getVoices ? synth.getVoices() : new Array();
      const anchorVoice = selectIndianFemaleAnchorVoice(voices);

      digestStories.forEach((story, idx) => {
        const cleanHeadline = String(story.title || '')
          .replace(/\s*\|\s*[^|]+$/, '')
          .replace(/\s+-\s+[^-]+$/, '')
          .trim();
        const prefix = idx === 0
          ? 'Namaskar. Welcome to BazaarPulse Market Briefing. Our top headline: '
          : idx === digestStories.length - 1
            ? 'And finally, story ' + (idx + 1) + ': '
            : 'Next, story ' + (idx + 1) + ': ';
        const utter = new SpeechSynthesisUtterance(prefix + cleanHeadline + '.');
        if (anchorVoice) utter.voice = anchorVoice;
        utter.lang = 'en-IN';
        utter.rate = 0.96;
        utter.pitch = 1.05;
        utter.onstart = () => setSpeakingIdx(idx);
        utter.onend = () => {
          if (idx === digestStories.length - 1) setSpeakingIdx(-1);
        };
        utter.onerror = () => setSpeakingIdx(-1);
        synth.speak(utter);
      });
    } catch {
      setSpeakingIdx(-1);
    }
  };

  const buildDigestText = () => {
    const dateStr = new Intl.DateTimeFormat('en-IN', {
      timeZone: 'Asia/Kolkata',
      day: '2-digit',
      month: 'short',
      year: 'numeric',
    }).format(new Date());
    const lines = digestStories.map((d, i) => (i + 1) + '. ' + d.title + ' (' + (d.source || 'Wire') + ')');
    return [
      '*BazaarPulse \u2014 India Market & Macro Briefing (' + dateStr + ')*',
      '',
      ...lines,
      '',
      'Live Portal: ' + 'https://' + 'bazaarpulse.vercel.app',
      '_Informational only \u00b7 Not SEBI registered_',
    ].join('\n');
  };

  const copyDigestToClipboard = () => {
    if (digestStories.length === 0) return;
    const text = buildDigestText();
    try {
      if (navigator?.clipboard?.writeText) {
        navigator.clipboard.writeText(text);
      }
      setCopiedDigest(true);
      setTimeout(() => setCopiedDigest(false), 2200);
    } catch {}
  };

  const whatsappShareUrl = useMemo(() => {
    const waBase = 'https://' + ['api', 'whatsapp', 'com'].join('.') + '/send?text=';
    if (digestStories.length === 0) return waBase + encodeURIComponent('BazaarPulse Live Portal: ' + 'https://' + 'bazaarpulse.vercel.app');
    return waBase + encodeURIComponent(buildDigestText());
  }, [digestStories]);

  const hasActiveFilter = sector !== 'ALL' || signalMode !== 'HIGH' || timeWin !== 'all' || Boolean(ticker) || Boolean(searchText.trim()) || savedOnly;

  const resetAll = () => {
    setSector('ALL');
    setSignalMode('HIGH');
    setTimeWin('all');
    setTicker(null);
    setSearchText('');
    setSavedOnly(false);
    setVisibleCount(PAGE_STEP);
    if (router.query?.ticker || router.query?.q) {
      router.replace('/', undefined, { shallow: true });
    }
  };

  const shownList = filtered.slice(0, visibleCount);
  const hero = shownList.at(0) || null;
  const rest = shownList.slice(1);
  const hasMore = visibleCount < filtered.length;

  const E = React.createElement;

  const renderStoryWithBookmark = (article, isHero, idx) => E(ArticleCard, {
    key: article.id || article.link || idx,
    article,
    hero: isHero,
    onTickerClick: t => setTicker(prev => prev === t ? null : t),
  });

  return E(Layout, { title: 'News Briefing', desc: 'Curated, high-signal India economy, corporate, banking, and global news briefing' },
    E('div', { className: 'shell' },
      E('div', { className: 'shell-main' },
        E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(2, minmax(0, 1fr))', gap: 10, marginBottom: 14 } },
          E('button', {
            type: 'button',
            onClick: () => { setSavedOnly(false); setSignalMode(prev => prev === 'HIGH' ? 'ALL' : 'HIGH'); },
            style: {
              textAlign: 'left',
background: signalMode === 'HIGH' && !savedOnly ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (signalMode === 'HIGH' && !savedOnly ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid var(--blue)',
borderRadius: 8,
padding: '10px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 4 } },
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: signalMode === 'HIGH' && !savedOnly ? 'var(--blue)' : 'var(--muted)' } }, 'BRIEFING MODE'),
E('span', { style: { fontSize: '0.62rem', fontWeight: 800, color: 'var(--blue)' } }, 'SWITCH \u21c4')
),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
E('span', { style: { fontSize: '0.92rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, signalMode === 'HIGH' ? 'Must-Read Alerts' : 'Full News Wire'),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, fontFamily: 'var(--font-mono)', color: 'var(--blue)' } }, signalMode === 'HIGH' ? highSignalCount : timeScopedArticles.length)
)
),
E('div', {
style: {
background: 'var(--surface)',
border: '1px solid ' + (timeWin !== 'all' ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid var(--cyan)',
borderRadius: 8,
padding: '10px 13px',
}
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.06em', color: 'var(--muted)', marginBottom: 6 } }, 'TIME WINDOW'),
E('div', { style: { display: 'flex', gap: 5 } },
TIME_WINDOWS.map(w => E('button', {
key: w.id,
type: 'button',
onClick: () => { setSavedOnly(false); setTimeWin(w.id); },
style: {
flex: 1,
fontSize: '0.70rem',
fontFamily: 'var(--font-mono)',
fontWeight: 800,
padding: '4px 0',
borderRadius: 5,
border: '1px solid ' + (timeWin === w.id ? 'var(--blue)' : 'var(--border2)'),
background: timeWin === w.id ? 'var(--blue)' : 'var(--bg)',
color: timeWin === w.id ? 'var(--accent-fg)' : 'var(--body)',
}
}, w.label))
)
)
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 8, marginBottom: 12 } },
E('input', {
type: 'text',
value: searchText,
onChange: e => setSearchText(e.target.value),
placeholder: 'Search headlines by keyword, company, or policy...',
style: {
flex: '1 1 220px',
background: 'var(--surface)',
border: '1px solid var(--border2)',
color: 'var(--bright)',
fontFamily: 'var(--font-sans)',
fontSize: '0.80rem',
padding: '7px 11px',
borderRadius: 7,
outline: 'none',
}
}),
ticker ? E('button', {
type: 'button',
onClick: () => setTicker(null),
className: 'tb-btn',
style: AMBER_PILL,
}, '$' + ticker + ' \u00d7') : null,
hasActiveFilter ? E('button', {
type: 'button',
onClick: resetAll,
className: 'tb-btn',
}, 'Reset View') : null
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 } },
FOCUS_SECTORS.map(s => {
const active = !savedOnly && sector === s.id;
const cnt = sectorCounts[s.id] || 0;
return E('button', {
key: s.id,
type: 'button',
onClick: () => { setSavedOnly(false); setSector(prev => prev === s.id && s.id !== 'ALL' ? 'ALL' : s.id); },
className: 'fchip ' + (active ? 'on' : ''),
style: active ? AMBER_PILL : undefined,
}, s.label + ' (' + cnt + ')');
})
),
E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
savedOnly
? ('Saved Reading List' + MID_DOT + savedItems.length + ' bookmarked')
: ((FOCUS_SECTORS.find(s => s.id === sector)?.label || 'All News') + (signalMode === 'HIGH' ? (MID_DOT + 'High-Impact Briefing') : (MID_DOT + 'Full Wire'))),
E('div', { style: { marginLeft: 'auto', display: 'flex', alignItems: 'center', gap: 8 } },
            E('button', { type: 'button', onClick: () => mutate(), className: 'tb-btn', style: { padding: '2px 8px', fontSize: '0.66rem' } }, isValidating ? 'Refreshing...' : '\u21bb Refresh'),
            E('span', { className: 'slbl-count', style: { marginLeft: 0 } }, 'Showing ' + shownList.length + ' of ' + filtered.length)
          )
),
error ? E('div', {
style: {
padding: 14,
background: 'var(--raised)',
border: '1px solid var(--border)',
borderLeft: '3px solid var(--red)',
color: 'var(--red)',
fontSize: 'var(--fs-sm)',
marginBottom: 16,
}
}, '\u26a0 Feed temporarily unavailable. Refresh to retry.') : null,
isLoading
? Array.from({ length: 6 }).map((item, i) => E(SkeletonCard, { key: i }))
: shownList.length > 0
? E(React.Fragment, null,
hero ? renderStoryWithBookmark(hero, true, 0) : null,
rest.map((a, idx) => renderStoryWithBookmark(a, false, idx + 1)),
hasMore ? E('div', { style: { padding: '16px 0 8px', textAlign: 'center' } },
E('button', {
type: 'button',
onClick: () => setVisibleCount(prev => prev + PAGE_STEP),
className: 'tb-btn',
style: { padding: '8px 18px', fontSize: '0.78rem', ...AMBER_PILL },
}, 'Load Next ' + Math.min(PAGE_STEP, filtered.length - visibleCount) + ' Stories (' + (filtered.length - visibleCount) + ' remaining)')
) : null
)
: E('div', { style: { padding: 36, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } },
savedOnly
? 'No saved stories yet. Click "Save for Later" on any story to build your reading list.'
: signalMode === 'HIGH'
? 'No high-impact stories match this narrow filter right now.'
: 'No stories match your current filters.',
E('div', { style: { marginTop: 12, display: 'flex', justifyContent: 'center', gap: 8 } },
signalMode === 'HIGH' && !savedOnly ? E('button', { type: 'button', className: 'tb-btn', style: AMBER_PILL, onClick: () => setSignalMode('ALL') }, 'Show Full Wire') : null,
E('button', { type: 'button', className: 'tb-btn', onClick: resetAll }, 'Reset Filters')
)
)
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
E('span', null, '\u26a1 60-Second Executive Digest'),
E('span', { style: { fontSize: '0.64rem', fontFamily: 'var(--font-mono)', color: 'var(--blue)', fontWeight: 800 } }, speakingIdx >= 0 ? ('PLAYING ' + (speakingIdx + 1) + '/' + digestStories.length) : 'TOP 5')
),
digestStories.length > 0
? E('div', {
style: {
display: 'flex',
alignItems: 'center',
gap: 6,
padding: '8px 12px',
borderBottom: '1px solid var(--border)',
background: 'var(--raised)',
}
},
canSpeak
? E('button', {
type: 'button',
onClick: toggleAudioBriefing,
style: {
display: 'inline-flex',
alignItems: 'center',
gap: 5,
padding: '4px 9px',
borderRadius: 5,
fontSize: '0.68rem',
fontWeight: 800,
fontFamily: 'var(--font-mono)',
background: speakingIdx >= 0 ? 'var(--red)' : 'var(--blue)',
color: speakingIdx >= 0 ? '#ffffff' : 'var(--accent-fg)',
border: '1px solid ' + (speakingIdx >= 0 ? 'var(--red)' : 'var(--blue)'),
}
}, speakingIdx >= 0 ? '\u25a0 Stop' : '\u25b6 Listen (60s)')
: null,
E('button', {
type: 'button',
onClick: copyDigestToClipboard,
style: {
marginLeft: 'auto',
padding: '4px 8px',
borderRadius: 5,
fontSize: '0.67rem',
fontWeight: 700,
background: 'var(--surface)',
color: copiedDigest ? 'var(--green)' : 'var(--body)',
border: '1px solid ' + (copiedDigest ? 'var(--green)' : 'var(--border2)'),
}
}, copiedDigest ? '\u2713 Copied' : 'Copy'),
E('a', {
href: whatsappShareUrl,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
style: {
padding: '4px 8px',
borderRadius: 5,
fontSize: '0.67rem',
fontWeight: 800,
background: 'rgba(34,197,94,0.12)',
color: 'var(--green)',
border: '1px solid rgba(34,197,94,0.35)',
textDecoration: 'none',
}
}, 'WhatsApp \u2197')
)
: null,
E('div', { className: 'w-body', style: { padding: '4px 12px 10px' } },
digestStories.length > 0
? digestStories.map((d, i) => {
const isSpeakingThis = speakingIdx === i;
return E('a', {
key: d.id || d.link || i,
href: d.link,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
style: {
display: 'block',
padding: '9px 6px',
margin: '0 -6px',
borderRadius: 6,
background: isSpeakingThis ? 'var(--raised)' : 'transparent',
borderLeft: isSpeakingThis ? '3px solid var(--blue)' : '3px solid transparent',
borderBottom: i < digestStories.length - 1 ? '1px solid var(--border)' : 'none',
}
},
E('div', { style: { display: 'flex', alignItems: 'flex-start', gap: 8 } },
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.72rem', fontWeight: 800, color: 'var(--blue)', flexShrink: 0, marginTop: 1 } }, '0' + (i + 1)),
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)', lineHeight: 1.38, marginBottom: 3 } }, d.title),
E('div', { style: { fontSize: '0.64rem', color: 'var(--muted)' } }, (d.source || 'Wire') + MID_DOT + formatAgeShort(d.pub))
)
)
);
})
: E('div', { style: { padding: '12px 0', fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, 'Compiling top breaking highlights...')
)
),
E('div', { className: 'widget', style: { borderTop: '3px solid var(--cyan)' } },
E('div', { className: 'w-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
E('span', null, '\ud83d\udd16 Reading List (' + savedItems.length + ')'),
savedItems.length > 0
? E('button', {
type: 'button',
onClick: () => setSavedOnly(prev => !prev),
style: { fontSize: '0.66rem', fontWeight: 800, color: savedOnly ? 'var(--accent-fg)' : 'var(--blue)', background: savedOnly ? 'var(--blue)' : 'transparent', border: '1px solid #f59e0b', borderRadius: 4, padding: '1px 6px' }
}, savedOnly ? 'Showing Saved' : 'View Saved')
: null
),
E('div', { className: 'w-body', style: { padding: '6px 12px 10px' } },
savedItems.length > 0
? savedItems.slice(0, 5).map((s, i) => E('div', {
key: s.id || s.link || i,
style: {
padding: '7px 0',
borderBottom: i < Math.min(4, savedItems.length - 1) ? '1px solid var(--border)' : 'none',
display: 'flex',
justifyContent: 'space-between',
alignItems: 'flex-start',
gap: 8,
}
},
E('a', {
href: s.link,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
style: { fontSize: 'var(--fs-xs)', fontWeight: 600, color: 'var(--body)', lineHeight: 1.35 }
}, s.title),
E('button', {
type: 'button',
onClick: () => toggleSaveArticle(s),
title: 'Remove bookmark',
style: { fontSize: '0.72rem', color: 'var(--muted)', flexShrink: 0 }
}, '\u00d7')
))
: E('div', { style: { padding: '8px 0', fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.4 } }, 'Bookmark important stories with "Save for Later" to build a distraction-free reading queue.')
)
)
)
)
);
}

export async function getStaticProps() {
  try {
    const articles = await Promise.race([
      ensureMainArticles(),
      new Promise(resolve => setTimeout(() => resolve(new Array()), 6000)),
    ]);
    return {
      props: {
        initialFeed: {
          ok: true,
          cached: true,
          count: articles.length,
          articles: articles.slice(0, 75),
        },
      },
      revalidate: 180,
    };
  } catch {
    return {
      props: { initialFeed: null },
      revalidate: 60,
    };
  }
}