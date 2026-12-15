import crypto from 'node:crypto';
import { env } from '../lib/common.mjs';

/*
  One-time Google Drive connection (run once by the owner):
    https://YOUR-SITE.netlify.app/.netlify/functions/drive-auth?key=YOUR_PANDORAS_KEY
  Google asks for permission, then this page shows a refresh token to paste into the
  Netlify environment variable GOOGLE_REFRESH_TOKEN.
*/
const esc = v => String(v ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const page = (title, body) => new Response(`<!DOCTYPE html><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${title}</title>
<body style="font-family:Helvetica,Arial,sans-serif;background:#E7DFD0;color:#231F20;padding:30px;max-width:760px;margin:auto"><div style="background:#353C26;color:#CBBBA1;padding:16px 20px;letter-spacing:.15em;text-transform:uppercase;font-weight:700">Pandoras – Google Drive connection</div><div style="background:#F7F3EB;padding:22px;border:1px solid #D6CAB3">${body}</div></body>`, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': 'no-store' } });

export default async (req) => {
  const url = new URL(req.url);
  const redirect = env('GOOGLE_REDIRECT_URI', `${url.origin}/.netlify/functions/drive-auth`);
  const key = env('PANDORAS_KEY');
  const clientId = env('GOOGLE_CLIENT_ID'), secret = env('GOOGLE_CLIENT_SECRET');
  if (!key || !clientId || !secret) return page('Not ready', '<p>First add <b>PANDORAS_KEY</b>, <b>GOOGLE_CLIENT_ID</b> and <b>GOOGLE_CLIENT_SECRET</b> in Netlify → Site configuration → Environment variables, then redeploy.</p>');
  const state = crypto.createHmac('sha256', key).update('drive-auth').digest('hex').slice(0, 32);
  const code = url.searchParams.get('code');

  if (!code) {
    if (url.searchParams.get('error')) return page('Cancelled', `<p>Google returned: ${esc(url.searchParams.get('error'))}</p>`);
    if (url.searchParams.get('key') !== key) return page('Key required', '<p>Open this page as <code>/.netlify/functions/drive-auth?key=YOUR_PANDORAS_KEY</code>.</p>');
    const go = 'https://accounts.google.com/o/oauth2/v2/auth?' + new URLSearchParams({ client_id: clientId, redirect_uri: redirect, response_type: 'code', scope: 'https://www.googleapis.com/auth/drive.file', access_type: 'offline', prompt: 'consent', state });
    return Response.redirect(go, 302);
  }
  if (url.searchParams.get('state') !== state) return page('Invalid', '<p>Security check failed. Start again from the link with your key.</p>');
  const r = await fetch('https://oauth2.googleapis.com/token', { method: 'POST', headers: { 'content-type': 'application/x-www-form-urlencoded' }, body: new URLSearchParams({ code, client_id: clientId, client_secret: secret, redirect_uri: redirect, grant_type: 'authorization_code' }) });
  const j = await r.json().catch(() => ({}));
  if (!r.ok) return page('Failed', `<p>Google error: ${esc(j.error_description || j.error || r.status)}</p>`);
  if (!j.refresh_token) return page('No refresh token', '<p>Google did not return a refresh token. Go to <a href="https://myaccount.google.com/permissions">myaccount.google.com/permissions</a>, remove access for this app, then open the connection link again.</p>');
  return page('Connected', `<p><b>Google Drive connected.</b> Copy this value:</p>
<textarea readonly style="width:100%;height:90px;font-size:14px">${esc(j.refresh_token)}</textarea>
<ol><li>Netlify → Site configuration → Environment variables → <b>Add variable</b></li><li>Key: <b>GOOGLE_REFRESH_TOKEN</b>, value: the text above. Mark it as secret.</li><li>Deploys → <b>Trigger deploy</b>.</li><li>In the app: Manager Settings → <b>Check connection</b>, then <b>Send report now</b>.</li></ol>
<p style="color:#B3261E">Keep this value private – it gives access to the files this app creates in your Google Drive.</p>`);
};
