import { neon } from '@neondatabase/serverless';

const NAMES = [
  'Tony', 'Carl', 'Youssef Nader', 'Youssef Ehab', 'Danny', 'Daniel Michael',
  'Nover', 'Karas', 'Daniel Fady', 'Youssef Michael', 'Robin', 'Gabi', 'Raphy',
];
const PRICES = {
  lighting: 200, star: 150, santa: 40, angels: 40, merry: 30,
  snowman: 15, candy: 10, snowflakes: 10, socks: 5, ornaments: 5, balls: 5,
};

function send(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

function normalizeName(name) {
  return name === 'Ramy' ? 'Raphy' : name;
}

function cleanAction(input) {
  if (!input || typeof input !== 'object' || Array.isArray(input)) return null;
  const clientId = typeof input.clientId === 'string' ? input.clientId.slice(0, 80) : '';
  if (!clientId) return null;
  const parsedAt = typeof input.at === 'string' ? Date.parse(input.at) : NaN;
  const at = Number.isFinite(parsedAt) ? new Date(parsedAt).toISOString() : new Date().toISOString();

  if (input.type === 'score') {
    const scope = input.scope === 'class' ? 'class' : 'student';
    const name = normalizeName(String(input.name || ''));
    const sign = Number(input.sign);
    const amount = Math.floor(Number(input.amount));
    if ((scope === 'student' && !NAMES.includes(name)) || ![1, -1].includes(sign) || amount < 1 || amount > 1000) return null;
    return { type: 'score', scope, name: scope === 'student' ? name : null, sign, amount, clientId, at };
  }

  if (input.type === 'bank') {
    return { type: 'bank', points: Math.max(0, Math.floor(Number(input.points) || 0)), studentCount: Math.max(0, Math.min(NAMES.length, Math.floor(Number(input.studentCount) || 0))), clientId, at };
  }
  if (input.type === 'reset') return { type: 'reset', clientId, at };

  if (input.type === 'buy') {
    const kind = String(input.kind || '');
    const d = input.decoration;
    if (!(kind in PRICES) || !d || typeof d !== 'object') return null;
    const id = String(d.id || '').slice(0, 80);
    const x = Number(d.x), y = Number(d.y);
    if (!id || !Number.isFinite(x) || !Number.isFinite(y) || x < 0 || x > 100 || y < 0 || y > 100) return null;
    const allowedColors = ['red', 'green', 'blue', 'purple', 'yellow', '#c93532', '#25834f', '#eabf48', '#4c94c5', '#f8efdd', '#8852a5'];
    const color = kind === 'balls' && allowedColors.includes(d.color) ? d.color : null;
    const decoration = { id, kind, x, y, fullTree: kind === 'lighting', color };
    return { type: 'buy', kind, price: PRICES[kind], decoration, clientId, at };
  }

  if (input.type === 'move') {
    const x = Number(input.x), y = Number(input.y), id = String(input.id || '').slice(0, 80);
    if (!id || !Number.isFinite(x) || !Number.isFinite(y)) return null;
    const kind = typeof input.kind === 'string' && input.kind in PRICES ? input.kind : null;
    return { type: 'move', id, kind, x: Math.max(0, Math.min(100, x)), y: Math.max(0, Math.min(100, y)), clientId, at };
  }

  if (input.type === 'remove') {
    const id = String(input.id || '').slice(0, 80);
    const kind = typeof input.kind === 'string' && input.kind in PRICES ? input.kind : null;
    return id ? { type: 'remove', id, kind, clientId, at } : null;
  }

  if (input.type === 'photo') {
    const name = normalizeName(String(input.name || ''));
    const photo = typeof input.photo === 'string' ? input.photo : '';
    if (!NAMES.includes(name) || !/^data:image\/(jpeg|png|webp);base64,/.test(photo) || photo.length > 900_000) return null;
    return { type: 'photo', name, photo, clientId, at };
  }

  return null;
}

export default async function handler(req, res) {
  const connectionString = process.env.DATABASE_URL || process.env.POSTGRES_URL || process.env.NEON_DATABASE_URL;
  if (!connectionString) return send(res, 503, { error: 'Neon is not connected. Add DATABASE_URL in Vercel.' });
  if (!['GET', 'POST'].includes(req.method)) {
    res.setHeader('Allow', 'GET, POST');
    return send(res, 405, { error: 'Method not allowed' });
  }

  try {
    const sql = neon(connectionString);
    await sql`CREATE TABLE IF NOT EXISTS q2_score_events (
      id BIGSERIAL PRIMARY KEY,
      action JSONB NOT NULL,
      created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
    )`;

    if (req.method === 'GET') {
      const rawAfter = Array.isArray(req.query?.after) ? req.query.after[0] : req.query?.after;
      const after = /^\d{1,18}$/.test(String(rawAfter || '')) ? String(rawAfter) : '0';
      const historyOnly = String(req.query?.history || '') === '1';
      const rows = historyOnly
        ? await sql`SELECT id::text AS id, action - 'photo' AS action, created_at::text AS created_at FROM q2_score_events WHERE id > ${after}::bigint ORDER BY id ASC LIMIT 501`
        : await sql`SELECT id::text AS id, action, created_at::text AS created_at FROM q2_score_events WHERE id > ${after}::bigint ORDER BY id ASC LIMIT 501`;
      const more = rows.length > 500;
      const events = rows.slice(0, 500).map(row => ({ id: row.id, action: row.action, created_at: row.created_at }));
      return send(res, 200, { events, more });
    }

    const body = typeof req.body === 'string' ? JSON.parse(req.body) : req.body;
    const action = cleanAction(body);
    if (!action) return send(res, 400, { error: 'Invalid score action' });
    const rows = await sql`WITH gate AS MATERIALIZED (SELECT pg_advisory_xact_lock(743281965))
      INSERT INTO q2_score_events(action)
      SELECT ${JSON.stringify(action)}::jsonb FROM gate
      RETURNING id::text AS id`;
    return send(res, 201, { id: rows[0].id });
  } catch (error) {
    console.error('Shared scoring API error:', error?.message || error);
    return send(res, 500, { error: 'Could not reach shared scores. The app will retry.' });
  }
}
