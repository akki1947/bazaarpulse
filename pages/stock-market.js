import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';
import CatalystDrawer from '../components/ui/CatalystDrawer';
import CatalystFilterStrip from '../components/ui/CatalystFilterStrip';
import seedTickers from '../data/nseBseTickers.json';
import portalsData from '../data/portals.json';
import {
  normalizeSymbol,
  getTickerInfo,
  getWatchedTickers,
  toggleWatchTicker,
  matchesWatchedTicker,
  searchMasterTickers,
  subscribeWatchlist,
} from '../lib/watchlist';

const fetcher = url => fetch(url).then(r => r.json());
const MID_DOT = ' \u00b7 ';

const YELLOW_BTN = {
  background: '#f59e0b',
  color: '#111827',
  borderColor: '#f59e0b',
  fontWeight: 800,
};

const PRIMARY_TABS = [
  { id: 'ipo',         label: 'IPO',          badge: 'PRIMARY MARKET',    accent: 'var(--blue)' },
  { id: 'catalysts',   label: 'Catalysts',    badge: 'EARNINGS & DEALS',  accent: 'var(--cyan)' },
  { id: 'momentum',    label: 'Momentum',     badge: 'F&O SWING SCANNER', accent: 'var(--cyan)' },
  { id: 'calls',       label: 'Stock Calls',  badge: 'IDEAS & TARGETS',   accent: 'var(--green)' },
  { id: 'corpactions', label: 'Corp Actions', badge: 'DIVIDENDS & SPLITS',accent: '#f59e0b' },
  { id: 'calendar',    label: 'Calendar',     badge: 'HOLIDAYS & EVENTS', accent: 'var(--red)' },
  { id: 'watchlist',   label: 'My Watchlist', badge: 'NSE & BSE TRACKER', accent: '#f59e0b' },
];

const IPO_SUB_TABS = [
  { id: 'ALL',       label: 'All IPO' },
  { id: 'mainboard', label: 'Mainboard' },
  { id: 'sme',       label: 'SME' },
  { id: 'allotment', label: 'Allotment & Listing' },
];

const CATALYST_SUB_TABS = [
  { id: 'ALL',        label: 'All Catalysts' },
  { id: 'earnings',   label: 'Earnings & Margins' },
  { id: 'orders',     label: 'Order Wins & Capex' },
  { id: 'deals',      label: 'M&A & Block Deals' },
  { id: 'usfda',      label: 'USFDA' },
  { id: 'ratings',    label: 'Ratings' },
];

const SCANNER_SUB_TABS = [
  { id: 'ALL',        label: 'All Setups' },
  { id: 'breakout',   label: 'Breakout' },
  { id: 'pullback',   label: 'Pullback' },
  { id: 'swing',      label: 'Swing (3-10D)' },
  { id: 'positional', label: 'Positional (Trend)' },
];

const CALLS_SUB_TABS = [
  { id: 'ALL',       label: 'All Calls' },
  { id: 'buy',       label: 'Buy' },
  { id: 'sell',      label: 'Sell' },
  { id: 'investing', label: 'Investing' },
  { id: 'trading',   label: 'Trading' },
];

const CORP_SUB_TABS = [
  { id: 'ALL',       label: 'All Actions' },
  { id: 'dividends', label: 'Dividends' },
  { id: 'split',     label: 'Stock Split' },
  { id: 'bonus',     label: 'Bonus Issue' },
];

const SUPERSTAR_CATS = [
  { id: 'ALL',       label: 'Superstars' },
  { id: 'managers',  label: 'Super Managers' },
  { id: 'pmsaif',    label: 'PMS & AIF' },
  { id: 'mf',        label: 'Mutual Funds' },
  { id: 'sovereign', label: 'FPIs & Sovereign' },
];

const SUPERSTAR_SUB_ENTITIES = [
  { id: 'kacholia',  cat: 'managers',  label: 'Ashish Kacholia',          rx: /\bashish kacholia\b/i },
  { id: 'kedia',     cat: 'managers',  label: 'Vijay Kedia',              rx: /\bvijay kedia|kedia securities\b/i },
  { id: 'damani',    cat: 'managers',  label: 'Radhakishan Damani',       rx: /\bradhakishan damani|rk damani|bright star|ramesh damani\b/i },
  { id: 'agrawal',   cat: 'managers',  label: 'Mukul Agrawal',            rx: /\bmukul agrawal|mukul mahavir\b/i },
  { id: 'khanna',    cat: 'managers',  label: 'Dolly Khanna',             rx: /\bdolly khanna|rajiv khanna\b/i },
  { id: 'rare',      cat: 'managers',  label: 'RARE / Jhunjhunwala',      rx: /\brare enterprises|rekha jhunjhunwala|jhunjhunwala\b/i },
  { id: 'kela',      cat: 'managers',  label: 'Madhusudan Kela',          rx: /\bmadhusudan kela|madhu kela\b/i },
  { id: 'porinju',   cat: 'managers',  label: 'Porinju Veliyath',         rx: /\bporinju veliyath|equity intelligence\b/i },
  { id: 'enam',      cat: 'managers',  label: 'Nemish Shah / Bhanshali',  rx: /\bnemish shah|akash bhanshali|enam\b/i },
  { id: 'value',     cat: 'managers',  label: 'Anil Goel / Dhawan',       rx: /\banil goel|ashish dhawan|sanjay bhansali\b/i },

  { id: 'singhania', cat: 'pmsaif',    label: 'Sunil Singhania / Abakkus',rx: /\bsunil singhania|abakkus\b/i },
  { id: 'jain',      cat: 'pmsaif',    label: 'Prashant Jain / 3P',       rx: /\bprashant jain|3p investment\b/i },
  { id: 'arora',     cat: 'pmsaif',    label: 'Samir Arora / Helios',     rx: /\bsamir arora|helios\b/i },
  { id: 'khemka',    cat: 'pmsaif',    label: 'Prashant Khemka / WhiteOak',rx: /\bprashant khemka|whiteoak\b/i },
  { id: 'khemani',   cat: 'pmsaif',    label: 'Vikas Khemani / Carnelian',rx: /\bvikas khemani|carnelian\b/i },
  { id: 'plutus',    cat: 'pmsaif',    label: 'Plutus Wealth',            rx: /\bplutus wealth|arpit khandelwal\b/i },
  { id: 'raamdeo',   cat: 'pmsaif',    label: 'Raamdeo Agrawal',          rx: /\braamdeo agrawal\b/i },

  { id: 'quantmf',   cat: 'mf',        label: 'Quant MF',                 rx: /\bquant mutual fund|quant mf|sandeep tandon\b/i },
  { id: 'sbimf',     cat: 'mf',        label: 'SBI MF',                   rx: /\bsbi mutual fund|sbi mf\b/i },
  { id: 'hdfcmf',    cat: 'mf',        label: 'HDFC MF',                  rx: /\bhdfc mutual fund|hdfc mf\b/i },
  { id: 'nipponmf',  cat: 'mf',        label: 'Nippon India MF',          rx: /\bnippon india mutual fund|nippon india mf|nippon mf\b/i },
  { id: 'icicimf',   cat: 'mf',        label: 'ICICI Pru MF',             rx: /\bicici prudential mf|icici prudential mutual fund|icici pru mf\b/i },
  { id: 'kotakmf',   cat: 'mf',        label: 'Kotak MF',                 rx: /\bkotak mutual fund|kotak mf\b/i },
  { id: 'axismf',    cat: 'mf',        label: 'Axis MF',                  rx: /\baxis mutual fund|axis mf\b/i },
  { id: 'dspmf',     cat: 'mf',        label: 'DSP MF',                   rx: /\bdsp mutual fund|dsp mf\b/i },
  { id: 'motilalmf', cat: 'mf',        label: 'Motilal Oswal MF',         rx: /\bmotilal oswal mf|motilal oswal mutual fund\b/i },
  { id: 'ppfas',     cat: 'mf',        label: 'PPFAS / Mirae',            rx: /\bparag parikh|ppfas|mirae asset\b/i },

  { id: 'blackrock', cat: 'sovereign', label: 'BlackRock',                rx: /\bblackrock\b/i },
  { id: 'goldman',   cat: 'sovereign', label: 'Goldman Sachs',            rx: /\bgoldman sachs\b/i },
  { id: 'morgan',    cat: 'sovereign', label: 'Morgan Stanley',           rx: /\bmorgan stanley\b/i },
  { id: 'vanguard',  cat: 'sovereign', label: 'Vanguard',                 rx: /\bvanguard\b/i },
  { id: 'nomura',    cat: 'sovereign', label: 'Nomura',                   rx: /\bnomura\b/i },
  { id: 'adia',      cat: 'sovereign', label: 'ADIA',                     rx: /\badia\b|abu dhabi investment/i },
  { id: 'temasek',   cat: 'sovereign', label: 'Temasek',                  rx: /\btemasek\b/i },
  { id: 'gic',       cat: 'sovereign', label: 'GIC Singapore',            rx: /\bgic singapore|\bgic\b/i },
  { id: 'norges',    cat: 'sovereign', label: 'Norges Bank',              rx: /\bnorges bank\b/i },
  { id: 'fidelity',  cat: 'sovereign', label: 'Fidelity / CPPIB',         rx: /\bfidelity|cppib|smallcap world|capital group|copthall|societe generale\b/i },
];

