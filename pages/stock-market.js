import React, { useState, useMemo, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';
import ArticleCard from '../components/ui/ArticleCard';

const fetcher = url => fetch(url).then(r => {
  if (!r.ok) throw new Error('Feed request failed');
  return r.json();
});
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w', 'w', 'w', '.'].join('');

const MID_DOT = ' \u00b7 ';
const RUPEE = '\u20b9';
const EN_DASH = '\u2013';
const EXT_ARROW = ' \u2197';
const ICON_CHART = '\ud83d\udcca ';
const ICON_LINK = '\ud83d\udd17 ';

const PRIMARY_BRANCHES = [
  { id: 'ipo',      label: 'IPO',          badge: 'PRIMARY MARKET' },
  { id: 'calls',    label: 'Stock Calls',  badge: 'BROKERAGE & VETERAN' },
  { id: 'dividend', label: 'Dividends',    badge: 'PAYOUTS' },
  { id: 'split',    label: 'Stock Split',  badge: 'SUB-DIVISION' },
  { id: 'bonus',    label: 'Bonus Issue',  badge: 'FREE SHARES' },
];

const IPO_SUB_TABS = [
  { id: 'ALL',       label: 'All' },
  { id: 'mainboard', label: 'Mainboard' },
  { id: 'sme',       label: 'SME' },
  { id: 'gmp',       label: 'GMP' },
];

const CALL_GROUPS = [
  { id: 'ALL',       label: 'All Calls',  keys: [] },
  { id: 'short',     label: 'Short-Term', keys: ['tomorrow', 'monday', 'tuesday', 'wednesday', 'thursday', 'friday', 'next week', 'this week', 'short-term', 'short term', 'stop loss', 'stop-loss', 'breakout'] },
  { id: 'long',      label: 'Long-Term',  keys: ['long-term', 'long term', 'three-year', '5 years', '2027', 'multi-year', 'target price', 'upside'] },
  { id: 'investing', label: 'Investing',  keys: ['investing', 'portfolio', 'fund managers', 'large-cap', 'mid-cap', 'small-cap', 'dividend', 'value', 'wealth', 'vijay kedia', 'rajeev thakkar', 's. naren', 'nilesh shah', 'ridham desai'] },
  { id: 'trading',   label: 'Trading',    keys: ['trading', 'intraday', 'ganesh dongre', 'chandan taparia', 'sumeet bagadia', 'kkunal', 'f&o', 'futures', 'options'] },
];

const LISTED_EXCLUDE_RX = /\blists at\b|\blisted at\b|\bdebuted at\b|\bto debut\b|\blisting gain|\blisting pop\b|\bbumper debut\b|\bmuted debut\b|\bflat debut\b|\bstrong debut\b|\bshares list\b|\bshare price after listing\b/i;
const POLICY_NOISE_RX = /\bsebi\b.*\bexchange\b|\bsebi chief\b|\bpre ipo\b|\bpre-ipo\b|\bcrackdown\b|\bregulat|\bwarning\b|\brisks concentrated\b|\bhow to\b|\bwhy\b|\bwhat is\b/i;

const MARKET_PORTALS = [
  { name: 'NSE Current & Upcoming Issues', href: PROTO + W3 + 'nseindia.com' },
  { name: 'BSE Corporate Actions',         href: PROTO + W3 + '://bseindia.com' },
  { name: 'BSE Public Issues (IPO)',       href: PROTO + W3 + '://bseindia.com' },
  { name: 'SEBI Draft Offer (DRHP)',       href: PROTO + W3 + 'sebi.gov.in/sebiweb/home/HomeAction.do?doListing=yes&sid=3&ssid=15&smid=10' },
  { name: 'KFinTech Allotment Status',     href: PROTO + '://kfintech.com' },
  { name: 'MUFG Intime Allotment Status',  href: PROTO + '://mufg.com' },
  { name: 'Bigshare Allotment Status',     href: PROTO + W3 + '://bigshareonline.com' },
];

function getLastMarketCloseDate() {
  const ist = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const mins = ist.getHours() * 60 + ist.getMinutes();
  if (ist.getDay() === 0) ist.setDate(ist.getDate() - 2);
  else if (ist.getDay() === 6) ist.setDate(ist.getDate() - 1);
  else if (!(mins >= 1110)) ist.setDate(ist.getDate() - (ist.getDay() === 1 ? 3 : 1));
  return ist.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

function classifyIpoArticle(a) {
  const title = String(a.title || '').toLowerCase();
  const full = title + ' ' + String(a.desc || '').toLowerCase();
  if (!POLICY_NOISE_RX.test(title) && (a.sourceId === 'gnews-ipo-gmp' || /\b(gmp|grey market premium|grey market|listing gain estimate|listing premium)\b/i.test(full))) {
    return 'gmp';
  }
  if (a.sourceId === 'gnews-ipo-sme' || /\b(sme ipo|sme|nse emerge|bse sme|sme issue)\b/i.test(full)) {
    return 'sme';
  }
  return 'mainboard';
}

function classifyCorpAction(a) {
  const title = String(a.title || '').toLowerCase();
  const full = title + ' ' + String(a.desc || '').toLowerCase();
  if (!/\b(dividend|stock split|share split|sub-division|subdivision|bonus share|bonus issue|bonus equity|ex-dividend|ex-bonus|ex-split)\b/i.test(full)) {
    return null;
  }
  if (/\b(bonus share|bonus shares|bonus issue|bonus equity|ex-bonus)\b/i.test(title) || /\b(bonus share|bonus shares|bonus issue|ex-bonus)\b/i.test(full)) {
    return 'bonus';
  }
  if (/\b(stock split|share split|sub-division|subdivision|ex-split)\b/i.test(title) || /\b(stock split|share split|sub-division|subdivision|ex-split)\b/i.test(full)) {
    return 'split';
  }
  return 'dividend';
}

function extractStockCalls(articles) {
  const callRx = /stocks to buy|shares to buy|top.stocks|stock list|top picks|target price|stop loss|stop-loss|buy rating|sell rating|upside|downside|brokerage|jpmorgan|goldman sachs|morgan stanley|motilal oswal|jm financial|elara capital|hsbc|jefferies|nomura|clsa|ubs|emkay|icici securities|kotak|axis securities|anand rathi|choice broking|ganesh dongre|chandan taparia|sumeet bagadia|vijay kedia|rajeev thakkar|s\. naren|nilesh shah|ridham desai/i;
  const out = [];
  const seen = new Set();
  for (const a of articles) {
    const full = (a.title || '') + ' ' + (a.desc || '');
    if (!callRx.test(full)) continue;
    const lower = full.toLowerCase();
    const action = /\bsell\b|downside|reduce|underperform|avoid/i.test(full) ? 'SELL' : 'BUY';
    let horizon = 'Investing';
    for (const g of CALL_GROUPS.slice(1)) {
      if (g.keys.some(k => lower.includes(k))) { horizon = g.label; break; }
    }
    const buyMatch = full.match(/(?:buy\s*(?:at|above|around|range)?|entry|cmp|at)\s*(?::|-)?\s*(?:rs\.?|\u20b9)\s*([\d,]+(?:\.\d+)?)/i);
    const anyRsMatch = full.match(/(?:rs\.?|\u20b9)\s*([\d,]+(?:\.\d+)?)/i);
    const buyPrice = buyMatch ? RUPEE + buyMatch.at(1) : (anyRsMatch ? RUPEE + anyRsMatch.at(1) : 'CMP');
    const tgtMatch = full.match(/(?:target(?:\s*price)?|tp)\s*(?:of|at|:)?\s*(?:rs\.?|\u20b9)\s*([\d,]+(?:\.\d+)?)/i);
    const target = tgtMatch ? RUPEE + tgtMatch.at(1) : 'Open';
    const recDate = a.pub ? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short', year: 'numeric' }) : getLastMarketCloseDate();
    const tickers = Array.isArray(a.tickers) && a.tickers.length > 0 ? a.tickers : [];
    if (tickers.length > 0) {
      for (const t of tickers) {
        const key = t + '-' + action;
        if (seen.has(key)) continue;
        seen.add(key);
        out.push({ stock: '$' + t, action, horizon, buyPrice, target, recDate, source: a.source, link: a.link });
      }
    } else {
      const nameMatch = (a.title || '').match(/\b([A-Z][A-Za-z&]+(?:\s+[A-Z][A-Za-z&]+)?)\s+(?:share price|stock|shares|gets buy|gets sell|target)/);
      if (nameMatch) {
        const stockName = nameMatch.at(1).trim();
        if (!/^(Top|Best|Stocks|Shares|Nifty|Sensex|Why|How|Here|Market)$/i.test(stockName)) {
          const key = stockName.toUpperCase() + '-' + action;
          if (!seen.has(key)) {
            seen.add(key);
            out.push({ stock: stockName, action, horizon, buyPrice, target, recDate, source: a.source, link: a.link });
          }
        }
      }
    }
  }
  return out;
}

function extractCompanyIpos(articles) {
  const rows = [];
  const seen = new Set();
const stopWords = /^(Mega|India|Indian|Top|Best|New|Next|This|These|Several|Many|All|Big|Pre|Here|Check|Update|IPO|IPOs|SME|Mainboard|Watch|How|Why|What|Sebi|SEBI|Groww|Anthropic|Among|Risks|Alert|Others|\d+)$/i;
const pushCompany = (rawName, status, issueDate, priceBand, gmpVal, segment, link, pubMs) => {
const clean = String(rawName || '')
.replace(/^(New IPOs Alert:|IPO Alert:|IPO Update:|Upcoming IPO:|SME IPO:|Mainboard IPO:|Watch:|Update:)\s*/i, '')
.replace(/\b\d+\s+others?\b/gi, '')
.trim();
if (!clean || clean.length < 3 || clean.length > 42) return;
if (stopWords.test(clean.split(/\s+/).at(0))) return;
const key = clean.toLowerCase();
if (seen.has(key)) return;
seen.add(key);
rows.push({ id: key, name: clean + ' IPO', segment, status, issueDate, priceBand, gmpVal, link: link || '#', pubMs: pubMs || 0 });
};
for (const a of articles) {
const title = String(a.title || '').trim();
const full = title + ' ' + String(a.desc || '');
const pubMs = a.pub ? new Date(a.pub).getTime() : 0;
if (POLICY_NOISE_RX.test(title)) continue;
const bandExec = /(?:price\sband|priced\sat|at)\s*(?:of|:)?\s*(?:rs.?|\u20b9)\s*([\d,]+(?:\s*(?:-|\u2013|to)\s*(?:rs.?|\u20b9)?\s*[\d,]+)?)/i.exec(full);
const hasSebiNod = /sebi nod|sebi approval|gets sebi|get sebi|receives sebi|drhp/i.test(full);
const priceBand = (bandExec && bandExec.at(1))
? RUPEE + bandExec.at(1).replace(/rs.?|\u20b9/gi, '').replace(/\sto\s/gi, EN_DASH).replace(/\s+/g, '')
: hasSebiNod ? 'SEBI Approved' : 'TBA';
const gmpExec = /(?:gmp|grey market premium)[^0-9\u20b9+-]{0,25}([+-]?\s*(?:rs.?|\u20b9)\s*[\d,]+|[+-]?\s*\d+(?:.\d+)?\s*%)/i.exec(full);
const gmpVal = (gmpExec && gmpExec.at(1)) ? gmpExec.at(1).replace(/rs.?/gi, RUPEE).replace(/\s+/g, '') : null;
const dateExec = /(?:opens?\s*(?:on)?|from|closes?\s*(?:on)?|listing\s*(?:on)?|between)\s*([A-Z][a-z]{2,8}\s+\d{1,2}(?:\s*(?:-|\u2013|to)\s*(?:[A-Z][a-z]{2,8}\s+)?\d{1,2})?|\d{1,2}\s+[A-Z][a-z]{2,8})/i.exec(full);
const pubDate = a.pub ? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'TBA';
const issueDate = (dateExec && dateExec.at(1)) ? dateExec.at(1).trim() : (hasSebiNod ? 'SEBI Nod (' + pubDate + ')' : pubDate);
const segment = /\bsme\b|nse emerge|bse sme/i.test(full) ? 'SME' : 'Mainboard';
const alertListExec = /^(?:New\s+IPOs?\s+Alert|IPO\s+Alert)\s*:\s*([^;]+?)\s+(?:get|gets|receive|receives|file|files)\s+(?:sebi|drhp)/i.exec(title);
if (alertListExec && alertListExec.at(1)) {
const names = alertListExec.at(1).split(/,|\band\b/i).map(s => s.trim()).filter(Boolean);
for (const n of names) pushCompany(n, 'UPCOMING', issueDate, priceBand, gmpVal, segment, a.link, pubMs);
continue;
}
const listNodExec = /^([A-Z][A-Za-z0-9&.'\s,-]+?)\s+among\s+\d*\s*companies\s+to\s+(?:receive|get|file)/i.exec(title);
if (listNodExec && listNodExec.at(1)) {
const names = listNodExec.at(1).split(/,|\band\b/i).map(s => s.trim()).filter(Boolean);
for (const n of names) pushCompany(n, 'UPCOMING', issueDate, priceBand, gmpVal, segment, a.link, pubMs);
continue;
}
if (/ipo update:/i.test(title)) {
const parts = title.replace(/^ipo update:\s*/i, '').split(/[;\u2013-]/);
for (const p of parts) {
const openExec = /([A-Z][A-Za-z0-9&.'\s]+?)\s+(?:issue|ipo)\s+to\s+open/i.exec(p);
if (openExec && openExec.at(1)) pushCompany(openExec.at(1), 'ONGOING', 'Opens ' + pubDate, priceBand, gmpVal, segment, a.link, pubMs);
const debExec = /([A-Z][A-Za-z0-9&.'\s,]+?)\s+to\s+(?:debut|list)/i.exec(p);
if (debExec && debExec.at(1)) {
for (const n of debExec.at(1).split(/,|\band\b/i)) pushCompany(n.trim(), 'LISTED', 'Listing ' + pubDate, 'Listed', null, segment, a.link, pubMs);
}
}
continue;
}
const smePrefixExec = /^(?:SME\s+IPO|NSE\s+Emerge|BSE\s+SME)\s*:\s*([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,3})/i.exec(title);
if (smePrefixExec && smePrefixExec.at(1)) {
const isListed = LISTED_EXCLUDE_RX.test(full);
const isOngoing = !isListed && /\bopens?\b|\bcloses?\b|\bsubscription\b|\bsubscribed\b|\bbidding\b/i.test(full);
pushCompany(smePrefixExec.at(1), isListed ? 'LISTED' : isOngoing ? 'ONGOING' : 'UPCOMING', issueDate, priceBand, gmpVal, 'SME', a.link, pubMs);
continue;
}
const compExec = /\b([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,3})\s+(?:SME\s+)?IPO\b/.exec(title);
if (compExec && compExec.at(1)) {
const isListed = LISTED_EXCLUDE_RX.test(full);
const isOngoing = !isListed && /\bopens today\b|\bcloses today\b|\bopen for subscription\b|\bsubscription status\b|\bsubscribed\b|\bday 1\b|\bday 2\b|\bday 3\b|\bbidding\b/i.test(full);
const status = isListed ? 'LISTED' : isOngoing ? 'ONGOING' : 'UPCOMING';
pushCompany(compExec.at(1), status, issueDate, isListed ? 'Listed' : priceBand, isListed ? null : gmpVal, segment, a.link, pubMs);
}
}
const order = { ONGOING: 1, UPCOMING: 2, LISTED: 3 };
return rows.sort((a, b) => ((order[a.status] || 9) - (order[b.status] || 9)) || (b.pubMs - a.pubMs));
}
function extractCorpActionRows(articles, targetType) {
const rows = [];
const seen = new Set();
const stopWords = /^(Dividend|Stock|Bonus|Shares|Share|Stocks|Multibagger|Top|Best|These|How|Why|What|Watch|Alert|Update|Sensex|Nifty|Sebi|Market|India|Indian|\d+)$/i;
for (const a of articles) {
const title = String(a.title || '').trim();
const full = title + ' ' + String(a.desc || '');
const compExec = /^([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,3})\s+(?:declares|announces|approves|board|to consider|fixes|sets|recommends|turns|trades|shares)\b/.exec(title)
|| /\b([A-Z][A-Za-z0-9&.'-]+(?:\s+[A-Z][A-Za-z0-9&.'-]+){0,2})\s+(?:dividend|stock split|bonus share|bonus issue)\b/i.exec(title);
const rawName = compExec && compExec.at(1) ? compExec.at(1).trim() : '';
if (!rawName || rawName.length < 3 || rawName.length > 38) continue;
if (stopWords.test(rawName.split(/\s+/).at(0))) continue;
const key = rawName.toLowerCase();
if (seen.has(key)) continue;
seen.add(key);
const ratioExec = /\b(\d{1,2}\s*:\s*\d{1,2})\b/.exec(full);
const rupeeExec = /(?:rs.?|\u20b9)\s*(\d+(?:.\d+)?)\s*(?:per share|dividend|interim|final|special)?/i.exec(full);
const pctExec = /\b(\d{2,4})\s*%\s*dividend/i.exec(full);
let terms = 'Board Approved';
if (targetType === 'bonus' || targetType === 'split') {
terms = (ratioExec && ratioExec.at(1)) ? (ratioExec.at(1).replace(/\s+/g, '') + ' Ratio') : 'Ratio Announced';
} else if (rupeeExec && rupeeExec.at(1)) {
terms = RUPEE + rupeeExec.at(1) + ' / share';
} else if (pctExec && pctExec.at(1)) {
terms = pctExec.at(1) + '% Dividend';
}
const recExec = /(?:record date|ex-date|ex-dividend|ex-bonus|ex-split)\s*(?:on|is|:)?\s*([A-Z][a-z]{2,8}\s+\d{1,2}|\d{1,2}\s+[A-Z][a-z]{2,8})/i.exec(full);
const pubDate = a.pub ? new Date(a.pub).toLocaleDateString('en-IN', { day: '2-digit', month: 'short' }) : 'Recent';
const dateLabel = (recExec && recExec.at(1)) ? recExec.at(1).trim() : pubDate;
rows.push({
id: key,
company: rawName,
terms,
dateLabel,
link: a.link || '#',
pubMs: a.pub ? new Date(a.pub).getTime() : 0,
});
}
return rows.sort((a, b) => b.pubMs - a.pubMs).slice(0, 15);
}export default function StockMarketPage() {
const router = useRouter();
const [branch, setBranch] = useState('ipo');
const [ipoTab, setIpoTab] = useState('ALL');
const [ipoStatus, setIpoStatus] = useState('ALL');
const [callHorizon, setCallHorizon] = useState('ALL');
useEffect(() => {
const q = String(router.query?.view || '').toLowerCase();
if (['ipo', 'calls', 'dividend', 'split', 'bonus'].includes(q)) {
setBranch(q);
}
}, [router.query]);
const selectBranch = id => {
setBranch(id);
router.replace({ pathname: router.pathname, query: { view: id } }, undefined, { shallow: true });
};
const { data: ipoData, isLoading: ipoLoading } = useSWR('/api/feed?stream=ipo', fetcher, { revalidateOnFocus: false });
const { data: corpData, isLoading: corpLoading } = useSWR('/api/feed?stream=corpactions', fetcher, { revalidateOnFocus: false });
const { data: callsData, isLoading: callsLoading } = useSWR('/api/feed?stream=research', fetcher, { revalidateOnFocus: false });
const { data: mainData } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const allIpoArticles = useMemo(() => {
const combined = [
...(Array.isArray(ipoData?.articles) ? ipoData.articles : []),
...(Array.isArray(mainData?.articles) ? mainData.articles : []),
].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
const out = [];
const seen = new Set();
for (const a of combined) {
const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
if (!k || seen.has(k)) continue;
const isIpo = ['et-ipo', 'livemint-ipo', 'gnews-ipo', 'gnews-ipo-main', 'gnews-ipo-sme', 'gnews-ipo-gmp'].includes(a.sourceId) ||
/\bipo\b|\bipos\b|\bdrhp\b|\brhp\b|grey market|\bgmp\b|allotment|nse emerge|bse sme|public issue|price band/i.test(((a.title || '') + ' ' + (a.desc || '')).toLowerCase());
if (!isIpo) continue;
seen.add(k);
out.push(a);
}
return out;
}, [ipoData, mainData]);
const allStockCalls = useMemo(() => {
const combined = [
...(Array.isArray(callsData?.articles) ? callsData.articles : []),
...(Array.isArray(mainData?.articles) ? mainData.articles : []),
].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
return extractStockCalls(combined);
}, [callsData, mainData]);
const callCounts = useMemo(() => {
const c = { ALL: allStockCalls.length };
for (const g of CALL_GROUPS.slice(1)) {
c[g.id] = allStockCalls.filter(x => x.horizon === g.label).length;
}
return c;
}, [allStockCalls]);
const visibleCalls = useMemo(() => {
if (callHorizon === 'ALL') return allStockCalls;
const def = CALL_GROUPS.find(g => g.id === callHorizon);
return def ? allStockCalls.filter(x => x.horizon === def.label) : allStockCalls;
}, [allStockCalls, callHorizon]);
const ipoCompanyList = useMemo(() => extractCompanyIpos(allIpoArticles), [allIpoArticles]);
const visibleIpoList = useMemo(() => {
const list = ipoStatus === 'ALL' ? ipoCompanyList : ipoCompanyList.filter(r => r.status === ipoStatus);
return list.slice(0, 15);
}, [ipoCompanyList, ipoStatus]);
const groupedIpoFeed = useMemo(() => {
const buckets = { ALL: [], mainboard: [], sme: [], gmp: [] };
for (const a of allIpoArticles) {
const full = (a.title || '') + ' ' + (a.desc || '');
if (LISTED_EXCLUDE_RX.test(full)) continue;
const b = classifyIpoArticle(a);
buckets[b].push(a);
buckets.ALL.push(a);
}
return buckets;
}, [allIpoArticles]);
const groupedCorp = useMemo(() => {
const combined = [
...(Array.isArray(corpData?.articles) ? corpData.articles : []),
...(Array.isArray(mainData?.articles) ? mainData.articles : []),
].sort((a, b) => new Date(b.pub || 0) - new Date(a.pub || 0));
const buckets = { dividend: [], split: [], bonus: [] };
const seen = new Set();
for (const a of combined) {
const k = (a.title || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 50) || (a.link || '').trim();
if (!k || seen.has(k)) continue;
const type = classifyCorpAction(a);
if (!type) continue;
seen.add(k);
buckets[type].push(a);
}
return buckets;
}, [corpData, mainData]);
const activeCorpArticles = groupedCorp[branch] || [];
const activeCorpRows = useMemo(() => {
if (branch === 'ipo' || branch === 'calls') return [];
return extractCorpActionRows(activeCorpArticles, branch);
}, [activeCorpArticles, branch]);
const badgeCol = st => st === 'ONGOING' ? 'var(--green)' : st === 'UPCOMING' ? 'var(--blue)' : 'var(--muted)';
const branchMeta = PRIMARY_BRANCHES.find(b => b.id === branch) || PRIMARY_BRANCHES.at(0);
const lastCloseDate = getLastMarketCloseDate();
const E = React.createElement;
const getBranchCount = id => {
if (id === 'ipo') return ipoCompanyList.length;
if (id === 'calls') return allStockCalls.length;
return groupedCorp[id]?.length || 0;
};
return E(Layout, { title: 'Stock Market' + MID_DOT + branchMeta.label, desc: 'Indian Stock Market hub for IPOs, Veteran & Brokerage Stock Calls, Dividends, Stock Splits, and Bonus Share announcements' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(145px, 1fr))', gap: 10, marginBottom: 22 } },
PRIMARY_BRANCHES.map(b => {
const active = branch === b.id;
const count = getBranchCount(b.id);
return E('button', {
key: b.id,
onClick: () => selectBranch(b.id),
style: {
textAlign: 'left',
background: active ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (active ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid ' + (active ? 'var(--blue)' : 'var(--border2)'),
borderRadius: 8,
padding: '12px 14px',
transition: 'all 0.15s',
}
},
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, letterSpacing: '0.08em', color: active ? 'var(--blue)' : 'var(--muted)', marginBottom: 4 } }, b.badge),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'baseline' } },
E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)' } }, b.label),
E('span', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: active ? 'var(--blue)' : 'var(--muted)', fontFamily: 'var(--font-mono)' } }, count)
)
);
})
),
branch === 'ipo'
? E(React.Fragment, null,
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }), 'Company IPO Tracker (Ongoing' + MID_DOT + 'Upcoming' + MID_DOT + 'Listed)', E('span', { className: 'slbl-count' }, visibleIpoList.length + ' issues')),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 12 } },
['ALL', 'ONGOING', 'UPCOMING', 'LISTED'].map(st => E('button', { key: st, onClick: () => setIpoStatus(st), className: 'fchip ' + (ipoStatus === st ? 'on' : '') }, st === 'ALL' ? 'All (' + ipoCompanyList.length + ')' : st + ' (' + ipoCompanyList.filter(x => x.status === st).length + ')'))
),
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden', marginBottom: 24 } },
E('div', { style: { display: 'grid', gridTemplateColumns: '2fr 0.75fr 1.1fr 1fr 0.85fr', gap: 8, padding: '9px 14px', borderBottom: '1px solid var(--border2)', fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: 700 } },
E('span', null, 'COMPANY IPO'),
E('span', null, 'SEGMENT'),
E('span', null, 'WINDOW / STAGE'),
E('span', null, 'PRICE BAND'),
E('span', { style: { textAlign: 'right' } }, 'STATUS')
),
ipoLoading
? E('div', { className: 'skel', style: { height: 110 } })
: visibleIpoList.length > 0
? visibleIpoList.map((r, i) => E('a', { key: r.id, href: r.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'grid', gridTemplateColumns: '2fr 0.75fr 1.1fr 1fr 0.85fr', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: !(i >= visibleIpoList.length - 1) ? '1px solid var(--border)' : 'none', fontSize: 'var(--fs-xs)', textDecoration: 'none' } },
E('span', { style: { fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, r.name + (r.gmpVal ? MID_DOT + 'GMP ' + r.gmpVal : '') + EXT_ARROW),
E('span', { style: { fontSize: 'var(--fs-label)', color: r.segment === 'SME' ? 'var(--blue)' : 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: r.segment === 'SME' ? 700 : 400 } }, r.segment),
E('span', { style: { color: 'var(--body)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)' } }, r.issueDate),
E('span', { style: { color: r.priceBand.startsWith(RUPEE) ? 'var(--blue)' : 'var(--muted)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)', fontWeight: 700 } }, r.priceBand),
E('span', { style: { textAlign: 'right' } }, E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: badgeCol(r.status), border: '1px solid ' + badgeCol(r.status), padding: '2px 6px', borderRadius: 4 } }, r.status))
))
: E('div', { style: { padding: 18, color: 'var(--muted)', fontSize: 'var(--fs-xs)' } }, 'No matching IPO issues in this status window.')
),
E('div', { className: 'slbl' }, E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }), 'Primary Market Intelligence (Ongoing & Upcoming)', E('span', { className: 'slbl-count' }, (groupedIpoFeed[ipoTab]?.length || 0) + ' stories')),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 18 } },
IPO_SUB_TABS.map(t => E('button', { key: t.id, onClick: () => setIpoTab(prev => prev === t.id && t.id !== 'ALL' ? 'ALL' : t.id), className: 'fchip ' + (ipoTab === t.id ? 'on' : '') }, t.label + ' (' + (groupedIpoFeed[t.id]?.length || 0) + ')'))
),
(groupedIpoFeed[ipoTab] || []).length > 0
? (groupedIpoFeed[ipoTab] || []).map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 24, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No active IPO stories in this segment.')
)
: branch === 'calls'
? E(React.Fragment, null,
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }),
'Veteran & Brokerage Stock Calls',
E('span', { className: 'slbl-count' }, 'Close: ' + lastCloseDate)
),
E('div', { style: { display: 'flex', flexWrap: 'wrap', gap: 6, marginBottom: 16 } },
CALL_GROUPS.map(g => E('button', {
key: g.id,
onClick: () => setCallHorizon(prev => prev === g.id && g.id !== 'ALL' ? 'ALL' : g.id),
className: 'fchip ' + (callHorizon === g.id ? 'on' : '')
}, g.label + ' (' + (callCounts[g.id] || 0) + ')'))
),
callsLoading
? E('div', { className: 'skel', style: { height: 140 } })
: visibleCalls.length > 0
? E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(265px, 1fr))', gap: 12 } },
visibleCalls.map((c, idx) => {
const isBuy = c.action === 'BUY';
const sigCol = isBuy ? 'var(--green)' : 'var(--red)';
const sigBg = isBuy ? 'rgba(63, 185, 80, 0.12)' : 'rgba(248, 81, 73, 0.12)';
return E('a', {
key: idx,
href: c.link,
target: '_blank',
rel: 'noreferrer noopener',
referrerPolicy: 'no-referrer',
style: {
display: 'flex',
flexDirection: 'column',
justifyContent: 'space-between',
background: 'var(--surface)',
border: '1px solid var(--border)',
borderTop: '3px solid ' + sigCol,
borderRadius: 8,
padding: '14px 16px',
textDecoration: 'none',
transition: 'border-color 0.15s',
}
},
E('div', null,
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 8, marginBottom: 10 } },
E('span', { style: { fontSize: 'var(--fs-md)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-mono)', letterSpacing: '-0.01em' } }, c.stock),
E('div', { style: { display: 'flex', alignItems: 'center', gap: 6 } },
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 600, color: 'var(--muted)', background: 'var(--raised)', padding: '2px 7px', borderRadius: 4, border: '1px solid var(--border)' } }, c.horizon),
E('span', { style: { fontSize: 'var(--fs-label)', fontWeight: 800, color: sigCol, background: sigBg, border: '1px solid ' + sigCol, padding: '2px 8px', borderRadius: 4, letterSpacing: '0.05em' } }, c.action)
)
),
E('div', { style: { display: 'grid', gridTemplateColumns: '1fr 1fr', gap: 8, background: 'var(--raised)', border: '1px solid var(--border)', borderRadius: 6, padding: '8px 10px', marginBottom: 10 } },
E('div', null,
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' } }, 'Entry / CMP'),
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-mono)', marginTop: 2 } }, c.buyPrice)
),
E('div', { style: { borderLeft: '1px solid var(--border)', paddingLeft: 10 } },
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', textTransform: 'uppercase', letterSpacing: '0.06em' } }, 'Target Price'),
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: sigCol, fontFamily: 'var(--font-mono)', marginTop: 2 } }, c.target)
)
)
),
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', fontSize: 'var(--fs-label)', color: 'var(--muted)', paddingTop: 8, borderTop: '1px solid var(--border)' } },
E('span', null, c.recDate),
E('span', { style: { color: 'var(--blue)', fontWeight: 700 } }, c.source + EXT_ARROW)
)
);
})
)
: E('div', { style: { padding: 28, textAlign: 'center', background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No individual stock tickers extracted for this horizon in current close window.')
)
: E(React.Fragment, null,
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
branchMeta.label + ' Announcements',
E('span', { className: 'slbl-count' }, activeCorpArticles.length + ' reports')
),
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, overflow: 'hidden', marginBottom: 22 } },
E('div', { style: { display: 'grid', gridTemplateColumns: '2.2fr 1.2fr 0.9fr', gap: 8, padding: '9px 14px', borderBottom: '1px solid var(--border2)', fontSize: 'var(--fs-label)', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontWeight: 700 } },
E('span', null, 'COMPANY'),
E('span', null, branch === 'dividend' ? 'DIVIDEND PAYOUT' : branch === 'split' ? 'SPLIT RATIO' : 'BONUS RATIO'),
E('span', { style: { textAlign: 'right' } }, 'EX-DATE / RECORD')
),
corpLoading
? E('div', { className: 'skel', style: { height: 100 } })
: activeCorpRows.length > 0
? activeCorpRows.map((r, i) => E('a', { key: r.id, href: r.link, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', style: { display: 'grid', gridTemplateColumns: '2.2fr 1.2fr 0.9fr', alignItems: 'center', gap: 8, padding: '10px 14px', borderBottom: !(i >= activeCorpRows.length - 1) ? '1px solid var(--border)' : 'none', fontSize: 'var(--fs-xs)', textDecoration: 'none' } },
E('span', { style: { fontWeight: 700, color: 'var(--bright)', fontFamily: 'var(--font-sans)' } }, r.company + EXT_ARROW),
E('span', { style: { color: 'var(--blue)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)', fontWeight: 700 } }, r.terms),
E('span', { style: { textAlign: 'right', color: 'var(--muted)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-label)' } }, r.dateLabel)
))
: E('div', { style: { padding: 18, color: 'var(--muted)', fontSize: 'var(--fs-xs)' } }, 'No structured ' + branchMeta.label.toLowerCase() + ' rows parsed yet \u2014 see live announcements below.')
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--green)' } }),
'Live ' + branchMeta.label + ' Feed',
E('span', { className: 'slbl-count' }, activeCorpArticles.length + ' stories')
),
activeCorpArticles.length > 0
? activeCorpArticles.map((a, idx) => E(ArticleCard, { key: a.id || a.link || idx, article: a }))
: E('div', { style: { padding: 24, textAlign: 'center', color: 'var(--muted)', fontSize: 'var(--fs-sm)' } }, 'No ' + branchMeta.label.toLowerCase() + ' announcements in current feed window.')
)
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, ICON_CHART + 'Stock Market Sections'),
E('div', { className: 'w-body', style: { padding: 0 } },
PRIMARY_BRANCHES.map(b => E('div', {
key: b.id,
className: 'aside-row ' + (branch === b.id ? 'active' : ''),
onClick: () => selectBranch(b.id),
style: { padding: '9px 12px', margin: 0, cursor: 'pointer' }
},
E('span', null, b.label),
E('span', null, getBranchCount(b.id))
))
)
),
E('div', { className: 'widget' },
E('div', { className: 'w-head' }, ICON_LINK + 'Exchange & Registrar Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
MARKET_PORTALS.map((p, i) => E('a', { key: i, href: p.href, target: '_blank', rel: 'noreferrer noopener', referrerPolicy: 'no-referrer', className: 'aside-row', style: { padding: '8px 12px', margin: 0, display: 'flex' } }, E('span', null, p.name), E('span', { style: { color: 'var(--blue)' } }, '\u2197')))
)
)
)
)
);
}