import React, { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import useSWR from 'swr';
import Layout from '../components/layout/Layout';

const fmt  = n => '\u20b9' + Math.round(n).toLocaleString('en-IN');
const fmtD = n => '\u20b9' + n.toFixed(2);
const MID_DOT = ' \u00b7 ';

const YELLOW_BTN = {
  background: 'var(--blue)',
  color: 'var(--accent-fg)',
  borderColor: 'var(--blue)',
  fontWeight: 800,
};

const E = React.createElement;

function Slider({ label, val, setter, min, max, step, prefix = '', suffix = '' }) {
  return E('div', { style: { marginBottom: 16 } },
    E('div', { style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: 6 } },
      E('span', { style: { fontSize: 'var(--fs-xs)', color: 'var(--muted)' } }, label),
      E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--bright)', fontSize: 'var(--fs-base)' } },
        prefix + (typeof val === 'number' ? val.toLocaleString('en-IN') : val) + suffix
      )
    ),
    E('input', {
      type: 'range',
      min,
      max,
      step,
      value: val,
      onChange: e => setter(Number(e.target.value)),
      style: { width: '100%', accentColor: 'var(--blue)', height: 4 },
    }),
    E('div', { style: { display: 'flex', justifyContent: 'space-between', marginTop: 3 } },
      E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--dim)' } }, prefix + min.toLocaleString('en-IN') + suffix),
      E('span', { style: { fontSize: 'var(--fs-label)', color: 'var(--dim)' } }, prefix + max.toLocaleString('en-IN') + suffix)
    )
  );
}

function ResultRow({ label, val, col = 'var(--body)', bold = false, large = false }) {
  return E('div', {
    style: {
      display: 'flex',
      justifyContent: 'space-between',
      alignItems: 'center',
      padding: '7px 0',
      borderBottom: '1px solid var(--border)',
    }
  },
    E('span', { style: { fontSize: 'var(--fs-xs)', color: bold ? 'var(--bright)' : 'var(--muted)', fontWeight: bold ? 700 : 500 } }, label),
    E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: bold ? 800 : 600, color: col, fontSize: large ? 'var(--fs-lg)' : 'var(--fs-sm)' } }, val)
  );
}

function SIPCalc() {
  const [monthly, setMonthly] = useState(5000);
  const [rate,    setRate]    = useState(12);
  const [years,   setYears]   = useState(10);
  const months   = years * 12;
  const r        = rate / 100 / 12;
  const fv       = monthly * ((Math.pow(1 + r, months) - 1) / r) * (1 + r);
  const invested = monthly * months;
  const gains    = fv - invested;

  return E('div', null,
    E(Slider, { label: 'Monthly SIP Amount',    val: monthly, setter: setMonthly, min: 500, max: 100000, step: 500, prefix: '\u20b9' }),
    E(Slider, { label: 'Expected Return (p.a)', val: rate,    setter: setRate,    min: 1,   max: 30,     step: 0.5, suffix: '%' }),
    E(Slider, { label: 'Investment Duration',   val: years,   setter: setYears,   min: 1,   max: 40,     step: 1,   suffix: ' yrs' }),
    E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6, marginTop: 4 } },
      E(ResultRow, { label: 'Total Invested',    val: fmt(invested), col: 'var(--muted)' }),
      E(ResultRow, { label: 'Estimated Gains',   val: fmt(gains),    col: 'var(--green)' }),
      E(ResultRow, { label: 'Maturity Value',    val: fmt(fv),       col: 'var(--blue)', bold: true, large: true }),
      E(ResultRow, { label: 'Wealth Multiplier', val: (fv / invested).toFixed(2) + 'x', col: 'var(--bright)' })
    )
  );
}

