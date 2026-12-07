import { createHmac, timingSafeEqual } from 'node:crypto';

const COOKIE = 'q2_admin';
const SESSION_SECONDS = 60 * 60 * 12;

function secret() {
  return process.env.ADMIN_PASSWORD || '';
}

function signature(expires) {
  return createHmac('sha256', secret()).update(`q2-admin:${expires}`).digest('base64url');
}

function safeEqual(a, b) {
  const left = Buffer.from(String(a));
  const right = Buffer.from(String(b));
  return left.length === right.length && timingSafeEqual(left, right);
}

function cookies(req) {
  return Object.fromEntries(String(req.headers.cookie || '').split(';').map(part => {
    const index = part.indexOf('=');
    return index < 0 ? ['', ''] : [part.slice(0, index).trim(), part.slice(index + 1).trim()];
  }));
}

export function isAdmin(req) {
  if (!secret()) return false;
  const value = cookies(req)[COOKIE] || '';
  const [expires, supplied] = value.split('.');
  if (!/^\d{10,13}$/.test(expires || '') || !supplied || Number(expires) < Math.floor(Date.now() / 1000)) return false;
  return safeEqual(supplied, signature(expires));
}

export function send(res, status, body) {
  res.status(status).setHeader('Content-Type', 'application/json; charset=utf-8');
  res.setHeader('Cache-Control', 'no-store');
  res.end(JSON.stringify(body));
}

export function sameOrigin(req) {
  try {
    const origin = new URL(req.headers.origin || '').host;
    return Boolean(origin && origin === req.headers.host);
  } catch {
    return false;
  }
}

export function sessionCookie() {
  const expires = Math.floor(Date.now() / 1000) + SESSION_SECONDS;
  return `${COOKIE}=${expires}.${signature(expires)}; Path=/; Max-Age=${SESSION_SECONDS}; HttpOnly; Secure; SameSite=Strict`;
}

export function clearSessionCookie() {
  return `${COOKIE}=; Path=/; Max-Age=0; HttpOnly; Secure; SameSite=Strict`;
}

export function checkPassword(candidate) {
  const configured = secret();
  return Boolean(configured && safeEqual(candidate, configured));
}
