const crypto = require('crypto');

/**
 * Vercel Serverless Proxy — /api/faceswap
 * Zero-secret in browser: menandatangani request ke home server dengan HMAC-SHA256.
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
      error: 'Konfigurasi server belum lengkap',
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

  const { sourceBase64, targetBase64 } = body || {};
  const validImg = (s) => typeof s === 'string' && /^data:image\/(jpeg|jpg|png|webp);base64,[A-Za-z0-9+/=]+$/i.test(s);

  if (!validImg(sourceBase64) || !validImg(targetBase64)) {
    return res.status(400).json({
      success: false,
      error: 'Butuh 2 gambar valid (sourceBase64 & targetBase64)',
    });
  }

  try {
    const endpointPath = '/api/v1/faceswap';
    const bodyObj = { sourceBase64, targetBase64 };
    const bodyStr = JSON.stringify(bodyObj);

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
      signal: AbortSignal.timeout(55000),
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

    if (!upstreamRes.ok || !json.success) {
      return res.status(upstreamRes.status || 502).json({
        success: false,
        error: json.error || 'Face swap gagal',
      });
    }

    return res.status(200).json({
      success: true,
      engine: 'AmbaDer',
      data: json.data,
    });
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: err.message || 'Gagal menghubungi engine backend',
    });
  }
};
