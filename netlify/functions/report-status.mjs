import { json, waConfigured, driveConfigured } from '../lib/common.mjs';
import { authCheck } from '../lib/data.mjs';

// GET /.netlify/functions/report-status  →  tells the app whether WhatsApp / Google Drive are configured (no secrets returned)
export default async (req) => {
  const bad = await authCheck(req); if (bad) return bad;
  return json(200, { ok: true, whatsapp: waConfigured(), drive: driveConfigured(), time: new Date().toISOString() });
};