function StepUpSIPCalc() {
  const [monthly, setMonthly] = useState(10000);
  const [stepPct, setStepPct] = useState(10);
  const [rate,    setRate]    = useState(12);
  const [years,   setYears]   = useState(15);

  const r = rate / 100 / 12;
  let fvStep = 0;
  let invStep = 0;
  let curSip = monthly;
  for (let y = 0; y < years; y++) {
    for (let m = 0; m < 12; m++) {
      invStep += curSip;
      fvStep = (fvStep + curSip) * (1 + r);
    }
    curSip = curSip * (1 + stepPct / 100);
  }
  const flatFv = monthly * ((Math.pow(1 + r, years * 12) - 1) / r) * (1 + r);
  const extraWealth = fvStep - flatFv;

  return E('div', null,
    E(Slider, { label: 'Starting Monthly SIP',     val: monthly, setter: setMonthly, min: 1000, max: 100000, step: 1000, prefix: '\u20b9' }),
    E(Slider, { label: 'Annual SIP Step-Up %',     val: stepPct, setter: setStepPct, min: 5,    max: 30,     step: 1,    suffix: '%' }),
    E(Slider, { label: 'Expected Return (p.a)',    val: rate,    setter: setRate,    min: 6,    max: 24,     step: 0.5,  suffix: '%' }),
    E(Slider, { label: 'Investment Duration',      val: years,   setter: setYears,   min: 3,    max: 35,     step: 1,    suffix: ' yrs' }),
    E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6, marginTop: 4 } },
      E(ResultRow, { label: 'Total Invested (Step-Up)', val: fmt(invStep),     col: 'var(--muted)' }),
      E(ResultRow, { label: 'Flat SIP Corpus (0% Step)',val: fmt(flatFv),      col: 'var(--body)' }),
      E(ResultRow, { label: 'Extra Wealth from Step-Up',val: '+' + fmt(extraWealth), col: 'var(--green)', bold: true }),
      E(ResultRow, { label: 'Step-Up Maturity Value',   val: fmt(fvStep),      col: 'var(--blue)', bold: true, large: true })
    )
  );
}

function LumpsumCalc() {
  const [amount, setAmount] = useState(100000);
  const [rate,   setRate]   = useState(12);
  const [years,  setYears]  = useState(10);
  const fv    = amount * Math.pow(1 + rate / 100, years);
  const gains = fv - amount;

  return E('div', null,
    E(Slider, { label: 'Investment Amount',   val: amount, setter: setAmount, min: 10000, max: 10000000, step: 10000, prefix: '\u20b9' }),
    E(Slider, { label: 'Expected Return p.a', val: rate,   setter: setRate,   min: 1,     max: 30,       step: 0.5,   suffix: '%' }),
    E(Slider, { label: 'Duration',            val: years,  setter: setYears,  min: 1,     max: 40,       step: 1,     suffix: ' yrs' }),
    E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6, marginTop: 4 } },
      E(ResultRow, { label: 'Principal',       val: fmt(amount), col: 'var(--muted)' }),
      E(ResultRow, { label: 'Estimated Gains', val: fmt(gains),  col: 'var(--green)' }),
      E(ResultRow, { label: 'Final Value',     val: fmt(fv),     col: 'var(--blue)', bold: true, large: true }),
      E(ResultRow, { label: 'CAGR',            val: rate + '%',  col: 'var(--bright)' })
    )
  );
}

const FD_RATES = [
  ['SBI', '7.10%', '<\u20b93Cr, 1-3yr'],
  ['HDFC Bank', '7.40%', '2yr-3yr'],
  ['ICICI Bank', '7.25%', '15-18mo'],
  ['Kotak', '7.40%', '390 days'],
  ['Post Office', '7.50%', '5-yr'],
  ['Senior +50bps', '0.50%', 'Extra on all'],
];

