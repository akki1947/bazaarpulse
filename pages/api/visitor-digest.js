async function redisPipeline(commands) {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) throw new Error('Upstash Redis credentials not configured');

  const res = await fetch(redisUrl.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + redisToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(commands),
  });
  if (!res.ok) throw new Error('Redis pipeline failed: HTTP ' + res.status);
  return res.json();
}

function parseHashReply(arr) {
  if (!Array.isArray(arr)) return new Array();
  const map = new Map();
  for (let i = 0; i < arr.length; i += 2) {
    const k = String(arr.at(i) || 'Unknown');
    const v = Number(arr.at(i + 1) || 0);
    map.set(k, (map.get(k) || 0) + v);
  }
  return Array.from(map.entries())
    .sort((a, b) => b.at(1) - a.at(1))
    .slice(0, 8);
}

function mergeHashes(hashArrays) {
  const map = new Map();
  for (const arr of hashArrays) {
    if (!Array.isArray(arr)) continue;
    for (let i = 0; i < arr.length; i += 2) {
      const k = String(arr.at(i) || 'Unknown');
      const v = Number(arr.at(i + 1) || 0);
      map.set(k, (map.get(k) || 0) + v);
    }
  }
  return Array.from(map.entries())
    .sort((a, b) => b.at(1) - a.at(1))
    .slice(0, 8);
}

function formatIstDate(d) {
  const yyyy = d.getFullYear();
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const dd = String(d.getDate()).padStart(2, '0');
  return yyyy + '-' + mm + '-' + dd;
}

