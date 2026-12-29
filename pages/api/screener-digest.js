async function fetchVisitorStats() {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return null;

  try {
    const nowIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    const yyyy = nowIst.getFullYear();
    const mm = String(nowIst.getMonth() + 1).padStart(2, '0');
    const dd = String(nowIst.getDate()).padStart(2, '0');
    const dayKey = yyyy + '-' + mm + '-' + dd;
    const monthKey = yyyy + '-' + mm;

    const cmds = [
      ['GET', 'bp:hits:total'],
      ['GET', 'bp:hits:day:' + dayKey],
      ['PFCOUNT', 'bp:uniq:day:' + dayKey],
      ['GET', 'bp:hits:month:' + monthKey],
      ['PFCOUNT', 'bp:uniq:month:' + monthKey],
      ['HGETALL', 'bp:country:day:' + dayKey],
      ['HGETALL', 'bp:city:day:' + dayKey],
    ];

    const res = await fetch(redisUrl.replace(/\/$/, '') + '/pipeline', {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + redisToken,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(cmds),
    });
    if (!res.ok) return null;
    const replies = await res.json();
    const val = idx => replies.at(idx)?.result;

    const parseTop = arr => {
      if (!Array.isArray(arr)) return [];
      const out = [];
      for (let i = 0; i < arr.length; i += 2) {
        out.push([String(arr.at(i) || 'Unknown'), Number(arr.at(i + 1) || 0)]);
      }
      return out.sort((a, b) => b[1] - a[1]).slice(0, 4);
    };

    return {
      dayKey,
      totalAllTime: Number(val(0) || 0),
      dayHits: Number(val(1) || 0),
      dayUniq: Number(val(2) || 0),
      monthHits: Number(val(3) || 0),
      monthUniq: Number(val(4) || 0),
      topCountries: parseTop(val(5)),
      topCities: parseTop(val(6)),
    };
  } catch {
    return null;
  }
}

function renderCarouselSlide(badge, title, accentHex, innerHtml) {
  return (
    '<td style="vertical-align:top;padding-right:12px;">' +
      '<div style="width:310px;min-width:310px;max-width:310px;scroll-snap-align:start;background:#f8fafc;border:1px solid #cbd5e1;border-top:4px solid ' + accentHex + ';border-radius:10px;padding:14px;box-sizing:border-box;">' +
        '<div style="font-size:10px;font-weight:800;letter-spacing:0.08em;text-transform:uppercase;color:' + accentHex + ';margin-bottom:3px;">' + badge + '</div>' +
        '<h3 style="margin:0 0 10px;font-size:15px;color:#0f172a;border-bottom:1px solid #e2e8f0;padding-bottom:7px;">' + title + '</h3>' +
        innerHtml +
      '</div>' +
    '</td>'
  );
}

function renderSetupList(rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return '<div style="font-size:12px;color:#64748b;padding:8px 0;">No NIFTY 200 / F&amp;O leaders met this setup filter today.</div>';
  }
  return rows.slice(0, 6).map(r => {
    const isUp = r.dayChgPct >= 0;
    const chgColor = isUp ? '#16a34a' : '#dc2626';
    const chgText = (isUp ? '+' : '') + r.dayChgPct + '%';
    const fnoTag = r.isFnO ? '<span style="background:#dbeafe;color:#1e40af;border:1px solid #93c5fd;font-size:9px;font-weight:800;padding:1px 4px;border-radius:3px;margin-left:4px;">F&amp;O</span>' : '';
    const vcpTag = r.isSqueeze ? '<span style="background:#e0f2fe;color:#0369a1;border:1px solid #7dd3fc;font-size:9px;font-weight:800;padding:1px 4px;border-radius:3px;margin-left:4px;">VCP</span>' : '';
    return (
      '<div style="padding:7px 0;border-bottom:1px solid #e2e8f0;">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;">' +
          '<div><strong style="font-size:13px;color:#0f172a;">$' + r.symbol + '</strong>' + fnoTag + vcpTag +
          '<div style="font-size:10px;color:#64748b;">' + r.sector + ' &middot; ' + r.fundStatus + '</div></div>' +
          '<div style="text-align:right;font-family:monospace;">' +
            '<strong style="font-size:12px;color:#0f172a;">&#8377;' + Number(r.ltp || 0).toLocaleString('en-IN') + '</strong> ' +
            '<span style="font-size:11px;font-weight:700;color:' + chgColor + ';">' + chgText + '</span>' +
          '</div>' +
        '</div>' +
        '<div style="margin-top:3px;font-family:monospace;font-size:10px;color:#334155;">' +
          'Score <strong>' + r.compositeScore + '</strong> &middot; ' +
          'RSI <strong>' + (r.rsi14 ?? '--') + '</strong> &middot; ' +
          'Vol <strong>' + r.volRatio + 'x</strong> &middot; ' +
          '20D RS <strong style="color:' + (r.rs20d >= 0 ? '#16a34a' : '#dc2626') + ';">' + (r.rs20d >= 0 ? '+' : '') + r.rs20d + '%</strong>' +
        '</div>' +
      '</div>'
    );
  }).join('');
}