function FDCalc() {
  const [principal, setPrincipal] = useState(100000);
  const [rate,      setRate]      = useState(7.5);
  const [years,     setYears]     = useState(3);
  const fv       = principal * Math.pow(1 + rate / 100 / 4, 4 * years);
  const interest = fv - principal;

  return E('div', null,
    E(Slider, { label: 'Principal Amount',  val: principal, setter: setPrincipal, min: 10000, max: 5000000, step: 10000, prefix: '\u20b9' }),
    E(Slider, { label: 'Interest Rate p.a', val: rate,      setter: setRate,      min: 4,     max: 9.5,     step: 0.1,   suffix: '%' }),
    E(Slider, { label: 'Duration',          val: years,     setter: setYears,     min: 0.25,  max: 10,      step: 0.25,  suffix: ' yrs' }),
    E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6, marginTop: 4, marginBottom: 16 } },
      E(ResultRow, { label: 'Principal',       val: fmt(principal), col: 'var(--muted)' }),
      E(ResultRow, { label: 'Total Interest',  val: fmt(interest),  col: 'var(--green)' }),
      E(ResultRow, { label: 'Maturity Amount', val: fmt(fv),        col: 'var(--blue)', bold: true, large: true })
    ),
    E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase', color: 'var(--muted)', marginBottom: 8 } }, 'Reference Bank FD Rates'),
    FD_RATES.map(([bank, r, note]) =>
      E('div', { key: bank, style: { display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '7px 0', borderBottom: '1px solid var(--border)' } },
        E('div', null,
          E('div', { style: { fontSize: 'var(--fs-sm)', color: 'var(--body)', fontWeight: 600 } }, bank),
          E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, note)
        ),
        E('span', { style: { fontFamily: 'var(--font-mono)', fontWeight: 700, color: 'var(--green)', fontSize: 'var(--fs-sm)' } }, r)
      )
    )
  );
}
function EMICalc() {
  const [loan,  setLoan]  = useState(3000000);
  const [rate,  setRate]  = useState(8.5);
  const [years, setYears] = useState(20);
  const months   = years * 12;
  const r        = rate / 100 / 12;
  const emi      = loan * r * Math.pow(1 + r, months) / (Math.pow(1 + r, months) - 1);
  const total    = emi * months;
  const interest = total - loan;

  return E('div', null,
    E(Slider, { label: 'Loan Amount',       val: loan,  setter: setLoan,  min: 100000, max: 10000000, step: 100000, prefix: '\u20b9' }),
    E(Slider, { label: 'Interest Rate p.a', val: rate,  setter: setRate,  min: 5,      max: 20,       step: 0.1,    suffix: '%' }),
    E(Slider, { label: 'Loan Tenure',       val: years, setter: setYears, min: 1,      max: 30,       step: 1,      suffix: ' yrs' }),
    E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6, marginTop: 4 } },
      E(ResultRow, { label: 'Monthly EMI',    val: fmt(emi),      col: 'var(--blue)', bold: true, large: true }),
      E(ResultRow, { label: 'Total Interest', val: fmt(interest), col: 'var(--red)' }),
      E(ResultRow, { label: 'Total Payment',  val: fmt(total),    col: 'var(--body)' }),
