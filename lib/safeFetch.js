const hostCooldown = new Map();
const COOLDOWN_MS = 15 * 60 * 1000;

const USER_AGENTS = [
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  'Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.1 Safari/605.1.15',
  'Mozilla/5.0 (X11; Linux x86_64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/130.0.0.0 Safari/537.36',
];

const sleep = ms => new Promise(r => setTimeout(r, ms));

function isBlocked(host) {
  return (hostCooldown.get(host) || 0) > Date.now();
}

function markBlocked(host) {
  if (host) hostCooldown.set(host, Date.now() + COOLDOWN_MS);
}

async function safeFetch(url, opts = {}) {
  let host = '';
  try { host = new URL(url).hostname; } catch {}

  if (!opts.bypassCooldown && isBlocked(host)) {
    throw new Error('Host in 15m anti-block cooldown: ' + host);
  }

  const ua = USER_AGENTS[Math.floor(Math.random() * USER_AGENTS.length)];
  const timeoutMs = opts.timeout || 6500;
  const headers = {
    'User-Agent': ua,
    'Accept': opts.accept || 'application/json, application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
    'Accept-Language': 'en-IN,en-GB;q=0.9,en-US;q=0.8,en;q=0.7',
    ...(opts.headers || {}),
  };

  const res = await fetch(url, {
    signal: AbortSignal.timeout(timeoutMs),
    headers,
  });

  if (res.status === 429 || res.status === 403) {
    markBlocked(host);
    throw new Error('Rate-limited HTTP ' + res.status + ' from ' + host);
  }

  return res;
}

async function pacedMap(items, fn, concurrency = 2, delayMs = 300) {
  const results = [];
  let idx = 0;
  async function worker() {
    while (idx < items.length) {
      const currentIdx = idx++;
      if (currentIdx > 0 && delayMs > 0) {
        await sleep(delayMs + Math.floor(Math.random() * 180));
      }
      try {
        const val = await fn(items[currentIdx], currentIdx);
        results[currentIdx] = { status: 'fulfilled', value: val };
      } catch (reason) {
        results[currentIdx] = { status: 'rejected', reason };
      }
    }
  }
  const workers = Array.from({ length: Math.min(concurrency, items.length) }, () => worker());
  await Promise.all(workers);
  return results;
}

module.exports = { safeFetch, pacedMap, isBlocked, markBlocked, hostCooldown };