function renderSectorMatrixSlide(breadth, sectors) {
  const regLabel = breadth?.regime?.label || 'SELECTIVE / ROTATION';
  const regTone = breadth?.regime?.tone || 'neutral';
  const regBg = regTone === 'bull' ? '#dcfce7' : regTone === 'bear' ? '#fee2e2' : '#e0f2fe';
  const regFg = regTone === 'bull' ? '#166534' : regTone === 'bear' ? '#991b1b' : '#075985';

  const breadthBanner =
    '<div style="background:' + regBg + ';color:' + regFg + ';border-radius:7px;padding:8px 10px;margin-bottom:9px;">' +
      '<div style="font-size:11px;font-weight:800;letter-spacing:0.04em;">REGIME: ' + regLabel + '</div>' +
      (breadth
        ? '<div style="font-family:monospace;font-size:10px;margin-top:3px;">&gt;50DMA: <strong>' + breadth.above50DmaPct + '%</strong> &middot; &gt;20EMA: <strong>' + breadth.above20EmaPct + '%</strong> &middot; A/D: <strong>' + breadth.adRatio + '</strong></div>'
        : '') +
    '</div>';

  if (!Array.isArray(sectors) || sectors.length === 0) {
    return breadthBanner + '<div style="font-size:12px;color:#64748b;">NSE sectoral rotation data unavailable in current window.</div>';
  }

  const rowsHtml = sectors.slice(0, 10).map(s => {
    const qCol = s.quadrant === 'Leading' ? '#16a34a' : s.quadrant === 'Improving' ? '#0284c7' : s.quadrant === 'Weakening' ? '#d97706' : '#dc2626';
    const rs10Text = (s.rs10 >= 0 ? '+' : '') + s.rs10 + '%';
    const dayText = (s.dayPct >= 0 ? '+' : '') + s.dayPct + '%';
    return (
      '<div style="display:flex;justify-content:space-between;align-items:center;padding:5px 0;border-bottom:1px solid #e2e8f0;font-size:11px;">' +
        '<div><strong style="color:#0f172a;">' + s.name + '</strong> <span style="color:' + qCol + ';font-weight:800;font-size:9px;">[' + s.quadrant.toUpperCase() + ']</span></div>' +
        '<div style="font-family:monospace;text-align:right;">' +
          '<span style="color:' + (s.dayPct >= 0 ? '#16a34a' : '#dc2626') + ';font-weight:700;">' + dayText + '</span>' +
          ' <span style="color:#475569;">(10D RS ' + rs10Text + ')</span>' +
        '</div>' +
      '</div>'
    );
  }).join('');

  return breadthBanner + rowsHtml;
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const authHeader = String(req.headers['authorization'] || '');
  const queryKey = String(req.query?.key || '');
  const cronSecret = process.env.CRON_SECRET || '';
  const refreshSecret = process.env.REFRESH_SECRET || 'bp-refresh-2026';

  const validCron = cronSecret && (authHeader === ('Bearer ' + cronSecret) || queryKey === cronSecret);
  const validRefresh = refreshSecret && (authHeader === ('Bearer ' + refreshSecret) || queryKey === refreshSecret);

  if (!validCron && !validRefresh) {
    return res.status(401).json({ ok: false, error: 'Unauthorized screener digest trigger' });
  }

  const resendKey = process.env.RESEND_API_KEY;
  const reportEmail = process.env.REPORT_EMAIL;
  if (!resendKey || !reportEmail) {
    return res.status(400).json({ ok: false, error: 'Missing RESEND_API_KEY or REPORT_EMAIL env vars' });
  }

  try {
    const proto = String(req.headers['x-forwarded-proto'] || 'https');
    const host = String(req.headers['host'] || 'bazaarpulse.vercel.app');
    const baseUrl = host.includes('localhost') ? ('http://' + host) : (proto + '://' + host);

    const [scanRes, mktRes, visitorStats] = await Promise.all([
      fetch(baseUrl + '/api/setup-classifier?refresh=1'),
      fetch(baseUrl + '/api/market?refresh=1'),
      fetchVisitorStats(),
    ]);

    const scanData = await scanRes.json();
    const mktData = await mktRes.json();

    const items = Array.isArray(scanData?.items) ? scanData.items : new Array();
    const breadth = scanData?.breadth || null;
    const sectorRotation = Array.isArray(mktData?.sectorRotation) ? mktData.sectorRotation : new Array();

    const byGroup = gid =>
      items
        .filter(x => Array.isArray(x.groups) && x.groups.includes(gid))
        .sort((a, b) => b.compositeScore - a.compositeScore || b.rs20d - a.rs20d);

    const breakouts = byGroup('breakout');
    const pullbacks = byGroup('pullback');
    const swings = byGroup('swing');
    const positionals = byGroup('positional');

    const istDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const regShort = breadth?.regime?.label || 'ROTATION';
    const visShort = visitorStats ? (' · ' + visitorStats.dayUniq + ' Visitors') : '';
    const subject = 'BazaarPulse Executive Brief (' + istDateStr + '): ' + regShort + ' · ' +
      breakouts.length + ' Breakout · ' + pullbacks.length + ' Pullback' + visShort;

    const portalHref = 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + '/stock-market?tab=screener';
    const regimeHref = 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + '/stock-market?tab=regime';
    const resendEndpoint = 'https://' + ['api', 'resend', 'com'].join('.') + '/emails';

    const visitorSummaryBar = visitorStats
      ? '<div style="background:#f1f5f9;border:1px solid #cbd5e1;border-radius:8px;padding:10px 12px;margin-bottom:14px;font-size:12px;color:#0f172a;">' +
'Visitor Telemetry (' + visitorStats.dayKey + '): ' +
'Today Unique: ' + visitorStats.dayUniq + ' (' + visitorStats.dayHits + ' views) · ' +
'Month Unique: ' + visitorStats.monthUniq + ' · ' +
'All-Time Views: ' + visitorStats.totalAllTime.toLocaleString('en-IN') + '' +
(visitorStats.topCountries.length > 0
? 'Top Regions: ' + visitorStats.topCountries.map(([k, v]) => k + ' (' + v + ')').join(', ') + ''
: '') +
''
: '';
const carouselSlides = [
renderCarouselSlide('PULSE & ROTATION', 'Regime & NSE Sector Matrix', '#0284c7', renderSectorMatrixSlide(breadth, sectorRotation)),
renderCarouselSlide('SETUP 01', 'Breakout Leaders (' + breakouts.length + ')', '#1d4ed8', renderSetupList(breakouts)),
renderCarouselSlide('SETUP 02', '20-EMA Pullbacks (' + pullbacks.length + ')', '#0369a1', renderSetupList(pullbacks)),
renderCarouselSlide('SETUP 03', '3-10D Swing Momentum (' + swings.length + ')', '#6b21a8', renderSetupList(swings)),
renderCarouselSlide('SETUP 04', 'Positional Trend (' + positionals.length + ')', '#15803d', renderSetupList(positionals)),
].join('');
const html = [
'',
'',
'BAZAARPULSE SOVEREIGN TERMINAL',
'Executive Market Regime, Screener & Visitor Brief',
'Date: ' + istDateStr + ' (8:00 PM IST) · Scanned: ' + (scanData?.scannedCount || 72) + ' Leaders · NIFTY 20D: ' + ((scanData?.nifty20dPct || 0) >= 0 ? '+' : '') + (scanData?.nifty20dPct || 0) + '%',
'',
visitorSummaryBar,
'↔ Swipe horizontally across cards (Regime & Sector Matrix → Breakout → Pullback → Swing → Positional):',
'',
'',
'' + carouselSlides + '',
'',
'',
'',
'Regulatory Notice: Algorithmic Fundamental + Technical screen & sector rotation metrics for informational purposes only. BazaarPulse is not a SEBI-registered Investment Adviser. ',
'Sector Pulse →  ·  ',
'Stock Screener →',
'',
'',
].join('');
const emailRes = await fetch(resendEndpoint, {
method: 'POST',
headers: {
Authorization: 'Bearer ' + resendKey,
'Content-Type': 'application/json',
},
body: JSON.stringify({
from: process.env.RESEND_FROM_EMAIL || ('BazaarPulse Brief ' + String.fromCharCode(60) + 'onboarding@resend.dev' + String.fromCharCode(62)),
to: [reportEmail],
subject,
html,
}),
});
const emailJson = await emailRes.json();
if (!emailRes.ok) {
return res.status(502).json({ ok: false, error: 'Resend API error', details: emailJson });
}
return res.json({
ok: true,
sentTo: reportEmail,
subject,
visitors: visitorStats ? { dayUnique: visitorStats.dayUniq, dayViews: visitorStats.dayHits, allTime: visitorStats.totalAllTime } : null,
regime: breadth?.regime?.label || null,
sectorsCount: sectorRotation.length,
counts: {
breakout: breakouts.length,
pullback: pullbacks.length,
swing: swings.length,
positional: positionals.length,
},
resendId: emailJson?.id || null,
});
} catch (e) {
return res.status(500).json({ ok: false, error: e.message });
}
}