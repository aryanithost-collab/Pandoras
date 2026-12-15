import { env, json, driveConfigured } from '../lib/common.mjs';
import { dumpAll, gz, authCheck } from '../lib/data.mjs';

/*
  POST /.netlify/functions/drive-backup
  Body: { store, files: [{ name, mime, base64 }] }
  Saves files into Google Drive → "<GDRIVE_FOLDER_NAME>/<store>/". A file with the same name is updated, not duplicated.
  Uses the owner's Google account through a stored refresh token (scope: drive.file – the app only sees files it created).
*/
const FOLDER_MIME = 'application/vnd.google-apps.folder';

async function accessToken() {
  const r = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ client_id: env('GOOGLE_CLIENT_ID'), client_secret: env('GOOGLE_CLIENT_SECRET'), refresh_token: env('GOOGLE_REFRESH_TOKEN'), grant_type: 'refresh_token' })
  });
  const j = await r.json().catch(() => ({}));
  if (!r.ok || !j.access_token) throw new Error('Google sign-in failed (' + (j.error_description || j.error || r.status) + '). Run the Google Drive connection step again.');
  return j.access_token;
}
const q = s => String(s).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

async function gapi(token, url, opt = {}) {
  const r = await fetch(url, { ...opt, headers: { Authorization: `Bearer ${token}`, ...(opt.headers || {}) } });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) throw new Error('Google Drive: ' + (j.error?.message || `HTTP ${r.status}`));
  return j;
}
async function findOne(token, query) {
  const j = await gapi(token, 'https://www.googleapis.com/drive/v3/files?' + new URLSearchParams({ q: query, fields: 'files(id,name)', pageSize: '1', spaces: 'drive' }));
  return j.files && j.files[0] ? j.files[0].id : null;
}
async function folder(token, name, parent) {
  const query = `mimeType='${FOLDER_MIME}' and name='${q(name)}' and trashed=false` + (parent ? ` and '${parent}' in parents` : '');
  const id = await findOne(token, query);
  if (id) return id;
  const j = await gapi(token, 'https://www.googleapis.com/drive/v3/files?fields=id', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ name, mimeType: FOLDER_MIME, ...(parent ? { parents: [parent] } : {}) }) });
  return j.id;
}
async function upload(token, parent, f) {
  const data = Buffer.from(f.base64, 'base64');
  const existing = await findOne(token, `name='${q(f.name)}' and '${parent}' in parents and trashed=false`);
  if (existing) {
    await gapi(token, `https://www.googleapis.com/upload/drive/v3/files/${existing}?uploadType=media&fields=id`, { method: 'PATCH', headers: { 'content-type': f.mime || 'application/octet-stream' }, body: data });
    return { name: f.name, id: existing, updated: true };
  }
  const boundary = 'pandoras' + Date.now().toString(36);
  const meta = JSON.stringify({ name: f.name, parents: [parent] });
  const body = Buffer.concat([
    Buffer.from(`--${boundary}\r\nContent-Type: application/json; charset=UTF-8\r\n\r\n${meta}\r\n--${boundary}\r\nContent-Type: ${f.mime || 'application/octet-stream'}\r\n\r\n`),
    data,
    Buffer.from(`\r\n--${boundary}--`)
  ]);
  const j = await gapi(token, 'https://www.googleapis.com/upload/drive/v3/files?uploadType=multipart&fields=id', { method: 'POST', headers: { 'content-type': `multipart/related; boundary=${boundary}` }, body });
  return { name: f.name, id: j.id, created: true };
}

export default async (req) => {
  if (req.method !== 'POST') return json(405, { ok: false, error: 'Use POST' });
  const bad = await authCheck(req); if (bad) return bad;
  if (!driveConfigured()) return json(500, { ok: false, error: 'Google Drive is not configured in Netlify (GOOGLE_CLIENT_ID, GOOGLE_CLIENT_SECRET, GOOGLE_REFRESH_TOKEN).' });
  let b; try { b = await req.json(); } catch (e) { return json(400, { ok: false, error: 'Invalid request' }); }
  const files = (Array.isArray(b.files) ? b.files : []).filter(f => f && f.name && f.base64).slice(0, 5);
  // full backup of the shared online database (all stores), made on the server
  try { files.push({ name: `Pandoras_Online_Backup_${String(b.date || new Date().toISOString().slice(0, 10))}.json.gz`, mime: 'application/gzip', base64: gz(await dumpAll()).toString('base64'), root: true }); }
  catch (e) { return json(500, { ok: false, error: 'Could not read the online records: ' + e.message }); }
  try {
    const token = await accessToken();
    const root = await folder(token, env('GDRIVE_FOLDER_NAME', 'Pandoras Staff Reports'));
    const sub = await folder(token, String(b.store || 'Store').slice(0, 60), root);
    const saved = [];
    for (const f of files) saved.push(await upload(token, f.root ? root : sub, { name: String(f.name).replace(/[\/\\]/g, '_').slice(0, 150), mime: f.mime, base64: f.base64 }));
    return json(200, { ok: true, folder: `${env('GDRIVE_FOLDER_NAME', 'Pandoras Staff Reports')}/${b.store}`, saved });
  } catch (e) {
    return json(502, { ok: false, error: e.message || String(e) });
  }
};
