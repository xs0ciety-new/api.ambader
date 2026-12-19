const crypto = require('crypto');

const ALLOWED_MODES = new Set([
  'templates',
  'job',
  'resolve_queue',
  'import_status',
  'healthz',
  'resolve',
  'import',
]);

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

  const mode = typeof body.mode === 'string' ? body.mode.trim().toLowerCase() : 'templates';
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
    edit: body.edit === true || body.edit === '1',
    url: typeof body.url === 'string' ? body.url.trim().slice(0, 600) : undefined,
    key: typeof body.key === 'string' ? body.key.trim().slice(0, 120) : undefined,
    source_post: body.source_post && typeof body.source_post === 'object' ? body.source_post : undefined,
  };

  // Forward optional user-supplied cookie header without exposing server env
  const headerCookie = req.headers?.['x-tv-cookie'];
  if (typeof headerCookie === 'string' && headerCookie.trim()) {
    payloadBody.cookie = headerCookie.trim().slice(0, 2048);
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
      signal: AbortSignal.timeout(30000),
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

    // Rewrite relative proxy paths to absolute backendUrl
    if (json?.success && Array.isArray(json?.data?.items)) {
      json.data.items = json.data.items.map((item) => {
        if (!item || typeof item !== 'object') return item;
        const copy = { ...item };
        for (const k of ['coverUrl', 'previewUrl', 'previewAv1Url']) {
          if (typeof copy[k] === 'string' && copy[k].startsWith('/')) {
            copy[k] = `${backendUrl}${copy[k]}`;
          }
        }
        return copy;
      });
    }

    return res.status(upstreamRes.status || 200).json(json);
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: err.message || 'Gagal menghubungi engine backend',
    });
  }
};
