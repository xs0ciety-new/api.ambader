const crypto = require('crypto');

const ALLOWED_ACTIONS = new Set([
  'profesi',
  'captcha_search',
  'search',
  'captcha_detail',
  'detail',
  'satusehat',
]);

/**
 * Vercel Serverless Proxy — /api/dokter
 * Meneruskan permintaan cek dokter (KKI dengan captcha manual user + SATUSEHAT SDMK)
 * ke Home Server dengan HMAC-SHA256. Zero secret di browser.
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

  const action = typeof body?.action === 'string' ? body.action.trim() : '';
  if (!ALLOWED_ACTIONS.has(action)) {
    return res.status(400).json({
      success: false,
      error: 'Action tidak valid',
    });
  }

  const forwardBody = { action };
  if (typeof body?.sessionId === 'string') forwardBody.sessionId = body.sessionId.trim().slice(0, 64);
  if (typeof body?.nama === 'string') forwardBody.nama = body.nama.trim().slice(0, 100);
  if (body?.profesi !== undefined) forwardBody.profesi = String(body.profesi).trim().slice(0, 16);
  if (typeof body?.captcha === 'string') forwardBody.captcha = body.captcha.trim().slice(0, 16);
  if (typeof body?.id === 'string') forwardBody.id = body.id.trim().slice(0, 128);
  if (typeof body?.noStr === 'string') forwardBody.noStr = body.noStr.trim().slice(0, 40);

  try {
    const endpointPath = '/api/v1/dokter';
    const bodyStr = JSON.stringify(forwardBody);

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
      signal: AbortSignal.timeout(25000),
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
