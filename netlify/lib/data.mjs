import { getStore } from '@netlify/blobs';
import zlib from 'node:zlib';
import { json, env, tokenFrom } from './common.mjs';

/* All shared records live in Netlify Blobs (store "pandoras"):
     config                 stores (names, PIN hashes), report settings
     staff/<storeId>        { rev, list: [...] }
     day/<storeId>/<date>   one working day (attendance, queue, customers, breaks, log)
     fail/<scope>           PIN lockout counter                                       */
export const db = () => getStore({ name: 'pandoras', consistency: 'strong' });
export const DEFAULT_STORES = ['Jubilee Hills', 'Banjara Hills'];
export const slug = n => String(n || 'Store').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '') || 'Store';

export function newStore(name, random) {
  const nm = String(name).trim().replace(/\s+/g, ' ');
  return { id: 'store-' + slug(nm).toLowerCase() + (random ? '-' + Math.random().toString(36).slice(2, 7) : ''), name: nm, active: true, pinHash: null, pinSalt: null, createdAt: Date.now() };
}
export async function getConfig(s = db()) {
  let c = await s.get('config', { type: 'json' });
  if (!c) {
    const fresh = { stores: DEFAULT_STORES.map(n => newStore(n)), cloud: { wa: false, drive: false, numbers: '', reportTime: '22:00' }, createdAt: Date.now() };
    await s.setJSON('config', fresh, { onlyIfNew: true });
    c = await s.get('config', { type: 'json' });
  }
  c.cloud = Object.assign({ wa: false, drive: false, numbers: '', reportTime: '22:00' }, c.cloud || {});
  return c;
}
export function publicConfig(c) {
  return { stores: c.stores.map(x => ({ id: x.id, name: x.name, active: x.active !== false, hasPin: !!x.pinHash, createdAt: x.createdAt })), cloud: c.cloud };
}
export async function dumpAll(s = db()) {
  const { blobs } = await s.list();
  const out = { app: 'Pandoras Staff Management System', format: 3, exportedAt: new Date().toISOString(), entries: {} };
  for (const b of blobs) { if (b.key.startsWith('fail/')) continue; out.entries[b.key] = await s.get(b.key, { type: 'json' }); }
  return out;
}
export const gz = obj => zlib.gzipSync(Buffer.from(JSON.stringify(obj)));
export const gunzipJson = buf => JSON.parse((buf[0] === 0x1f && buf[1] === 0x8b ? zlib.gunzipSync(buf) : buf).toString('utf8'));

/* ---- device sessions that can be signed out ----
   Store devices carry the store's session version (v). Raising st.tokVer signs out every
   device of that store (used by "Sign out all devices" and whenever the store PIN changes). */
export async function sessionFrom(req, s = db()) {
  const t = tokenFrom(req);
  if (!t) return null;
  if (t.r === 'admin') return t;
  const c = await getConfig(s);
  const st = c.stores.find(x => x.id === t.s);
  if (!st || st.active === false || (st.tokVer || 0) !== (t.v || 0)) return null;
  return t;
}
/** For the report functions: any signed-in device whose sign-in is still valid. */
export async function authCheck(req) {
  if (!env('PANDORAS_KEY')) return json(500, { ok: false, error: 'PANDORAS_KEY is not set in Netlify environment variables.' });
  if (!(await sessionFrom(req))) return json(401, { ok: false, error: 'Session expired – please sign in again.' });
  return null;
}
