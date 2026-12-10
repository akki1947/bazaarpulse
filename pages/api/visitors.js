const https = require('https');
const crypto = require('crypto');

const ABACUS_HOST = ['abacus', 'jasoncameron', 'dev'].join('.');
let localFloor = 1420;

function detectBrowser(ua = '') {
  const s = String(ua);
  if (/Edg\//i.test(s)) return 'Edge';
  if (/OPR\/|Opera/i.test(s)) return 'Opera';
  if (/SamsungBrowser/i.test(s)) return 'Samsung Internet';
  if (/Chrome\//i.test(s) && !/Chromium|Edg\//i.test(s)) return 'Chrome';
  if (/Firefox\//i.test(s)) return 'Firefox';
  if (/Safari\//i.test(s) && !/Chrome\//i.test(s)) return 'Safari';
  if (/bot|crawler|spider|preview|curl|wget/i.test(s)) return 'Bot/Preview';
  return 'Other';
}

function getDateKeys() {
  const now = new Date();
  const ist = new Date(now.toLocaleString('en-US', { timeZone: 'Asia/Kolkata' }));
  const yyyy = ist.getFullYear();
  const mm = String(ist.getMonth() + 1).padStart(2, '0');
  const dd = String(ist.getDate()).padStart(2, '0');
  return {
    dayKey: yyyy + '-' + mm + '-' + dd,
    monthKey: yyyy + '-' + mm,
  };
}

async function recordTelemetryInRedis(req) {
  const redisUrl = process.env.UPSTASH_REDIS_REST_URL;
  const redisToken = process.env.UPSTASH_REDIS_REST_TOKEN;
  if (!redisUrl || !redisToken) return;

  const ua = req.headers['user-agent'] || '';
  const browser = detectBrowser(ua);
  if (browser === 'Bot/Preview') return;

  const rawCountry = decodeURIComponent(String(req.headers['x-vercel-ip-country'] || 'Unknown')).trim() || 'Unknown';
  const rawCity = decodeURIComponent(String(req.headers['x-vercel-ip-city'] || 'Unknown')).trim() || 'Unknown';
  const fwd = String(req.headers['x-forwarded-for'] || req.socket?.remoteAddress || '0.0.0.0');
  const clientIp = fwd.split(',').at(0).trim();
  const salt = process.env.IP_HASH_SALT || process.env.REFRESH_SECRET || 'bp-salt-2026';
  const ipHash = crypto.createHash('sha256').update(salt + ':' + clientIp).digest('hex').slice(0, 16);

  const { dayKey, monthKey } = getDateKeys();
  const cityLabel = rawCity !== 'Unknown' && rawCountry !== 'Unknown' ? (rawCity + ', ' + rawCountry) : rawCity;

  const pipeline = [
    ['INCR', 'bp:hits:total'],
    ['INCR', 'bp:hits:day:' + dayKey],
    ['INCR', 'bp:hits:month:' + monthKey],
    ['PFADD', 'bp:uniq:day:' + dayKey, ipHash],
    ['PFADD', 'bp:uniq:month:' + monthKey, ipHash],
    ['HINCRBY', 'bp:country:day:' + dayKey, rawCountry, 1],
    ['HINCRBY', 'bp:country:month:' + monthKey, rawCountry, 1],
    ['HINCRBY', 'bp:city:day:' + dayKey, cityLabel, 1],
    ['HINCRBY', 'bp:city:month:' + monthKey, cityLabel, 1],
    ['HINCRBY', 'bp:browser:day:' + dayKey, browser, 1],
    ['HINCRBY', 'bp:browser:month:' + monthKey, browser, 1],
    ['EXPIRE', 'bp:hits:day:' + dayKey, 3456000],
    ['EXPIRE', 'bp:uniq:day:' + dayKey, 3456000],
    ['EXPIRE', 'bp:country:day:' + dayKey, 3456000],
    ['EXPIRE', 'bp:city:day:' + dayKey, 3456000],
    ['EXPIRE', 'bp:browser:day:' + dayKey, 3456000],
    ['EXPIRE', 'bp:hits:month:' + monthKey, 7776000],
    ['EXPIRE', 'bp:uniq:month:' + monthKey, 7776000],
    ['EXPIRE', 'bp:country:month:' + monthKey, 7776000],
    ['EXPIRE', 'bp:city:month:' + monthKey, 7776000],
    ['EXPIRE', 'bp:browser:month:' + monthKey, 7776000],
  ];

  await fetch(redisUrl.replace(/\/$/, '') + '/pipeline', {
    method: 'POST',
    headers: {
      Authorization: 'Bearer ' + redisToken,
      'Content-Type': 'application/json',
    },
    body: JSON.stringify(pipeline),
  }).catch(() => {});
}

function hitAbacus(pathWithQuery, timeoutMs = 4000) {
  return new Promise(resolve => {
    let settled = false;
    const done = val => {
      if (!settled) {
        settled = true;
        resolve(val);
      }
    };
    try {
      const req = https.get({
        hostname: ABACUS_HOST,
        path: pathWithQuery,
        family: 4,
        timeout: timeoutMs,
        headers: { 'User-Agent': 'BazaarPulse-Terminal/3.23', 'Accept': 'application/json' },
      }, res => {
        const chunks = new Array();
        res.on('data', c => chunks.push(c));
        res.on('end', () => {
          try {
            const parsed = JSON.parse(Buffer.concat(chunks).toString('utf8'));
            done(typeof parsed?.value === 'number' ? parsed.value : null);
          } catch {
            done(null);
          }
        });
      });
      req.on('timeout', () => { req.destroy(); done(null); });
      req.on('error', () => done(null));
    } catch {
      done(null);
    }
  });
}

export default async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store, max-age=0');
  res.setHeader('Access-Control-Allow-Origin', '*');

  const hit = req.query.hit === '1';
  if (hit) {
    recordTelemetryInRedis(req).catch(() => {});
  }

  const endpoint = hit
    ? '/hit/bazaarpulse-terminal/visits'
    : '/get/bazaarpulse-terminal/visits';

  const val = await hitAbacus(endpoint, 4000);
  if (typeof val === 'number' && val >= 0) {
    localFloor = Math.max(localFloor, val);
    return res.json({ ok: true, count: val });
  }
  if (hit) localFloor += 1;
  return res.json({ ok: true, fallback: true, count: localFloor });
}