const CAL_SUB_TABS = [
  { id: 'ALL',          label: 'All Upcoming' },
  { id: 'holiday',      label: 'NSE/BSE Holidays' },
  { id: 'macro-india',  label: 'India Macro & RBI' },
  { id: 'macro-global', label: 'Global / US Fed' },
  { id: 'earnings',     label: 'Earnings & F&O' },
];

const MARKET_PORTALS = portalsData.stockMarketPortals;

const NON_INDIAN_TICKERS = new Set(['NVDA', 'AAPL', 'GOOGL', 'GOOG', 'MSFT', 'META', 'TSLA', 'AMZN', 'AMD', 'INTC', 'NFLX', 'OPENAI', 'NSE', 'BSE', 'SEBI', 'RBI', 'IPO', 'GMP', 'FII', 'FPI', 'DII', 'NSDL', 'CDSL', 'MCX', 'NFO', 'NAV', 'AUM', 'ETF', 'GDP', 'CPI', 'WPI', 'GST', 'UPI', 'USFDA', 'ANDA', 'ICRA', 'CRISIL']);
const EXCLUDE_NON_COMPANY_RX = /\b(reservation bill|presidential assent|pentagon|trump|elizabeth warren|white house|senate|congress|datanomics:|what should you do about it|cryptography crisis|crypto,\s*bank shares|vidhan sabha|lok sabha|rajya sabha)\b/i;
const INDIAN_COMPANY_RX = /\b(tata|reliance|infosys|hdfc|icici|sbi\b|state bank|adani|mahindra|maruti|bajaj|larsen|l&t|hal\b|hindustan aeronautics|bel\b|bharat electronics|bhel|ntpc|ongc|itc\b|zomato|swiggy|airtel|bharti|sun pharma|cipla|dr reddy|lupin|zydus|jsw|vedanta|kotak|axis bank|wipro|hcl|dlf|prestige|oberoi|lodha|titan|asian paints|indigo|interglobe|suzlon|ireda|irctc|irfc|rvnl|coal india|power grid|tvs motor|kalyan jewellers|vodafone idea|union bank|pnb|bank of baroda|canara bank|fii|fpi|dii|nse|bse|sebi|usfda|nifty|sensex)\b/i;

const CATALYST_EARNINGS_RX = /\b(q1|q2|q3|q4|quarterly results|net profit|pat\b|ebitda|margin|margins|revenue jumps|revenue rises|revenue falls|earnings|guidance|sales volume|monthly sales|profit surges|profit drops)\b/i;
const CATALYST_ORDERS_RX   = /\b(order win|bags order|wins order|letter of award|\bloa\b|contract|order cancel(?:led|lation)|contract cancel(?:led|lation)|contract terminat(?:ed|ion)|contract dispute|debarred|blacklisted|capex|expansion|commissioning|joint venture|\bjv\b|mou|new plant|capacity|order book)\b/i;
const CATALYST_DEALS_RX    = /\b(acquires|acquired|acquisition|merger|demerger|stake sale|block deals?|bulk deals?|equity change hands|promoter|buyback|fundraise|qip|preferential issue|subsidiary)\b/i;
const CATALYST_USFDA_RX    = /\b(usfda|u\.s\.\s*fda|fda|form\s*483|\beir\b|establishment\s+inspection\s+report|anda|warning\s+letter|import\s+alert|cdsco)\b/i;
const CATALYST_RATINGS_RX  = /\b(crisil|icra|care\s+ratings|india\s+ratings|ind-ra|acuite|brickwork|credit\s+rating|rating\s+upgrade|rating\s+downgrade|upgraded|downgraded|reaffirms|outlook\s+revised)\b/i;

const IPO_CORE_RX = /\b(ipo|ipos|initial public offering|drhp|rhp|allotment|subscription|grey market|gmp|listing gain|listing price|issue price|price band|anchor investor|mainboard ipo|sme ipo|nse emerge|bse sme)\b/i;
const SME_RX = /\b(sme|nse emerge|bse sme)\b/i;
const ALLOTMENT_RX = /\b(allotment|allotted|listing|listed|debut|debuts|gmp|grey market|subscription|subscribed|registrar|kfintech|link intime|mufg intime|bigshare)\b/i;

