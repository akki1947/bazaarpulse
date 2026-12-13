import React, { useState, useMemo } from 'react';
import { useRouter } from 'next/router';
import Layout from '../components/layout/Layout';

const MID_DOT = ' \u00b7 ';
const YELLOW_BTN = {
  background: 'var(--blue)',
  color: 'var(--accent-fg)',
  borderColor: 'var(--blue)',
  fontWeight: 800,
};

const TOPICS = [
  {
    id: 'rbi',
    badge: 'CENTRAL BANKING',
    title: 'RBI & Monetary Policy',
    level: 'Beginner',
    calcLabel: 'Open Bank FD Calculator',
    calcTab: 'fd',
    summary: 'How the Reserve Bank of India controls money supply, repo rates, banking liquidity, and CPI inflation targeting.',
    points: [
      'RBI is India\'s central bank (est. 1935). Core mandates: price stability (4% +/- 2% CPI), growth support, and financial stability.',
      'Monetary Policy Committee (MPC): 6-member body (3 RBI + 3 Govt) meets every 2 months to vote on the benchmark Repo Rate.',
      'Repo Rate is the rate at which commercial banks borrow overnight funds from RBI. Rate cuts lower loan EMIs and boost equity valuations.',
      'CRR (Cash Reserve Ratio) is cash banks park with RBI; SLR (Statutory Liquidity Ratio) is mandatory G-Sec/gold holdings.',
      'For investors: Rate-cut cycles push bond prices up, lower FD rates, and support rate-sensitive sectors (Banks, Auto, Real Estate).',
      'RBI also manages INR volatility via forex reserves and regulates all scheduled banks, NBFCs, and UPI payment networks.',
    ],
    keyRates: [
      { label: 'MPC Meetings/Year', val: '6',         note: 'Bi-monthly schedule' },
      { label: 'CPI Target Band',   val: '4% +/- 2%', note: 'Statutory mandate' },
      { label: 'MPC Composition',   val: '6 Members', note: '3 RBI + 3 Govt' },
      { label: 'RBI Established',   val: '1935',      note: 'RBI Act, 1934' },
    ],
    quiz: {
      q: 'What happens to existing bond prices and bank FD rates when the RBI MPC cuts the Repo Rate?',
      options: ['Bond prices rise and FD rates fall', 'Bond prices fall and FD rates rise', 'Neither changes'],
      answer: 0,
      explain: 'Lower interest rates make existing higher-coupon bonds more valuable (prices rise) while banks reduce new FD deposit rates.',
    },
    tags: ['Macro', 'Banking', 'Rates'],
  },
  {
    id: 'sebi',
    badge: 'MARKET REGULATION',
    title: 'SEBI & Investor Protection',
    level: 'Beginner',
    calcLabel: 'Open Brokerage & P&L',
    calcTab: 'brokerage',
    summary: 'SEBI is the statutory watchdog for Indian capital markets: NSE/BSE exchanges, brokers, mutual funds, and FPIs.',
    points: [
      'SEBI (est. 1992) regulates stock exchanges (NSE/BSE), brokers, depositories (CDSL/NSDL), mutual funds, and AIFs.',
      'Core mandate: Protect retail investors, develop transparent market infrastructure, and regulate intermediaries.',
      'Enforcement powers: Can impose penalties, freeze demat accounts, ban entities, and order disgorgement of unlawful gains.',
      'IPO investor buckets: Retail (< \u20b92L), sNII/HNI (\u20b92L\u2013\u20b910L), bNII (> \u20b910L), and QIB (FPIs, Mutual Funds, Insurers).',
      'Recent reforms: T+1 equity settlement, ASBA UPI block for IPOs, stricter F&O contract sizing, and finfluencer rules.',
      'SCORES 2.0 Portal: Official SEBI grievance redressal system for complaints against brokers, listed companies, or MFs.',
    ],
    keyRates: [
      { label: 'SEBI Statutory',    val: '1992',      note: 'SEBI Act, 1992' },
      { label: 'Settlement Cycle',  val: 'T+1 Day',   note: 'Next working day' },
      { label: 'Retail IPO Cap',    val: '\u20b92 Lakh', note: 'Max retail bid' },
      { label: 'Grievance Portal',  val: 'SCORES',    note: 'Online resolution' },
    ],
    quiz: {
      q: 'What is the maximum application amount for the Retail Individual Investor (RII) category in an Indian IPO?',
      options: ['\u20b91,00,000', '\u20b92,00,000', '\u20b95,00,000'],
      answer: 1,
      explain: 'Applications up to \u20b92,00,000 qualify under the Retail category; bids above \u20b92,00,000 fall under NII / HNI.',
    },
    tags: ['Regulation', 'SEBI', 'Markets'],
  },
  {
    id: 'nifty',
    badge: 'EQUITY INDICES',
    title: 'NIFTY 50, SENSEX & Sectors',
    level: 'Beginner',
    calcLabel: 'Open CAGR Calculator',
    calcTab: 'cagr',
    summary: 'How India\'s benchmark and sectoral indices are constructed, rebalanced, and tracked via low-cost index funds.',
    points: [
      'NIFTY 50 tracks the top 50 large-cap companies on NSE by free-float market capitalization; SENSEX tracks top 30 on BSE.',
      'Free-float weighting counts only publicly tradable shares (excluding locked-in promoter holdings).',
      'Sectoral indices (NIFTY Bank, IT, Auto, Pharma, FMCG, Metal, Energy) measure institutional rotation across industries.',
      'Index Funds & ETFs replicate NIFTY 50 at 0.05%\u20130.20% expense ratio versus 1.0%\u20132.0% for actively managed funds.',
      'Key market drivers: FII/DII net flows, quarterly EPS growth, RBI/US Fed policy, crude oil, and USD/INR.',
      'Market-wide circuit breakers trigger trading halts at 10%, 15%, and 20% index moves to curb extreme panic.',
    ],
    keyRates: [
      { label: 'NIFTY Constituents', val: '50 Stocks', note: 'Free-float weighted' },
      { label: 'SENSEX Constituents',val: '30 Stocks', note: 'BSE benchmark' },
      { label: 'Index Rebalance',    val: 'Semi-Annual',note: 'March & September' },
      { label: 'Circuit Breakers',   val: '10/15/20%', note: 'Index halt levels' },
    ],
    quiz: {
      q: 'How are stock weights determined inside the NIFTY 50 and BSE SENSEX indices?',
      options: ['Equal weight across all stocks', 'Free-float market capitalization', 'Share price alone'],
      answer: 1,
      explain: 'Both NIFTY 50 and SENSEX use free-float market capitalization weighting, excluding locked-in promoter shares.',
    },
    tags: ['Markets', 'Index', 'Investing'],
  },
  {
    id: 'ipo',
    badge: 'PRIMARY MARKET',
    title: 'IPO, DRHP & Allotment',
    level: 'Beginner',
    calcLabel: 'Open Brokerage & P&L',
    calcTab: 'brokerage',
    summary: 'Everything about Mainboard & SME IPOs: reading DRHPs, ASBA mandate, QIB subscription, and registrar allotment.',
    points: [
      'DRHP (Draft Red Herring Prospectus) filed with SEBI details business model, financials, promoter dilution, and risk factors.',
      'Offer for Sale (OFS) goes to existing selling shareholders; Fresh Issue proceeds go directly into the company for growth/debt repayment.',
      'ASBA / UPI Mandate blocks bid money in your bank account until allotment—you continue earning savings interest during bidding.',
      'QIB (Qualified Institutional Buyers) subscription on Day 3 is the strongest signal of institutional demand.',
      'Oversubscribed Retail IPOs use a computerized lottery (1 lot per PAN); applying multiple lots in Retail does not increase odds.',
      'Registrars (KFintech, MUFG Intime, Bigshare) publish official allotment status 1\u20132 business days after issue close.',
    ],
    keyRates: [
      { label: 'Listing Timeline',   val: 'T+3 Days',  note: 'Post issue close' },
      { label: 'Anchor Lock-In',     val: '30 / 90d',  note: '50% at 30d, 50% at 90d' },
      { label: 'Bidding Method',     val: 'ASBA / UPI',note: 'Funds stay in bank' },
      { label: 'SME Min Lot',        val: '>\u20b91 Lakh',note: 'NSE Emerge / BSE SME' },
    ],
    quiz: {
      q: 'In an oversubscribed Mainboard IPO, does bidding for 5 lots in the Retail category increase your allotment chances over 1 lot?',
      options: ['Yes, 5x higher probability', 'No, Retail allotment is a 1-lot lottery per PAN', 'Only if bid at lower price band'],
      answer: 1,
      explain: 'When Retail is oversubscribed, SEBI rules mandate a computerized lottery allocating 1 lot per selected PAN at cut-off price.',
    },
    tags: ['IPO', 'Primary Market', 'Allotment'],
  },
  {
    id: 'fo',
    badge: 'DERIVATIVES',
    title: 'F&O — Futures & Options',
    level: 'Intermediate',
    calcLabel: 'Open Brokerage & P&L',
    calcTab: 'brokerage',
    summary: 'How index & stock derivatives work, option Greeks/time decay, margin rules, and why 93% of retail F&O traders lose.',
    points: [
      'Futures obligate buyer and seller to settle at a fixed price on expiry; Options give the buyer the right (not obligation).',
      'Call Option (CE) profits when underlying rises; Put Option (PE) profits when underlying falls or hedges a stock portfolio.',
      'Option Premium = Intrinsic Value + Time Value (Theta). Time decay erodes OTM option buyers every single day.',
      'SEBI study findings: 93% of individual F&O traders incurred net losses over FY22\u2013FY24, averaging over \u20b91 Lakh per trader.',
      'All NSE F&O contracts are cash-settled for indices and physically settled for individual stocks on expiry.',
      'Risk discipline: Never trade naked short options without defined spreads, strict stop-losses, and position sizing.',
    ],
    keyRates: [
      { label: 'SEBI Retail Study',  val: '93% Loss',  note: 'Individual F&O traders' },
      { label: 'Stock F&O Settle',   val: 'Physical',  note: 'Delivery on expiry' },
      { label: 'Index F&O Settle',   val: 'Cash',      note: 'T+1 cash settlement' },
      { label: 'Time Decay',         val: 'Theta',     note: 'Erodes option buyers' },
    ],
    quiz: {
      q: 'Which option Greek measures the daily loss in an option\'s value purely due to the passage of time?',
      options: ['Delta', 'Theta', 'Vega'],
      answer: 1,
      explain: 'Theta measures time decay—the rate at which an option loses extrinsic value as expiry approaches.',
    },
    tags: ['Derivatives', 'Risk', 'Options'],
  },
  {
    id: 'mf',
    badge: 'MUTUAL FUNDS',
    title: 'Mutual Funds & Step-Up SIP',
    level: 'Beginner',
    calcLabel: 'Open Step-Up SIP Calc',
    calcTab: 'stepup',
summary: 'Direct vs Regular plans, expense ratios, rupee-cost averaging, and how annual SIP step-ups accelerate wealth.',
points: [
'Direct Plans have zero distributor commission, saving 0.5%\u20131.2% every year in expense ratio versus Regular Plans.',
'Equity categories: Large Cap (top 100), Mid Cap (101\u2013250), Small Cap (251+), Flexi Cap, and ELSS (3-year tax lock-in).',
'Rupee-Cost Averaging: Monthly SIP buys more units when NAV dips and fewer units when markets peak.',
'Step-Up SIP: Increasing your SIP by 10% each year as income grows can nearly double your 15-year maturity corpus.',
'XIRR (Extended Internal Rate of Return) is the true annualized return metric for multiple SIP cash flows.',
'Verify AMC and distributor credentials on AMFI (amfiindia.com) and check rolling 3Y/5Y returns rather than 1Y highs.',
],
keyRates: [
{ label: 'Direct vs Regular',  val: '0.5\u20131.2%', note: 'Annual TER savings' },
{ label: 'ELSS Lock-In',       val: '3 Years',   note: 'Sec 80C tax benefit' },
{ label: 'Return Metric',      val: 'XIRR',      note: 'True SIP annualized %' },
{ label: 'Min SIP Start',      val: '\u20b9100\u2013\u20b9500', note: 'Most Indian AMCs' },
],
quiz: {
q: 'Why do Direct Plans of the exact same mutual fund consistently outperform Regular Plans over time?',
options: ['Different stock portfolio', 'Lower annual expense ratio (no distributor trail fee)', 'Guaranteed higher NAV'],
answer: 1,
explain: 'Direct and Regular plans share the exact same portfolio, but Direct plans charge no distributor commission.',
},
tags: ['Investing', 'SIP', 'Mutual Funds'],
},
{
id: 'tax',
badge: 'DIRECT TAXATION',
title: 'Capital Gains & Tax Harvesting',
level: 'Intermediate',
calcLabel: 'Open Capital Gains Tax',
calcTab: 'tax',
summary: 'FY 2026-27 Indian capital gains tax slabs for listed equities, equity MFs, debt funds, FDs, gold, and tax harvesting.',
points: [
'Equity STCG (u/s 111A): Listed shares & equity MFs sold within 12 months are taxed at 20% flat (+ 4% cess).',
'Equity LTCG (u/s 112A): Held > 12 months are taxed at 12.5% on gains exceeding the \u20b91.25 Lakh annual exemption.',
'LTCG Tax Harvesting: Booking up to \u20b91.25 Lakh of long-term equity gains each financial year resets your buy price tax-free.',
'Debt Mutual Funds: Gains are taxed at your applicable income tax slab rate regardless of holding period.',
'Bank FD Interest: Fully taxable at slab rate; banks deduct 10% TDS if annual interest exceeds \u20b940,000 (\u20b950,000 for seniors).',
'Dividends: Taxed at your slab rate; 10% TDS applies if annual dividend from a company/AMC exceeds \u20b95,000.',
],
keyRates: [
{ label: 'Equity STCG Rate',   val: '20%',       note: 'Holding <= 12 months' },
{ label: 'Equity LTCG Rate',   val: '12.5%',     note: 'Above \u20b91.25L/yr' },
{ label: 'Annual LTCG Exempt', val: '\u20b91.25L',  note: 'Sec 112A threshold' },
{ label: 'FD TDS Threshold',   val: '\u20b940,000', note: '\u20b950,000 for seniors' },
],
quiz: {
q: 'Under Section 112A, how much Long-Term Capital Gain (LTCG) on listed Indian equities is exempt from tax each financial year?',
options: ['\u20b950,000', '\u20b91,00,000', '\u20b91,25,000'],
answer: 2,
explain: 'Long-term capital gains up to \u20b91.25 Lakh per financial year on STT-paid listed shares/equity MFs are exempt.',
},
tags: ['Tax', 'LTCG', 'STCG'],
},
{
id: 'forex',
badge: 'CURRENCY & GLOBAL',
title: 'USD/INR, Forex Reserves & LRS',
level: 'Intermediate',
calcLabel: 'Open Goal Planner',
calcTab: 'goal',
summary: 'What drives the Indian Rupee against the US Dollar, RBI forex intervention, sector impact, and LRS remittance rules.',
points: [
'USD/INR is a managed-float exchange rate: RBI buys/sells USD via spot and NDF markets to prevent disorderly volatility.',
'Rupee headwinds: Surging Brent crude oil (India imports >85% of oil), FII equity outflows, and a stronger US Dollar Index (DXY).',
'Rupee tailwinds: Robust FPI/FDI inflows, strong IT & services exports, remittances, and lower crude prices.',
'Sector winners from weaker INR: IT Services (TCS, Infosys) & Pharma exporters earn USD revenues; oil/chemical importers face margin pressure.',
'RBI Forex Reserves act as India\'s external shock absorber, covering ~10\u201311 months of merchandise imports.',
'LRS (Liberalised Remittance Scheme): Resident individuals can remit up to $250,000 per FY for global investing, travel, or education.',
],
keyRates: [
{ label: 'LRS Annual Quota',   val: '$250,000',  note: 'Per resident per FY' },
{ label: 'Crude Import Share', val: '>85%',      note: 'Key CAD sensitivity' },
{ label: 'Export Beneficiaries',val: 'IT & Pharma',note: 'USD revenue earners' },
{ label: 'FX Intervention',    val: 'RBI Spot/NDF',note: 'Volatility smoothing' },
],
quiz: {
q: 'Which Indian stock market sectors typically benefit when the Indian Rupee depreciates against the US Dollar?',
options: ['Oil Marketing & Aviation', 'IT Services & Pharma Exporters', 'Domestic Cement & Telecom'],
answer: 1,
explain: 'IT and Pharma exporters bill a large share of revenue in USD, boosting their INR realizations when USD/INR rises.',
},
tags: ['Forex', 'Currency', 'RBI'],
},
{
id: 'glossary',
badge: 'TERMINOLOGY',
title: 'Investor Glossary (35+ Terms)',
level: 'Beginner',
calcLabel: 'Open Utilities Suite',
calcTab: 'brokerage',
summary: 'Searchable A\u2013Z reference dictionary of 35+ essential Indian stock market, banking, and macro terms.',
points: [],
glossary: [
{ term: 'ASBA',       def: 'Application Supported by Blocked Amount — IPO funds remain blocked in your bank account until allotment.' },
{ term: 'AUM',        def: 'Assets Under Management — total market value of assets managed by a mutual fund or AMC.' },
{ term: 'Book Value', def: 'Net asset value of a company (Total Assets minus Total Liabilities) per equity share.' },
{ term: 'CAGR',       def: 'Compound Annual Growth Rate — smoothed annualized return over multiple years.' },
{ term: 'CASA Ratio', def: 'Current Account Savings Account ratio — higher CASA means lower deposit cost for banks.' },
{ term: 'Circuit',    def: 'Daily price band (2%, 5%, 10%, 20%) restricting maximum single-day stock movement.' },
{ term: 'CRISIL',     def: 'Leading Indian credit rating agency; AAA denotes highest credit safety.' },
{ term: 'DII',        def: 'Domestic Institutional Investors — Indian mutual funds, insurance firms, and pension funds.' },
{ term: 'DRHP',       def: 'Draft Red Herring Prospectus — preliminary IPO filing submitted to SEBI.' },
{ term: 'EBITDA',     def: 'Earnings Before Interest, Taxes, Depreciation, and Amortization — core operating profit.' },
{ term: 'EPS',        def: 'Earnings Per Share — net profit attributable to equity shareholders divided by total shares.' },
{ term: 'Ex-Date',    def: 'Date on or after which a stock trades without the upcoming dividend, bonus, or split entitlement.' },
{ term: 'FII / FPI',  def: 'Foreign Institutional / Portfolio Investors — overseas funds investing in Indian equities and debt.' },
{ term: 'Free Float', def: 'Shares readily available for public trading on exchanges, excluding locked-in promoter shares.' },
{ term: 'GMP',        def: 'Grey Market Premium — unofficial, unregulated OTC premium quoted prior to IPO listing.' },
{ term: 'GNPA / NNPA',def: 'Gross & Net Non-Performing Assets — loans overdue by >90 days on a bank\'s balance sheet.' },
{ term: 'IEPF',       def: 'Investor Education and Protection Fund — holds dividends/shares unclaimed for 7 consecutive years.' },
{ term: 'LRS',        def: 'Liberalised Remittance Scheme — RBI window allowing up to $250,000/yr overseas remittance.' },
{ term: 'MCX',        def: 'Multi Commodity Exchange — India\'s largest commodity derivatives exchange (Gold, Silver, Crude).' },
{ term: 'NAV',        def: 'Net Asset Value — per-unit market price of a mutual fund scheme calculated at day-end.' },
{ term: 'NIM',        def: 'Net Interest Margin — spread between interest earned on loans and interest paid on deposits.' },
{ term: 'OFS',        def: 'Offer For Sale — mechanism where promoters/existing shareholders sell stake to the public.' },
{ term: 'P/B Ratio',  def: 'Price-to-Book ratio — market price divided by book value per share; key for banks/NBFCs.' },
{ term: 'P/E Ratio',  def: 'Price-to-Earnings ratio — valuation multiple comparing share price to annual EPS.' },
{ term: 'PLI Scheme', def: 'Production Linked Incentive — government incentive boosting domestic manufacturing output.' },
{ term: 'QIP',        def: 'Qualified Institutional Placement — fast-track capital raise from institutional buyers by listed firms.' },
{ term: 'Record Date',def: 'Cut-off date on which shareholders in depository records qualify for dividends/splits/bonus.' },
{ term: 'Repo Rate',  def: 'Benchmark policy interest rate at which RBI lends overnight funds to commercial banks.' },
{ term: 'ROCE',       def: 'Return on Capital Employed — EBIT divided by total capital employed (equity + debt).' },
{ term: 'ROE',        def: 'Return on Equity — net profit divided by shareholders\' equity.' },
{ term: 'SEBI',       def: 'Securities and Exchange Board of India — statutory regulator of Indian securities markets.' },
{ term: 'SIP',        def: 'Systematic Investment Plan — disciplined periodic investment into a mutual fund.' },
{ term: 'STT',        def: 'Securities Transaction Tax — direct tax levied on exchange-traded equity and F&O transactions.' },
{ term: 'T+1',        def: 'Trade plus 1 business day — Indian equity settlement cycle for shares and funds.' },
{ term: 'XIRR',       def: 'Extended Internal Rate of Return — annualized return calculation for irregular cash flows/SIPs.' },
{ term: 'YTM',        def: 'Yield to Maturity — total annualized return expected if a bond is held until maturity.' },
],
tags: ['Reference', 'Glossary', 'Terminology'],
},
];
const LEVEL_COL = { Beginner: 'var(--green)', Intermediate: 'var(--blue)', Advanced: 'var(--red)' };export default function KnowledgePage() {
const router = useRouter();
const [active, setActive] = useState('rbi');
const [search, setSearch] = useState('');
const [quizChoice, setQuizChoice] = useState({});
const topic = TOPICS.find(t => t.id === active) || TOPICS.at(0);
const E = React.createElement;
const filteredGlossary = useMemo(() => {
const list = topic.glossary || [];
if (!search.trim()) return list;
const q = search.toLowerCase();
return list.filter(g => g.term.toLowerCase().includes(q) || g.def.toLowerCase().includes(q));
}, [topic, search]);
const pickedIdx = quizChoice[topic.id];
const hasAnswered = typeof pickedIdx === 'number';
return E(Layout, { title: 'Knowledge Base' + MID_DOT + topic.title, desc: 'Interactive Indian Investor Academy: RBI Policy, SEBI, NIFTY/SENSEX, IPOs, F&O, Mutual Funds, Capital Gains Tax, Forex & 35+ Term Glossary' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 22 } },
TOPICS.map(t => {
const isAct = active === t.id;
const lvlCol = LEVEL_COL[t.level] || 'var(--blue)';
return E('button', {
key: t.id,
type: 'button',
onClick: () => { setActive(t.id); setSearch(''); },
style: {
textAlign: 'left',
background: isAct ? 'var(--raised)' : 'var(--surface)',
border: '1px solid ' + (isAct ? 'var(--blue)' : 'var(--border)'),
borderTop: '3px solid ' + (isAct ? 'var(--blue)' : 'var(--border2)'),
borderRadius: 8,
padding: '11px 13px',
transition: 'all 0.15s',
}
},
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6, marginBottom: 4 } },
E('span', { style: { fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.06em', color: isAct ? 'var(--blue)' : 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, t.badge),
E('span', { style: { fontSize: '0.60rem', fontWeight: 800, color: lvlCol, textTransform: 'uppercase', flexShrink: 0 } }, t.level)
),
E('div', { style: { fontSize: '0.90rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, t.title)
);
})
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
topic.badge + ' MODULE',
E('span', { className: 'slbl-count' }, topic.level)
),
E('div', { key: active, className: 'animate-fade-up' },
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderTop: '3px solid var(--blue)', borderRadius: 8, padding: '18px 20px', marginBottom: 16 } },
E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'flex-start', gap: 12, flexWrap: 'wrap', marginBottom: 8 } },
E('h2', { style: { fontSize: 'var(--fs-xl)', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', letterSpacing: '-0.01em' } }, topic.title),
E('button', {
type: 'button',
onClick: () => router.push('/utilities?tool=' + encodeURIComponent(topic.calcTab || 'brokerage')),
className: 'tb-btn',
style: YELLOW_BTN,
}, topic.calcLabel + ' \u2192')
),
E('p', { style: { fontSize: 'var(--fs-base)', color: 'var(--body)', lineHeight: 1.65, marginBottom: 10 } }, topic.summary),
E('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap' } },
topic.tags.map(tag =>
E('span', { key: tag, style: { fontSize: 'var(--fs-label)', background: 'var(--raised)', color: 'var(--muted)', padding: '2px 8px', borderRadius: 4, border: '1px solid var(--border2)' } }, '#' + tag)
)
)
),
topic.keyRates
? E(React.Fragment, null,
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 800, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 8 } }, 'Key Benchmarks & Rules'),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(150px, 1fr))', gap: 10, marginBottom: 18 } },
topic.keyRates.map((r, i) =>
E('div', { key: i, style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderRadius: 8, padding: '11px 13px' } },
E('div', { style: { fontSize: '0.66rem', fontWeight: 700, color: 'var(--muted)', letterSpacing: '0.08em', textTransform: 'uppercase', marginBottom: 4 } }, r.label),
E('div', { style: { fontSize: 'var(--fs-lg)', fontWeight: 800, color: 'var(--blue)', fontFamily: 'var(--font-mono)', marginBottom: 2 } }, r.val),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, r.note)
)
)
)
)
: null,
topic.id === 'glossary'
? E('div', null,
E('input', {
type: 'text',
placeholder: 'Search 35+ market, tax, banking & IPO terms (e.g. ASBA, XIRR, CASA, GMP)...',
value: search,
onChange: e => setSearch(e.target.value),
style: {
width: '100%',
background: 'var(--surface)',
border: '1px solid var(--border2)',
color: 'var(--bright)',
fontFamily: 'var(--font-sans)',
fontSize: 'var(--fs-sm)',
padding: '10px 14px',
outline: 'none',
marginBottom: 14,
borderRadius: 8,
}
}),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: 10 } },
filteredGlossary.map((g, i) =>
E('div', { key: i, style: { background: 'var(--surface)', border: '1px solid var(--border)', borderLeft: '3px solid var(--blue)', borderRadius: 8, padding: '11px 14px' } },
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 800, color: 'var(--blue)', fontFamily: 'var(--font-mono)', marginBottom: 4 } }, g.term),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--body)', lineHeight: 1.6 } }, g.def)
)
)
)
)
: E(React.Fragment, null,
E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border)', borderRadius: 8, padding: '6px 16px', marginBottom: 18 } },
topic.points.map((point, i) =>
E('div', { key: i, style: { display: 'flex', gap: 12, padding: '11px 0', borderBottom: i < topic.points.length - 1 ? '1px solid var(--border)' : 'none' } },
E('div', { style: { flexShrink: 0, width: 22, height: 22, borderRadius: '50%', background: 'var(--raised)', border: '1px solid var(--blue)', display: 'flex', alignItems: 'center', justifyContent: 'center', marginTop: 1 } },
E('span', { style: { fontSize: '0.70rem', color: 'var(--blue)', fontWeight: 800, fontFamily: 'var(--font-mono)' } }, i + 1)
),
E('p', { style: { fontSize: 'var(--fs-sm)', color: 'var(--body)', lineHeight: 1.7, margin: 0 } }, point)
)
)
),
topic.quiz
? E('div', { style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderLeft: '4px solid var(--blue)', borderRadius: 8, padding: '16px 18px' } },
E('div', { style: { fontSize: '0.68rem', fontWeight: 800, letterSpacing: '0.08em', textTransform: 'uppercase', color: 'var(--blue)', marginBottom: 6 } }, '\u2705 Quick Knowledge Check'),
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--bright)', marginBottom: 12 } }, topic.quiz.q),
E('div', { style: { display: 'flex', flexDirection: 'column', gap: 8 } },
topic.quiz.options.map((opt, idx) => {
const isSelected = pickedIdx === idx;
const isCorrect = idx === topic.quiz.answer;
let bg = 'var(--raised)';
let bd = 'var(--border2)';
let col = 'var(--body)';
if (hasAnswered) {
if (isCorrect) {
bg = 'rgba(34,197,94,0.16)';
bd = 'var(--green)';
col = 'var(--bright)';
} else if (isSelected) {
bg = 'rgba(239,68,68,0.16)';
bd = 'var(--red)';
col = 'var(--bright)';
}
}
return E('button', {
key: idx,
type: 'button',
onClick: () => setQuizChoice(prev => ({ ...prev, [topic.id]: idx })),
style: {
textAlign: 'left',
padding: '9px 12px',
borderRadius: 6,
background: bg,
border: '1px solid ' + bd,
color: col,
fontSize: 'var(--fs-xs)',
fontWeight: isSelected || (hasAnswered && isCorrect) ? 700 : 500,
}
}, String.fromCharCode(65 + idx) + '. ' + opt);
})
),
hasAnswered
? E('div', { style: { marginTop: 10, padding: '9px 12px', borderRadius: 6, background: 'var(--bg)', fontSize: 'var(--fs-xs)', color: pickedIdx === topic.quiz.answer ? 'var(--green)' : 'var(--blue)', fontWeight: 600 } },
(pickedIdx === topic.quiz.answer ? 'Correct! ' : 'Takeaway: ') + topic.quiz.explain
)
: null
)
: null
)
)
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head' }, '\ud83d\udcda Official Investor & Regulatory Portals'),
E('div', { className: 'w-body', style: { padding: 0 } },
[
{ name: 'SEBI Investor Portal',      desc: 'Investor Charter & Education', href: 'https://sebi.gov.in' },
{ name: 'SEBI SCORES 2.0',           desc: 'Market Grievance Redressal',   href: 'https://sebi.gov.in' },
{ name: 'RBI Kehta Hai',             desc: 'Banking & Fraud Awareness',    href: 'https://rbi.org.in' },
{ name: 'AMFI Mutual Funds Sahi Hai',desc: 'MF Education & KYC Check',     href: 'https://mutualfundssahihai.com' },
{ name: 'NSE Investor Education',    desc: 'Market Basics & Glossary',     href: 'https://nseindia.com' },
{ name: 'Income Tax India Portal',   desc: 'Capital Gains & ITR Rules',    href: 'https://incometax.gov.in' },
].map((p, i) => E('a', {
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
))
)
),
E('div', { style: { marginTop: 12, padding: 12, background: 'var(--raised)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.8 } },
E('div', { style: { color: 'var(--bright)', fontWeight: 700, marginBottom: 4, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 'var(--fs-label)' } }, 'Disclaimer'),
'Educational content for Indian investors & traders. Not SEBI-registered investment advice.'
)
)
)
);
}