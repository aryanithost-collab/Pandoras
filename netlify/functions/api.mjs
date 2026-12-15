import crypto from 'node:crypto';
import { env, json, signToken, tokenFrom } from '../lib/common.mjs';
import { db, getConfig, publicConfig, newStore, dumpAll, gz, gunzipJson, sessionFrom } from '../lib/data.mjs';

/*
  POST /.netlify/functions/api   { op, ... }
  Shared online database for all stores and devices (Netlify Blobs).
  Main admin PIN = Netlify environment variable ADMIN_PIN.
  Store manager PINs are set inside the app by the admin and stored as salted hashes.
*/
const DAY_MS = 86400000;
const hashPin = (pin, salt) => crypto.scryptSync(String(pin), salt, 32).toString('hex');
const same = (a, b) => { const x = Buffer.from(String(a)), y = Buffer.from(String(b)); return x.length === y.length && crypto.timingSafeEqual(x, y); };
const isAdminPin = pin => !!env('ADMIN_PIN') && same(String(pin), env('ADMIN_PIN'));
const storePinOk = (st, pin) => !!(st && st.pinHash && same(hashPin(pin, st.pinSalt), st.pinHash));
const validDate = d => /^\d{4}-\d{2}-\d{2}$/.test(String(d));

/* ---- wrong-PIN protection ----
   Lockouts are per device (client IP), so someone guessing PINs cannot lock out the real staff.
   Each device gets 5 tries, then waits 5 min; every further lockout doubles the wait (max 24 h).
   On top, each store accepts at most DAILY_WRONG_LIMIT wrong sign-in PINs per day from all devices
   together. After that, new sign-ins to that store pause until tomorrow (signed-in devices keep working). */
const TRIES = 5, BASE_LOCK_MS = 5 * 60000, MAX_LOCK_MS = DAY_MS, DAILY_WRONG_LIMIT = 100;
const clientIp = (req, ctx) => String((ctx && ctx.ip) || req.headers.get('x-nf-client-connection-ip') || (req.headers.get('x-forwarded-for') || '').split(',')[0] || 'unknown').trim();
const ipTag = ip => crypto.createHash('sha256').update('pandoras-ip:' + ip).digest('hex').slice(0, 20);
const today = () => new Date(Date.now() + 5.5 * 3600000).toISOString().slice(0, 10);   // IST day
const waitText = sec => sec >= 3600 ? `${Math.ceil(sec / 3600)} hours` : sec >= 120 ? `${Math.ceil(sec / 60)} minutes` : `${sec} seconds`;
const tooMany = sec => json(429, { ok: false, error: `Too many wrong PINs from this device. Try again in ${waitText(sec)}.` });

async function lockCheck(s, scope) {
  const f = await s.get('fail/' + scope, { type: 'json' });
  if (f && f.until > Date.now()) return Math.ceil((f.until - Date.now()) / 1000);
  return 0;
}
async function failed(s, scope) {
  const f = (await s.get('fail/' + scope, { type: 'json' })) || { n: 0, strikes: 0 };
  if (f.last && Date.now() - f.last > DAY_MS) { f.n = 0; f.strikes = 0; }   // a quiet day forgives old mistakes
  f.n = (f.n || 0) + 1; f.last = Date.now();
  if (f.n >= TRIES) { f.until = Date.now() + Math.min(BASE_LOCK_MS * 2 ** (f.strikes || 0), MAX_LOCK_MS); f.strikes = (f.strikes || 0) + 1; f.n = 0; }
  await s.setJSON('fail/' + scope, f);
  await new Promise(r => setTimeout(r, 400));
}
async function cleared(s, scope) { try { await s.delete('fail/' + scope); } catch (e) {} }
const dayKey = sid => `fail/day/${sid}/${today()}`;
async function dailyWrong(s, sid) { const d = await s.get(dayKey(sid), { type: 'json' }); return (d && d.n) || 0; }
async function addDailyWrong(s, sid) { const n = (await dailyWrong(s, sid)) + 1; await s.setJSON(dayKey(sid), { n }); }

