let cache = { data: null, ts: 0 };
const TTL = 60 * 60 * 1000;
const SL = String.fromCharCode(47);
const PROTO = 'https:' + SL + SL;
const W3 = ['w','w','w','.'].join('');

function getLastTradingDayLabel() {
  const now = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const mins = now.getHours() * 60 + now.getMinutes();
  // Roll back to previous completed trading session if weekend or before 18:30 IST
  if (now.getDay() === 0) now.setDate(now.getDate() - 2);
  else if (now.getDay() === 6) now.setDate(now.getDate() - 1);
  else if (mins < 1110) {
    now.setDate(now.getDate() - (now.getDay() === 1 ? 3 : 1));
  }
  return now.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
}

async function fetchNseOfficial() {
  const home = await fetch(PROTO + W3 + 'nseindia.com', {
    signal: AbortSignal.timeout(6000),
    headers: { 'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36', 'Accept': 'text/html' },
  });
  const cookie = home.headers.get('set-cookie') || '';
  const res = await fetch(PROTO + W3 + '://nseindia.com', {
    signal: AbortSignal.timeout(6000),
    headers: {
      'User-Agent': 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36',
      'Accept': 'application/json',
      'Referer': PROTO + W3 + '://nseindia.com',
      'Cookie': cookie,
    },
  });
  if (!res.ok) return null;
  const rows = await res.json();
  if (!Array.isArray(rows) || rows.length === 0) return null;
  const fiiRow = rows.find(r => /fii|fpi/i.test(r.category || ''));
  const diiRow = rows.find(r => /dii/i.test(r.category || ''));
  if (!fiiRow && !diiRow) return null;
  return {
    date: fiiRow?.date || diiRow?.date || getLastTradingDayLabel(),
    fiiCash: fiiRow ? Number(String(fiiRow.netValue).replace(/,/g, '')) : null,
    diiCash: diiRow ? Number(String(diiRow.netValue).replace(/,/g, '')) : null,
    source: 'NSE Official Provisional',
  };
}

async function fetchMarketCloseRss() {
  const q = encodeURIComponent('FII DII net buy OR sell crore NSE');
  const urls = [
    PROTO + '://google.com' + q + '&hl=en-IN&gl=IN&ceid=IN:en',
    PROTO + W3 + '://livemint.com',
    PROTO + W3 + '://financialexpress.com',
  ];
  const results = await Promise.allSettled(
    urls.map(async u => {
      const r = await fetch(u, { signal: AbortSignal.timeout(7000), headers: { 'User-Agent': 'Mozilla/5.0 (compatible; Googlebot/2.1)' } });
      return r.ok ? await r.text() : '';
    })
  );
  const xml = results.filter(r => r.status === 'fulfilled').map(r => r.value).join('\n');
  const items = xml.match(/<item>[\s\S]*?<\/item>/gi) || [];

  let fiiCash = null;
  let diiCash = null;
  let dateLabel = getLastTradingDayLabel();

  for (const it of items) {
    const raw = it.replace(/<!\[CDATA\[|\]\]>/g, '').replace(/<[^>]+>/g, ' ');
    if (!/\bfii|\bfpi|\bdii/i.test(raw)) continue;

    if (fiiCash === null) {
      const mFii = raw.match(/(?:fiis?|fpis?)\s+(?:net\s+)?(bought|buy|sold|sell|pulled out|infused|offloaded)[^0-9]{0,25}(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:cr|crore)/i);
      if (mFii) {
        const num = parseFloat(mFii.at(2).replace(/,/g, ''));
        fiiCash = /sold|sell|pulled|offloaded/i.test(mFii.at(1)) ? -num : num;
        const pub = it.match(/<pubDate>([\s\S]*?)<\/pubDate>/i)?.at(1);
        if (pub) {
          const d = new Date(pub);
          if (!isNaN(d.getTime())) dateLabel = d.toLocaleDateString('en-IN', { weekday: 'short', day: '2-digit', month: 'short', year: 'numeric' });
        }
      }
    }

    if (diiCash === null) {
      const mDii = raw.match(/diis?\s+(?:net\s+)?(bought|buy|sold|sell|infused|offloaded)[^0-9]{0,25}(?:rs\.?|₹)?\s*([\d,]+(?:\.\d+)?)\s*(?:cr|crore)/i);
      if (mDii) {
        const num = parseFloat(mDii.at(2).replace(/,/g, ''));
        diiCash = /sold|sell|offloaded/i.test(mDii.at(1)) ? -num : num;
      }
    }
    if (fiiCash !== null && diiCash !== null) break;
  }

  return { date: dateLabel, fiiCash, diiCash, source: 'Exchange Close Report' };
}

async function fetchIndiaVix() {
  const url = PROTO + '://yahoo.com' + encodeURIComponent('^INDIAVIX') + '?interval=1d&range=2d';
  const res = await fetch(url, { signal: AbortSignal.timeout(6000), headers: { 'User-Agent': 'Mozilla/5.0' } });
  if (!res.ok) return null;
  const json = await res.json();
  const meta = json?.chart?.result?.at(0)?.meta;
  if (!meta?.regularMarketPrice) return null;
  const price = meta.regularMarketPrice;
  const prev = meta.chartPreviousClose || price;
  const chg = price - prev;
  const pct = prev ? (chg / prev) * 100 : 0;
  return { price: Number(price.toFixed(2)), change: Number(chg.toFixed(2)), changePct: Number(pct.toFixed(2)) };
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=7200');
  const now = Date.now();
  if (req.query.refresh !== '1' && cache.data && now - cache.ts < TTL) return res.json({ ok: true, cached: true, ...cache.data });

  const [nse, rss, vix] = await Promise.all([
    fetchNseOfficial().catch(() => null),
    fetchMarketCloseRss().catch(() => null),
    fetchIndiaVix().catch(() => null),
  ]);

  const active = (nse && (nse.fiiCash !== null || nse.diiCash !== null)) ? nse : (rss || { date: getLastTradingDayLabel(), fiiCash: null, diiCash: null, source: 'NSE / NSDL' });

  const data = {
    date: active.date,
    source: active.source,
    rows: [
      { label: 'FII Cash Market*', val: active.fiiCash },
      { label: 'DII Cash Market*', val: active.diiCash },
      { label: 'Net Institutional', val: (active.fiiCash !== null && active.diiCash !== null) ? Number((active.fiiCash + active.diiCash).toFixed(2)) : null },
    ],
    vix,
    nseUrl: PROTO + W3 + '://nseindia.com',
    nsdlUrl: PROTO + 'www.fpi.nsdl.co.in/web/Reports/Latest.aspx',
    updatedAt: new Date().toISOString(),
  };

  cache = { data, ts: now };
  return res.json({ ok: true, cached: false, ...data });
}