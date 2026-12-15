const crypto = require('crypto');

/**
 * Vercel Serverless Proxy — /api/extract
 * Menyimpan API_SIGNING_SECRET & BACKEND_URL aman di server Vercel (tidak pernah bocor ke browser/DevTools).
 *
 * Environment Variables wajib di Vercel Dashboard:
 *   BACKEND_URL        = https://api.ambader.web.id
 *   API_SIGNING_SECRET = <samakan dengan .env di home server>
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

  const url = body && typeof body.url === 'string' ? body.url.trim() : '';
  if (!/^https?:\/\/.+/i.test(url)) {
    return res.status(400).json({
      success: false,
      error: 'URL tidak valid. Harus diawali http:// atau https://',
    });
  }

  try {
    const endpointPath = '/api/v1/extract';
    const bodyObj = { url };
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
        'Origin': 'https://ambader.web.id',
        'Referer': 'https://ambader.web.id/',
        'User-Agent': req.headers['user-agent'] || 'AmbaDer-Web/1.0',
        'X-Amba-Timestamp': ts,
        'X-Amba-Nonce': nonce,
        'X-Amba-Signature': sig,
        ...(req.headers['x-amba-turnstile']
          ? { 'X-Amba-Turnstile': req.headers['x-amba-turnstile'] }
          : {}),
      },
      body: bodyStr,
      signal: AbortSignal.timeout(45000),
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
        error: json.error || 'Gagal mengekstrak media',
      });
    }

    // Ubah path relatif menjadi URL stream penuh agar file > 4.5MB tetap bisa diunduh tanpa limit Vercel
    const data = json.data || {};
    if (data.thumbnail && data.thumbnail.startsWith('/')) {
      data.thumbnail = `${backendUrl}${data.thumbnail}`;
    }
    if (Array.isArray(data.formats)) {
      data.formats = data.formats.map((f) => ({
        ...f,
        streamUrl: f.streamPath && f.streamPath.startsWith('/') ? `${backendUrl}${f.streamPath}` : null,
        streamPath: undefined,
      }));
    }

    return res.status(200).json({
      success: true,
      engine: 'AmbaDer',
      data,
    });
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: err.message || 'Gagal menghubungi engine backend',
    });
  }
};
