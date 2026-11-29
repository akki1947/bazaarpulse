let cache = { data: null, ts: 0 };
const TTL = 6 * 60 * 60 * 1000;

function fmtNum(n) {
  if (!n || isNaN(n)) return 'N/A';
  if (n >= 1e6) return (n / 1e6).toFixed(1) + 'M+';
  if (n >= 1e3) return Math.round(n / 1e3) + 'K+';
  return String(n);
}

async function fetchUnhcrTotals() {
  const year = new Date().getFullYear() - 1;
  const url = ['https:/', 'api.unhcr.org', 'population', 'v1', 'population', '?limit=50&year=' + year + '&coo_all=true'].join('/');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
  if (!res.ok) throw new Error('UNHCR ' + res.status);
  const json = await res.json();
  const items = json?.items || [];

  const targetCountries = [
    { iso: 'SYR', label: 'Syria Crisis' },
    { iso: 'UKR', label: 'Russia–Ukraine War' },
    { iso: 'SDN', label: 'Sudan Civil War' },
    { iso: 'MMR', label: 'Myanmar Civil War' },
    { iso: 'PSE', label: 'Palestine / Gaza' },
    { iso: 'AFG', label: 'Afghanistan Crisis' },
  ];

  const byCountry = [];
  for (const tc of targetCountries) {
    const match = items.find(r => r.coo_iso === tc.iso);
    if (match) {
      const ref = Number(match.refugees || 0) + Number(match.asylum_seekers || 0);
      const idp = Number(match.idps || 0);
      byCountry.push({
        id: tc.iso,
        region: tc.label,
        displaced: fmtNum(ref + idp),
        refugees: fmtNum(ref),
        idps: fmtNum(idp),
        year: match.year || year,
        source: 'UNHCR PopStats API',
        url: ['https:/', 'www.unhcr.org', 'refugee-statistics'].join('/'),
      });
    }
  }
  return { year, byCountry };
}

async function fetchReliefWebReports() {
  const url = ['https:/', 'api.reliefweb.int', 'v1', 'reports?appname=bazaarpulse&limit=8&preset=latest&query[value]=casualties+OR+displaced+OR+humanitarian+crisis'].join('/');
  const res = await fetch(url, { signal: AbortSignal.timeout(8000) });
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
  res.setHeader('Cache-Control', 'public, s-maxage=3600, stale-while-revalidate=7200');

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