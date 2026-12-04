const https = require('https');

const ABACUS_HOST = ['abacus', 'jasoncameron', 'dev'].join('.');
let localFloor = 1420;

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
        headers: { 'User-Agent': 'BazaarPulse-Terminal/3.17', 'Accept': 'application/json' },
      }, res => {
        const chunks = [];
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