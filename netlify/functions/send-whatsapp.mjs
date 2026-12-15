import { env, json, waConfigured, cleanParam } from '../lib/common.mjs';
import { authCheck } from '../lib/data.mjs';

/*
  POST /.netlify/functions/send-whatsapp
  Body: { store, date, summary, filename, xlsxBase64, to: ["9198xxxxxxx", ...] }

  Sends the approved WhatsApp template (default name "pandoras_daily_report") with:
    header  : DOCUMENT  → the day's Excel report
    body    : {{1}} store name, {{2}} date, {{3}} one-line summary
  Uses the WhatsApp Business Cloud API. Secrets stay in Netlify environment variables.
*/
const XLSX = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';

export default async (req) => {
  if (req.method !== 'POST') return json(405, { ok: false, error: 'Use POST' });
  const bad = await authCheck(req); if (bad) return bad;
  if (!waConfigured()) return json(500, { ok: false, error: 'WhatsApp is not configured in Netlify (WA_TOKEN, WA_PHONE_NUMBER_ID).' });

  let b; try { b = await req.json(); } catch (e) { return json(400, { ok: false, error: 'Invalid request' }); }
  const allowed = env('WA_ALLOWED_NUMBERS').split(/[,;\s]+/).map(x => x.replace(/\D/g, '')).filter(Boolean);
  let to = (Array.isArray(b.to) ? b.to : []).map(x => String(x).replace(/\D/g, '')).filter(x => x.length >= 10);
  if (!to.length) to = allowed;
  if (allowed.length) to = to.filter(n => allowed.includes(n));
  to = [...new Set(to)].slice(0, 5);
  if (!to.length) return json(400, { ok: false, error: 'No permitted WhatsApp number. Check the number in the app and WA_ALLOWED_NUMBERS in Netlify.' });

  const ver = env('WA_API_VERSION', 'v23.0');
  const phoneId = env('WA_PHONE_NUMBER_ID');
  const token = env('WA_TOKEN');
  const template = env('WA_TEMPLATE_NAME', 'pandoras_daily_report');
  const lang = env('WA_TEMPLATE_LANG', 'en');
  const withDoc = env('WA_TEMPLATE_HEADER', 'document').toLowerCase() === 'document';
  const filename = String(b.filename || 'Pandoras_Report.xlsx').replace(/[^\w.\- ]/g, '_').slice(0, 120);
  const graph = `https://graph.facebook.com/${ver}`;
  const errText = (j, r) => (j && j.error && (j.error.error_data?.details || j.error.message)) || `HTTP ${r.status}`;

  try {
    // 1. upload the Excel file to WhatsApp media
    let mediaId = null;
    if (withDoc) {
      if (!b.xlsxBase64) return json(400, { ok: false, error: 'Excel file missing' });
      const bytes = Buffer.from(b.xlsxBase64, 'base64');
      const fd = new FormData();
      fd.append('messaging_product', 'whatsapp');
      fd.append('type', XLSX);
      fd.append('file', new Blob([bytes], { type: XLSX }), filename);
      const r = await fetch(`${graph}/${phoneId}/media`, { method: 'POST', headers: { Authorization: `Bearer ${token}` }, body: fd });
      const j = await r.json().catch(() => ({}));
      if (!r.ok || !j.id) return json(502, { ok: false, error: 'WhatsApp media upload failed: ' + errText(j, r) });
      mediaId = j.id;
    }
    // 2. send the template to each number
    const components = [];
    if (withDoc) components.push({ type: 'header', parameters: [{ type: 'document', document: { id: mediaId, filename } }] });
    components.push({ type: 'body', parameters: [
      { type: 'text', text: cleanParam(b.store, 60) },
      { type: 'text', text: cleanParam(b.date, 20) },
      { type: 'text', text: cleanParam(b.summary, 900) }
    ] });
    const results = [];
    for (const n of to) {
      const r = await fetch(`${graph}/${phoneId}/messages`, {
        method: 'POST',
        headers: { Authorization: `Bearer ${token}`, 'content-type': 'application/json' },
        body: JSON.stringify({ messaging_product: 'whatsapp', recipient_type: 'individual', to: n, type: 'template', template: { name: template, language: { code: lang }, components } })
      });
      const j = await r.json().catch(() => ({}));
      results.push(r.ok ? { to: n, ok: true, id: j.messages?.[0]?.id } : { to: n, ok: false, error: errText(j, r) });
    }
    const sent = results.filter(x => x.ok).length;
    if (!sent) return json(502, { ok: false, error: 'WhatsApp refused the message: ' + results.map(x => x.error).join('; '), results });
    return json(200, { ok: true, sent, results });
  } catch (e) {
    return json(500, { ok: false, error: 'WhatsApp error: ' + (e.message || e) });
  }
};
