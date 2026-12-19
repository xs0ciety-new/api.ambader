const crypto = require('crypto');

const ALLOWED_MODES = new Set([
  'create',
  'templates',
  'job',
  'blueprint',
  'package',
  'resolve_queue',
  'import_status',
  'render_status',
  'healthz',
  'resolve',
  'import',
]);

function prefixProxyUrl(val, backendUrl) {
  return typeof val === 'string' && val.startsWith('/') ? `${backendUrl}${val}` : val;
}

function rewriteItemUrls(item, backendUrl) {
  if (!item || typeof item !== 'object') return item;
  const copy = { ...item };
  for (const k of ['coverUrl', 'previewUrl', 'previewAv1Url']) {
    if (k in copy) copy[k] = prefixProxyUrl(copy[k], backendUrl);
  }
  return copy;
}

function rewriteBlueprintUrls(bp, backendUrl) {
  if (!bp || typeof bp !== 'object') return bp;
  const copy = { ...bp };
  copy.coverUrl = prefixProxyUrl(copy.coverUrl, backendUrl);
  copy.previewUrl = prefixProxyUrl(copy.previewUrl, backendUrl);
  if (Array.isArray(copy.slots)) {
    copy.slots = copy.slots.map((s) =>
      s && typeof s === 'object' ? { ...s, placeholderUrl: prefixProxyUrl(s.placeholderUrl, backendUrl) } : s
    );
  }
  if (Array.isArray(copy.audioUrls)) {
    copy.audioUrls = copy.audioUrls.map((a) =>
      a && typeof a === 'object' ? { ...a, url: prefixProxyUrl(a.url, backendUrl) } : a
    );
  }
  return copy;
}

/**
 * Vercel Serverless Proxy — /api/templateviral
 * Meneruskan permintaan TemplateViral ke Home Server dengan HMAC-SHA256.
 */
module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const backendUrl = (process.env.BACKEND_URL || '').replace(/\/$/, '');
  const signingSecret = process.env.API_SIGNING_SECRET || '';

  if (!backendUrl || !signingSecret) {
    return res.status(500).json({
      success: false,
      error: 'Konfigurasi server belum lengkap (BACKEND_URL / API_SIGNING_SECRET)',
    });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }
  if (!body || typeof body !== 'object') {
    body = {};
  }

  const mode = typeof body.mode === 'string' ? body.mode.trim().toLowerCase() : 'create';
  if (!ALLOWED_MODES.has(mode)) {
    return res.status(400).json({
      success: false,
      error: `Mode '${mode}' tidak valid`,
      availableModes: Array.from(ALLOWED_MODES),
    });
  }

  const payloadBody = {
    mode,
    kind: typeof body.kind === 'string' ? body.kind.trim().slice(0, 32) : undefined,
    seed: body.seed !== undefined ? String(body.seed).slice(0, 32) : undefined,
    limit: body.limit !== undefined ? Number(body.limit) : undefined,
    mine: typeof body.mine === 'string' ? body.mine.trim().slice(0, 32) : undefined,
    app: typeof body.app === 'string' ? body.app.trim().slice(0, 40) : undefined,
    q: typeof body.q === 'string' ? body.q.trim().slice(0, 120) : undefined,
    cursor: body.cursor !== undefined && body.cursor !== null ? String(body.cursor).slice(0, 120) : undefined,
    pageParam: typeof body.pageParam === 'string' ? body.pageParam.trim().slice(0, 32) : undefined,
    id: typeof body.id === 'string' || typeof body.id === 'number' ? String(body.id).trim().slice(0, 120) : undefined,
    packageId: typeof body.packageId === 'string' || typeof body.packageId === 'number' ? String(body.packageId).trim().slice(0, 120) : undefined,
    edit: body.edit === true || body.edit === '1',
    url: typeof body.url === 'string' ? body.url.trim().slice(0, 600) : undefined,
    key: typeof body.key === 'string' ? body.key.trim().slice(0, 120) : undefined,
    autoImport: body.autoImport === undefined ? undefined : Boolean(body.autoImport),
    includeBlueprint: body.includeBlueprint === undefined ? undefined : Boolean(body.includeBlueprint),
    maxPolls: body.maxPolls !== undefined ? Number(body.maxPolls) : undefined,
    pollIntervalMs: body.pollIntervalMs !== undefined ? Number(body.pollIntervalMs) : undefined,
    source_post: body.source_post && typeof body.source_post === 'object' ? body.source_post : undefined,
  };

  const headerCookie = req.headers?.['x-tv-cookie'];
  if (typeof headerCookie === 'string' && headerCookie.trim()) {
    payloadBody.cookie = headerCookie.trim().slice(0, 2048);
  }
  const visitorCookie = req.headers?.['x-tv-visitor'];
  if (typeof visitorCookie === 'string' && visitorCookie.trim()) {
    payloadBody.visitorCookie = visitorCookie.trim().slice(0, 1024);
  }
  const guestCookie = req.headers?.['x-tv-guest'];
  if (typeof guestCookie === 'string' && guestCookie.trim()) {
    payloadBody.guestCookie = guestCookie.trim().slice(0, 1024);
  }

  try {
    const endpointPath = '/api/v1/templateviral';
    const bodyStr = JSON.stringify(payloadBody);

    const ts = String(Date.now());
    const nonce = crypto.randomBytes(12).toString('hex');
    const bodyHash = crypto.createHash('sha256').update(bodyStr).digest('hex');
    const payload = `POST:${endpointPath}:${ts}:${nonce}:${bodyHash}`;
    const sig = crypto.createHmac('sha256', signingSecret).update(payload).digest('hex');

    const upstreamRes = await fetch(`${backendUrl}${endpointPath}`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        Origin: 'https://ambader.web.id',
        Referer: 'https://ambader.web.id/',
        'User-Agent': req.headers['user-agent'] || 'AmbaDer-Web/1.0',
        'X-Amba-Timestamp': ts,
        'X-Amba-Nonce': nonce,
        'X-Amba-Signature': sig,
      },
      body: bodyStr,
      signal: AbortSignal.timeout(40000),
    });

    const rawText = await upstreamRes.text();
    let json;
    try {
      json = JSON.parse(rawText);
    } catch {
      return res.status(upstreamRes.status || 502).json({
        success: false,
        error: `Backend mengembalikan respons non-JSON (HTTP ${upstreamRes.status})`,
      });
    }

    if (json?.success && json.data) {
      if (Array.isArray(json.data.items)) {
        json.data.items = json.data.items.map((item) => rewriteItemUrls(item, backendUrl));
      }
      if (json.data.template) {
        json.data.template = rewriteItemUrls(json.data.template, backendUrl);
      }
      if (json.data.blueprint) {
        json.data.blueprint = rewriteBlueprintUrls(json.data.blueprint, backendUrl);
      }
    }

    return res.status(upstreamRes.status || 200).json(json);
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: err.message || 'Gagal menghubungi engine backend',
    });
  }
};
