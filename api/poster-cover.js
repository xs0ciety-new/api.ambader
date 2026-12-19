const crypto = require('crypto');

/**
 * Vercel Serverless Proxy — /api/poster-cover
 * Mengambil gambar cover eksternal via Home Server sebagai data URL base64
 * agar canvas 1080x1920 tidak kena CORS taint saat ekspor PNG.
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

  const url = typeof body?.url === 'string' ? body.url.trim() : '';
  if (!url || !/^https?:\/\/.+/i.test(url)) {
    return res.status(400).json({
      success: false,
      error: 'URL cover harus diawali http:// atau https://',
    });
  }

  try {
    const endpointPath = '/api/v1/poster/cover';
    const bodyStr = JSON.stringify({ url });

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
      signal: AbortSignal.timeout(20000),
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

    return res.status(upstreamRes.status || 200).json(json);
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: err.message || 'Gagal menghubungi engine backend',
    });
  }
};
