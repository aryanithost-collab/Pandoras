import crypto from 'node:crypto';

export function env(name, fallback = '') {
  try { const v = globalThis.Netlify?.env?.get(name); if (v != null && v !== '') return v; } catch (e) {}
  const v = process.env[name];
  return v != null && v !== '' ? v : fallback;
}

export function json(status, obj) {
  return new Response(JSON.stringify(obj), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });
}

/* ---- signed session tokens (HMAC with PANDORAS_KEY) ---- */
const b64u = b => Buffer.from(b).toString('base64url');
export function signToken(payload) {
  const body = b64u(JSON.stringify(payload));
  const sig = crypto.createHmac('sha256', env('PANDORAS_KEY')).update(body).digest('base64url');
  return body + '.' + sig;
}
export function verifyToken(tok) {
  if (!tok || !env('PANDORAS_KEY')) return null;
  const [body, sig] = String(tok).split('.');
  if (!body || !sig) return null;
  const good = crypto.createHmac('sha256', env('PANDORAS_KEY')).update(body).digest('base64url');
  const a = Buffer.from(sig), b = Buffer.from(good);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) return null;
  try { const p = JSON.parse(Buffer.from(body, 'base64url').toString()); if (!p.exp || p.exp < Date.now()) return null; return p; } catch (e) { return null; }
}
export function tokenFrom(req) {
  const h = req.headers.get('authorization') || '';
  return verifyToken(h.replace(/^Bearer\s+/i, ''));
}
/** Any signed-in device may call the report functions. */
export function authError(req) {
  if (!env('PANDORAS_KEY')) return json(500, { ok: false, error: 'PANDORAS_KEY is not set in Netlify environment variables.' });
  if (!tokenFrom(req)) return json(401, { ok: false, error: 'Session expired – please sign in again.' });
  return null;
}

export function waConfigured() {
  return !!(env('WA_TOKEN') && env('WA_PHONE_NUMBER_ID') && env('WA_TEMPLATE_NAME', 'pandoras_daily_report'));
}
export function driveConfigured() {
  return !!(env('GOOGLE_CLIENT_ID') && env('GOOGLE_CLIENT_SECRET') && env('GOOGLE_REFRESH_TOKEN'));
}
export function cleanParam(s, max = 1000) {
  return String(s ?? '').replace(/[\r\n\t]+/g, ' ').replace(/ {4,}/g, '   ').trim().slice(0, max) || '-';
}