function renderListHtml(title, rows) {
  if (!rows || rows.length === 0) {
    return '<div style="margin-bottom:14px;"><strong>' + title + ':</strong> <span style="color:#64748b;">No recorded visits yet</span></div>';
  }
  const items = rows.map(([k, v]) => '<li style="margin:3px 0;"><strong>' + k + '</strong>: ' + v + '</li>').join('');
  return '<div style="margin-bottom:14px;"><div style="font-weight:700;margin-bottom:4px;">' + title + '</div><ul style="margin:0;padding-left:18px;">' + items + '</ul></div>';
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  const authHeader = String(req.headers['authorization'] || '');
  const queryKey = String(req.query?.key || '');
  const expectedSecret = process.env.CRON_SECRET || process.env.REFRESH_SECRET || '';

  if (expectedSecret && authHeader !== ('Bearer ' + expectedSecret) && queryKey !== expectedSecret) {
    return res.status(401).json({ ok: false, error: 'Unauthorized digest trigger' });
  }

  const resendKey = process.env.RESEND_API_KEY;
  const reportEmail = process.env.REPORT_EMAIL;
  if (!resendKey || !reportEmail) {
    return res.status(400).json({ ok: false, error: 'Missing RESEND_API_KEY or REPORT_EMAIL env vars' });
  }

  try {
    const nowIst = new Date(new Date().toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
    // Report on the completed day (yesterday if triggered shortly after midnight IST, or today if triggered late evening)
    const targetDate = new Date(nowIst);
    if (nowIst.getHours() < 6) {
      targetDate.setDate(targetDate.getDate() - 1);
    }

    const dayKey = formatIstDate(targetDate);
    const isSunday = targetDate.getDay() === 0;
    const isMonthEnd = new Date(targetDate.getFullYear(), targetDate.getMonth(), targetDate.getDate() + 1).getDate() === 1;
    const monthKey = dayKey.slice(0, 7);

    // Build last 7 days keys for weekly trend
    const last7Keys = new Array();
    for (let i = 0; i < 7; i++) {
      const d = new Date(targetDate);
      d.setDate(d.getDate() - i);
      last7Keys.push(formatIstDate(d));
    }

    const cmds = [
      ['GET', 'bp:hits:total'],
      ['GET', 'bp:hits:day:' + dayKey],
      ['PFCOUNT', 'bp:uniq:day:' + dayKey],
      ['HGETALL', 'bp:country:day:' + dayKey],
      ['HGETALL', 'bp:city:day:' + dayKey],
      ['HGETALL', 'bp:browser:day:' + dayKey],
      ['GET', 'bp:hits:month:' + monthKey],
      ['PFCOUNT', 'bp:uniq:month:' + monthKey],
      ['HGETALL', 'bp:country:month:' + monthKey],
      ['HGETALL', 'bp:city:month:' + monthKey],
      ['HGETALL', 'bp:browser:month:' + monthKey],
      ...last7Keys.map(k => ['GET', 'bp:hits:day:' + k]),
      ...last7Keys.map(k => ['PFCOUNT', 'bp:uniq:day:' + k]),
...last7Keys.map(k => ['HGETALL', 'bp:country:day:' + k]),
];
const replies = await redisPipeline(cmds);
const val = idx => replies.at(idx)?.result;
const totalAllTime = Number(val(0) || 0);
const dayHits = Number(val(1) || 0);
const dayUniq = Number(val(2) || 0);
const dayCountries = parseHashReply(val(3));
const dayCities = parseHashReply(val(4));
const dayBrowsers = parseHashReply(val(5));
const monthHits = Number(val(6) || 0);
const monthUniq = Number(val(7) || 0);
const monthCountries = parseHashReply(val(8));
const monthCities = parseHashReply(val(9));
const monthBrowsers = parseHashReply(val(10));
let weekHits = 0;
const dailyTrendRows = new Array();
const weekCountryHashes = new Array();
for (let i = 0; i < 7; i++) {
const h = Number(val(11 + i) || 0);
const u = Number(val(18 + i) || 0);
weekHits += h;
dailyTrendRows.push(last7Keys.at(i) + ': ' + u + ' unique (' + h + ' views)');
weekCountryHashes.push(val(25 + i));
}
const weekCountries = mergeHashes(weekCountryHashes);
const periodTags = ['Daily'];
if (isSunday || req.query.weekly === '1') periodTags.push('Weekly');
if (isMonthEnd || req.query.monthly === '1') periodTags.push('Monthly');
const subject = 'BazaarPulse ' + periodTags.join(' + ') + ' Visitor Trend (' + dayKey + ')';
let html = '';
html += 'BazaarPulse Visitor Trend Report';
html += 'Date: ' + dayKey + ' (IST) · All-Time Tracked Views: ' + totalAllTime.toLocaleString('en-IN') + '';
html += '';
html += '1. Daily Summary (' + dayKey + ')';
html += 'Unique Visitors: ' + dayUniq + '  |  Pageviews: ' + dayHits + '';
html += renderListHtml('Top Countries', dayCountries);
html += renderListHtml('Top Cities', dayCities);
html += renderListHtml('Browsers', dayBrowsers);
html += '';
html += '';
html += '2. 7-Day Rolling Trend' + (isSunday ? ' (Weekly Wrap-Up)' : '') + '';
html += '7-Day Total Pageviews: ' + weekHits + '';
html += '' + dailyTrendRows.map(r => '' + r + '').join('') + '';
if (isSunday || req.query.weekly === '1') {
html += renderListHtml('7-Day Top Countries', weekCountries);
}
html += '';
if (isMonthEnd || req.query.monthly === '1') {
html += '';
html += '3. Monthly Summary (' + monthKey + ')';
html += 'Monthly Unique Visitors: ' + monthUniq + '  |  Monthly Pageviews: ' + monthHits + '';
html += renderListHtml('Monthly Top Countries', monthCountries);
html += renderListHtml('Monthly Top Cities', monthCities);
html += renderListHtml('Monthly Browsers', monthBrowsers);
html += '';
}
html += 'Privacy Note: Visitor uniqueness uses salted SHA-256 hashes; raw IP addresses are never stored. Open BazaarPulse';
html += '';
const emailRes = await fetch('resend.com', {
method: 'POST',
headers: {
Authorization: 'Bearer ' + resendKey,
'Content-Type': 'application/json',
},
body: JSON.stringify({
from: process.env.RESEND_FROM_EMAIL || 'BazaarPulse Analytics onboarding@resend.dev',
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
daily: { unique: dayUniq, views: dayHits },
weeklyViews: weekHits,
monthly: { unique: monthUniq, views: monthHits },
resendId: emailJson?.id || null,
});
} catch (e) {
return res.status(500).json({ ok: false, error: e.message });
}
}