export default async (req, context) => {
  if (req.method !== 'POST') return json(405, { ok: false, error: 'Use POST' });
  if (!env('PANDORAS_KEY') || !env('ADMIN_PIN')) return json(500, { ok: false, error: 'Set ADMIN_PIN and PANDORAS_KEY in Netlify → Environment variables, then redeploy.' });
  let b; try { b = await req.json(); } catch (e) { return json(400, { ok: false, error: 'Invalid request' }); }
  const s = db();
  const ipt = ipTag(clientIp(req, context));
  const op = b.op;

  try {
    /* ---------- no sign-in needed ---------- */
    if (op === 'hello') { const c = await getConfig(s); return json(200, { ok: true, ...publicConfig(c) }); }

    if (op === 'signin') {
      const c = await getConfig(s); const pin = String(b.pin || '');
      const st = c.stores.find(x => x.id === b.storeId && x.active !== false);
      if (!st) return json(400, { ok: false, error: 'Please choose a store.' });
      const scope = `${st.id}/${ipt}`;
      const wait = await lockCheck(s, scope); if (wait) return tooMany(wait);
      if (await dailyWrong(s, st.id) >= DAILY_WRONG_LIMIT) return json(429, { ok: false, error: 'Too many wrong PINs for this store today. New sign-ins are paused until tomorrow. Devices already signed in keep working.' });
      let role = null;
      if (isAdminPin(pin)) role = 'admin'; else if (storePinOk(st, pin)) role = 'manager';
      if (!role) { await failed(s, scope); await addDailyWrong(s, st.id); return json(403, { ok: false, error: st.pinHash ? 'Incorrect PIN.' : 'This store has no manager PIN yet – sign in with the main admin PIN.' }); }
      await cleared(s, scope);
      // device session: admin devices may open any store; store devices only their own store
      const token = role === 'admin' ? signToken({ r: 'admin', s: '*', exp: Date.now() + 60 * DAY_MS }) : storeToken(st);
      return json(200, { ok: true, token, role, storeId: st.id, ...publicConfig(c) });
    }

    /* ---------- signed-in device ---------- */
    const t = await sessionFrom(req, s);
    if (!t) return json(401, { ok: false, error: 'Session expired – please sign in again.' });
    const sid = String(b.storeId || '');
    const canStore = id => t.s === '*' || t.s === id;
    if (sid && !canStore(sid)) return json(403, { ok: false, error: 'This device is not signed in to that store.' });
    const adminOk = () => t.r === 'admin' || (b.adminToken && (() => { const a = tokenFromString(b.adminToken); return a && a.r === 'admin'; })());

    if (op === 'config') { const c = await getConfig(s); return json(200, { ok: true, ...publicConfig(c), role: t.r }); }

    if (op === 'elevate') {   // check a manager / admin PIN typed on this device
      const c = await getConfig(s); const st = c.stores.find(x => x.id === sid); const pin = String(b.pin || '');
      const scope = `elev-${sid || 'x'}/${ipt}`; const wait = await lockCheck(s, scope);
      if (wait) return tooMany(wait);
      if (isAdminPin(pin)) return json(200, { ok: true, role: 'admin', adminToken: signToken({ r: 'admin', s: '*', exp: Date.now() + 30 * 60000 }) });
      if (!b.adminOnly && storePinOk(st, pin)) return json(200, { ok: true, role: 'manager' });
      await failed(s, scope);
      return json(403, { ok: false, error: b.adminOnly ? 'This needs the main admin PIN.' : 'Incorrect PIN.' });
    }

    if (op === 'getDay') {
      if (!sid || !validDate(b.date)) return json(400, { ok: false, error: 'Bad request' });
      const day = await s.get(`day/${sid}/${b.date}`, { type: 'json' });
      if (day && b.haveRev != null && day.rev === b.haveRev) return json(200, { ok: true, same: true, rev: day.rev });
      return json(200, { ok: true, day: day || null });
    }

    if (op === 'putDay') {
      const d = b.day;
      if (!sid || !d || d.storeId !== sid || !validDate(d.date)) return json(400, { ok: false, error: 'Bad day record' });
      const key = `day/${sid}/${d.date}`;
      const cur = await s.getWithMetadata(key, { type: 'json' });
      if (cur && cur.data) {
        if (b.baseRev == null || cur.data.rev !== b.baseRev) return json(409, { ok: false, conflict: true, day: cur.data });
        const r = await s.setJSON(key, d, { onlyIfMatch: cur.etag });
        if (!r.modified) return json(409, { ok: false, conflict: true, day: await s.get(key, { type: 'json' }) });
      } else {
        const r = await s.setJSON(key, d, { onlyIfNew: true });
        if (!r.modified) return json(409, { ok: false, conflict: true, day: await s.get(key, { type: 'json' }) });
      }
      return json(200, { ok: true, rev: d.rev });
    }

    if (op === 'listDays') {   // newest first, at most 40 days per request
      if (!sid) return json(400, { ok: false, error: 'Bad request' });
      const { blobs } = await s.list({ prefix: `day/${sid}/` });
      const keys = blobs.map(x => x.key).sort().reverse().filter(k => !b.before || k.split('/')[2] < b.before).slice(0, Math.min(+b.limit || 31, 40));
      const days = [];
      for (const k of keys) { const d = await s.get(k, { type: 'json' }); if (d) days.push(d); }
      return json(200, { ok: true, days, total: blobs.length });
    }

    if (op === 'getStaff') { const v = (await s.get('staff/' + sid, { type: 'json' })) || { rev: 0, list: [] }; return json(200, { ok: true, ...v }); }
    if (op === 'putStaff') {
      if (!sid || !Array.isArray(b.list)) return json(400, { ok: false, error: 'Bad request' });
      const key = 'staff/' + sid; const cur = await s.getWithMetadata(key, { type: 'json' });
      const curRev = cur && cur.data ? cur.data.rev : 0;
      if (curRev !== (b.baseRev || 0)) return json(409, { ok: false, conflict: true, rev: curRev, list: cur.data.list });
      const val = { rev: curRev + 1, list: b.list.slice(0, 500) };
      const r = cur && cur.data ? await s.setJSON(key, val, { onlyIfMatch: cur.etag }) : await s.setJSON(key, val, { onlyIfNew: true });
      if (!r.modified) return json(409, { ok: false, conflict: true });
      return json(200, { ok: true, rev: val.rev });
    }

    /* ---------- store PINs ---------- */
    if (op === 'setStorePin') {
      if (!/^\d{4,8}$/.test(String(b.pin || ''))) return json(400, { ok: false, error: 'PIN must be 4 to 8 digits.' });
      const c = await getConfig(s); const st = c.stores.find(x => x.id === sid);
      if (!st) return json(404, { ok: false, error: 'Store not found' });
      if (!adminOk()) { if (!storePinOk(st, b.oldPin)) return json(403, { ok: false, error: 'Current store PIN is incorrect.' }); }
      st.pinSalt = crypto.randomBytes(12).toString('hex'); st.pinHash = hashPin(b.pin, st.pinSalt);
      st.tokVer = (st.tokVer || 0) + 1;   // a new PIN signs out every device of this store
      await s.setJSON('config', c);
      return json(200, { ok: true, ...publicConfig(c), ...keepSignedIn(t, st) });
    }

    if (op === 'signOutStore') {   // sign out every device of a store (lost or stolen tablet)
      const c = await getConfig(s); const st = c.stores.find(x => x.id === sid);
      if (!st) return json(404, { ok: false, error: 'Store not found' });
      if (!adminOk()) {
        const scope = `elev-${sid}/${ipt}`; const wait = await lockCheck(s, scope); if (wait) return tooMany(wait);
        if (!storePinOk(st, b.pin)) { await failed(s, scope); return json(403, { ok: false, error: 'Incorrect store PIN.' }); }
      }
      st.tokVer = (st.tokVer || 0) + 1;
      await s.setJSON('config', c);
      return json(200, { ok: true, ...publicConfig(c), ...keepSignedIn(t, st) });
    }

    /* ---------- admin only ---------- */
    if (['saveStores', 'saveCloud', 'exportAll', 'restoreAll'].includes(op) && !adminOk()) return json(403, { ok: false, error: 'This needs the main admin PIN.' });

    if (op === 'saveStores') {
      const c = await getConfig(s);
      for (const x of (b.stores || [])) {
        const nm = String(x.name || '').trim().replace(/\s+/g, ' ').slice(0, 40); if (!nm) continue;
        const st = c.stores.find(y => y.id === x.id);
        if (c.stores.some(y => y.id !== x.id && y.name.toLowerCase() === nm.toLowerCase())) return json(400, { ok: false, error: `A store named ${nm} already exists.` });
        if (st) { st.name = nm; st.active = x.active !== false; }
        else c.stores.push(newStore(nm, true));
      }
      await s.setJSON('config', c);
      return json(200, { ok: true, ...publicConfig(c) });
    }
    if (op === 'saveCloud') {
      const c = await getConfig(s); const x = b.cloud || {};
      c.cloud = { wa: !!x.wa, drive: !!x.drive, numbers: String(x.numbers || '').slice(0, 300), reportTime: /^\d{2}:\d{2}$/.test(x.reportTime) ? x.reportTime : '22:00' };
      await s.setJSON('config', c);
      return json(200, { ok: true, ...publicConfig(c) });
    }
    if (op === 'exportAll') { return json(200, { ok: true, gz: gz(await dumpAll(s)).toString('base64') }); }
    if (op === 'restoreAll') {
      const data = gunzipJson(Buffer.from(String(b.gz || ''), 'base64'));
      if (!data || data.format !== 3 || !data.entries || !data.entries.config) return json(400, { ok: false, error: 'This is not a Pandoras online backup file.' });
      const { blobs } = await s.list();
      for (const x of blobs) await s.delete(x.key);
      for (const [k, v] of Object.entries(data.entries)) if (v != null) await s.setJSON(k, v);
      return json(200, { ok: true, restored: Object.keys(data.entries).length });
    }
    return json(400, { ok: false, error: 'Unknown operation' });
  } catch (e) {
    return json(500, { ok: false, error: 'Server error: ' + (e.message || e) });
  }
};
const storeToken = st => signToken({ r: 'store', s: st.id, v: st.tokVer || 0, exp: Date.now() + 60 * DAY_MS });
// the device that made the change stays signed in
const keepSignedIn = (t, st) => (t.r === 'store' && t.s === st.id ? { token: storeToken(st) } : {});
function tokenFromString(tok) { return tokenFrom({ headers: { get: () => 'Bearer ' + tok } }); }