const CALLS_CORE_RX = /\b(stocks to buy|shares to buy|stock picks|top picks|buy rating|sell rating|accumulate|outperform|underperform|target price|upside|downside|brokerage|motilal oswal|icici direct|hdfc securities|kotak securities|jefferies|clsa|morgan stanley|goldman sachs|nomura|macquarie|bernstein|ubs|hsbc|citi|bofa|emkay|nuvama|sharekhan|axis securities|anand rathi|prabhudas|religare|geojit|smc|intraday|swing trade|breakout|long-term|multibagger|portfolio|recommend|recommends)\b/i;
const CALL_BUY_RX = /\b(buy|accumulate|outperform|overweight|add|bullish|upside|top pick|stocks to buy|shares to buy|long)\b/i;
const CALL_SELL_RX = /\b(sell|reduce|underperform|underweight|avoid|bearish|downside|book profit|exit|short)\b/i;
const CALL_INVESTING_RX = /\b(long-term|long term|multibagger|fundamental|valuation|wealth|investing|portfolio|target price|12-month|1-year|fy26|fy27)\b/i;
const CALL_TRADING_RX = /\b(intraday|swing|positional|breakout|stop loss|stoploss|technical|chart|f&o|futures|options|short-term|short term|momentum|trading)\b/i;
const DIV_RX = /\b(dividend|dividends|interim dividend|final dividend|special dividend|dividend yield|payout)\b/i;
const SPLIT_RX = /\b(stock split|share split|sub-division|subdivision of shares|face value)\b/i;
const BONUS_RX = /\b(bonus issue|bonus shares|bonus share|1:1 bonus|2:1 bonus|3:1 bonus|4:1 bonus|5:1 bonus)\b/i;
function dedupeAndSortNewest(list) {
const sorted = [...list].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
const out = new Array();
const seen = new Set();
for (const a of sorted) {
const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
if (!k || seen.has(k)) continue;
seen.add(k);
out.push(a);
}
return out;
}
function getIstTodayIso() {
const parts = new Intl.DateTimeFormat('en-CA', {
timeZone: 'Asia/Kolkata',
year: 'numeric',
month: '2-digit',
day: '2-digit',
}).formatToParts(new Date());
const y = parts.find(p => p.type === 'year')?.value || '2026';
const m = parts.find(p => p.type === 'month')?.value || '12';
const d = parts.find(p => p.type === 'day')?.value || '04';
return y + '-' + m + '-' + d;
}
function diffDaysFromIst(targetIso, todayIso) {
const t0 = Date.parse(todayIso + 'T00:00:00Z');
const t1 = Date.parse(targetIso + 'T00:00:00Z');
if (Number.isNaN(t0) || Number.isNaN(t1)) return 0;
return Math.round((t1 - t0) / (1000 * 60 * 60 * 24));
}
function formatEventDate(iso) {
const d = new Date(iso + 'T00:00:00Z');
if (Number.isNaN(d.getTime())) return { dayNum: '--', monthShort: '---', weekday: '---', full: iso };
return {
dayNum: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', day: '2-digit' }).format(d),
monthShort: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', month: 'short' }).format(d).toUpperCase(),
weekday: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short' }).format(d),
full: new Intl.DateTimeFormat('en-IN', { timeZone: 'UTC', weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' }).format(d),
};
}export default function StockMarketPage() {
const router = useRouter();
const [branch, setBranch] = useState('ipo');
const [ipoTab, setIpoTab] = useState('ALL');
const [catalystTab, setCatalystTab] = useState('ALL');
  const [catalystMood, setCatalystMood] = useState('ALL');
  const [catalystQuery, setCatalystQuery] = useState('');
const [scannerTab, setScannerTab] = useState('ALL');
const [scannerHorizon, setScannerHorizon] = useState('ALL');
const [scannerFnoOnly, setScannerFnoOnly] = useState(false);
const [callTab, setCallTab] = useState('ALL');
const [corpTab, setCorpTab] = useState('ALL');
const [superstarCat, setSuperstarCat] = useState('ALL');
const [superstarName, setSuperstarName] = useState('ALL');
const [calTab, setCalTab] = useState('ALL');
const [calYear, setCalYear] = useState('upcoming');
const [buzzTicker, setBuzzTicker] = useState(null);
const [activeDrawer, setActiveDrawer] = useState(null);
const [watchedTickers, setWatchedTickers] = useState(new Array());
const [selectedWatchTicker, setSelectedWatchTicker] = useState(null);
const [newTickerInput, setNewTickerInput] = useState('');
const [searchError, setSearchError] = useState('');
const [todayIso, setTodayIso] = useState('2026-12-04');
useEffect(() => {
setTodayIso(getIstTodayIso());
const sync = () => {
setWatchedTickers(getWatchedTickers());
};
sync();
return subscribeWatchlist(sync);
}, new Array());
useEffect(() => {
const q = String(router.query?.tab || '').toLowerCase();
if (['ipo', 'catalysts', 'momentum', 'calls', 'corpactions', 'calendar', 'watchlist', 'superstar'].includes(q)) {
setBranch(q);
} else if (['dividends', 'split', 'bonus'].includes(q)) {
setBranch('corpactions');
setCorpTab(q);
}
}, [router.query]);
const selectBranch = id => {
setBranch(id);
setBuzzTicker(null);
if (id !== 'watchlist') setSelectedWatchTicker(null);
router.replace({ pathname: router.pathname, query: { tab: id } }, undefined, { shallow: true });
};
const { data: ipoData, isLoading: ipoLoading } = useSWR('/api/feed?stream=ipo', fetcher, { revalidateOnFocus: false });
const { data: caData, isLoading: caLoading } = useSWR('/api/feed?stream=corpactions', fetcher, { revalidateOnFocus: false });
const { data: catStreamData } = useSWR('/api/feed?stream=markets', fetcher, { revalidateOnFocus: false });
const { data: catWireData } = useSWR('/api/catalysts-feed?v=8', fetcher, { revalidateOnFocus: false, dedupingInterval: 20 * 60 * 1000 });
const { data: mainData, isLoading: mainLoading } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const { data: calData, isLoading: calLoading } = useSWR('/api/calendar', fetcher, { revalidateOnFocus: false, dedupingInterval: 30 * 60 * 1000 });
const { data: flowsData } = useSWR('/api/flows?v=12', fetcher, { revalidateOnFocus: false, dedupingInterval: 20 * 60 * 1000 });
const { data: scannerData, isLoading: scannerLoading } = useSWR('/api/scanner?v=5', fetcher, { revalidateOnFocus: false, dedupingInterval: 15 * 60 * 1000 });
const watchedSet = useMemo(() => new Set(watchedTickers), [watchedTickers]);
const trimmedQuery = newTickerInput.trim();
const [debouncedQuery, setDebouncedQuery] = useState('');
useEffect(() => {
const timer = setTimeout(() => setDebouncedQuery(trimmedQuery), 240);
return () => clearTimeout(timer);
}, [trimmedQuery]);
const { data: liveQueryData, isValidating: loadingDirectory } = useSWR(
debouncedQuery.length >= 2 ? ('/api/tickers?q=' + encodeURIComponent(debouncedQuery)) : null,
fetcher,
{ revalidateOnFocus: false, dedupingInterval: 15000 }
);
const autocompleteResults = useMemo(() => {
if (!trimmedQuery) return new Array();
const local = searchMasterTickers(trimmedQuery, seedTickers, 8);
const remote = Array.isArray(liveQueryData?.tickers) ? liveQueryData.tickers : new Array();
const merged = new Array();
const seen = new Set();
for (const item of [...remote, ...local]) {
const key = item.symbol + '-' + item.exchange;
if (seen.has(key)) continue;
seen.add(key);
merged.push(item);
}
return merged.slice(0, 15);
}, [trimmedQuery, liveQueryData]);
const allCombined = useMemo(() => {
return dedupeAndSortNewest([
...(Array.isArray(ipoData?.articles) ? ipoData.articles : new Array()),
...(Array.isArray(caData?.articles) ? caData.articles : new Array()),
...(Array.isArray(mainData?.articles) ? mainData.articles : new Array()),
...(Array.isArray(catStreamData?.articles) ? catStreamData.articles : new Array()),
...(Array.isArray(catWireData?.articles) ? catWireData.articles : new Array()),
]);
}, [ipoData, caData, mainData, catStreamData, catWireData]);
const ipoArticles = useMemo(() => {
return allCombined.filter(a => {
const full = (a.title || '') + ' ' + (a.desc || '');
const isIpoSource = ['gnews-ipo-india', 'gnews-sme-ipo', 'gnews-ipo-allotment', 'chittorgarh-ipo', 'et-ipo', 'livemint-ipo', 'gnews-ipo-fresh', 'gnews-ipo-listed'].includes(a.sourceId);
return isIpoSource || IPO_CORE_RX.test(full);
});
}, [allCombined]);
const ipoBuckets = useMemo(() => {
const res = { ALL: ipoArticles, mainboard: new Array(), sme: new Array(), allotment: new Array() };
for (const a of ipoArticles) {
const full = (a.title || '') + ' ' + (a.desc || '');
const isSme = a.sourceId === 'gnews-sme-ipo' || SME_RX.test(full);
if (isSme) res.sme.push(a);
else res.mainboard.push(a);
if (a.sourceId === 'gnews-ipo-allotment' || ALLOTMENT_RX.test(full)) res.allotment.push(a);
}
return res;
}, [ipoArticles]);
const catalystArticles = useMemo(() => {
return allCombined.filter(a => {
const title = String(a.title || '');
const full = title + ' ' + String(a.desc || '');
if (EXCLUDE_NON_COMPANY_RX.test(full)) return false;
if (a.sourceId === 'gnews-sebi' || /\bsebi\b/i.test(title)) return false;
const isBlockOrBulkDeal = /\b(block deals?|bulk deals?|equity change hands)\b/i.test(title);
if (!isBlockOrBulkDeal && (IPO_CORE_RX.test(title) || CALLS_CORE_RX.test(title) || DIV_RX.test(title) || SPLIT_RX.test(title) || BONUS_RX.test(title) || /\b(ex-dividend|record date|dividend history)\b/i.test(title))) return false;
const indTickers = (a.tickers || new Array()).filter(t => !NON_INDIAN_TICKERS.has(t));
if (/\b(buy or sell|should you buy|hold or sell|what should investors do|gold, silver prices|gold price today|silver price today|mcx gold|commodities today)\b/i.test(title)) return false;
const hasCatalyst = CATALYST_EARNINGS_RX.test(title) || CATALYST_ORDERS_RX.test(title) || CATALYST_DEALS_RX.test(title) || CATALYST_USFDA_RX.test(title) || CATALYST_RATINGS_RX.test(title);
if (a.sourceId === 'cat-wire') return true;
if (indTickers.length > 0 && hasCatalyst) return true;
return (INDIAN_COMPANY_RX.test(title) || /\b(order|contract|profit|revenue|margin|usfda|acquires|stake|rating|upgrade|downgrade)\b/i.test(title)) && hasCatalyst;
});
}, [allCombined]);
const normalizedCatalysts = useMemo(() => catalystArticles.map(a => /\b(hits new high|52-week high|all-time high|from 52-week low|off 52-week low|jumps \d|surges \d)\b/i.test(String(a.title || '')) ? { ...a, sentiment: 'BULLISH' } : a), [catalystArticles]);
const catalystBuckets = useMemo(() => {
const res = { ALL: normalizedCatalysts, earnings: new Array(), orders: new Array(), deals: new Array(), usfda: new Array(), ratings: new Array() };
for (const a of normalizedCatalysts) {
const t = String(a.title || '');
if (CATALYST_EARNINGS_RX.test(t)) res.earnings.push(a);
if (CATALYST_ORDERS_RX.test(t)) res.orders.push(a);
if (CATALYST_DEALS_RX.test(t)) res.deals.push(a);
if (CATALYST_USFDA_RX.test(t)) res.usfda.push(a);
if (CATALYST_RATINGS_RX.test(t)) res.ratings.push(a);
}
return res;
}, [normalizedCatalysts]);
const trendingIndianTickers = useMemo(() => {
const stats = {};
const freshCutoffMs = Date.now() - (48 * 60 * 60 * 1000);
for (const a of normalizedCatalysts) {
const pubTs = a.pub ? new Date(a.pub).getTime() : 0;
if (!pubTs || pubTs < freshCutoffMs) continue;
for (const t of (a.tickers || new Array())) {
if (NON_INDIAN_TICKERS.has(t)) continue;
if (!stats[t]) stats[t] = { symbol: t, count: 0, bull: 0, bear: 0 };
stats[t].count++;
if (a.sentiment === 'BULLISH') stats[t].bull++;
if (a.sentiment === 'BEARISH') stats[t].bear++;
}
}
return Object.values(stats)
.sort((a, b) => b.count - a.count || a.symbol.localeCompare(b.symbol))
.slice(0, 8);
}, [normalizedCatalysts]);
const callsArticles = useMemo(() => {
return allCombined.filter(a => {
if (/\b(block deals?|bulk deals?|equity change hands)\b/i.test(String(a.title || ''))) return false;
const full = (a.title || '') + ' ' + (a.desc || '');
if (IPO_CORE_RX.test(a.title || '')) return false;
return a.sourceId === 'gnews-stock-calls' || CALLS_CORE_RX.test(full);
});
}, [allCombined]);
const callBuckets = useMemo(() => {
const res = { ALL: callsArticles, buy: new Array(), sell: new Array(), investing: new Array(), trading: new Array() };
for (const a of callsArticles) {
const full = (a.title || '') + ' ' + (a.desc || '');
if (CALL_BUY_RX.test(full)) res.buy.push(a);
if (CALL_SELL_RX.test(full)) res.sell.push(a);
if (CALL_INVESTING_RX.test(full)) res.investing.push(a);
if (CALL_TRADING_RX.test(full)) res.trading.push(a);
}
return res;
}, [callsArticles]);
const corpBuckets = useMemo(() => {
const apiStars = Array.isArray(flowsData?.superstarDeals) ? flowsData.superstarDeals : new Array();
const indiaGateRx = /\b(nse|bse|india|indian|crore|cr|lakh|sebi|rupee|\u20b9|nifty|sensex|bulk deal|block deal|shareholding|promoter|ashish kacholia|vijay kedia|radhakishan damani|rk damani|mukul agrawal|dolly khanna|sunil singhania|abakkus|madhusudan kela|porinju veliyath|rare enterprises|rekha jhunjhunwala|nemish shah|akash bhanshali|anil goel|prashant jain|samir arora|prashant khemka|vikas khemani|carnelian|plutus wealth|raamdeo agrawal|quant mutual fund|quant mf|sbi mutual fund|sbi mf|hdfc mutual fund|hdfc mf|nippon india|icici prudential|icici pru|kotak mutual fund|kotak mf|axis mutual fund|axis mf|dsp mutual fund|dsp mf|motilal oswal|mirae asset|parag parikh|ppfas)\b/i;
const nonIndiaRx = /\b(coinbase|bitcoin|crypto|ethereum|solana|wall street|nasdaq|nyse|s&p 500|dow jones|ftse|nikkei|sec filing|silicon valley|london|european|us stocks|american stocks)\b/i;
const feedStars = allCombined.filter(a => {
const cleanT = String(a.title || '').replace(/\s+-\s+[^-]+$/, '').trim();
if (nonIndiaRx.test(cleanT) || !indiaGateRx.test(cleanT)) return false;
return SUPERSTAR_SUB_ENTITIES.some(ent => ent.rx.test(cleanT)) && /\b(buy|buys|buying|bought|picks up|acquire|acquires|raises stake|increases stake|adds|enters|sell|sells|selling|sold|offload|offloads|exit|exits|trim|trims|cuts stake|reduces stake|bulk deal|block deal|shareholding|portfolio|stake in)\b/i.test(cleanT) && !/\b(interview|podcast|quotes|says|warns|net worth)\b/i.test(cleanT);
}).map(a => {
const cleanT = String(a.title || '').replace(/\s+-\s+[^-]+$/, '').trim();
const matchedEnts = SUPERSTAR_SUB_ENTITIES.filter(ent => ent.rx.test(cleanT));
return {
...a,
desc: '',
catIds: Array.from(new Set(matchedEnts.map(e => e.cat))),
entityIds: matchedEnts.map(e => e.id),
};
});
const rawStars = dedupeAndSortNewest([...apiStars, ...feedStars]);
const superstar = new Array();
const eventSeen = new Set();
for (const s of rawStars) {
const cleanT = String(s.title || '').replace(/\s+-\s+[^-]+$/, '').trim();
if (nonIndiaRx.test(cleanT) || !indiaGateRx.test(cleanT)) continue;
const cleanTopic = cleanT.toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 36);
if (cleanTopic && eventSeen.has(cleanTopic)) continue;
if (cleanTopic) eventSeen.add(cleanTopic);
const matchedEnts = SUPERSTAR_SUB_ENTITIES.filter(ent => ent.rx.test(cleanT));
const catIds = Array.isArray(s.catIds) && s.catIds.length > 0 ? s.catIds : Array.from(new Set(matchedEnts.map(e => e.cat)));
const entityIds = Array.isArray(s.entityIds) && s.entityIds.length > 0 ? s.entityIds : matchedEnts.map(e => e.id);
if (catIds.length === 0 || entityIds.length === 0) continue;
superstar.push({ ...s, desc: '', catIds, entityIds });
}
const dividends = allCombined.filter(a => DIV_RX.test((a.title || '') + ' ' + (a.desc || '')));
const split = allCombined.filter(a => SPLIT_RX.test((a.title || '') + ' ' + (a.desc || '')));
const bonus = allCombined.filter(a => BONUS_RX.test((a.title || '') + ' ' + (a.desc || '')));
const all = dedupeAndSortNewest([...dividends, ...split, ...bonus]);
return { ALL: all, superstar, dividends, split, bonus };
}, [allCombined, flowsData]);
const calendarEvents = useMemo(() => {
const raw = Array.isArray(calData?.events) ? calData.events : new Array();
return raw.map(ev => ({
...ev,
daysDiff: diffDaysFromIst(ev.date, todayIso),
dateParts: formatEventDate(ev.date),
}));
}, [calData, todayIso]);
const upcomingCalEvents = useMemo(() => calendarEvents.filter(e => e.daysDiff >= 0), [calendarEvents]);
const filteredCalEvents = useMemo(() => {
return calendarEvents.filter(ev => {
if (calTab !== 'ALL' && ev.type !== calTab) return false;
if (calYear === 'upcoming' && ev.daysDiff < 0) return false;
if ((calYear === '2026' || calYear === '2027') && !String(ev.date).startsWith(calYear)) return false;
return true;
});
}, [calendarEvents, calTab, calYear]);
const perTickerCounts = useMemo(() => {
const map = {};
for (const tk of watchedTickers) {
map[tk] = allCombined.filter(a => matchesWatchedTicker(a, tk)).length;
}
return map;
}, [allCombined, watchedTickers]);
const watchlistArticles = useMemo(() => {
if (watchedTickers.length === 0) return new Array();
if (selectedWatchTicker) {
return allCombined.filter(a => matchesWatchedTicker(a, selectedWatchTicker));
}
return allCombined.filter(a => watchedTickers.some(tk => matchesWatchedTicker(a, tk)));
}, [allCombined, watchedTickers, selectedWatchTicker]);
const selectMasterItem = item => {
if (!item?.symbol) return;
if (!watchedTickers.includes(item.symbol)) {
toggleWatchTicker(item.symbol, item);
}
setNewTickerInput('');
setSearchError('');
selectBranch('watchlist');
setSelectedWatchTicker(item.symbol);
};
const handleAddTicker = e => {
e.preventDefault();
if (!trimmedQuery) return;
const clean = normalizeSymbol(trimmedQuery);
const exactMatch = autocompleteResults.find(
x => x.symbol === clean || x.name.toLowerCase() === trimmedQuery.toLowerCase()
);
const chosen = exactMatch || (autocompleteResults.length === 1 ? autocompleteResults.at(0) : null);
if (!chosen) {
setSearchError(
autocompleteResults.length > 1
? 'Multiple matches found \u2014 click a listed stock below.'
: 'No verified NSE/BSE ticker found for "' + trimmedQuery + '".'
);
return;
}
selectMasterItem(chosen);
};
const branchMeta = branch === 'superstar'
? { id: 'superstar', label: 'Superstar Buy/Sell', badge: 'SUPERSTAR INVESTORS', accent: '#f59e0b' }
: (PRIMARY_TABS.find(b => b.id === branch) || PRIMARY_TABS.at(0));
const E = React.createElement;
const maxBuzzCount = trendingIndianTickers.at(0)?.count || 1;
const flowSummary = flowsData?.latestSummary || null;
const blockDealsList = Array.isArray(flowsData?.blockDeals) ? flowsData.blockDeals : new Array();
const getBranchCount = id => {
if (id === 'ipo') return ipoArticles.length;
if (id === 'catalysts') return catalystArticles.length;
if (id === 'momentum') return scannerRows.length;
if (id === 'calls') return callsArticles.length;
if (id === 'corpactions') return corpBuckets.ALL.length;
if (id === 'calendar') return upcomingCalEvents.length;
return watchlistArticles.length;
};
let activeFeed = new Array();
let isBranchLoading = false;
if (branch === 'ipo') {
activeFeed = ipoBuckets[ipoTab] || new Array();
isBranchLoading = ipoLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'catalysts') {
let catList = catalystBuckets[catalystTab] || new Array();
if (catalystMood !== 'ALL') catList = catList.filter(a => a.sentiment === catalystMood);
if (catalystQuery.trim()) { const cq = catalystQuery.trim().toLowerCase(); catList = catList.filter(a => ((a.title || '') + ' ' + (a.desc || '') + ' ' + (a.tickers || new Array()).join(' ')).toLowerCase().includes(cq)); }
activeFeed = catList;
isBranchLoading = caLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'calls') {
activeFeed = callBuckets[callTab] || new Array();
isBranchLoading = caLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'superstar') {
let baseStar = corpBuckets.superstar || new Array();
if (superstarCat !== 'ALL') {
baseStar = baseStar.filter(a => Array.isArray(a.catIds) && a.catIds.includes(superstarCat));
}
if (superstarName !== 'ALL') {
baseStar = baseStar.filter(a => Array.isArray(a.entityIds) && a.entityIds.includes(superstarName));
}
activeFeed = baseStar;
isBranchLoading = caLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'corpactions') {
activeFeed = corpBuckets[corpTab] || new Array();
isBranchLoading = caLoading && mainLoading && activeFeed.length === 0;
} else if (branch === 'watchlist') {
activeFeed = watchlistArticles;
isBranchLoading = mainLoading && caLoading && activeFeed.length === 0;
}
if (buzzTicker) {
activeFeed = allCombined.filter(a => matchesWatchedTicker(a, buzzTicker));
}
const rawScannerRows = (Array.isArray(scannerData?.results) ? scannerData.results : new Array()).filter(r => Array.isArray(r.setups) && r.setups.length > 0);
const scannerRows = scannerFnoOnly ? rawScannerRows.filter(r => r.isFnO) : rawScannerRows;
const filteredScannerRows = scannerRows.filter(r => {
if (scannerTab !== 'ALL' && (!Array.isArray(r.setups) || !r.setups.includes(scannerTab))) return false;
if (scannerHorizon !== 'ALL' && (!Array.isArray(r.horizons) || !r.horizons.includes(scannerHorizon))) return false;
return true;
});
const calTypeMeta = type => {
if (type === 'holiday') return { label: 'NSE/BSE HOLIDAY', col: 'var(--red)' };
if (type === 'macro-india') return { label: 'INDIA MACRO / RBI', col: 'var(--cyan)' };
if (type === 'macro-global') return { label: 'GLOBAL / US FED', col: '#f59e0b' };
return { label: 'EARNINGS & F&O', col: 'var(--green)' };
};
return E(Layout, { title: 'Stock Market' + MID_DOT + branchMeta.label, desc: 'Unified NSE/BSE IPOs, Superstar Investor Buy/Sell Filings, Corporate Catalysts, Stock Calls, Corporate Actions, Calendar, and Watchlist' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 10 } },
E('button', {
type: 'button',
onClick: () => setActiveDrawer(prev => prev === 'fii' ? null : 'fii'),
style: {
textAlign: 'left',
background: activeDrawer === 'fii' ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (activeDrawer === 'fii' ? '#f59e0b' : 'var(--border)'),
borderTop: '3px solid #f59e0b',
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 } },
E('span', { style: { fontSize: '0.64rem', fontWeight: 700, letterSpacing: '0.06em', color: activeDrawer === 'fii' ? '#f59e0b' : 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, 'FII / FPI vs DII FLOW'),
E('span', { style: { fontSize: '0.62rem', fontWeight: 800, color: '#f59e0b', flexShrink: 0 } }, activeDrawer === 'fii' ? 'HIDE \u25b2' : 'VIEW \u25bc')
),
flowSummary && (flowSummary.fiiNet !== null || flowSummary.diiNet !== null)
? E('div', { style: { fontSize: '0.92rem', fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--bright)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } },
flowSummary.fiiNet !== null
? E('span', { style: { color: flowSummary.fiiNet >= 0 ? 'var(--green)' : 'var(--red)' } }, 'FII ' + (flowSummary.fiiNet >= 0 ? '+' : '') + '\u20b9' + Math.round(flowSummary.fiiNet).toLocaleString('en-IN') + 'Cr')
: null,
(flowSummary.fiiNet !== null && flowSummary.diiNet !== null) ? MID_DOT : null,
flowSummary.diiNet !== null
? E('span', { style: { color: flowSummary.diiNet >= 0 ? 'var(--green)' : 'var(--red)' } }, 'DII ' + (flowSummary.diiNet >= 0 ? '+' : '') + '\u20b9' + Math.round(flowSummary.diiNet).toLocaleString('en-IN') + 'Cr')
: null
)
: E('div', { style: { fontSize: '0.92rem', fontFamily: 'var(--font-display)', fontWeight: 800, color: 'var(--bright)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, 'Institutional Cash Flow')
),
E('button', {
type: 'button',
onClick: () => {
setActiveDrawer(null);
setBuzzTicker(null);
setSuperstarCat('ALL');
setSuperstarName('ALL');
setBranch('superstar');
router.replace({ pathname: router.pathname, query: { tab: 'superstar' } }, undefined, { shallow: true });
},
style: {
textAlign: 'left',
background: (branch === 'superstar' && !buzzTicker) ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + ((branch === 'superstar' && !buzzTicker) ? '#f59e0b' : 'var(--border)'),
borderTop: '3px solid #f59e0b',
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 } },
E('span', { style: { fontSize: '0.64rem', fontWeight: 700, letterSpacing: '0.06em', color: (branch === 'superstar' && !buzzTicker) ? '#f59e0b' : 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, 'SUPERSTAR INVESTORS'),
E('span', { style: { fontSize: '0.62rem', fontWeight: 800, color: '#f59e0b', flexShrink: 0 } }, 'TRACK \u2192')
),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 } },
E('span', { style: { fontSize: '0.92rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, 'Superstar Buy/Sell'),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: '#f59e0b', fontFamily: 'var(--font-mono)', flexShrink: 0 } }, corpBuckets.superstar?.length || 0)
)
),
E('button', {
type: 'button',
onClick: () => setActiveDrawer(prev => prev === 'deals' ? null : 'deals'),
style: {
textAlign: 'left',
background: activeDrawer === 'deals' ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (activeDrawer === 'deals' ? '#f59e0b' : 'var(--border)'),
borderTop: '3px solid ' + (activeDrawer === 'deals' ? '#f59e0b' : 'var(--green)'),
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 } },
E('span', { style: { fontSize: '0.64rem', fontWeight: 700, letterSpacing: '0.06em', color: activeDrawer === 'deals' ? '#f59e0b' : 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, 'BULK & BLOCK DEALS'),
E('span', { style: { fontSize: '0.62rem', fontWeight: 800, color: '#f59e0b', flexShrink: 0 } }, activeDrawer === 'deals' ? 'HIDE \u25b2' : 'VIEW \u25bc')
),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 } },
E('span', { style: { fontSize: '0.92rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, 'Promoter & MF Deals'),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: activeDrawer === 'deals' ? '#f59e0b' : 'var(--green)', fontFamily: 'var(--font-mono)', flexShrink: 0 } }, blockDealsList.length)
)
)
),
activeDrawer === 'fii'
? E('div', { style: { background: 'var(--raised)', border: '1px solid #f59e0b', borderRadius: 8, padding: '14px 16px', marginBottom: 14 } },
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 } },
E('span', { style: { fontSize: '0.70rem', fontWeight: 800, color: '#f59e0b', letterSpacing: '0.07em', textTransform: 'uppercase' } }, 'FII / FPI vs DII Institutional Cash & Derivatives Activity'),
E('button', { type: 'button', onClick: () => setActiveDrawer(null), style: { fontSize: '0.70rem', color: '#f59e0b', fontWeight: 800 } }, '\u00d7 Close')
),
(flowsData?.fiiDeals || new Array()).length > 0
? (flowsData?.fiiDeals || new Array()).slice(0, 6).map((r, i, arr) =>
E('div', { key: r.id || i, style: { padding: '8px 0', borderBottom: i < arr.length - 1 ? '1px solid var(--border)' : 'none', display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10 } },
E('div', { style: { minWidth: 0 } },
E('a', { href: r.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)', display: 'block', lineHeight: 1.4 } }, r.title),
E('div', { style: { fontSize: '0.65rem', color: 'var(--muted)', marginTop: 2 } }, r.source + MID_DOT + new Date(r.pub).toLocaleDateString('en-IN'))
),
(r.fiiNet !== null || r.diiNet !== null)
? E('div', { style: { fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 800, flexShrink: 0, textAlign: 'right' } },
r.fiiNet !== null ? E('div', { style: { color: r.fiiNet >= 0 ? 'var(--green)' : 'var(--red)' } }, 'FII: ' + (r.fiiNet >= 0 ? '+' : '') + '\u20b9' + Math.round(r.fiiNet).toLocaleString('en-IN') + 'Cr') : null,
r.diiNet !== null ? E('div', { style: { color: r.diiNet >= 0 ? 'var(--green)' : 'var(--red)' } }, 'DII: ' + (r.diiNet >= 0 ? '+' : '') + '\u20b9' + Math.round(r.diiNet).toLocaleString('en-IN') + 'Cr') : null
)
: null
)
)
: E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, E('span', null, 'Check official provisional cash data on ', E('a', { href: 'https://https://nseindia.com/reports/fii-dii', target: '_blank', rel: 'noreferrer noopener', style: { color: '#f59e0b', fontWeight: 800 } }, 'NSE FII/DII \u2197'), ' or ', E('a', { href: 'https://www.fpi.nsdl.co.in/web/Reports/Latest.aspx', target: '_blank', rel: 'noreferrer noopener', style: { color: '#f59e0b', fontWeight: 800 } }, 'NSDL FPI \u2197')))
)
: null,
activeDrawer === 'deals'
? E('div', { style: { background: 'var(--raised)', border: '1px solid #f59e0b', borderRadius: 8, padding: '14px 16px', marginBottom: 14 } },
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 10 } },
E('span', { style: { fontSize: '0.70rem', fontWeight: 800, color: '#f59e0b', letterSpacing: '0.07em', textTransform: 'uppercase' } }, 'NSE / BSE Bulk Deals, Block Deals & Promoter Stake Transactions'),
E('button', { type: 'button', onClick: () => setActiveDrawer(null), style: { fontSize: '0.70rem', color: '#f59e0b', fontWeight: 800 } }, '\u00d7 Close')
),
blockDealsList.length > 0
? blockDealsList.slice(0, 8).map((d, i, arr) =>
E('div', { key: d.id || i, style: { padding: '8px 0', borderBottom: i < arr.length - 1 ? '1px solid var(--border)' : 'none' } },
E('a', { href: d.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)', display: 'block', lineHeight: 1.4 } }, d.title),
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 5, marginTop: 4 } },
(d.tickers || new Array()).map(tk => E('button', {
key: tk,
type: 'button',
onClick: () => { setBuzzTicker(tk); setActiveDrawer(null); },
style: { fontSize: '0.62rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: '#111827', background: '#f59e0b', borderRadius: 3, padding: '1px 5px' }
}, '$' + tk)),
E('span', { style: { fontSize: '0.65rem', color: 'var(--muted)' } }, d.source + MID_DOT + new Date(d.pub).toLocaleDateString('en-IN'))
)
)
)
: E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, 'No recent bulk or block deals reported in the current window.')
)
: null,
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 22 } },
PRIMARY_TABS.map(b => {
const active = branch === b.id && !buzzTicker;
const count = getBranchCount(b.id);
const titleLabel = b.id === 'watchlist' ? ('\u2605 ' + b.label) : b.label;
return E('button', {
key: b.id,
onClick: () => selectBranch(b.id),
style: {
gridColumn: b.id === 'watchlist' ? '1 / -1' : 'auto',
textAlign: 'left',
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? '#f59e0b' : 'var(--border)'),
borderTop: '3px solid ' + (active ? '#f59e0b' : b.accent),
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { fontSize: '0.64rem', fontWeight: 700, letterSpacing: '0.06em', color: active ? '#f59e0b' : 'var(--muted)', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, b.badge),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 6 } },
E('span', { style: { fontSize: '0.92rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, titleLabel),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 800, color: active ? '#f59e0b' : 'var(--muted)', fontFamily: 'var(--font-mono)', flexShrink: 0 } }, count)
)
);
})
),
E('div', { className: 'slbl', style: { flexWrap: 'wrap', gap: 8 } },
E('span', { className: 'slbl-dot', style: { background: '#f59e0b' } }),
buzzTicker
? ('Buzzing Stock Focus: $' + buzzTicker + ' (Sorted Newest First)')
: branch === 'calendar'
? 'NSE/BSE Trading Holidays, RBI MPC, US FOMC & Earnings Calendar (IST)'
: (branch === 'watchlist' && selectedWatchTicker)
? ('Watchlist Focus: $' + selectedWatchTicker + ' (Sorted Newest First)')
: branch === 'momentum'
? 'Momentum & Positional Scanner (Ranked by Relative Strength & Volume)'
: (branchMeta.label + ' Feed (Sorted Newest First)'),
buzzTicker ? E('button', { type: 'button', onClick: () => setBuzzTicker(null), className: 'tb-btn', style: { marginLeft: 8, ...YELLOW_BTN } }, '\u00d7 Clear Stock Filter') : null,
E('span', { className: 'slbl-count' }, (branch === 'calendar' && !buzzTicker ? filteredCalEvents.length : branch === 'momentum' && !buzzTicker ? filteredScannerRows.length : activeFeed.length) + ' items')
),
buzzTicker ? E(CatalystDrawer, {
ticker: buzzTicker,
articles: allCombined,
isWatched: watchedSet.has(buzzTicker),
onToggleWatch: () => toggleWatchTicker(buzzTicker, getTickerInfo(buzzTicker, seedTickers)),
onClose: () => setBuzzTicker(null),
}) : null,
(!buzzTicker && branch === 'ipo')
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
IPO_SUB_TABS.map(t => E('button', {
key: t.id,
type: 'button',
onClick: () => setIpoTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (ipoTab === t.id ? 'on' : ''),
style: ipoTab === t.id ? YELLOW_BTN : undefined,
}, t.label + ' (' + (ipoBuckets[t.id]?.length || 0) + ')'))
)
: null,
(!buzzTicker && branch === 'catalysts')
? E(CatalystFilterStrip, {
tabs: CATALYST_SUB_TABS,
activeTab: catalystTab,
onTab: setCatalystTab,
buckets: catalystBuckets,
mood: catalystMood,
onMood: setCatalystMood,
query: catalystQuery,
onQuery: setCatalystQuery,
bullCount: (catalystBuckets[catalystTab] || new Array()).filter(a => a.sentiment === 'BULLISH').length,
bearCount: (catalystBuckets[catalystTab] || new Array()).filter(a => a.sentiment === 'BEARISH').length,
})
: null,
(!buzzTicker && branch === 'calls')
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
CALLS_SUB_TABS.map(t => E('button', {
key: t.id,
type: 'button',
onClick: () => setCallTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (callTab === t.id ? 'on' : ''),
style: callTab === t.id ? YELLOW_BTN : undefined,
}, t.label + ' (' + (callBuckets[t.id]?.length || 0) + ')'))
)
: null,
(!buzzTicker && branch === 'superstar')
? E(React.Fragment, null,
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 } },
SUPERSTAR_CATS.map(c => {
const cnt = c.id === 'ALL'
? (corpBuckets.superstar?.length || 0)
: (corpBuckets.superstar || new Array()).filter(a => Array.isArray(a.catIds) && a.catIds.includes(c.id)).length;
return E('button', {
key: c.id,
type: 'button',
onClick: () => { setSuperstarCat(prev => prev === c.id && c.id !== 'ALL' ? 'ALL' : c.id); setSuperstarName('ALL'); },
className: 'fchip ' + (superstarCat === c.id ? 'on' : ''),
style: superstarCat === c.id ? YELLOW_BTN : undefined,
}, c.label + ' (' + cnt + ')');
})
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 5, marginBottom: 18 } },
SUPERSTAR_SUB_ENTITIES
.filter(ent => superstarCat === 'ALL' || ent.cat === superstarCat)
.map(ent => {
const cnt = (corpBuckets.superstar || new Array()).filter(a => Array.isArray(a.entityIds) && a.entityIds.includes(ent.id)).length;
if (cnt === 0) return null;
return E('button', {
key: ent.id,
type: 'button',
onClick: () => setSuperstarName(prev => prev === ent.id ? 'ALL' : ent.id),
className: 'fchip ' + (superstarName === ent.id ? 'on' : ''),
style: superstarName === ent.id ? YELLOW_BTN : { fontSize: '0.68rem', padding: '3px 8px' },
}, ent.label + ' (' + cnt + ')');
})
)
)
: null,
(!buzzTicker && branch === 'corpactions')
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
CORP_SUB_TABS.map(t => E('button', {
key: t.id,
type: 'button',
onClick: () => setCorpTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (corpTab === t.id ? 'on' : ''),
style: corpTab === t.id ? YELLOW_BTN : undefined,
}, t.label + ' (' + (corpBuckets[t.id]?.length || 0) + ')'))
)
: null,
(!buzzTicker && branch === 'calendar')
? E(React.Fragment, null,
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 10 } },
CAL_SUB_TABS.map(t => E('button', {
key: t.id,
type: 'button',
onClick: () => setCalTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (calTab === t.id ? 'on' : ''),
style: calTab === t.id ? YELLOW_BTN : undefined,
}, t.label))
),
E('div', { style: { display: 'flex', gap: 6, marginBottom: 18 } },
[
{ id: 'upcoming', label: 'Upcoming Only' },
{ id: '2026', label: 'Full Year 2026' },
{ id: '2027', label: '2027' },
].map(y => E('button', {
key: y.id,
type: 'button',
onClick: () => setCalYear(y.id),
className: 'fchip ' + (calYear === y.id ? 'on' : ''),
style: calYear === y.id ? YELLOW_BTN : undefined,
}, y.label))
)
)
: null,
(!buzzTicker && branch === 'watchlist' && watchedTickers.length > 0)
? E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
E('button', {
type: 'button',
onClick: () => setSelectedWatchTicker(null),
className: 'fchip ' + (!selectedWatchTicker ? 'on' : ''),
style: !selectedWatchTicker ? YELLOW_BTN : undefined,
}, 'All Watched (' + watchedTickers.length + ')'),
watchedTickers.map(tk => E('span', {
key: tk,
style: {
display: 'inline-flex',
alignItems: 'center',
borderRadius: 6,
overflow: 'hidden',
border: '1px solid ' + (selectedWatchTicker === tk ? '#f59e0b' : 'var(--border2)'),
background: selectedWatchTicker === tk ? '#f59e0b' : 'var(--surface)',
},
},
E('button', {
type: 'button',
onClick: () => setSelectedWatchTicker(prev => prev === tk ? null : tk),
style: {
padding: '4px 8px',
fontSize: '0.72rem',
fontFamily: 'var(--font-mono)',
fontWeight: 800,
color: selectedWatchTicker === tk ? '#111827' : 'var(--bright)',
},
}, '$' + tk + ' (' + (perTickerCounts[tk] || 0) + ')'),
E('button', {
type: 'button',
onClick: () => {
toggleWatchTicker(tk);
if (selectedWatchTicker === tk) setSelectedWatchTicker(null);
},
title: 'Remove ' + tk,
style: {
padding: '4px 7px',
fontSize: '0.70rem',
fontWeight: 800,
color: selectedWatchTicker === tk ? '#111827' : 'var(--muted)',
borderLeft: '1px solid rgba(128,128,128,0.25)',
},
}, '\u00d7')
))
)
: null,
(branch === 'calendar' && !buzzTicker)
? (calLoading && filteredCalEvents.length === 0
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 74, marginBottom: 10 } }))
: filteredCalEvents.length > 0
? E('div', { style: { display: 'flex', flexDirection: 'column', gap: 9 } },
filteredCalEvents.map((ev, idx) => {
const meta = calTypeMeta(ev.type);
const badgeText = ev.daysDiff === 0 ? 'TODAY' : ev.daysDiff === 1 ? 'TOMORROW' : ev.daysDiff > 1 ? ('IN ' + ev.daysDiff + 'D') : (Math.abs(ev.daysDiff) + 'D AGO');
return E('div', {
key: ev.date + '-' + idx,
style: {
display: 'flex',
alignItems: 'center',
gap: 14,
background: 'var(--surface)',
border: '1px solid var(--border)',
borderLeft: '4px solid ' + meta.col,
borderRadius: 8,
padding: '10px 14px',
},
},
E('div', { style: { textAlign: 'center', minWidth: 46, padding: '4px 6px', background: 'var(--raised)', borderRadius: 6, border: '1px solid var(--border2)' } },
E('div', { style: { fontSize: '0.60rem', fontWeight: 800, color: '#f59e0b', fontFamily: 'var(--font-mono)' } }, ev.dateParts.monthShort),
E('div', { style: { fontSize: '1.05rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-mono)', lineHeight: 1.1 } }, ev.dateParts.dayNum),
E('div', { style: { fontSize: '0.58rem', color: 'var(--muted)' } }, ev.dateParts.weekday)
),
E('div', { style: { flex: 1, minWidth: 0 } },
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 3 } },
E('span', { style: { fontSize: '0.60rem', fontWeight: 800, color: meta.col, fontFamily: 'var(--font-mono)', letterSpacing: '0.05em' } }, meta.label),
ev.exchange ? E('span', { style: { fontSize: '0.60rem', color: 'var(--muted)', fontFamily: 'var(--font-mono)' } }, MID_DOT + ev.exchange) : null
),
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--bright)', lineHeight: 1.35 } }, ev.title),
ev.note ? E('div', { style: { fontSize: '0.72rem', color: 'var(--muted)', marginTop: 2 } }, ev.note) : null
),
E('span', {
style: {
fontSize: '0.64rem',
fontFamily: 'var(--font-mono)',
fontWeight: 800,
padding: '3px 8px',
borderRadius: 5,
background: ev.daysDiff === 0 ? '#f59e0b' : 'var(--raised)',
color: ev.daysDiff === 0 ? '#111827' : 'var(--body)',
border: '1px solid var(--border2)',
flexShrink: 0,
},
}, badgeText)
);
})
)
: E('div', { style: { padding: 28, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No scheduled market events in this filter.')
)
: (branch === 'momentum' && !buzzTicker)
? E('div', null,
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 8 } },
SCANNER_SUB_TABS.map(t => {
const cnt = scannerRows.filter(r => {
if (t.id !== 'ALL' && !r.setups.includes(t.id)) return false;
if (scannerHorizon !== 'ALL' && (!Array.isArray(r.horizons) || !r.horizons.includes(scannerHorizon))) return false;
return true;
}).length;
return E('button', {
key: t.id,
type: 'button',
onClick: () => setScannerTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id),
className: 'fchip ' + (scannerTab === t.id ? 'on' : ''),
style: scannerTab === t.id ? YELLOW_BTN : undefined,
}, t.label + ' (' + cnt + ')');
}),
E('button', {
type: 'button',
onClick: () => setScannerFnoOnly(prev => !prev),
className: 'fchip ' + (scannerFnoOnly ? 'on' : ''),
style: scannerFnoOnly
? { marginLeft: 'auto', background: '#0f172a', color: '#f59e0b', borderColor: '#f59e0b', fontWeight: 800, fontFamily: 'var(--font-mono)' }
: { marginLeft: 'auto', fontWeight: 800, fontFamily: 'var(--font-mono)' },
}, (scannerFnoOnly ? '\u2713 NSE F&O Only' : 'NSE F&O Only') + ' (' + rawScannerRows.filter(r => r.isFnO).length + ')')
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', alignItems: 'center', gap: 6, marginBottom: 14 } },
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, letterSpacing: '0.05em', color: 'var(--muted)', fontFamily: 'var(--font-mono)', marginRight: 2 } }, 'TRADING APPROACH:'),
HORIZON_SUB_TABS.map(h => {
const cnt = scannerRows.filter(r => {
if (scannerTab !== 'ALL' && !r.setups.includes(scannerTab)) return false;
if (h.id !== 'ALL' && (!Array.isArray(r.horizons) || !r.horizons.includes(h.id))) return false;
return true;
}).length;
return E('button', {
key: h.id,
type: 'button',
onClick: () => setScannerHorizon(prev => prev === h.id && h.id !== 'ALL' ? 'ALL' : h.id),
className: 'fchip ' + (scannerHorizon === h.id ? 'on' : ''),
style: scannerHorizon === h.id ? YELLOW_BTN : { fontSize: '0.70rem', padding: '4px 9px' },
}, h.label + ' (' + cnt + ')');
})
),
E('div', { style: { padding: '9px 12px', background: 'var(--raised)', border: '1px solid var(--border2)', borderLeft: '3px solid var(--cyan)', borderRadius: 8, marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8, fontSize: '0.72rem', color: 'var(--body)' } },
E('span', null, 'High-precision screen across ' + (scannerData?.scannedCount || scannerData?.universeSize || 200) + ' NIFTY 200 stocks \u00b7 Showing only Breakout/Pullback/Swing/Positional qualifiers (Informational only \u00b7 Not SEBI registered).'),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 10, fontFamily: 'var(--font-mono)', fontWeight: 800, fontSize: '0.71rem' } },
E('span', { style: { color: '#f59e0b' } }, 'NIFTY 20D: ' + ((scannerData?.nifty20dPct || 0) >= 0 ? '+' : '') + (scannerData?.nifty20dPct || 0) + '%'),
E('span', { style: { color: 'var(--cyan)' } }, '60D: ' + ((scannerData?.nifty60dPct || 0) >= 0 ? '+' : '') + (scannerData?.nifty60dPct || 0) + '%')
)
),
scannerLoading && scannerRows.length === 0
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 92, marginBottom: 10 } }))
: filteredScannerRows.length > 0
? E('div', { style: { display: 'flex', flexDirection: 'column', gap: 9 } },
filteredScannerRows.map(row => {
const isUp = row.dayChgPct >= 0;
const setupLabels = {
breakout:   { text: 'BREAKOUT',   fg: '#92400e', bg: '#fef3c7', bd: '#fcd34d' },
pullback:   { text: 'PULLBACK',   fg: '#075985', bg: '#e0f2fe', bd: '#7dd3fc' },
swing:      { text: 'SWING',      fg: '#6b21a8', bg: '#f3e8ff', bd: '#d8b4fe' },
positional: { text: 'POSITIONAL', fg: '#166534', bg: '#dcfce7', bd: '#86efac' },
};
const horizonLabels = {
shortterm:  'Short-Term (2\u201310D)',
swing2to6w: 'Swing (2\u20136W)',
longterm:   'Long-Term (6\u201312M)',
};
return E('div', {
key: row.symbol,
onClick: () => setBuzzTicker(row.symbol),
style: {
background: 'var(--surface)',
border: '1px solid var(--border2)',
borderLeft: '4px solid ' + (isUp ? '#16a34a' : '#dc2626'),
borderRadius: 8,
padding: '12px 14px',
cursor: 'pointer',
boxShadow: '0 1px 3px rgba(0,0,0,0.05)',
},
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 10, marginBottom: 10 } },
E('div', { style: { minWidth: 0 } },
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap', marginBottom: 4 } },
E('span', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.98rem', fontWeight: 800, color: 'var(--bright)' } }, '$' + row.symbol),
row.isFnO
? E('span', { style: { fontSize: '0.58rem', fontWeight: 800, fontFamily: 'var(--font-mono)', color: '#f59e0b', background: 'rgba(245,158,11,0.14)', border: '1px solid rgba(245,158,11,0.45)', padding: '1px 5px', borderRadius: 4 } }, 'F&O')
: null,
(row.setups || new Array()).map(s => {
const meta = setupLabels[s] || { text: s.toUpperCase(), fg: '#92400e', bg: '#fef3c7', bd: '#fcd34d' };
return E('span', {
key: s,
style: {
fontSize: '0.60rem',
fontWeight: 800,
fontFamily: 'var(--font-mono)',
color: meta.fg,
background: meta.bg,
border: '1px solid ' + meta.bd,
padding: '2px 7px',
borderRadius: 4,
letterSpacing: '0.03em',
},
}, meta.text);
}),
(row.horizons || new Array()).map(h => E('span', {
key: h,
style: {
fontSize: '0.60rem',
fontWeight: 700,
color: 'var(--body)',
background: 'var(--raised)',
border: '1px solid var(--border2)',
padding: '2px 6px',
borderRadius: 4,
},
}, horizonLabels[h] || h))
),
E('div', { style: { fontSize: '0.73rem', fontWeight: 600, color: 'var(--muted)' } }, row.name + MID_DOT + row.sector)
),
E('div', { style: { textAlign: 'right', flexShrink: 0 } },
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '1.02rem', fontWeight: 800, color: 'var(--bright)' } }, '\u20b9' + row.ltp.toLocaleString('en-IN')),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 800, color: isUp ? '#16a34a' : '#dc2626' } }, (isUp ? '\u25b2 +' : '\u25bc ') + row.dayChgPct + '%')
)
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(92px, 1fr))', gap: 8, paddingTop: 8, borderTop: '1px solid var(--border)', alignItems: 'center' } },
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)', letterSpacing: '0.04em' } }, 'VOL VS 20D'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.74rem', fontWeight: 800, color: row.volRatio >= 1.35 ? '#d97706' : 'var(--bright)' } }, row.volRatio + 'x')
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)', letterSpacing: '0.04em' } }, 'RSI(14) / ADX(14)'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.74rem', fontWeight: 800, color: 'var(--bright)' } }, (row.rsi14 ?? '--') + ' \u00b7 ' + (row.adx14 ?? '--'))
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)', letterSpacing: '0.04em' } }, 'FROM 6M HIGH'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.74rem', fontWeight: 800, color: 'var(--bright)' } }, '-' + row.distFrom52wPct + '%')
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)', letterSpacing: '0.04em' } }, 'VS 20-EMA'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.74rem', fontWeight: 800, color: 'var(--bright)' } }, row.distFrom20EmaPct !== null ? ((row.distFrom20EmaPct >= 0 ? '+' : '') + row.distFrom20EmaPct + '%') : '--')
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)', letterSpacing: '0.04em' } }, 'ATR% / CLV / BBW'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.74rem', fontWeight: 800, color: 'var(--bright)' } }, (row.atrPct ? row.atrPct + '%' : '--') + ' \u00b7 ' + (row.clvPct ?? 50) + '% \u00b7 ' + (row.bbWidthPct ? row.bbWidthPct + '%' : '--'))
),
E('div', null,
E('div', { style: { fontSize: '0.56rem', fontWeight: 700, color: 'var(--muted)', letterSpacing: '0.04em' } }, 'RS (20D / 60D)'),
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.74rem', fontWeight: 800, color: row.rsVsNifty >= 0 ? '#16a34a' : '#dc2626' } }, (row.rsVsNifty >= 0 ? '+' : '') + row.rsVsNifty + '% / ' + (row.rs60d >= 0 ? '+' : '') + row.rs60d + '%')
),
E('div', { style: { textAlign: 'right' } },
E('span', { style: { fontSize: '0.65rem', fontWeight: 800, color: '#d97706', background: 'rgba(245,158,11,0.12)', border: '1px solid rgba(245,158,11,0.35)', padding: '3px 8px', borderRadius: 5, display: 'inline-block' } }, 'Verify Catalysts \u2192')
)
)
);
})
)
: E('div', { style: { padding: 28, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No qualified NIFTY 200 stocks currently match this setup & trading horizon combination.')
)
: isBranchLoading
? Array.from({ length: 5 }).map((item, i) => E('div', { key: i, className: 'skel', style: { height: 85, marginBottom: 10 } }))
: activeFeed.length > 0
? E('div', { key: branch + '-' + superstarCat + '-' + superstarName + '-' + corpTab + '-' + ipoTab + '-' + catalystTab + '-' + callTab + '-' + (buzzTicker || 'all') },
activeFeed.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a, onTickerClick: tk => setBuzzTicker(prev => prev === tk ? null : tk) }))
)
: E('div', { style: { padding: 32, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } },
branch === 'watchlist'
? (watchedTickers.length === 0 ? 'Search and select any verified NSE or BSE listed company in the Watchlist box on the right.' : 'No recent announcements or news for your selected watched ticker.')
: 'No live announcements in this filter window yet.'
)
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid #f59e0b' } },
E('div', { className: 'w-head', style: { justifyContent: 'space-between', flexWrap: 'wrap', gap: 6 } },
E('span', null, '\u2605 NSE & BSE Watchlist')
),
E('div', { className: 'w-body' },
E('form', { onSubmit: handleAddTicker, style: { display: 'flex', gap: 6 } },
E('input', {
type: 'text',
value: newTickerInput,
onChange: e => { setNewTickerInput(e.target.value); setSearchError(''); },
placeholder: 'Search NSE / BSE ticker or company...',
style: {
flex: 1,
minWidth: 0,
background: 'var(--bg)',
border: '1px solid var(--border2)',
color: 'var(--bright)',
fontFamily: 'var(--font-sans)',
fontSize: '0.78rem',
padding: '6px 10px',
borderRadius: 6,
outline: 'none',
}
}),
E('button', { type: 'submit', className: 'tb-btn', style: { padding: '6px 12px', ...YELLOW_BTN } }, '+ Add')
),
searchError ? E('div', { style: { marginTop: 6, fontSize: '0.70rem', color: 'var(--red)', fontWeight: 600 } }, searchError) : null,
trimmedQuery.length > 0 ? E('div', {
style: {
marginTop: 8,
background: 'var(--bg)',
border: '1px solid var(--border2)',
borderRadius: 6,
maxHeight: 240,
overflowY: 'auto',
}
},
loadingDirectory && autocompleteResults.length === 0
? E('div', { style: { padding: '8px 10px', fontSize: '0.72rem', color: 'var(--muted)' } }, 'Verifying against NSE & BSE directory...')
: autocompleteResults.length > 0
? autocompleteResults.map(item => {
const already = watchedTickers.includes(item.symbol);
return E('button', {
key: item.symbol + '-' + item.exchange,
type: 'button',
onClick: () => selectMasterItem(item),
style: {
width: '100%',
textAlign: 'left',
display: 'flex',
justifyContent: 'space-between',
alignItems: 'center',
gap: 8,
padding: '8px 10px',
background: 'transparent',
border: 'none',
borderBottom: '1px solid var(--border)',
}
},
E('div', { style: { minWidth: 0 } },
E('div', { style: { fontFamily: 'var(--font-mono)', fontSize: '0.75rem', fontWeight: 800, color: 'var(--bright)' } }, '$' + item.symbol + (already ? ' \u2605' : '')),
E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, item.name)
),
E('span', { style: { fontSize: '0.64rem', fontWeight: 800, color: '#f59e0b', background: 'var(--raised)', border: '1px solid var(--border2)', padding: '2px 6px', borderRadius: 4, flexShrink: 0 } }, item.exchange)
);
})
: E('div', { style: { padding: '8px 10px', fontSize: '0.72rem', color: 'var(--muted)' } }, 'No verified NSE/BSE listed stock matched "' + trimmedQuery + '".')
) : null
)
),
trendingIndianTickers.length >= 2 ? E('div', { className: 'widget', style: { borderTop: '3px solid var(--cyan)' } },
E('div', { className: 'w-head', style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center' } },
E('span', null, '\ud83d\udd25 Buzzing NSE / BSE Stocks'),
buzzTicker ? E('button', { type: 'button', onClick: () => setBuzzTicker(null), style: { fontSize: '0.66rem', color: '#f59e0b', fontWeight: 800 } }, 'Clear') : null
),
E('div', { className: 'w-body', style: { padding: 0 } },
trendingIndianTickers.map((item, idx) => {
const active = buzzTicker === item.symbol;
const isWatched = watchedSet.has(item.symbol);
const barPct = Math.max(14, Math.round((item.count / maxBuzzCount) * 100));
const moodCol = item.bull > item.bear ? 'var(--green)' : item.bear > item.bull ? 'var(--red)' : 'var(--cyan)';
const moodGlyph = item.bull > item.bear ? '\u25b2' : item.bear > item.bull ? '\u25bc' : '\u25cf';
return E('button', {
key: item.symbol,
type: 'button',
onClick: () => setBuzzTicker(prev => prev === item.symbol ? null : item.symbol),
className: 'aside-row ' + (active ? 'active' : ''),
style: {
width: '100%',
display: 'flex',
alignItems: 'center',
justifyContent: 'space-between',
gap: 10,
padding: '9px 12px',
margin: 0,
borderLeft: active ? '3px solid #f59e0b' : '3px solid transparent',
background: active ? 'rgba(245,158,11,0.12)' : 'transparent',
}
},
E('div', { style: { display: 'flex', alignItems: 'center', gap: 8, minWidth: 0 } },
E('span', { style: { fontSize: '0.66rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: 'var(--muted)', width: 18, textAlign: 'left' } }, '#' + (idx + 1)),
E('span', { style: { fontSize: '0.78rem', fontFamily: 'var(--font-mono)', fontWeight: 800, color: active || isWatched ? '#f59e0b' : 'var(--bright)' } }, (isWatched ? '\u2605 ' : '$') + item.symbol),
E('span', { style: { fontSize: '0.64rem', color: moodCol, fontWeight: 800 } }, moodGlyph)
),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 8, flexShrink: 0 } },
E('div', { style: { width: 46, height: 4, background: 'var(--bg)', borderRadius: 2, overflow: 'hidden' } },
E('div', { style: { width: barPct + '%', height: '100%', background: moodCol } })
),
E('span', { style: { fontSize: '0.68rem', fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--body)', minWidth: 22, textAlign: 'right' } }, item.count + 'x')
)
);
})
)
) : null,
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, '\ud83c\udfdb\ufe0f Official Exchange & Registrar Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
MARKET_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: '#f59e0b', fontWeight: 800 } }, '\u2197')))
)
)
)
)
);
}