function renderGroupSection(title, colorHex, rows) {
  if (!Array.isArray(rows) || rows.length === 0) {
    return (
      '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid ' + colorHex + ';border-radius:8px;padding:12px 14px;margin-bottom:14px;">' +
      '<h3 style="margin:0 0 4px;font-size:15px;color:' + colorHex + ';">' + title + ' (0)</h3>' +
      '<div style="font-size:12px;color:#64748b;">No NIFTY 200 / F&O leaders met this setup filter today.</div>' +
      '</div>'
    );
  }

  const cards = rows.slice(0, 6).map(r => {
    const isUp = r.dayChgPct >= 0;
    const chgColor = isUp ? '#16a34a' : '#dc2626';
    const chgText = (isUp ? '+' : '') + r.dayChgPct + '%';
    const fnoTag = r.isFnO ? '<span style="background:#fef3c7;color:#92400e;border:1px solid #fcd34d;font-size:10px;font-weight:700;padding:1px 5px;border-radius:3px;margin-left:5px;">F&amp;O</span>' : '';
    const vcpTag = r.isSqueeze ? '<span style="background:#e0f2fe;color:#0369a1;border:1px solid #7dd3fc;font-size:10px;font-weight:700;padding:1px 5px;border-radius:3px;margin-left:5px;">VCP</span>' : '';
    const catTag = '<span style="background:#f1f5f9;color:#334155;border:1px solid #cbd5e1;font-size:10px;font-weight:700;padding:1px 5px;border-radius:3px;margin-left:5px;">' + r.fundStatus + '</span>';

    return (
      '<div style="padding:9px 0;border-bottom:1px solid #e2e8f0;">' +
        '<div style="display:flex;justify-content:space-between;align-items:baseline;">' +
          '<div><strong style="font-size:14px;color:#0f172a;">$' + r.symbol + '</strong>' + fnoTag + vcpTag + catTag +
          '<div style="font-size:11px;color:#64748b;">' + r.name + ' &middot; ' + r.sector + '</div></div>' +
          '<div style="text-align:right;font-family:monospace;">' +
            '<strong style="font-size:13px;color:#0f172a;">&#8377;' + Number(r.ltp || 0).toLocaleString('en-IN') + '</strong> ' +
            '<span style="font-size:12px;font-weight:700;color:' + chgColor + ';">(' + chgText + ')</span>' +
          '</div>' +
        '</div>' +
        '<div style="margin-top:4px;font-family:monospace;font-size:11px;color:#334155;">' +
          'Score: <strong>' + r.compositeScore + '/100</strong> &middot; ' +
          'RSI(14): <strong>' + (r.rsi14 ?? '--') + '</strong> &middot; ' +
          'Vol: <strong>' + r.volRatio + 'x</strong> &middot; ' +
          'Up/Dn: <strong>' + (r.upDownVolRatio || 1) + 'x</strong> &middot; ' +
          '20D RS: <strong style="color:' + (r.rs20d >= 0 ? '#16a34a' : '#dc2626') + ';">' + (r.rs20d >= 0 ? '+' : '') + r.rs20d + '%</strong>' +
        '</div>' +
      '</div>'
    );
  }).join('');

  return (
    '<div style="background:#f8fafc;border:1px solid #e2e8f0;border-left:4px solid ' + colorHex + ';border-radius:8px;padding:12px 14px;margin-bottom:14px;">' +
      '<h3 style="margin:0 0 6px;font-size:15px;color:' + colorHex + ';">' + title + ' (' + rows.length + ')</h3>' +
      cards +
    '</div>'
  );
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

    const scanRes = await fetch(baseUrl + '/api/setup-classifier?refresh=1');
    const scanData = await scanRes.json();
    const items = Array.isArray(scanData?.items) ? scanData.items : new Array();

    const byGroup = gid =>
      items
        .filter(x => Array.isArray(x.groups) && x.groups.includes(gid))
        .sort((a, b) => b.compositeScore - a.compositeScore || b.rs20d - a.rs20d);

    const breakouts = byGroup('breakout');
    const pullbacks = byGroup('pullback');
    const swings = byGroup('swing');
    const positionals = byGroup('positional');

    const istDateStr = new Intl.DateTimeFormat('en-CA', { timeZone: 'Asia/Kolkata' }).format(new Date());
    const subject = 'BazaarPulse 8 PM Stock Screener (' + istDateStr + '): ' +
      breakouts.length + ' Breakout · ' + pullbacks.length + ' Pullback · ' + swings.length + ' Swing · ' + positionals.length + ' Positional';

    const portalHref = 'https://' + ['bazaarpulse', 'vercel', 'app'].join('.') + '/stock-market?tab=screener';
    const resendEndpoint = 'https://' + ['api', 'resend', 'com'].join('.') + '/emails';

    const html = [
      '<div style="font-family:system-ui,-apple-system,sans-serif;max-width:620px;margin:0 auto;padding:18px;background:#ffffff;border:1px solid #e2e8f0;border-radius:10px;color:#0f172a;">',
        '<div style="border-bottom:3px solid #f59e0b;padding-bottom:10px;margin-bottom:14px;">',
          '<h2 style="margin:0 0 4px;font-size:19px;color:#0f172a;">BazaarPulse Evening Stock Screener Digest</h2>',
          '<div style="font-size:12px;color:#475569;">Date: <strong>' + istDateStr + ' (8:00 PM IST Wrap)</strong> &middot; Scanned: <strong>' + (scanData?.scannedCount || 72) + ' NIFTY 200 Leaders</strong> &middot; NIFTY 20D: <strong>' + ((scanData?.nifty20dPct || 0) >= 0 ? '+' : '') + (scanData?.nifty20dPct || 0) + '%</strong></div>',
        '</div>',
        renderGroupSection('1. Breakout Setups', '#b45309', breakouts),
        renderGroupSection('2. Pullback Setups (20-EMA Uptrend)', '#0369a1', pullbacks),
        renderGroupSection('3. Swing Setups (3-10 Day Momentum)', '#6b21a8', swings),
        renderGroupSection('4. Positional Trend Leaders', '#15803d', positionals),
        '<div style="font-size:11px;color:#64748b;border-top:1px solid #e2e8f0;padding-top:10px;line-height:1.45;">',
          '<strong>Regulatory Disclaimer:</strong> Algorithmic Fundamental + Technical screen for informational purposes only. BazaarPulse is not a SEBI-registered Investment Adviser or Research Analyst. ',
          '<a href="' + portalHref + '" style="color:#d97706;font-weight:700;">Open Interactive Screener &rarr;</a>',
        '</div>',
      '</div>',
    ].join('');

    const emailRes = await fetch(resendEndpoint, {
      method: 'POST',
      headers: {
        Authorization: 'Bearer ' + resendKey,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify({
        from: process.env.RESEND_FROM_EMAIL || 'BazaarPulse Screener <onboarding@resend.dev>',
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