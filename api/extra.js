'use strict';

const crypto = require('crypto');

const ALLOWED_MODES = new Set([
  'alightmotion',
  'apk',
  'apple_search',
  'apple_download',
  'douyin',
]);

function absProxyUrl(backendUrl, val) {
  if (typeof val === 'string' && val.startsWith('/')) {
    return `${backendUrl}${val}`;
  }
  return val;
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  const backendUrl = (process.env.BACKEND_URL || '').replace(/\/+$/, '');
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

  const mode = typeof body?.mode === 'string' ? body.mode.trim().toLowerCase() : '';
  const query = typeof body?.query === 'string' ? body.query.trim().slice(0, 1000) : '';

  if (!ALLOWED_MODES.has(mode)) {
    return res.status(400).json({ success: false, error: 'Mode tidak valid' });
  }
  if (!query) {
    return res.status(400).json({ success: false, error: 'Input/link wajib diisi' });
  }

  try {
    const endpointPath = '/api/v1/extra';
    const bodyStr = JSON.stringify({ mode, query });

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
      signal: AbortSignal.timeout(60000),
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
      const d = json.data;
      if (d.downloadUrl) d.downloadUrl = absProxyUrl(backendUrl, d.downloadUrl);
      if (d.iconUrl) d.iconUrl = absProxyUrl(backendUrl, d.iconUrl);
      if (d.coverUrl) d.coverUrl = absProxyUrl(backendUrl, d.coverUrl);
      if (d.audioUrl) d.audioUrl = absProxyUrl(backendUrl, d.audioUrl);
      if (d.videoUrl) d.videoUrl = absProxyUrl(backendUrl, d.videoUrl);
      if (Array.isArray(d.items)) {
        d.items = d.items.map((it) => ({
          ...it,
          thumbUrl: it.thumbUrl ? absProxyUrl(backendUrl, it.thumbUrl) : null,
          previewUrl: it.previewUrl ? absProxyUrl(backendUrl, it.previewUrl) : null,
        }));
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
