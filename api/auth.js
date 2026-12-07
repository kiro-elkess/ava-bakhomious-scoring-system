import { checkPassword, clearSessionCookie, isAdmin, sameOrigin, send, sessionCookie } from './_admin.js';

export default function handler(req, res) {
  if (req.method === 'GET') {
    const configured = Boolean(process.env.ADMIN_PASSWORD);
    return send(res, 200, { configured, authenticated: configured && isAdmin(req) });
  }
  if (req.method !== 'POST') {
    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'Method not allowed' });
  }
  if (!sameOrigin(req)) return send(res, 403, { error: 'Request origin rejected' });
  const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body || {};
  if (body.action === 'logout') {
    res.setHeader('Set-Cookie', clearSessionCookie());
    return send(res, 200, { authenticated: false });
  }
  if (!process.env.ADMIN_PASSWORD) return send(res, 503, { error: 'Admin password is not configured in Vercel.' });
  if (!checkPassword(body.password)) return send(res, 401, { error: 'That password is incorrect.' });
  res.setHeader('Set-Cookie', sessionCookie());
  return send(res, 200, { authenticated: true });
}
