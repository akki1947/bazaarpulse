const { safeFetch } = require('../../lib/safeFetch');

let cache = { data: null, ts: 0 };
const TTL = 72 * 60 * 60 * 1000;

function fmtNum(n) {
  if (!n || isNaN(n)) return '0';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M+';
  if (n >= 1e3) return Math.round(n / 1e3) + 'K+';
  return String(n);
}

async function fetchUnhcrTotals() {
  const currentYear = new Date().getFullYear();
  let items = [];
  let usedYear = currentYear - 1;

  for (const yr of [currentYear - 1, currentYear - 2]) {
    const url = ['https:/', 'api.unhcr.org', 'population', 'v1', 'population', '?limit=300&year=' + yr + '&coo_all=true'].join('/');
    const res = await safeFetch(url, { timeout: 9000 });
    if (res.ok) {
      const json = await res.json();
      if (json?.items?.length > 10) {
        items = json.items;
        usedYear = yr;
        break;
      }
    }
  }

  let globalRefugees = 0;
  let globalIdps = 0;
  for (const row of items) {
    globalRefugees += Number(row.refugees || 0) + Number(row.asylum_seekers || 0);
    globalIdps += Number(row.idps || 0);
  }

  const targetCountries = [
    { iso: 'UKR', label: 'Russia–Ukraine War' },
    { iso: 'SDN', label: 'Sudan Civil War' },
    { iso: 'SYR', label: 'Syria & Levant Crisis' },
    { iso: 'PSE', label: 'Israel–Gaza–Palestine' },
    { iso: 'MMR', label: 'Myanmar Civil War' },
    { iso: 'AFG', label: 'Afghanistan Crisis' },
    { iso: 'COD', label: 'DR Congo Conflict' },
    { iso: 'LBN', label: 'Lebanon / West Asia' },
  ];

  const byCountry = [];
  for (const tc of targetCountries) {
    const match = items.find(r => r.coo_iso === tc.iso);
    if (match) {
      const ref = Number(match.refugees || 0) + Number(match.asylum_seekers || 0);
      const idp = Number(match.idps || 0);
      if (ref + idp > 0) {
        byCountry.push({
          id: tc.iso,
          region: tc.label,
          displaced: fmtNum(ref + idp),
          refugees: fmtNum(ref),
          idps: fmtNum(idp),
          year: match.year || usedYear,
          source: 'UNHCR PopStats',
          url: ['https:/', 'www.unhcr.org', 'refugee-statistics'].join('/'),
        });
      }
    }
  }

  return {
    year: usedYear,
    globalTotal: globalRefugees + globalIdps > 0 ? fmtNum(globalRefugees + globalIdps) : null,
    globalRefugees: globalRefugees > 0 ? fmtNum(globalRefugees) : null,
    globalIdps: globalIdps > 0 ? fmtNum(globalIdps) : null,
    byCountry,
  };
}

async function fetchReliefWebReports() {
  const url = ['https:/', 'api.reliefweb.int', 'v2', 'reports?appname=bazaarpulse&limit=6&preset=latest&query[value]=casualties+OR+killed+OR+displaced+OR+humanitarian'].join('/');
  const res = await safeFetch(url, { timeout: 8000 });
  if (!res.ok) throw new Error('ReliefWeb ' + res.status);
  const json = await res.json();
  return (json?.data || []).map(item => ({
    id: item.id,
    title: item.fields?.title || 'UN OCHA Situation Update',
    date: item.fields?.date?.created || new Date().toISOString(),
    source: item.fields?.source?.at(0)?.name || 'UN OCHA / ReliefWeb',
    country: item.fields?.primary_country?.name || 'Global',
    url: item.fields?.url || ['https:/', 'reliefweb.int'].join('/'),
  }));
}

export default async function handler(req, res) {
  res.setHeader('Access-Control-Allow-Origin', '*');
  res.setHeader('Cache-Control', 'public, s-maxage=259200, stale-while-revalidate=604800');

  const now = Date.now();
  if (req.query.refresh !== '1' && cache.data && now - cache.ts < TTL) {
    return res.json({ ok: true, cached: true, ...cache.data });
  }

  const [unhcr, reports] = await Promise.all([
    fetchUnhcrTotals().catch(() => ({ year: null, byCountry: [] })),
    fetchReliefWebReports().catch(() => []),
  ]);

  const data = { unhcr, reports, updatedAt: new Date().toISOString() };
  if (unhcr.byCountry.length > 0 || reports.length > 0) {
    cache = { data, ts: now };
  }
  return res.json({ ok: true, cached: false, ...data });
}