E(ResultRow, { label: 'Interest %',     val: ((interest / loan) * 100).toFixed(1) + '%', col: 'var(--bright)' })
)
);
}
const fetcher = url => fetch(url).then(r => r.json());
function BrokerageCalc() {
const [segment,   setSegment]   = useState('delivery');
const [qty,       setQty]       = useState(100);
const [buyPrice,  setBuyPrice]  = useState(500);
const [sellPrice, setSellPrice] = useState(520);
const [broker,    setBroker]    = useState('zerodha');
const [customPct, setCustomPct] = useState(0);
const [capFee,    setCapFee]    = useState(0);
const { data: feedData } = useSWR('/api/feed', fetcher, { revalidateOnFocus: false });
const BROKERS = {
zerodha: { label: 'Zerodha',      pct: 0,    cap: 0,  slab: '\u20b90 Equity Delivery (\u20b920/order Intraday/F&O)', url: 'https://' + ['zerodha', 'com'].join('.') + '/charges' },
groww:   { label: 'Groww',        pct: 0.10, cap: 20, slab: '0.10% or \u20b920/order (min \u20b95) on Equity Delivery', url: 'https://' + ['groww', 'in'].join('.') + '/pricing' },
angel:   { label: 'Angel One',    pct: 0.10, cap: 20, slab: '\u20b90 up to \u20b9500 order; 0.10% or \u20b920/order above', url: 'https://' + ['www', 'angelone', 'in'].join('.') + '/brokerage-charges' },
upstox:  { label: 'Upstox',       pct: 0.10, cap: 20, slab: 'Up to \u20b920 or 2.5% per order (plan-dependent)', url: 'https://' + ['upstox', 'com'].join('.') + '/brokerage-charges' },
dhan:    { label: 'Dhan',         pct: 0,    cap: 0,  slab: '\u20b90 Equity Delivery (\u20b920/order Intraday/F&O)', url: 'https://' + ['dhan', 'co'].join('.') + '/pricing' },
kotak:   { label: 'Kotak Neo',    pct: 0.20, cap: 0,  slab: '0.20% Delivery (Trade Free) / 0.10% Pro \u00b7 \u20b910 Intraday', url: 'https://' + ['www', 'kotakneo', 'com'].join('.') + '/pricing/' },
icici:   { label: 'ICICI Direct', pct: 0.29, cap: 0,  slab: '0.29% MoneySaver Delivery \u00b7 0.07%\u20130.22% Prime Plans', url: 'https://' + ['www', 'icicidirect', 'com'].join('.') + '/brokerage' },
hdfcsky: { label: 'HDFC Sky',     pct: 0,    cap: 20, slab: '\u20b920 flat per order across segments', url: 'https://' + ['hdfcsky', 'com'].join('.') + '/pricing' },
};
const selectBroker = k => {
setBroker(k);
if (segment === 'intraday') {
setCustomPct(0.03);
setCapFee(k === 'kotak' ? 10 : 20);
} else {
setCustomPct(BROKERS[k].pct);
setCapFee(BROKERS[k].cap);
}
};
const switchSegment = seg => {
setSegment(seg);
if (seg === 'intraday') {
setCustomPct(0.03);
setCapFee(broker === 'kotak' ? 10 : 20);
} else {
setCustomPct(BROKERS[broker].pct);
setCapFee(BROKERS[broker].cap);
}
};
const br           = BROKERS[broker];
const buyVal       = qty * buyPrice;
const sellVal      = qty * sellPrice;
const turnover     = buyVal + sellVal;
const gross        = qty * (sellPrice - buyPrice);
const rateDec      = (Number(customPct) || 0) / 100;
const rawBuyBrok   = rateDec * buyVal;
const rawSellBrok  = rateDec * sellVal;
const brokerage    = (capFee > 0 ? Math.min(rawBuyBrok, capFee) : rawBuyBrok) + (capFee > 0 ? Math.min(rawSellBrok, capFee) : rawSellBrok);
const stt          = segment === 'intraday' ? (sellVal * 0.00025) : (turnover * 0.001);
const exchTxn      = turnover * 0.0000322;
const sebiCharge   = turnover * 0.000001;
const stampDuty    = buyVal * (segment === 'intraday' ? 0.00003 : 0.00015);
const gst          = (brokerage + exchTxn + sebiCharge) * 0.18;
const totalCharges = brokerage + stt + exchTxn + sebiCharge + stampDuty + gst;
const netPL        = gross - totalCharges;
const breakeven    = qty > 0 ? (totalCharges / qty) : 0;
const tariffNews = (feedData?.articles || []).filter(a => /zerodha|groww|angel one|upstox|dhan|kotak|brokerage|stt|sebi.*charge|demat/i.test(a.title + ' ' + (a.desc || ''))).slice(0, 3);
return E('div', null,
E('div', { style: { display: 'flex', gap: 6, marginBottom: 12 } },
[
{ id: 'delivery', label: 'Equity Delivery' },
{ id: 'intraday', label: 'Equity Intraday' },
].map(s => E('button', {
key: s.id,
type: 'button',
onClick: () => switchSegment(s.id),
className: 'tb-btn',
style: segment === s.id ? YELLOW_BTN : undefined,
}, s.label))
),
E('div', { style: { display: 'flex', gap: 6, flexWrap: 'wrap', marginBottom: 12 } },
Object.entries(BROKERS).map(([key, { label }]) =>
E('button', {
key,
type: 'button',
onClick: () => selectBroker(key),
className: 'fchip ' + (broker === key ? 'on' : ''),
style: broker === key ? YELLOW_BTN : undefined,
}, label)
)
),
E('div', { style: { padding: '10px 12px', background: 'var(--raised)', border: '1px solid var(--border)', borderLeft: '3px solid var(--blue)', borderRadius: 6, marginBottom: 14, display: 'flex', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: 8 } },
E('div', null,
E('div', { style: { fontSize: 'var(--fs-xs)', fontWeight: 700, color: 'var(--bright)' } }, br.label + ' Published Slab'),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', marginTop: 2 } }, br.slab)
),
E('a', { href: br.url, target: '_blank', rel: 'noopener noreferrer', className: 'tb-btn', style: YELLOW_BTN }, 'Official Tariff \u2197')
),
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(130px, 1fr))', gap: 10, marginBottom: 16 } },
[
['Qty', qty, setQty, 1, 100000, 1],
['Buy \u20b9', buyPrice, setBuyPrice, 1, 100000, 0.5],
['Sell \u20b9', sellPrice, setSellPrice, 1, 100000, 0.5],
['Brokerage %', customPct, setCustomPct, 0, 5, 0.01],
['Max Cap \u20b9 (0=none)', capFee, setCapFee, 0, 500, 5],
].map(([label, val, setter, min, max, step]) =>
E('div', { key: label },
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)', marginBottom: 5 } }, label),
E('input', {
type: 'number',
value: val,
min,
max,
step,
onChange: e => setter(Number(e.target.value)),
style: { width: '100%', background: 'var(--raised)', border: '1px solid var(--border2)', color: 'var(--bright)', fontFamily: 'var(--font-mono)', fontSize: 'var(--fs-sm)', padding: '6px 8px', borderRadius: 6, outline: 'none' },
})
)
)
),
E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6 } },
E(ResultRow, { label: 'Gross P&L',     val: fmtD(gross),        col: gross >= 0 ? 'var(--green)' : 'var(--red)', bold: true }),
E(ResultRow, { label: 'Brokerage',     val: fmtD(brokerage),    col: 'var(--muted)' }),
E(ResultRow, { label: segment === 'intraday' ? 'STT (0.025% Sell)' : 'STT (0.1% Both Sides)', val: fmtD(stt), col: 'var(--muted)' }),
E(ResultRow, { label: 'NSE/BSE + SEBI + Stamp', val: fmtD(exchTxn + sebiCharge + stampDuty), col: 'var(--muted)' }),
E(ResultRow, { label: 'GST (18%)',     val: fmtD(gst),          col: 'var(--muted)' }),
E(ResultRow, { label: 'Total Charges & Taxes', val: fmtD(totalCharges), col: 'var(--red)', bold: true }),
E(ResultRow, { label: 'Points to Breakeven',   val: fmtD(breakeven) + ' / share', col: 'var(--blue)', bold: true }),
E(ResultRow, { label: 'Net Realized P&L',      val: fmtD(netPL), col: netPL >= 0 ? 'var(--green)' : 'var(--red)', bold: true, large: true })
),
tariffNews.length > 0
? E('div', { style: { marginTop: 14, padding: '10px 12px', background: 'var(--raised)', border: '1px solid var(--border)', borderRadius: 6 } },
E('div', { style: { fontSize: 'var(--fs-label)', fontWeight: 700, color: 'var(--blue)', marginBottom: 8 } }, '\ud83d\udcf0 Latest Broker & SEBI Fee Updates'),
tariffNews.map(n =>
E('div', { key: n.id || n.link, style: { padding: '6px 0', borderBottom: '1px solid var(--border)' } },
E('a', { href: n.link, target: '_blank', rel: 'noopener noreferrer', style: { fontSize: 'var(--fs-xs)', color: 'var(--bright)', fontWeight: 600 } }, n.title),
E('div', { style: { fontSize: 'var(--fs-label)', color: 'var(--muted)' } }, n.source)
)
)
)
: null
);
}
function EquityTaxCalc() {
const [gainType, setGainType] = useState('stcg');
const [gainAmt,  setGainAmt]  = useState(250000);
const exemption = gainType === 'ltcg' ? 125000 : 0;
const taxable   = Math.max(0, gainAmt - exemption);
const baseRate  = gainType === 'ltcg' ? 0.125 : 0.20;
const baseTax   = taxable * baseRate;
const cess      = baseTax * 0.04;
const totalTax  = baseTax + cess;
const netProfit = gainAmt - totalTax;
return E('div', null,
E('div', { style: { display: 'flex', gap: 6, marginBottom: 14 } },
[
{ id: 'stcg', label: 'STCG (< 12 Months \u00b7 20%)' },
{ id: 'ltcg', label: 'LTCG (> 12 Months \u00b7 12.5%)' },
].map(t => E('button', {
key: t.id,
type: 'button',
onClick: () => setGainType(t.id),
className: 'tb-btn',
style: gainType === t.id ? YELLOW_BTN : undefined,
}, t.label))
),
E(Slider, { label: 'Realized Equity Capital Gain', val: gainAmt, setter: setGainAmt, min: 10000, max: 10000000, step: 10000, prefix: '\u20b9' }),
E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6, marginTop: 4 } },
E(ResultRow, { label: 'Gross Realized Gain', val: fmt(gainAmt), col: 'var(--bright)' }),
E(ResultRow, { label: 'Annual LTCG Exemption (u/s 112A)', val: fmt(exemption), col: 'var(--green)' }),
E(ResultRow, { label: 'Net Taxable Gain', val: fmt(taxable), col: 'var(--body)' }),
E(ResultRow, { label: gainType === 'ltcg' ? 'Base Tax (12.5% u/s 112A)' : 'Base Tax (20% u/s 111A)', val: fmt(baseTax), col: 'var(--muted)' }),
E(ResultRow, { label: 'Health & Education Cess (4%)', val: fmt(cess), col: 'var(--muted)' }),
E(ResultRow, { label: 'Total Equity Capital Gains Tax', val: fmt(totalTax), col: 'var(--red)', bold: true }),
E(ResultRow, { label: 'Net Post-Tax Take-Home Gain', val: fmt(netProfit), col: 'var(--blue)', bold: true, large: true })
)
);
}
function GoalCalc() {
const [goal,    setGoal]    = useState(5000000);
const [years,   setYears]   = useState(10);
const [rate,    setRate]    = useState(12);
const [current, setCurrent] = useState(500000);
const r         = rate / 100 / 12;
const months    = years * 12;
const fvCurrent = current * Math.pow(1 + rate / 100, years);
const remaining = Math.max(0, goal - fvCurrent);
const sip       = remaining > 0 ? remaining * r / (Math.pow(1 + r, months) - 1) / (1 + r) : 0;
return E('div', null,
E(Slider, { label: 'Financial Goal',         val: goal,    setter: setGoal,    min: 100000, max: 100000000, step: 100000, prefix: '\u20b9' }),
E(Slider, { label: 'Time Horizon',           val: years,   setter: setYears,   min: 1,      max: 40,        step: 1,      suffix: ' yrs' }),
E(Slider, { label: 'Expected Return p.a',    val: rate,    setter: setRate,    min: 6,      max: 20,        step: 0.5,    suffix: '%' }),
E(Slider, { label: 'Current Savings/Corpus', val: current, setter: setCurrent, min: 0,      max: 5000000,   step: 50000,  prefix: '\u20b9' }),
E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6, marginTop: 4 } },
E(ResultRow, { label: 'Target Goal',             val: fmt(goal),      col: 'var(--bright)' }),
E(ResultRow, { label: 'Current corpus grows to', val: fmt(fvCurrent), col: 'var(--muted)' }),
E(ResultRow, { label: 'Gap to fill',             val: fmt(remaining), col: remaining > 0 ? 'var(--blue)' : 'var(--green)' }),
E(ResultRow, { label: 'Monthly SIP needed',      val: remaining > 0 ? fmt(sip) : '\u20b90 \u2014 Already on track!', col: remaining > 0 ? 'var(--blue)' : 'var(--green)', bold: true, large: true })
)
);
}
function CAGRCalc() {
const [initial, setInitial] = useState(100000);
const [final,   setFinal]   = useState(250000);
const [years,   setYears]   = useState(5);
const cagr      = (Math.pow(final / initial, 1 / years) - 1) * 100;
const absReturn = ((final - initial) / initial * 100).toFixed(1);
return E('div', null,
E(Slider, { label: 'Initial Investment', val: initial, setter: setInitial, min: 10000, max: 10000000, step: 10000, prefix: '\u20b9' }),
E(Slider, { label: 'Final Value',        val: final,   setter: setFinal,   min: 10000, max: 50000000, step: 10000, prefix: '\u20b9' }),
E(Slider, { label: 'Duration',           val: years,   setter: setYears,   min: 1,     max: 30,       step: 0.5,   suffix: ' yrs' }),
E('div', { style: { background: 'var(--raised)', padding: 14, borderRadius: 6, marginTop: 4 } },
E(ResultRow, { label: 'Initial Investment', val: fmt(initial),          col: 'var(--muted)' }),
E(ResultRow, { label: 'Final Value',        val: fmt(final),            col: 'var(--muted)' }),
E(ResultRow, { label: 'Absolute Return',    val: absReturn + '%',       col: 'var(--green)' }),
E(ResultRow, { label: 'CAGR',               val: cagr.toFixed(2) + '%', col: 'var(--blue)', bold: true, large: true })
),
E('div', { style: { padding: '10px 12px', background: 'var(--raised)', borderLeft: '3px solid var(--blue)', borderRadius: 6, marginTop: 12, fontSize: 'var(--fs-xs)', color: 'var(--body)', lineHeight: 1.7 } },
'\ud83d\udca1 Rule of 72: Divide 72 by CAGR to find years to double. At ' + cagr.toFixed(1) + '%, money doubles in ~' + (cagr > 0 ? (72 / cagr).toFixed(1) : '--') + ' years.'
)
);
}
const TOOLS = [
{ id: 'brokerage', badge: 'EQUITY & INTRADAY', label: 'Brokerage & P&L', desc: 'STT, GST & breakeven points',   component: E(BrokerageCalc) },
{ id: 'tax',       badge: 'FY 2026-27 INDIA',  label: 'Capital Gains Tax',desc: 'STCG 20% & LTCG 12.5% u/s 112A',component: E(EquityTaxCalc) },
{ id: 'sip',       badge: 'MUTUAL FUNDS',      label: 'SIP Calculator',   desc: 'Monthly SIP wealth projection', component: E(SIPCalc) },
{ id: 'stepup',    badge: 'WEALTH ACCELERATOR',label: 'Step-Up SIP',      desc: 'Annual % top-up compounding',   component: E(StepUpSIPCalc) },
{ id: 'lump',      badge: 'ONE-TIME CORPUS',   label: 'Lump Sum',         desc: 'Single-deposit compounding',    component: E(LumpsumCalc) },
{ id: 'goal',      badge: 'TARGET CORPUS',     label: 'Goal Planner',     desc: 'Required monthly SIP for goal', component: E(GoalCalc) },
{ id: 'cagr',      badge: 'RETURN BENCHMARK',  label: 'CAGR & Rule of 72',desc: 'Annualized return & doubling',  component: E(CAGRCalc) },
{ id: 'fd',        badge: 'FIXED INCOME',      label: 'Bank FD Returns',  desc: 'Quarterly compounding + rates', component: E(FDCalc) },
{ id: 'emi',       badge: 'DEBT & MORTGAGE',   label: 'Loan & EMI',       desc: 'Monthly EMI & interest outgo',  component: E(EMICalc) },
];
const RULES = [
{ rule: 'Rule of 72',    desc: 'Divide 72 by return rate to get years to double. 12% \u2192 6 years.' },
{ rule: '50-30-20',      desc: '50% needs, 30% wants, 20% savings/investments.' },
{ rule: '100 \u2013 Age',desc: 'Equity allocation % = 100 minus your age. 30yr \u2192 70% equity.' },
{ rule: '6-Month Fund',  desc: 'Keep 6 months expenses in liquid fund/FD as emergency buffer.' },
{ rule: '10x Insurance', desc: 'Life cover = 10\u00d7 annual income. Term plan, not endowment.' },
{ rule: '3-5-7 Equity',  desc: 'Invest in equity only if you can stay for 3\u20135 years minimum.' },
{ rule: '10% SIP Step',  desc: 'Increase SIP by 10-15% every year to beat inflation impact.' },
];
export default function UtilitiesPage() {
const router = useRouter();
const [active, setActive] = useState('brokerage');
useEffect(() => { if (!router.isReady) return; const t = String(router.query?.tool || '').toLowerCase(); if (t && TOOLS.some(x => x.id === t)) setActive(t); }, [router.isReady, router.query]);
const tool = TOOLS.find(t => t.id === active) || TOOLS.at(0);
return E(Layout, { title: 'Utilities' + MID_DOT + tool.label, desc: 'Indian Equity Brokerage, STCG/LTCG Tax, Step-Up SIP, FD, EMI, Goal Planner, and CAGR calculators' },
E('div', { className: 'shell' },
E('div', { className: 'shell-main' },
E('div', { style: { display: 'grid', gridTemplateColumns: 'repeat(3, minmax(0, 1fr))', gap: 10, marginBottom: 22 } },
TOOLS.map(t => {
const isAct = active === t.id;
return E('button', {
key: t.id,
type: 'button',
onClick: () => setActive(t.id),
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
E('div', { style: { fontSize: '0.62rem', fontWeight: 800, letterSpacing: '0.06em', color: isAct ? 'var(--blue)' : 'var(--muted)', marginBottom: 4, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, t.badge),
E('div', { style: { fontSize: '0.92rem', fontWeight: 800, color: 'var(--bright)', fontFamily: 'var(--font-display)', marginBottom: 2, whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, t.label),
E('div', { style: { fontSize: '0.70rem', color: 'var(--muted)', whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' } }, t.desc)
);
})
),
E('div', { className: 'slbl' },
E('span', { className: 'slbl-dot', style: { background: 'var(--blue)' } }),
tool.label + ' (' + tool.badge + ')',
E('span', { className: 'slbl-count' }, 'INR \u20b9')
),
E('div', { key: active, className: 'animate-fade-up', style: { background: 'var(--surface)', border: '1px solid var(--border2)', borderTop: '3px solid var(--blue)', borderRadius: 8, padding: 20 } },
tool.component
)
),
E('div', { className: 'shell-aside' },
E('div', { className: 'widget', style: { borderTop: '3px solid var(--blue)' } },
E('div', { className: 'w-head' }, '\u26a1 Personal Finance Rules of Thumb'),
E('div', { className: 'w-body', style: { padding: 0 } },
RULES.map(r =>
E('div', { key: r.rule, style: { padding: '10px 12px', borderBottom: '1px solid var(--border)' } },
E('div', { style: { fontSize: 'var(--fs-sm)', fontWeight: 700, color: 'var(--blue)', marginBottom: 3 } }, r.rule),
E('div', { style: { fontSize: 'var(--fs-xs)', color: 'var(--body)', lineHeight: 1.6 } }, r.desc)
)
)
)
),
E('div', { style: { marginTop: 12, padding: 12, background: 'var(--raised)', border: '1px solid var(--border)', borderRadius: 8, fontSize: 'var(--fs-xs)', color: 'var(--muted)', lineHeight: 1.8 } },
E('div', { style: { color: 'var(--bright)', fontWeight: 700, marginBottom: 4, letterSpacing: '0.08em', textTransform: 'uppercase', fontSize: 'var(--fs-label)' } }, 'Disclaimer'),
'Calculations are illustrative for Indian retail investors & traders. Tax rules reflect FY 2026-27 Indian equity slabs. Consult a SEBI-registered advisor.'
)
)
)
);
}