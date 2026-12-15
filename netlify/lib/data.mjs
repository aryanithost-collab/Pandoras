import { getStore } from '@netlify/blobs';
import zlib from 'node:zlib';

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
