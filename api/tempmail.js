/**
 * Vercel Serverless Proxy — /api/tempmail
 * Menghindari CORS / pemblokiran browser saat mengakses api.mail.tm.
 */

const TM_API = 'https://api.mail.tm';

function genCreds(domain) {
  const hex = Array.from({ length: 8 }, () => Math.floor(Math.random() * 16).toString(16)).join('');
  const num = Math.floor(Math.random() * 90) + 10;
  const chars = 'abcdefghijklmnopqrstuvwxyzABCDEFGHIJKLMNOPQRSTUVWXYZ0123456789!@#$%';
  let pwd = '';
  for (let i = 0; i < 14; i++) pwd += chars[Math.floor(Math.random() * chars.length)];
  return { address: `${hex}${num}@${domain}`, password: pwd };
}

async function tmFetch(path, opts = {}) {
  const res = await fetch(`${TM_API}${path}`, {
    ...opts,
    headers: {
      accept: 'application/json',
      'user-agent': 'AmbaDer-Mail/1.0',
      ...(opts.headers || {}),
    },
    signal: AbortSignal.timeout(15000),
  });
  const text = await res.text();
  let data = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    data = { raw: text };
  }
  return { ok: res.ok, status: res.status, data };
}

module.exports = async function handler(req, res) {
  res.setHeader('Cache-Control', 'no-store');

  if (req.method !== 'POST') {
    return res.status(405).json({ success: false, error: 'Method not allowed' });
  }

  let body = req.body;
  if (typeof body === 'string') {
    try {
      body = JSON.parse(body);
    } catch {
      body = {};
    }
  }

  const { action, token, id } = body || {};

  try {
    if (action === 'create') {
      const domRes = await tmFetch('/domains?page=1');
      if (!domRes.ok) {
        return res.status(502).json({ success: false, error: `Gagal memuat domain (HTTP ${domRes.status})` });
      }
      const members = Array.isArray(domRes.data) ? domRes.data : domRes.data['hydra:member'] || [];
      const active = members.filter((d) => d && d.isActive !== false && d.is_active !== false);
      if (!active.length) {
        return res.status(502).json({ success: false, error: 'Tidak ada domain email aktif' });
      }

      const domain = active[0].domain;
      for (let attempt = 1; attempt <= 5; attempt++) {
        const { address, password } = genCreds(domain);
        const reg = await tmFetch('/accounts', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ address, password }),
        });
        if (!reg.ok) continue;

        const login = await tmFetch('/token', {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({ address, password }),
        });
        if (!login.ok || !login.data?.token) continue;

        return res.status(200).json({
          success: true,
          data: {
            email: address,
            password,
            token: login.data.token,
            id: login.data.id,
          },
        });
      }
      return res.status(502).json({ success: false, error: 'Gagal membuat akun email sementara' });
    }

    if (!token || typeof token !== 'string') {
      return res.status(400).json({ success: false, error: 'Token sesi email tidak valid' });
    }

    if (action === 'inbox') {
      const r = await tmFetch('/messages?page=1', {
        headers: { authorization: `Bearer ${token}` },
      });
      if (r.status === 401) {
        return res.status(401).json({ success: false, error: 'Sesi kedaluwarsa' });
      }
      if (!r.ok) {
        return res.status(502).json({ success: false, error: `Gagal memuat inbox (HTTP ${r.status})` });
      }
      const messages = Array.isArray(r.data) ? r.data : r.data['hydra:member'] || [];
      return res.status(200).json({ success: true, data: { messages } });
    }

    if (action === 'read') {
      if (!id || typeof id !== 'string') {
        return res.status(400).json({ success: false, error: 'ID pesan wajib diisi' });
      }
      const r = await tmFetch(`/messages/${encodeURIComponent(id)}`, {
        headers: { authorization: `Bearer ${token}` },
      });
      if (!r.ok) {
        return res.status(502).json({ success: false, error: `Gagal membaca pesan (HTTP ${r.status})` });
      }
      const m = r.data || {};
      let msgBody = m.text || '';
      if (!msgBody && m.html) {
        const raw = Array.isArray(m.html) ? m.html.join('') : m.html;
        msgBody = raw.replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim();
      }
      return res.status(200).json({
        success: true,
        data: {
          id: m.id,
          subject: m.subject || '(tanpa subjek)',
          from: m.from || {},
          createdAt: m.createdAt,
          body: msgBody || '(pesan kosong)',
        },
      });
    }

    if (action === 'delete') {
      if (!id || typeof id !== 'string') {
        return res.status(400).json({ success: false, error: 'ID pesan wajib diisi' });
      }
      const r = await tmFetch(`/messages/${encodeURIComponent(id)}`, {
        method: 'DELETE',
        headers: { authorization: `Bearer ${token}` },
      });
      return res.status(200).json({ success: r.ok });
    }

    return res.status(400).json({ success: false, error: 'Action tidak dikenal' });
  } catch (err) {
    return res.status(502).json({
      success: false,
      error: err.message || 'Gagal menghubungi layanan Temp Mail',
    });
  }
};
