# Pandoras Art Jewellery – Staff Management System (App Specification)

A complete description of the Pandoras staff app, written so it can be pasted into another app builder, AI tool or developer brief to understand or rebuild it.

- **Live app:** https://pandoras-363p.netlify.app
- **Source code:** GitHub repo `aryanithost-collab/Pandoras`
- **Type:** Installable web app (PWA) that works on tablets, phones and computers, with offline support
- **Stack:** One HTML file (vanilla JavaScript, no framework) + Netlify Functions (Node 18+) + Netlify Blobs (online database)

---

## 1. Purpose

Pandoras Art Jewellery runs several showrooms (default: **Jubilee Hills** and **Banjara Hills**, Hyderabad). The app does three things for every store:

1. **Staff attendance**: staff log in when they arrive, take breaks and log out, with every entry and exit timed.
2. **Fair customer rotation**: when a customer walks in, the manager presses one button and the app gives the customer to the next salesperson in line, based on arrival order.
3. **Daily reporting**: a six-sheet Excel report for each store and day, sent automatically at 10 PM to WhatsApp and backed up to Google Drive.

All devices of a store share the same live data online.

## 2. Users and access

| Role | How they sign in | What they can do |
|---|---|---|
| **Staff** | Use a device that is already signed in to the store | Login, logout, start and end breaks on their own card |
| **Store manager** | Store manager PIN (set by the admin in the app) | Everything for their store: allocate customers, complete customers, reorder the queue, correct records, add or rename staff, reports |
| **Main admin (owner)** | `ADMIN_PIN` environment variable | Everything in every store, plus: add, rename or deactivate stores, set store PINs, report settings, full backup and restore |

- A device signs in **once** with a store PIN or the admin PIN and stays signed in for **60 days**.
- Manager actions on a signed-in device still ask for the PIN, then unlock for a few minutes and lock again.
- **PIN protection:** 5 wrong PINs lock only that device for 5 minutes; each further lockout doubles the wait (up to 24 hours). After 100 wrong sign-in PINs in one day for a store, new sign-ins to that store pause until the next day (signed-in devices keep working).
- **Sign out all devices** of a store (for a lost tablet). Changing a store PIN also signs out that store's other devices. Changing `PANDORAS_KEY` signs out every device.
- PINs are checked on the server. Store PINs are stored as salted scrypt hashes. Sign-in tokens are signed with `PANDORAS_KEY`.

## 3. Screens (tabs)

1. **Dashboard**: "Next available salesperson" card, big **Allocate New Customer** button, **Manual Customer Allocation** button, ten count cards (total staff, present, not arrived, available, attending, on break, logged out, customers allocated, customers completed, next salesperson) and the live rotation queue.
2. **Attendance**: one card per staff member with status, arrival number, times, live timer and buttons (Login / Login Again, Start Break, End Break, Logout, Correct). Add Staff Member form. Inactive staff can be reactivated.
3. **Customer Rotation**: the next-salesperson card, allocation buttons and the queue with Complete Customer, Start/End Break and ▲▼ reorder buttons.
4. **Customer History**: every customer token of the day (staff, allocation time, completion time, duration, regular or manual), with filters and corrections.
5. **Break History**: every break of the day with start, end and duration.
6. **Daily Reports**: attendance and staff performance table, activity log (newest first), and Excel download.
7. **Historical Reports** *(PIN)*: the last 31 days, customer counts for all days, individual staff history, backup and restore.
8. **Manager Settings** *(PIN)*: Excel folder (Windows Chrome/Edge auto-save), PINs and security, staff directory, device and browser check, backup, Daily 10 PM report settings (WhatsApp numbers, Google Drive, report time), Stores (admin), sign out this device / all store devices, open another store (admin).

A help modal ("Installation & Operating Guide") explains daily use.

## 4. Core rules

### Staff status
`Not Arrived` → `Available` → (`Attending Customer` | `On Break`) → `Available` → `Logged Out`. Logging in again after logout is allowed.

### Arrival order and queue
- The first login of the day gives the staff member an **arrival sequence number** and puts them at the bottom of the queue.
- Re-entering after logout puts them at the bottom of the queue again.
- Logging out removes them from the queue.

### Customer allocation
- **Allocate New Customer** gives a new **token number** (1, 2, 3… per store per day) to the **first person in the queue who is Available**. Staff who are attending or on break **keep their place and are skipped**; the skipped names are written to the log.
- The allocated person becomes **Attending** and moves to the **bottom of the queue**.
- **Manual Customer Allocation**: the manager picks a specific available salesperson (for a returning customer who asks for them). It is marked "manual" in all reports. That person also moves to the bottom.
- **Complete Customer** records the completion time and makes the person Available again.

### Guard rules
- A staff member who is attending a customer cannot log out or start a break.
- A staff member on break cannot log out until the break ends.
- Breaks keep the queue position.
- ▲▼ reordering needs the manager PIN and is logged as a manager correction.
- Manager **Correct** lets the manager fix login, logout, break and customer times. Every correction is logged.

### Working day
- The working day runs **9:00 AM to 9:00 AM IST** (UTC+5:30).
- At 9:00 AM the previous day is **archived** and everyone goes back to Not Arrived; queue and counts reset.
- Unfinished records (missing logout, break end or completion) are **flagged for manager review**. The system never invents missing times.

### Activity log
Every action is logged with time, staff name, action text, and separate columns for manager corrections and manual allocations.

## 5. Daily Excel report

File name: `Pandoras_<Store>_DD-MM-YYYY.xlsx`. Genuine .xlsx written in the browser with no libraries. Six sheets:

1. **DAILY ATTENDANCE**: date, staff name, arrival sequence, first login, final logout, total entries, total exits, time inside, break time, net working time, status.
2. **ENTRY AND EXIT HISTORY**: staff, entry number, login date and time, logout date and time, duration inside.
3. **CUSTOMER HISTORY**: token number, staff, allocation time, completion time, attending duration, regular or manual.
4. **BREAK HISTORY**: staff, break number, start, end, duration.
5. **STAFF PERFORMANCE**: customers allocated, completed, pending, total and average attending duration.
6. **ACTIVITY LOG**: date, time, staff, action performed, manager corrections, manual allocations.

## 6. 10 PM report, WhatsApp and Google Drive

- At the report time (default **22:00 IST**), one signed-in device of the store sends the report. If no device is open, it sends when one opens (until the next day) and retries every 10 minutes if something fails.
- **WhatsApp (optional, WhatsApp Business Cloud API):** approved Utility template `pandoras_daily_report` with a document header (the Excel file) and body: store name, date, one-line summary. Up to 5 numbers, limited to `WA_ALLOWED_NUMBERS`.
- **Fallback:** if WhatsApp is off or fails, a yellow **Share Report on WhatsApp** banner opens the share menu (tablets) or downloads the file and opens WhatsApp with the summary (computers).
- **Google Drive (optional):** folder `Pandoras Staff Reports` holds `<Store>/Pandoras_<Store>_DD-MM-YYYY.xlsx` (updated, never duplicated) and `Pandoras_Online_Backup_DD-MM-YYYY.json.gz` (full backup of all stores).
- Restore: Historical Reports → Restore JSON Backup (admin PIN).

## 7. Offline and multi-device sync

- Changes are applied on the device first, saved locally (IndexedDB), then uploaded.
- If the internet drops, work continues ("offline – saved on this device") and uploads later.
- Each day record has a revision number. If two devices change the same day at once, the app reloads the other device's version and re-applies its own actions on top, so both changes are kept.
- The app checks for changes from other devices every 30 seconds while on screen.
- A service worker lets the app open without internet. The app warns if it is open in two windows on the same device.

## 8. Data model (Netlify Blobs store `pandoras`)

| Key | Contents |
|---|---|
| `config` | `stores[]` (`id`, `name`, `active`, `pinHash`, `pinSalt`, `tokVer`, `createdAt`) and `cloud` (`wa`, `drive`, `numbers`, `reportTime`) |
| `staff/<storeId>` | `{ rev, list: [{ id, name, active, createdAt }] }` (names stored in capitals) |
| `day/<storeId>/<YYYY-MM-DD>` | One working day (below) |
| `fail/...` | Wrong-PIN counters (excluded from backups) |

**Day record:**
```json
{
  "date": "2026-12-17", "storeId": "store-jubilee_hills", "storeName": "Jubilee Hills",
  "status": "active | archived", "rev": 12, "seq": 4, "token": 37,
  "queue": ["staffId", "..."],
  "staff": { "<staffId>": { "seq": 1, "status": "na|available|attending|break|out",
      "sessions": [{ "in": 0, "out": null }], "breaks": [{ "start": 0, "end": null }], "cur": 37 } },
  "customers": [{ "token": 37, "staffId": "...", "staffName": "...", "at": 0, "done": null, "type": "regular|manual" }],
  "log": [{ "ts": 0, "staff": "...", "action": "...", "corr": "", "manual": "" }],
  "createdAt": 0, "lastChangeAt": 0, "archivedAt": null
}
```
Times are milliseconds since epoch, shown in IST.

## 9. Server API

All calls are `POST /.netlify/functions/api` with `{ op, ... }` and a bearer token after sign-in.

| op | Purpose |
|---|---|
| `hello` | Public store list and report settings (no sign-in) |
| `signin` | Store or admin PIN → 60-day device token |
| `config` | Stores and settings for a signed-in device |
| `elevate` | Check a manager or admin PIN for a manager action |
| `getDay` / `putDay` | Read or save one day (with revision check) |
| `listDays` | History, newest first, 40 per request |
| `getStaff` / `putStaff` | Staff directory of a store |
| `setStorePin` | Set a store manager PIN (admin, or that store's manager) |
| `signOutStore` | Sign out every device of a store |
| `saveStores` | Add, rename, deactivate stores (admin) |
| `saveCloud` | Report settings (admin) |
| `exportAll` / `restoreAll` | Full gzipped JSON backup and restore (admin) |

Other functions: `send-whatsapp`, `drive-backup`, `drive-auth` (one-time Google sign-in that shows the refresh token), `report-status`.

## 10. Environment variables

| Variable | Required | Purpose |
|---|---|---|
| `ADMIN_PIN` | Yes | Main admin PIN (use 8 digits) |
| `PANDORAS_KEY` | Yes | Long random secret (30+ characters) for signing tokens |
| `WA_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_TEMPLATE_NAME`, `WA_TEMPLATE_LANG`, `WA_ALLOWED_NUMBERS` | Optional | WhatsApp report |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN`, `GDRIVE_FOLDER_NAME` | Optional | Google Drive backup |

## 11. Design

- **Brand palette:** olive `#353C26` (header, theme colour), dark olive `#262D1C`, light olive `#58673F`, beige/gold `#CBBBA1`, ivory background `#E7DFD0`, card `#F7F3EB`, ink `#231F20`, muted `#6B6355`, line `#D6CAB3`.
- **Status colours:** Available green `#4F6B2C` on `#E3EBD2`; Next in Sequence purple `#6A1B9A` on `#F1E6F6`; Attending blue `#2F5C93` on `#E3EAF6`; On Break orange `#B06F12` on `#F6E7CC`; Logged Out grey `#6E6A62` on `#ECE7DE`; errors red `#B3261E` on `#F7E1DE`.
- **Fonts:** headlines in a Didone serif ("Caroline", then Didot, Bodoni, Playfair Display); body in Helvetica Neue / Arial.
- **Look:** elegant jewellery-brand style with a subtle beige leaf pattern, 6px corners, soft shadows, large touch-friendly buttons for tablets, numbered tabs, toast messages for every action, and a full-screen mode.
- Works as "Add to Home Screen" app (manifest and 192/512 icons).

## 12. File structure

```
public/index.html              the whole front-end (HTML + CSS + JS)
public/sw.js                   offline service worker
public/manifest.webmanifest    app manifest; icon-192.png, icon-512.png
netlify/functions/api.mjs      online database and sign-in
netlify/functions/send-whatsapp.mjs, drive-backup.mjs, drive-auth.mjs, report-status.mjs
netlify/lib/common.mjs, data.mjs   shared helpers (tokens, Blobs access)
netlify.toml                   publish "public", functions folder, security headers
package.json                   dependency: @netlify/blobs
```

---

# Part 2 – Full Source Code

Every text file of the app from the GitHub repo `aryanithost-collab/Pandoras` (main branch, commit 226cdf0). The two PNG icons are not included. No secrets are in the code: PINs and keys live in Netlify environment variables.

## `README.md`

`````markdown
# Pandoras – Staff Management System (Netlify version 3.0 – online records)

Multi-store staff attendance and customer rotation for Pandoras Art Jewellery. All records are saved **online** in your Netlify site (Netlify Blobs – included in the free plan), so every phone, tablet or computer that signs in sees the same data. Daily WhatsApp report (optional) and Google Drive backup.

```
public/index.html          the app (every store uses the same link)
public/sw.js               lets the app open when the internet drops
public/manifest.webmanifest, icon-*.png   "Add to Home Screen" app icon
netlify/functions/         server code: online database (api), WhatsApp, Google Drive
netlify.toml               Netlify settings
```

---

## 1. Deploy to Netlify (Git or CLI – NOT drag-and-drop)

Netlify's drag-and-drop deploy does **not** run functions, so WhatsApp and Google Drive would not work with it. Use one of these instead:

**Option A – GitHub (recommended)**
1. Create a private GitHub repository and upload everything in this folder.
2. Netlify → **Add new project → Import an existing project → GitHub** → choose the repository.
3. Leave the build command empty. Netlify reads `netlify.toml` and uses `public` as the publish folder. Click **Deploy**.

**Option B – Netlify CLI** (on a computer with Node.js)
```
npm install -g netlify-cli
netlify login
netlify deploy --prod      (run inside this folder)
```

Your app link will look like `https://pandoras-staff.netlify.app`.

## 2. Netlify environment variables

Netlify → your project → **Site configuration → Environment variables → Add a variable**. After adding or changing any variable: **Deploys → Trigger deploy → Deploy site**.

**Required (the app will not open without these):**

| Variable | Value |
|---|---|
| `ADMIN_PIN` | Your **main admin PIN** (4–8 digits). Works in every store. Change it here whenever you want. |
| `PANDORAS_KEY` | A long random password (30+ letters/numbers) – used to secure sign-ins. Never share it. If you change it, every device must sign in again. |

**Optional – only if you use automatic WhatsApp (paid by Meta) or Google Drive (free):**

| Variable | Value |
|---|---|
| `WA_TOKEN`, `WA_PHONE_NUMBER_ID`, `WA_TEMPLATE_NAME`, `WA_TEMPLATE_LANG`, `WA_ALLOWED_NUMBERS` | See section 3 |
| `GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`, `GOOGLE_REFRESH_TOKEN` | See section 4 |
| `GDRIVE_FOLDER_NAME` | Optional. Default `Pandoras Staff Reports` |

## 3. WhatsApp Business Cloud API (fully automatic report)

1. In **Meta Business Suite**, create (or use) your business and a **WhatsApp Business Account**. Add a phone number that is **not** already used in the normal WhatsApp app, and verify it.
2. In **developers.facebook.com**, create an app of type **Business** and add the **WhatsApp** product. Note the **Phone number ID**.
3. **Business Settings → System users** → add an admin system user → **Generate token** with `whatsapp_business_messaging` and `whatsapp_business_management` permissions. This is `WA_TOKEN`. Choose "never expires".
4. **WhatsApp Manager → Message templates → Create template**:
   - Category: **Utility**. Name: `pandoras_daily_report`. Language: English.
   - Header: **Document** (upload any sample .xlsx or PDF as the example).
   - Body (exactly 3 variables):
     `Pandoras Art Jewellery – {{1}} daily staff report for {{2}}. {{3}} The full Excel report is attached.`
   - Sample values: `Jubilee Hills`, `14-12-2026`, `Staff present: 6 of 8 | Customers: 42 allocated, 40 completed`.
   - Submit and wait for **Approved** (usually minutes to a few hours).
5. Add a payment method in WhatsApp Manager. Meta charges a small fee per utility message; check Meta's current price list for India.
6. Each number that receives the report should send one "Hi" to your business number once. This isn't required for templates, but it confirms the number works.

## 4. Google Drive backup (fully automatic)

1. Go to **console.cloud.google.com** → create a project → **APIs & Services → Library** → enable **Google Drive API**.
2. **OAuth consent screen** → External → fill in the app name ("Pandoras Staff Reports") and your email → scope `.../auth/drive.file` → then **Publish app** (set the status to *In production*).
   *Important:* if the app stays in "Testing", Google stops the connection after 7 days.
3. **Credentials → Create credentials → OAuth client ID** → type **Web application**.
   Authorized redirect URI: `https://YOUR-SITE.netlify.app/.netlify/functions/drive-auth`
4. Put the Client ID and Client secret in Netlify (`GOOGLE_CLIENT_ID`, `GOOGLE_CLIENT_SECRET`) and redeploy.
5. While signed in to the Google account that should own the backups, open:
   `https://YOUR-SITE.netlify.app/.netlify/functions/drive-auth?key=YOUR_PANDORAS_KEY`
   Allow access, copy the token shown, save it as `GOOGLE_REFRESH_TOKEN`, then redeploy.
   You may see an "unverified app" screen. That's normal for your own private app: click **Advanced → Go to …**.

Files appear in Google Drive under **Pandoras Staff Reports**:
- `<Store name>/Pandoras_<Store>_DD-MM-YYYY.xlsx`: each store's daily report (updated, never duplicated)
- `Pandoras_Online_Backup_DD-MM-YYYY.json.gz`: a complete backup of all stores' online records

To restore: download the `.json.gz` from Drive, then in the app go to **Historical Reports → Restore JSON Backup** (main admin PIN).

## 5. First use and every device

1. Open your link (e.g. `https://pandoras-staff.netlify.app`).
2. Choose **Jubilee Hills**, enter the **ADMIN_PIN** → the app asks you to create the Jubilee Hills **manager PIN**.
3. Add the staff on the **Attendance** screen (saved online permanently).
4. **Manager Settings → Stores**: press **Set PIN** for Banjara Hills (and any store you add later).
5. On every store tablet / phone: open the link → choose the store → enter that store's manager PIN. **That is the only time the PIN is needed on that device** – it stays signed in for 60 days and the link opens straight away. Manager functions (allocating customers, corrections, reports) still ask for the PIN and lock again after a few minutes.
6. The owner's phone can sign in with the ADMIN_PIN and open every store (Manager Settings → Open another store).
7. Main admin: **Manager Settings → Daily 10 PM Report** – enter WhatsApp number(s), tick Google Drive (and WhatsApp if you set it up), **Save**. These settings apply to all devices.

## 6. How the 10 PM report behaves

- It's sent by a signed-in device of that store, so **the app must be open on at least one device of the store** at report time (leave the browser tab open, tablet on Wi-Fi/charging). Only one device sends – the others see that it was sent.
- If no device is open at 10 PM, it sends as soon as one is opened again (until the next day). It retries every 10 minutes if something fails.
- If WhatsApp fails or isn't set up, a yellow banner appears: **Share Report on WhatsApp**. On tablets this opens the share menu with the Excel file. On computers it downloads the Excel file and opens WhatsApp with the summary ready, so you attach the file and send it.
- Every attempt is written to the Activity Log.

## 7. PINs

- **Main admin PIN** = `ADMIN_PIN` in Netlify. Works in every store and is the only PIN that can add, rename or deactivate stores, set store PINs, change report settings, download the complete backup and restore it.
- **Store manager PIN**: set in the app (Manager Settings → Stores → Set PIN). Works only for its own store, on any device.
- PINs are checked by your Netlify server. 5 wrong PINs lock **only that device** for 5 minutes; each further lockout doubles the wait (up to 24 hours). After 100 wrong sign-in PINs in one day for a store (from all devices together), new sign-ins to that store pause until the next day. Devices already signed in keep working. Use 6–8 digit PINs.
- **Lost or stolen device:** Manager Settings → **Sign out all <store> devices** (store PIN), or as main admin Stores → **Sign out devices**. Every other device of that store must sign in again; the device you use stays signed in.
- **Changing a store PIN** also signs out all other devices of that store.
- Main-admin devices are not affected by either; to sign those out, change `PANDORAS_KEY` (this signs out every device).

## 8. Good to know

- **Internet drops:** keep working. Changes stay on the device and upload automatically when the connection returns (status bar shows "offline – saved on this device"). If two devices change the same day at the same moment, both changes are combined automatically.
- **Free plan usage:** the app checks for other devices' changes every 30 seconds while it is on screen. Two to four devices open all day stay well inside Netlify's free 300 credits/month, but each re-deploy costs 15 credits – avoid more than about 10 deploys a month. See usage in Netlify → Usage & billing.
- **Historical Reports** shows the last 31 days on screen. Everything older is kept online and in the Google Drive backups.
- Data entered in the earlier one-device version stays only on that tablet and is not moved online.

`````

## `netlify.toml`

`````toml
# Pandoras Staff Management System – Netlify configuration
[build]
  publish = "public"
  functions = "netlify/functions"

[functions]
  node_bundler = "esbuild"

[[headers]]
  for = "/sw.js"
  [headers.values]
    Cache-Control = "no-cache"

[[headers]]
  for = "/index.html"
  [headers.values]
    Cache-Control = "no-cache"

[[headers]]
  for = "/*"
  [headers.values]
    X-Frame-Options = "DENY"
    X-Content-Type-Options = "nosniff"
    Referrer-Policy = "same-origin"

`````

## `package.json`

`````json
{
  "name": "pandoras-staff-management",
  "version": "2.0.0",
  "private": true,
  "type": "module",
  "description": "Pandoras Art Jewellery – Staff attendance & customer rotation (multi-store) with WhatsApp and Google Drive reports",
  "engines": { "node": ">=18" },
  "dependencies": { "@netlify/blobs": "^10.0.0" }
}

`````

## `public/manifest.webmanifest`

`````json
{
  "name": "Pandoras – Staff Management System",
  "short_name": "Pandoras Staff",
  "start_url": "./",
  "scope": "./",
  "display": "standalone",
  "orientation": "any",
  "background_color": "#353C26",
  "theme_color": "#353C26",
  "icons": [
    { "src": "icon-192.png", "sizes": "192x192", "type": "image/png", "purpose": "any maskable" },
    { "src": "icon-512.png", "sizes": "512x512", "type": "image/png", "purpose": "any maskable" }
  ]
}

`````

## `public/sw.js`

`````javascript
// Pandoras Staff Management System – keeps the app opening when the internet drops.
const CACHE = 'pandoras-sms-v3';
const CORE = ['./', './index.html', './manifest.webmanifest', './icon-192.png', './icon-512.png'];
self.addEventListener('install', e => { e.waitUntil(caches.open(CACHE).then(c => c.addAll(CORE)).catch(() => {})); self.skipWaiting(); });
self.addEventListener('activate', e => { e.waitUntil(caches.keys().then(ks => Promise.all(ks.filter(k => k !== CACHE).map(k => caches.delete(k)))).then(() => self.clients.claim())); });
self.addEventListener('fetch', e => {
  const u = new URL(e.request.url);
  if (e.request.method !== 'GET' || u.origin !== self.location.origin || u.pathname.startsWith('/.netlify/')) return;
  e.respondWith(fetch(e.request).then(r => { if (r.ok) { const cp = r.clone(); caches.open(CACHE).then(c => c.put(e.request, cp)); } return r; })
    .catch(() => caches.match(e.request).then(r => r || caches.match('./index.html'))));
});

`````

## `netlify/lib/common.mjs`

`````javascript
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

`````

## `netlify/lib/data.mjs`

`````javascript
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

`````

## `netlify/functions/api.mjs`

`````javascript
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

`````

## `netlify/functions/send-whatsapp.mjs`

`````javascript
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

`````

## `netlify/functions/drive-backup.mjs`

`````javascript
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

`````

## `netlify/functions/drive-auth.mjs`

`````javascript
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

`````

## `netlify/functions/report-status.mjs`

`````javascript
import { json, waConfigured, driveConfigured } from '../lib/common.mjs';
import { authCheck } from '../lib/data.mjs';

// GET /.netlify/functions/report-status  →  tells the app whether WhatsApp / Google Drive are configured (no secrets returned)
export default async (req) => {
  const bad = await authCheck(req); if (bad) return bad;
  return json(200, { ok: true, whatsapp: waConfigured(), drive: driveConfigured(), time: new Date().toISOString() });
};

`````

## `public/index.html`

`````html
<!DOCTYPE html>
<html lang="en">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1, viewport-fit=cover">
<meta name="apple-mobile-web-app-capable" content="yes">
<meta name="mobile-web-app-capable" content="yes">
<meta name="theme-color" content="#353C26">
<link rel="manifest" href="manifest.webmanifest">
<link rel="icon" href="icon-192.png">
<link rel="apple-touch-icon" href="icon-192.png">
<title>PANDORAS – STAFF MANAGEMENT SYSTEM</title>
<style>
:root{
  /* Pandoras Art Jewellery brand palette (Brand Guidelines p.11) */
  --olive:#353C26; --olive-d:#313A25; --olive-dd:#262D1C; --olive-l:#58673F;
  --sage:#AEC685; --mist:#9FB4C6; --beige:#CBBBA1; --sage-l:#C6C9A1; --sky:#9AB4DE; --amber:#C8882B; --ink-b:#231F20;
  --ivory:#E7DFD0; --ivory-2:#DCD1BD; --card:#F7F3EB;
  --gold:#CBBBA1; --gold-l:#E4D9C6; --gold-d:#A8977A;
  --ink:#231F20; --muted:#6B6355; --line:#D6CAB3;
  --green:#4F6B2C; --green-bg:#E3EBD2;
  --purple:#6A1B9A; --purple-bg:#F1E6F6;
  --blue:#2F5C93; --blue-bg:#E3EAF6;
  --orange:#B06F12; --orange-bg:#F6E7CC;
  --red:#B3261E; --red-bg:#F7E1DE;
  --grey:#6E6A62; --grey-bg:#ECE7DE;
  --radius:6px; --shadow:0 1px 2px rgba(35,31,32,.06), 0 4px 14px rgba(49,58,37,.07);
  /* Headline font: Caroline (brand primary) if installed, then elegant Didone fallbacks. Body: Helvetica (brand secondary). */
  --serif: "Caroline", "Didot", "Bodoni 72", "Bodoni MT", "Playfair Display", "Times New Roman", Georgia, serif;
  --sans: "Helvetica Neue", "Helvetica Neue LT Std", Helvetica, Arial, "Segoe UI", sans-serif;
  --pattern:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' width='44' height='56' viewBox='0 0 44 56'%3E%3Cg fill='none' stroke='%23CBBBA1' stroke-width='1.6'%3E%3Cpath d='M22 5c11 9 11 37 0 46C11 42 11 14 22 5z' transform='rotate(22 22 28)'/%3E%3C/g%3E%3Cpath d='M22 23c.8 2.6 2.4 4.2 5 5-2.6.8-4.2 2.4-5 5-.8-2.6-2.4-4.2-5-5 2.6-.8 4.2-2.4 5-5z' fill='%23CBBBA1'/%3E%3C/svg%3E");
}
*{box-sizing:border-box}
html,body{margin:0;padding:0;background:var(--ivory);color:var(--ink);font-family:var(--sans);font-size:16px;-webkit-text-size-adjust:100%}
button,input,select{font-family:inherit;font-size:inherit}
button{touch-action:manipulation;-webkit-tap-highlight-color:transparent}
.hidden{display:none!important}
.brandlogo{background:url(data:image/png;base64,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) no-repeat center/contain;aspect-ratio:640/174}
.brandlogo.green{background-image:url(data:image/png;base64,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)}

/* Top bar – dark green brand panel with logo pattern */
.topbar{position:sticky;top:0;z-index:30;display:flex;align-items:center;gap:18px;flex-wrap:wrap;padding:14px 24px;background:var(--olive);color:var(--beige);border-bottom:1px solid var(--olive-dd)}
.topbar::before{content:"";position:absolute;inset:0;background:var(--pattern);background-size:30px 38px;opacity:.07;pointer-events:none}
.topbar>*{position:relative}
.brand{display:flex;align-items:center;gap:20px;flex:1 1 340px;min-width:0}
.brand .brandlogo{width:210px;flex:none}
.brand-div{width:1px;align-self:stretch;background:rgba(203,187,161,.35)}
.brand-sub{font-size:11px;letter-spacing:.32em;text-transform:uppercase;color:var(--beige);line-height:1.7}
.brand-sub b{display:block;font-weight:700;letter-spacing:.22em;font-size:12px}
.clock{text-align:right;line-height:1.2}
#clockTime{font-family:var(--serif);font-size:28px;color:var(--gold-l);font-variant-numeric:tabular-nums;letter-spacing:.04em}
#clockDate{font-size:11px;letter-spacing:.12em;text-transform:uppercase;color:var(--beige);opacity:.85}
.top-actions{display:flex;gap:8px;flex-wrap:wrap}
.tbtn{min-height:46px;padding:0 18px;border-radius:999px;border:1px solid var(--beige);background:transparent;color:var(--beige);font-weight:700;cursor:pointer;letter-spacing:.06em;font-size:13px;text-transform:uppercase}
.tbtn:active{background:rgba(203,187,161,.2)}
.tbtn.on{background:var(--beige);color:var(--olive-dd)}

/* Status bar */
.statusbar{display:flex;gap:8px;flex-wrap:wrap;padding:8px 24px;background:var(--ivory-2);border-bottom:1px solid var(--line);font-size:12.5px}
.chip{display:inline-flex;align-items:center;gap:6px;padding:5px 12px;border-radius:999px;background:var(--card);border:1px solid var(--line);color:var(--muted);white-space:nowrap}
.chip b{color:var(--ink);font-weight:700}
.chip .d{width:8px;height:8px;border-radius:50%;background:var(--grey)}
.chip.ok .d{background:var(--green)} .chip.warn .d{background:var(--amber)} .chip.err .d{background:var(--red)}
.chip.err{border-color:#E2B2AC;background:var(--red-bg)} .chip.warn{border-color:#E8CB98;background:var(--orange-bg)}
.chip button{border:0;background:var(--olive);color:var(--beige);border-radius:999px;padding:3px 11px;font-size:12px;cursor:pointer;min-height:26px;font-weight:700}

/* Banners */
#banners{padding:0 24px}
.banner{margin-top:10px;padding:12px 16px;border-radius:var(--radius);display:flex;align-items:center;gap:12px;flex-wrap:wrap;font-size:15px;border:1px solid}
.banner.err{background:var(--red-bg);border-color:#E2B2AC;color:#6E1712}
.banner.warn{background:var(--orange-bg);border-color:#E8CB98;color:#6A4209}
.banner.info{background:var(--card);border-color:var(--beige);color:var(--olive-d);border-left:4px solid var(--olive)}
.banner .grow{flex:1 1 260px}

/* Section navigation – styled like the guideline index (01 LOGO, 02 COLORS…) */
.tabs{display:flex;gap:0;overflow-x:auto;padding:0 24px;background:var(--olive-d);scrollbar-width:thin;-webkit-overflow-scrolling:touch;border-top:1px solid rgba(203,187,161,.18)}
.tab{flex:none;min-height:54px;padding:0 10px;border:0;border-bottom:3px solid transparent;background:transparent;color:rgba(203,187,161,.72);font-weight:700;cursor:pointer;font-size:12.5px;letter-spacing:.05em;text-transform:uppercase}
.tab .no{font-family:var(--serif);font-weight:400;font-size:15px;margin-right:5px;opacity:.85;letter-spacing:0}
.tab.active{color:var(--beige);border-bottom-color:var(--beige)}
.tab .lk{font-size:10px;opacity:.7;margin-left:5px;border:1px solid currentColor;border-radius:3px;padding:0 4px}
main{padding:22px 24px 30px;max-width:1500px;margin:0 auto}
.pagefoot{max-width:1500px;margin:0 auto;padding:14px 24px 40px;display:flex;justify-content:space-between;gap:10px;flex-wrap:wrap;font-size:11px;color:var(--muted);letter-spacing:.04em;border-top:1px solid var(--line)}

/* Generic */
h2.sec{font-family:var(--sans);font-weight:700;color:var(--olive-d);font-size:22px;margin:4px 0 16px;letter-spacing:.01em;display:flex;align-items:center;gap:12px}
h2.sec::before{content:"";width:12px;height:12px;flex:none;background:var(--olive);clip-path:polygon(50% 0,62% 38%,100% 50%,62% 62%,50% 100%,38% 62%,0 50%,38% 38%)}
h3.sub{font-family:var(--sans);font-weight:700;color:var(--olive-d);font-size:16px;margin:24px 0 10px;letter-spacing:.06em;text-transform:uppercase}
.muted{color:var(--muted)} .small{font-size:13px}
.panel{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);box-shadow:var(--shadow);padding:18px}
.row{display:flex;gap:12px;flex-wrap:wrap;align-items:center}
.spacer{flex:1}
.btn{min-height:52px;padding:0 20px;border-radius:var(--radius);border:1.5px solid var(--olive);background:var(--card);color:var(--olive-d);font-weight:700;font-size:15.5px;letter-spacing:.02em;cursor:pointer;display:inline-flex;align-items:center;justify-content:center;gap:8px;user-select:none;-webkit-user-select:none;transition:transform .06s,filter .1s}
.btn:active{transform:scale(.97)}
.btn:disabled,.btn.dis{opacity:.4;cursor:not-allowed;transform:none}
.btn.primary{background:var(--olive);color:var(--beige);border-color:var(--olive)}
.btn.gold{background:var(--beige);border-color:var(--gold-d);color:var(--olive-dd)}
.btn.green{background:var(--green);border-color:var(--green);color:#fff}
.btn.red{background:var(--card);border-color:var(--red);color:var(--red)}
.btn.redfill{background:var(--red);border-color:var(--red);color:#fff}
.btn.orange{background:var(--card);border-color:var(--amber);color:var(--orange)}
.btn.orangefill{background:var(--amber);border-color:var(--amber);color:#fff}
.btn.blue{background:var(--blue);border-color:var(--blue);color:#fff}
.btn.sm{min-height:42px;padding:0 14px;font-size:13.5px}
.btn.xl{min-height:80px;font-size:20px;padding:0 30px;letter-spacing:.12em;text-transform:uppercase}
.btn .lock{font-size:11px;opacity:.7;letter-spacing:.04em;text-transform:none}
.inp{min-height:52px;padding:0 14px;border-radius:var(--radius);border:1.5px solid var(--line);background:#fff;color:var(--ink);font-size:17px;min-width:0}
.inp:focus{outline:none;border-color:var(--olive-l);box-shadow:0 0 0 3px rgba(88,103,63,.22)}
select.inp{padding-right:10px}
.inp.pin{font-size:28px;letter-spacing:.4em;text-align:center;width:100%}
label.fl{display:block;font-size:12px;color:var(--muted);margin:10px 0 4px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}

/* Status pills (colour + text label) */
.pill{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border-radius:999px;font-weight:700;font-size:12.5px;letter-spacing:.03em;white-space:nowrap;border:1px solid}
.pill .dot{width:9px;height:9px;border-radius:50%}
.pill.avail{color:var(--green);background:var(--green-bg);border-color:#BFD0A0} .pill.avail .dot{background:var(--green)}
.pill.next{color:#fff;background:var(--purple);border-color:var(--purple)} .pill.next .dot{background:#fff}
.pill.att{color:var(--blue);background:var(--blue-bg);border-color:var(--sky)} .pill.att .dot{background:var(--blue)}
.pill.brk{color:var(--orange);background:var(--orange-bg);border-color:#E3C189} .pill.brk .dot{background:var(--amber)}
.pill.out{color:var(--red);background:var(--red-bg);border-color:#E2B2AC} .pill.out .dot{background:var(--red)}
.pill.na{color:var(--grey);background:var(--grey-bg);border-color:#D2CBBE} .pill.na .dot{background:var(--grey)}

/* Dashboard */
.hero{display:grid;grid-template-columns:1.3fr 1fr;gap:16px;margin-bottom:18px}
.nextcard{background:var(--olive);color:var(--beige);border-radius:var(--radius);padding:24px 28px;box-shadow:var(--shadow);position:relative;overflow:hidden;min-height:160px;border-left:8px solid var(--purple)}
.nextcard::after{content:"";position:absolute;right:0;top:0;bottom:0;width:42%;background:var(--pattern);background-size:30px 38px;opacity:.12;-webkit-mask-image:linear-gradient(90deg,transparent,#000);mask-image:linear-gradient(90deg,transparent,#000)}
.nextcard>*{position:relative;z-index:1}
.nextcard .lbl{font-size:11.5px;letter-spacing:.3em;text-transform:uppercase;color:var(--beige);display:flex;align-items:center;gap:10px}
.nextcard .lbl .pill{letter-spacing:.03em;text-transform:none}
.nextcard .nm{font-family:var(--serif);font-size:50px;margin:8px 0 4px;letter-spacing:.06em;color:var(--gold-l);font-weight:400}
.nextcard .meta{font-size:14px;opacity:.85;letter-spacing:.03em}
.nextcard.none{border-left-color:var(--grey)}
.nextcard.none .nm{font-size:34px;opacity:.8}
.heroact{display:flex;flex-direction:column;gap:12px;justify-content:center}
.heroact .btn{width:100%}
.cards{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));gap:12px}
.card{background:var(--card);border:1px solid var(--line);border-radius:var(--radius);padding:14px 16px;box-shadow:var(--shadow);border-top:4px solid var(--beige)}
.card .v{font-family:var(--serif);font-size:38px;color:var(--olive-d);line-height:1.1}
.card .k{font-size:11.5px;color:var(--muted);font-weight:700;letter-spacing:.08em;text-transform:uppercase;margin-top:6px}
.card.c-avail{border-top-color:var(--green)} .card.c-att{border-top-color:var(--blue)} .card.c-brk{border-top-color:var(--amber)} .card.c-out{border-top-color:var(--red)} .card.c-na{border-top-color:var(--grey)} .card.c-next{border-top-color:var(--purple)}
.card .v.txt{font-size:24px;padding-top:10px;letter-spacing:.05em}

/* Queue */
.qlist{display:flex;flex-direction:column;gap:10px}
.qrow{display:grid;grid-template-columns:64px minmax(150px,1.4fr) 190px 150px 130px minmax(220px,1.6fr);gap:12px;align-items:center;background:var(--card);border:1px solid var(--line);border-left:6px solid var(--grey);border-radius:var(--radius);padding:12px 14px;box-shadow:var(--shadow)}
.qrow.avail{border-left-color:var(--green)} .qrow.next{border-left-color:var(--purple);background:#F8F1F9} .qrow.att{border-left-color:var(--blue)} .qrow.brk{border-left-color:var(--amber)}
.qpos{width:52px;height:52px;border-radius:50%;background:var(--olive);color:var(--beige);display:grid;place-items:center;font-family:var(--serif);font-size:24px}
.qrow.next .qpos{background:var(--purple);color:#fff}
.qname .nm{font-weight:700;font-size:18px;letter-spacing:.08em}
.qname .sub{font-size:12.5px;color:var(--muted)}
.qcount{font-size:13.5px;color:var(--muted)} .qcount b{font-size:24px;color:var(--olive-d);font-family:var(--serif);font-weight:400}
.timer{font-variant-numeric:tabular-nums;font-weight:700;font-size:20px}
.timer.att{color:var(--blue)} .timer.brk{color:var(--orange)}
.timer small{display:block;font-size:10.5px;font-weight:700;color:var(--muted);letter-spacing:.1em}
.qact{display:flex;gap:8px;flex-wrap:wrap;justify-content:flex-end}
.qhead{display:grid;grid-template-columns:64px minmax(150px,1.4fr) 190px 150px 130px minmax(220px,1.6fr);gap:12px;padding:0 14px 0 20px;font-size:11px;font-weight:700;color:var(--muted);letter-spacing:.14em;text-transform:uppercase}
.mv{min-width:46px;padding:0}

/* Attendance grid */
.sgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(270px,1fr));gap:14px}
.scard{background:var(--card);border:1px solid var(--line);border-top:5px solid var(--grey);border-radius:var(--radius);padding:14px 16px;box-shadow:var(--shadow);display:flex;flex-direction:column;gap:10px}
.scard.avail{border-top-color:var(--green)} .scard.next{border-top-color:var(--purple)} .scard.att{border-top-color:var(--blue)} .scard.brk{border-top-color:var(--amber)} .scard.out{border-top-color:var(--red)}
.sc-top{display:flex;justify-content:space-between;align-items:flex-start;gap:8px}
.sc-name{font-family:var(--serif);font-size:25px;letter-spacing:.08em;color:var(--olive-d)}
.sc-meta{font-size:13.5px;color:var(--muted);min-height:20px}
.sc-btns{display:flex;gap:8px;flex-wrap:wrap}
.sc-btns .btn{flex:1 1 110px}
.sc-foot{display:flex;justify-content:space-between;align-items:center;gap:8px;border-top:1px solid var(--line);padding-top:8px;font-size:12.5px;color:var(--muted)}
.addstaff{margin-top:18px}

/* Tables */
.tblwrap{overflow-x:auto;border:1px solid var(--line);border-radius:var(--radius);background:var(--card);box-shadow:var(--shadow);-webkit-overflow-scrolling:touch}
table.t{border-collapse:collapse;width:100%;font-size:14px}
table.t th{position:sticky;top:0;background:var(--olive);color:var(--beige);text-align:left;padding:12px;font-weight:700;font-size:11.5px;letter-spacing:.1em;text-transform:uppercase;white-space:nowrap}
table.t td{padding:10px 12px;border-top:1px solid var(--line);vertical-align:middle;white-space:nowrap}
table.t tr:nth-child(even) td{background:#F1EBE0}
table.t td.wrap{white-space:normal;min-width:220px}
.flag{color:var(--red);font-weight:700}
.tag{display:inline-block;padding:3px 9px;border-radius:999px;font-size:11.5px;font-weight:700;border:1px solid var(--line);background:#fff;letter-spacing:.03em}
.tag.man{color:var(--purple);border-color:#D9B9E8;background:var(--purple-bg)}
.tag.reg{color:var(--olive-d)}
.tag.ok{color:var(--green);border-color:#BFD0A0;background:var(--green-bg)}
.tag.pend{color:var(--blue);border-color:var(--sky);background:var(--blue-bg)}
.tag.bad{color:var(--red);border-color:#E2B2AC;background:var(--red-bg)}
.empty{padding:28px;text-align:center;color:var(--muted);font-style:italic}
details.dt{margin-top:12px}
details.dt>summary{cursor:pointer;font-weight:700;color:var(--olive-d);padding:12px 0;font-size:14px;letter-spacing:.08em;text-transform:uppercase;min-height:44px}
.grid2{display:grid;grid-template-columns:1fr 1fr;gap:16px}

/* Modal */
.overlay{position:fixed;inset:0;background:rgba(35,31,32,.55);z-index:100;display:flex;align-items:center;justify-content:center;padding:16px;-webkit-backdrop-filter:blur(2px);backdrop-filter:blur(2px)}
.modal{background:var(--ivory);border-radius:var(--radius);width:min(520px,100%);max-height:calc(100vh - 32px);display:flex;flex-direction:column;box-shadow:0 20px 60px rgba(0,0,0,.35);overflow:hidden}
.modal.wide{width:min(980px,100%)}
.modal-h{display:flex;align-items:center;justify-content:space-between;padding:14px 18px;background:var(--olive);color:var(--beige)}
.modal-h h3{margin:0;font-family:var(--sans);font-weight:700;font-size:15px;letter-spacing:.12em;text-transform:uppercase}
.modal-h .x{background:transparent;border:0;color:var(--beige);font-size:30px;width:46px;height:46px;cursor:pointer}
.modal-b{padding:18px;overflow:auto;-webkit-overflow-scrolling:touch}
.modal-f{display:flex;gap:10px;justify-content:flex-end;padding:12px 18px;border-top:1px solid var(--line);background:var(--ivory-2);flex-wrap:wrap}
.modal-f:empty{display:none}
.modal .brandlogo{width:min(320px,80%);margin:4px auto 16px}
.merr{color:var(--red);font-weight:700;min-height:20px;margin-top:8px}
.note{font-size:13px;color:var(--muted);background:var(--card);border-left:3px solid var(--beige);border-radius:4px;padding:10px 12px;margin-top:12px}
.pickgrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(160px,1fr));gap:10px}
.pickgrid .btn{min-height:64px;font-size:17px;letter-spacing:.06em}
.pickgrid .btn.sel{background:var(--purple);border-color:var(--purple);color:#fff}
.edrow{display:grid;grid-template-columns:110px 1fr 1fr auto;gap:10px;align-items:end;padding:10px 0;border-bottom:1px dashed var(--line)}
.edrow .inp{width:100%;min-height:46px;font-size:15px}
.guide h4{font-family:var(--sans);color:var(--olive-d);font-weight:700;font-size:14px;letter-spacing:.1em;text-transform:uppercase;margin:18px 0 6px}
.guide ol,.guide ul{margin:4px 0 8px;padding-left:22px;line-height:1.55}

/* Toasts */
#toasts{position:fixed;left:50%;bottom:20px;transform:translateX(-50%);z-index:200;display:flex;flex-direction:column;gap:8px;align-items:center;width:min(640px,calc(100% - 24px));pointer-events:none}
.toast{pointer-events:auto;background:var(--olive);color:var(--gold-l);padding:14px 20px;border-radius:var(--radius);box-shadow:0 8px 30px rgba(0,0,0,.3);font-size:15.5px;border-left:5px solid var(--beige);width:100%}
.toast.err{border-left-color:#FF8A80;background:#4A1A16;color:#fff}
.toast.ok{border-left-color:var(--sage)}
.toast.big{font-size:18px;padding:20px 24px;text-align:center;letter-spacing:.04em}
.toast.big b{font-family:var(--serif);color:var(--beige);font-size:34px;font-weight:400;letter-spacing:.05em}

@media (max-width:1200px){
  .qhead{display:none}
  .qrow{grid-template-columns:56px 1fr auto;grid-template-areas:"pos name status" "pos count timer" "act act act"}
  .qpos{grid-area:pos} .qname{grid-area:name} .qstat{grid-area:status;justify-self:end} .qcount{grid-area:count} .qtimer{grid-area:timer;justify-self:end} .qact{grid-area:act;justify-content:stretch} .qact .btn{flex:1 1 120px} .qact .btn.mv{flex:0 0 58px}
}
@media (max-width:900px){
  .hero{grid-template-columns:1fr} .grid2{grid-template-columns:1fr}
  .nextcard .nm{font-size:40px}
  .clock{text-align:left}
}
@media (max-width:600px){
  .topbar,.statusbar,.tabs,main,#banners,.pagefoot{padding-left:12px;padding-right:12px}
  .brand .brandlogo{width:160px} .brand-div,.brand-sub{display:none} #clockTime{font-size:22px}
  .edrow{grid-template-columns:1fr}
}
@media print{.topbar,.tabs,.statusbar,#banners,.btn{display:none!important}}
</style>
</head>
<body>
<div id="app">
  <header class="topbar">
    <div class="brand">
      <div class="brandlogo" role="img" aria-label="Pandoras Art Jewellery"></div>
      <div class="brand-div"></div>
      <div class="brand-sub"><b>Staff Management System</b><span id="storeLabel">—</span></div>
    </div>
    <div class="clock"><div id="clockTime">--:--:--</div><div id="clockDate">Loading…</div></div>
    <div class="top-actions">
      <button class="tbtn" id="mgrBtn" data-act="mgrToggle">Manager: Locked</button>
      <button class="tbtn" data-act="help">Help</button>
      <button class="tbtn" data-act="fullscreen" id="fsBtn">Full Screen</button>
    </div>
  </header>
  <div id="statusbar" class="statusbar"></div>
  <div id="banners"></div>
  <nav id="tabs" class="tabs" aria-label="Sections"></nav>
  <main id="main"><div class="empty">Starting application…</div></main>
  <footer class="pagefoot"><span>Pandoras Art Jewellery</span><span>Staff Management System</span><span id="footStore"></span></footer>
</div>
<div id="modalRoot"></div>
<div id="toasts" aria-live="polite"></div>
<noscript><div style="padding:30px;font-size:20px;color:#900">JavaScript is disabled. Please enable JavaScript in your browser to use the Pandoras Staff Management System.</div></noscript>

<script>
'use strict';
(function(){
/* =====================================================================
   PANDORAS – STAFF MANAGEMENT SYSTEM  (offline, single file)
   Pandoras Art Jewellery · Jubilee Hills
   ===================================================================== */
const APP_VERSION = '2.0.0';
const DEFAULT_STORES = ['Jubilee Hills', 'Banjara Hills'];
const LEGACY_STAFF = ['ANAMIKA','SAMIYA','SABA','ROJA','SEEMA','FATIMA','SACHIN2','OMAR','POOJA','OBED'];   // v1 preloaded names (removed on upgrade if unused)
const IST = 19800000;              // +05:30 in ms
const DAY = 86400000;
const DAY_START_H = 9;             // working day starts 9:00 AM IST
const XLSX_MIME = 'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet';
const DB_NAME = 'PandorasSMS_JubileeHills';

/* ---------------- helpers ---------------- */
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => Array.from(r.querySelectorAll(s));
let FIXED_NOW = null;                       // used when re-applying actions after another device changed the records
const now = () => FIXED_NOW != null ? FIXED_NOW : Date.now();
const pad = (n, l=2) => String(n).padStart(l, '0');
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const clone = v => v === undefined ? undefined : JSON.parse(JSON.stringify(v));
const rand = () => Math.random().toString(36).slice(2, 8);
const MONTHS = ['January','February','March','April','May','June','July','August','September','October','November','December'];
const WDAYS = ['Sunday','Monday','Tuesday','Wednesday','Thursday','Friday','Saturday'];

function istD(ms){ return new Date(ms + IST); }
function workingDate(ms){ const d = new Date(ms + IST - DAY_START_H*3600000); return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate()); }
function istDateStr(ms){ const d = istD(ms); return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate()); }
function fmtTime(ms, sec=true){ if(ms == null) return '—'; const d = istD(ms); let h = d.getUTCHours(); const ap = h >= 12 ? 'PM' : 'AM'; h = h % 12 || 12; return pad(h)+':'+pad(d.getUTCMinutes())+(sec?':'+pad(d.getUTCSeconds()):'')+' '+ap; }
function fmtDateStr(s){ if(!s) return ''; const [y,m,d] = s.split('-'); return d+'-'+m+'-'+y; }
function fmtDT(ms){ return ms == null ? '—' : fmtDateStr(istDateStr(ms))+' '+fmtTime(ms); }
function fmtDur(ms){ if(ms == null || isNaN(ms)) return '—'; ms = Math.max(0, ms); const s = Math.floor(ms/1000); return pad(Math.floor(s/3600))+':'+pad(Math.floor(s%3600/60))+':'+pad(s%60); }
function fmtHM(ms){ if(ms == null || isNaN(ms)) return '—'; const m = Math.floor(Math.max(0,ms)/60000); return Math.floor(m/60)+'h '+pad(m%60)+'m'; }
function longDateOf(dateStr){ const [y,m,d] = dateStr.split('-').map(Number); const dt = new Date(Date.UTC(y,m-1,d)); return WDAYS[dt.getUTCDay()]+', '+d+' '+MONTHS[m-1]+' '+y; }
function toInput(ms){ if(ms == null) return ''; const d = istD(ms); return d.getUTCFullYear()+'-'+pad(d.getUTCMonth()+1)+'-'+pad(d.getUTCDate())+'T'+pad(d.getUTCHours())+':'+pad(d.getUTCMinutes()); }
function fromInput(v){ if(!v) return null; const m = String(v).match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2})/); if(!m) return NaN; return Date.UTC(+m[1], +m[2]-1, +m[3], +m[4], +m[5]) - IST; }
function dayStartMs(dateStr){ const [y,m,d] = dateStr.split('-').map(Number); return Date.UTC(y,m-1,d,DAY_START_H) - IST; }
function storeSlug(name){ return String(name || 'Store').trim().replace(/\s+/g, '_').replace(/[^A-Za-z0-9_-]/g, '') || 'Store'; }
function fileNameFor(day){ const nm = day.storeName || (S.store ? S.store.name : 'Store'); return 'Pandoras_' + storeSlug(nm) + '_' + fmtDateStr(day.date) + '.xlsx'; }
function dk(date, storeId){ return (storeId || S.storeId) + '|' + date; }
function E(msg){ throw new Error(msg); }

/* ---------------- SHA-256 (pure JS; works offline and on file://) ---------------- */
const sha256 = (function(){
  const K = [], H0 = [];
  let n = 2, found = 0;
  const isPrime = x => { for(let f=2; f*f<=x; f++) if(x%f===0) return false; return true; };
  while(found < 64){ if(isPrime(n)){ if(found < 8) H0[found] = (Math.pow(n, 1/2) * 4294967296) | 0; K[found] = (Math.pow(n, 1/3) * 4294967296) | 0; found++; } n++; }
  const ror = (x, k) => (x >>> k) | (x << (32 - k));
  return function(str){
    const bytes = new TextEncoder().encode(str);
    const l = bytes.length, total = ((l + 9 + 63) >> 6) << 6;
    const m = new Uint8Array(total); m.set(bytes); m[l] = 0x80;
    const dv = new DataView(m.buffer);
    dv.setUint32(total - 4, (l * 8) >>> 0); dv.setUint32(total - 8, Math.floor(l * 8 / 4294967296));
    const H = H0.slice(); const w = new Int32Array(64);
    for(let i = 0; i < total; i += 64){
      for(let t = 0; t < 16; t++) w[t] = dv.getUint32(i + t*4);
      for(let t = 16; t < 64; t++){
        const a = w[t-15], b = w[t-2];
        const s0 = ror(a,7) ^ ror(a,18) ^ (a >>> 3), s1 = ror(b,17) ^ ror(b,19) ^ (b >>> 10);
        w[t] = (w[t-16] + s0 + w[t-7] + s1) | 0;
      }
      let [a,b,c,d,e,f,g,h] = H;
      for(let t = 0; t < 64; t++){
        const t1 = (h + (ror(e,6) ^ ror(e,11) ^ ror(e,25)) + ((e & f) ^ (~e & g)) + K[t] + w[t]) | 0;
        const t2 = ((ror(a,2) ^ ror(a,13) ^ ror(a,22)) + ((a & b) ^ (a & c) ^ (b & c))) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = b; b = a; a = (t1 + t2) | 0;
      }
      H[0]=(H[0]+a)|0; H[1]=(H[1]+b)|0; H[2]=(H[2]+c)|0; H[3]=(H[3]+d)|0; H[4]=(H[4]+e)|0; H[5]=(H[5]+f)|0; H[6]=(H[6]+g)|0; H[7]=(H[7]+h)|0;
    }
    return H.map(x => (x >>> 0).toString(16).padStart(8, '0')).join('');
  };
})();
const hashPin = (pin, salt) => sha256(salt + ':pandoras:' + pin);

/* ---------------- Storage layer (IndexedDB → localStorage → memory fallback) ---------------- */
const Store = {
  mode: 'memory', db: null, mem: {kv:{}, days:{}}, lastOk: null, error: null,
  async init(){
    if(window.indexedDB){
      try{
        this.db = await new Promise((res, rej) => {
          const r = indexedDB.open(DB_NAME, 1);
          r.onupgradeneeded = () => { const db = r.result; ['kv','days'].forEach(s => { if(!db.objectStoreNames.contains(s)) db.createObjectStore(s); }); };
          r.onsuccess = () => res(r.result);
          r.onerror = () => rej(r.error || new Error('IndexedDB open failed'));
          r.onblocked = () => rej(new Error('IndexedDB blocked by another window'));
        });
        await this._idb('kv', 'put', '__test', now());
        this.mode = 'idb'; return;
      }catch(e){ console.warn('IndexedDB unavailable', e); this.db = null; }
    }
    try{ localStorage.setItem('__pandoras_t', '1'); localStorage.removeItem('__pandoras_t'); this.mode = 'local'; }
    catch(e){ this.mode = 'memory'; }
  },
  _idb(store, op, key, val){
    return new Promise((res, rej) => {
      let tx; try{ tx = this.db.transaction(store, (op === 'get' || op === 'getAll') ? 'readonly' : 'readwrite'); }catch(e){ return rej(e); }
      const os = tx.objectStore(store); let r;
      if(op === 'put') r = os.put(val, key); else if(op === 'get') r = os.get(key); else if(op === 'getAll') r = os.getAll();
      else if(op === 'delete') r = os.delete(key); else if(op === 'clear') r = os.clear();
      tx.oncomplete = () => res(r ? r.result : undefined);
      tx.onerror = () => rej(tx.error || (r && r.error) || new Error('Storage write failed'));
      tx.onabort = () => rej(tx.error || new Error('Storage transaction aborted'));
    });
  },
  _lk(s, k){ return 'pandoras:' + s + ':' + k; },
  async get(s, k){
    if(this.mode === 'idb') return this._idb(s, 'get', k);
    if(this.mode === 'local'){ const v = localStorage.getItem(this._lk(s,k)); return v ? JSON.parse(v) : undefined; }
    return clone(this.mem[s][k]);
  },
  async put(s, k, v){
    try{
      if(this.mode === 'idb') await this._idb(s, 'put', k, v);
      else if(this.mode === 'local'){ if(k === 'folderHandle') return; localStorage.setItem(this._lk(s,k), JSON.stringify(v)); }
      else { if(k === 'folderHandle') return; this.mem[s][k] = clone(v); }
      this.lastOk = now(); this.error = null;
    }catch(e){ this.error = (e && e.message) || String(e); renderChrome(); throw new Error('Could not save to browser storage: ' + this.error); }
  },
  async all(s){
    if(this.mode === 'idb') return this._idb(s, 'getAll');
    if(this.mode === 'local'){ const out = []; const p = 'pandoras:' + s + ':'; for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && k.startsWith(p)) out.push(JSON.parse(localStorage.getItem(k))); } return out; }
    return Object.values(this.mem[s]).map(clone);
  },
  async del(s, k){
    if(this.mode === 'idb') return this._idb(s, 'delete', k);
    if(this.mode === 'local') return localStorage.removeItem(this._lk(s,k));
    delete this.mem[s][k];
  },
  async clear(s){
    if(this.mode === 'idb') return this._idb(s, 'clear');
    if(this.mode === 'local'){ const p = 'pandoras:' + s + ':'; const ks = []; for(let i = 0; i < localStorage.length; i++){ const k = localStorage.key(i); if(k && k.startsWith(p)) ks.push(k); } ks.forEach(k => localStorage.removeItem(k)); return; }
    this.mem[s] = {};
  }
};

/* ---------------- Application state ---------------- */
const S = {
  settings: null, staff: [], day: null, stores: [], storeId: null, store: null, role: null,
  tab: 'dashboard', mgrUntil: 0, pinFails: 0, pinLockUntil: 0,
  histDays: [], histDate: null, histStaff: '', custFilter: 'all',
  persistent: null, otherWindow: false
};
const FOLDER = { supported: typeof window.showDirectoryPicker === 'function', handle: null, state: 'none', name: '', saving: false, lastError: null, lastAttempt: 0, reason: '' };
let BUSY = false;

function newDay(date){
  return { date, storeId: S.storeId, storeName: S.store ? S.store.name : '', status: 'active', createdAt: now(), rev: 0, seq: 0, token: 0, queue: [], staff: {}, customers: [], log: [], lastChangeAt: 0, excelSavedAt: null, lastDownloadAt: null, archivedAt: null };
}
function staffById(id){ return S.staff.find(s => s.id === id); }
function sname(id){ const s = staffById(id); return s ? s.name : '(removed staff)'; }
function rec(id, day = S.day){ return day.staff[id] || (day.staff[id] = { seq: null, status: 'na', sessions: [], breaks: [], cur: null }); }
function peek(id, day = S.day){ return day.staff[id] || { seq: null, status: 'na', sessions: [], breaks: [], cur: null }; }
function logTo(day, staff, action, extra = {}){ day.log.push({ ts: now(), staff: staff || '—', action, corr: extra.corr || '', manual: extra.manual || '' }); }
function log(staff, action, extra){ logTo(S.day, staff, action, extra); }
function eligibleId(){ return S.day.queue.find(id => peek(id).status === 'available') || null; }
function isMgr(){ return S.mgrUntil > now(); }

/* =====================================================================
   ONLINE DATA – one shared database on Netlify for every device.
   This device keeps a copy (works through short internet cuts) and
   uploads changes automatically.
   ===================================================================== */
const DEV = (() => { try{ let d = localStorage.getItem('pandoras.dev'); if(!d){ d = rand() + rand(); localStorage.setItem('pandoras.dev', d); } return d; }catch(e){ return rand(); } })();
let SESSION = null;          // { token, role: 'admin' | 'store', storeId, exp }
let ADMIN_TOKEN = null;      // short-lived token after the main admin PIN is typed on a store device
const SYNC = { busy: false, state: 'idle', err: '', last: 0, base: null, dirty: false, pending: [], staffBase: 0, staffDirty: false };
const onWeb = () => /^https?:$/.test(location.protocol);
function loadSession(){ try{ SESSION = JSON.parse(localStorage.getItem('pandoras.session') || 'null'); }catch(e){ SESSION = null; } if(SESSION && (!SESSION.token || SESSION.exp < Date.now())) SESSION = null; }
function saveSession(){ try{ if(SESSION) localStorage.setItem('pandoras.session', JSON.stringify(SESSION)); else localStorage.removeItem('pandoras.session'); }catch(e){} }
let EXPIRED_SHOWN = false;
function sessionExpired(){ SESSION = null; saveSession(); if(!EXPIRED_SHOWN){ EXPIRED_SHOWN = true; toast('Your sign-in has expired. Please sign in again.', 'err', 6000); setTimeout(() => location.reload(), 2500); } }
async function api(op, body = {}, timeout = 25000){
  if(!onWeb()) E('Please open the app from your Netlify website link.');
  if(navigator.onLine === false){ const er = new Error('No internet connection.'); er.offline = true; throw er; }
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), timeout);
  let r;
  try{ r = await fetch('/.netlify/functions/api', { method: 'POST', headers: Object.assign({ 'content-type': 'application/json' }, SESSION ? { authorization: 'Bearer ' + SESSION.token } : {}), body: JSON.stringify(Object.assign({ op }, body)), signal: ctl.signal, cache: 'no-store' }); }
  catch(e){ const er = new Error(e.name === 'AbortError' ? 'The server did not answer in time.' : 'No connection to the server.'); er.offline = true; throw er; }
  finally{ clearTimeout(tm); }
  let j = {}; try{ j = await r.json(); }catch(e){}
  if(r.status === 404){ const er = new Error('The server part is not deployed (deploy from GitHub, not drag-and-drop).'); er.offline = true; throw er; }
  if(r.status === 401){ sessionExpired(); E(j.error || 'Session expired.'); }
  if(r.status === 409 && j.conflict){ const er = new Error('conflict'); er.conflict = j; throw er; }
  if(!r.ok || j.ok === false) E(j.error || ('Server error ' + r.status));
  return j;
}
const strip = d => { const x = JSON.parse(JSON.stringify(d)); delete x._base; return x; };
async function cacheDay(){ try{ await Store.put('kv', 'cache:day:' + S.storeId, { day: S.day, base: SYNC.base, dirty: SYNC.dirty }); }catch(e){} }
let syncTimer = null;
function scheduleSync(ms){ clearTimeout(syncTimer); syncTimer = setTimeout(() => sync().catch(() => {}), ms || 0); }
function markDirty(){ SYNC.dirty = true; cacheDay(); scheduleSync(300); renderChrome(); }
async function saveDayObj(day){
  if(S.day && day.date === S.day.date && day.storeId === S.day.storeId){ S.day = day; markDirty(); return; }
  const base = day._base;
  try{ await api('putDay', { storeId: day.storeId, day: strip(day), baseRev: base == null ? null : base }); day._base = day.rev; }
  catch(e){ if(e.conflict) E('That day was changed on another device at the same time. Please open it again and repeat the change.'); throw e; }
}
async function loadDay(date, storeId){
  const sid = storeId || S.storeId;
  if(S.day && S.day.date === date && S.day.storeId === sid) return S.day;
  const j = await api('getDay', { storeId: sid, date });
  if(j.day) j.day._base = j.day.rev;
  return j.day || null;
}
async function storeDays(){
  const j = await api('listDays', { storeId: S.storeId, limit: 31 });
  return j.days.map(d => (S.day && d.date === S.day.date) ? S.day : Object.assign(d, { _base: d.rev }));
}
async function saveStaff(){
  try{ await Store.put('kv', 'cache:staff:' + S.storeId, { rev: SYNC.staffBase, list: S.staff }); }catch(e){}
  try{ const j = await api('putStaff', { storeId: S.storeId, list: S.staff, baseRev: SYNC.staffBase }); SYNC.staffBase = j.rev; SYNC.staffDirty = false; }
  catch(e){
    if(e.conflict){ await pullStaff(); render(); E('The staff list was changed on another device. It has been refreshed – please repeat your change.'); }
    if(e.offline){ SYNC.staffDirty = true; toast('Staff saved on this device – it will upload when the internet is back.', 'err', 6000); return; }
    throw e;
  }
}
async function pullStaff(){
  try{ const j = await api('getStaff', { storeId: S.storeId }); if(!SYNC.staffDirty){ S.staff = j.list || []; SYNC.staffBase = j.rev || 0; await Store.put('kv', 'cache:staff:' + S.storeId, { rev: SYNC.staffBase, list: S.staff }); } }
  catch(e){ const c = await Store.get('kv', 'cache:staff:' + S.storeId); if(c && !S.staff.length){ S.staff = c.list || []; SYNC.staffBase = c.rev || 0; } }
}
function applyConfig(c){
  S.stores = c.stores || S.stores; S.settings.cloud = Object.assign({ wa: false, drive: false, numbers: '', reportTime: '22:00' }, c.cloud || {});
  if(S.storeId) S.store = storeById(S.storeId) || S.store;
  Store.put('kv', 'cache:config', { stores: S.stores, cloud: S.settings.cloud }).catch(() => {});
}
async function pullConfig(){ try{ applyConfig(await api('config')); }catch(e){} }
async function saveSettings(){ try{ localStorage.setItem('pandoras.local', JSON.stringify({ autoLockMin: S.settings.autoLockMin })); }catch(e){} }
async function flushOutbox(){
  let box = []; try{ box = (await Store.get('kv', 'cache:outbox')) || []; }catch(e){}
  if(!box.length) return;
  const left = [];
  for(const it of box){ try{ await api('putDay', { storeId: it.day.storeId, day: strip(it.day), baseRev: it.base }); }catch(e){ if(e.offline) left.push(it); } }
  await Store.put('kv', 'cache:outbox', left);
}
/* Upload this device's changes / download other devices' changes */
async function sync(){
  if(SYNC.busy || !S.day || !SESSION) return;
  SYNC.busy = true;
  try{
    if(SYNC.staffDirty){ try{ const j = await api('putStaff', { storeId: S.storeId, list: S.staff, baseRev: SYNC.staffBase }); SYNC.staffBase = j.rev; SYNC.staffDirty = false; }catch(e){ if(e.conflict){ SYNC.staffDirty = false; await pullStaff(); } else throw e; } }
    await flushOutbox();
    for(let attempt = 0; attempt < 4; attempt++){
      if(!SYNC.dirty){
        const j = await api('getDay', { storeId: S.storeId, date: S.day.date, haveRev: SYNC.base });
        if(j.same) break;
        if(j.day){ if(j.day.rev !== SYNC.base || j.day.rev !== S.day.rev){ S.day = j.day; SYNC.base = j.day.rev; await cacheDay(); render(); } break; }
        SYNC.dirty = true; SYNC.base = null; continue;       // not on the server yet – upload it
      }
      const sent = strip(S.day);
      try{
        await api('putDay', { storeId: S.storeId, day: sent, baseRev: SYNC.base });
        SYNC.base = sent.rev;
        if(S.day.rev === sent.rev && S.day.lastChangeAt === sent.lastChangeAt){ SYNC.dirty = false; SYNC.pending = []; }
        await cacheDay(); break;
      }catch(e){
        if(!e.conflict) throw e;
        const server = e.conflict.day;
        if(!server){ SYNC.base = null; continue; }
        const ops = SYNC.pending.slice(), errs = [], local = S.day, serverRev = server.rev || 0;
        S.day = JSON.parse(JSON.stringify(server));
        for(const op of ops){
          const snap = JSON.stringify(S.day);
          try{ FIXED_NOW = op.at; op.fn(); S.day.rev = (S.day.rev || 0) + 1; S.day.lastChangeAt = op.at; }
          catch(err){ S.day = JSON.parse(snap); if(!op.quiet) errs.push(err.message); }
          finally{ FIXED_NOW = null; }
        }
        if(!ops.length && (local.rev || 0) > serverRev){ try{ await Store.put('kv', 'cache:conflict:' + local.date + ':' + Date.now(), local); }catch(x){} toast('Some changes made on this device while offline clashed with another device. The online records were kept.', 'err', 9000); }
        SYNC.base = serverRev; SYNC.dirty = ops.length > 0; SYNC.pending = ops;
        await cacheDay(); render();
        if(errs.length) toast('Another device changed the records at the same time. Not repeated: ' + errs.join('; '), 'err', 9000);
      }
    }
    SYNC.state = 'ok'; SYNC.err = ''; SYNC.last = Date.now();
  }catch(e){
    SYNC.state = e.offline ? 'offline' : 'error'; SYNC.err = e.message;
    if(SYNC.dirty || SYNC.staffDirty) scheduleSync(e.offline ? 20000 : 30000);
  }finally{ SYNC.busy = false; renderChrome(); }
}

/* ---------------- Statistics ---------------- */
function stats(day, id){
  const r = peek(id, day); const live = day.status === 'active'; const t = now();
  let inside = 0, brk = 0;
  r.sessions.forEach(s => { if(s.out != null) inside += s.out - s.in; else if(live) inside += t - s.in; });
  r.breaks.forEach(b => { if(b.end != null) brk += b.end - b.start; else if(live) brk += t - b.start; });
  const cust = day.customers.filter(c => c.staffId === id);
  const done = cust.filter(c => c.done != null);
  const attendMs = done.reduce((a, c) => a + (c.done - c.at), 0);
  const last = r.sessions[r.sessions.length - 1];
  return {
    r, first: r.sessions.length ? r.sessions[0].in : null, lastIn: last ? last.in : null,
    lastOut: last && last.out != null ? last.out : null, openSession: !!(last && last.out == null),
    entries: r.sessions.length, exits: r.sessions.filter(s => s.out != null).length,
    inside, brk, net: Math.max(0, inside - brk), alloc: cust.length, done: done.length,
    pending: cust.length - done.length, attendMs, avg: done.length ? attendMs / done.length : null
  };
}
function dayStaffIds(day){
  const ids = new Set(S.staff.filter(s => s.active).map(s => s.id));
  Object.keys(day.staff).forEach(id => { if(day.staff[id].sessions.length) ids.add(id); });
  day.customers.forEach(c => ids.add(c.staffId));
  return Array.from(ids).sort((a, b) => {
    const ra = peek(a, day).seq, rb = peek(b, day).seq;
    if(ra != null && rb != null) return ra - rb; if(ra != null) return -1; if(rb != null) return 1;
    return sname(a).localeCompare(sname(b));
  });
}
function flagsOf(day){
  if(day.status !== 'archived') return [];
  const f = [];
  Object.keys(day.staff).forEach(id => {
    const r = day.staff[id];
    r.sessions.forEach((s, i) => { if(s.out == null && !s.reviewed) f.push({ day: day.date, id, kind: 'logout', idx: i, text: `${sname(id)} – entry ${i+1}: logout time missing (logged in ${fmtTime(s.in)})` }); });
    r.breaks.forEach((b, i) => { if(b.end == null && !b.reviewed) f.push({ day: day.date, id, kind: 'break', idx: i, text: `${sname(id)} – break ${i+1}: break end missing (started ${fmtTime(b.start)})` }); });
  });
  day.customers.forEach(c => { if(c.done == null && !c.reviewed) f.push({ day: day.date, id: c.staffId, kind: 'customer', token: c.token, text: `Token #${c.token} (${c.staffName}): completion time missing (allocated ${fmtTime(c.at)})` }); });
  return f;
}
function statusLabel(day, id){
  const r = peek(id, day);
  if(day.status === 'active'){
    return ({ na: 'Not Arrived', available: 'Present – Available', attending: 'Present – Attending Customer', break: 'Present – On Break', out: 'Logged Out' })[r.status] || r.status;
  }
  if(!r.sessions.length) return 'Absent / Not Arrived';
  const open = r.sessions.some(s => s.out == null && !s.reviewed) || r.breaks.some(b => b.end == null && !b.reviewed);
  return open ? 'Present – NEEDS MANAGER REVIEW' : 'Present';
}

/* ---------------- Core actions ---------------- */
function moveToBottom(id){ S.day.queue = S.day.queue.filter(x => x !== id); S.day.queue.push(id); }
function assign(id, type){
  const r = rec(id); const tok = ++S.day.token;
  const skipped = [];
  if(type === 'regular'){ for(const q of S.day.queue){ if(q === id) break; const st = peek(q).status; skipped.push(sname(q) + (st === 'attending' ? ' (attending)' : ' (on break)')); } }
  S.day.customers.push({ token: tok, staffId: id, staffName: sname(id), at: now(), done: null, type });
  r.status = 'attending'; r.cur = tok;
  moveToBottom(id);
  if(type === 'manual') log(sname(id), `Manual allocation – customer token #${tok} (customer requested this salesperson)`, { manual: `Manual allocation – token #${tok}` });
  else log(sname(id), `Allocated customer token #${tok}` + (skipped.length ? ` – skipped busy: ${skipped.join(', ')}` : ''));
  return { tok, id };
}
const A = {
  login(id){
    const st = staffById(id); if(!st || !st.active) E('This staff member is not active.');
    const r = rec(id);
    if(['available','attending','break'].includes(r.status)) E(`${st.name} is already logged in.`);
    const first = r.seq == null; if(first) r.seq = ++S.day.seq;
    r.sessions.push({ in: now(), out: null }); r.status = 'available'; r.cur = null;
    moveToBottom(id);
    log(st.name, first ? `Logged in – arrival sequence #${r.seq}` : `Re-entered store (entry ${r.sessions.length}) – added to bottom of queue`);
    return `${st.name} logged in at ${fmtTime(now(), false)}`;
  },
  logout(id){
    const r = rec(id), n = sname(id);
    if(r.status === 'attending') E(`${n} is attending customer #${r.cur}. The manager must complete the customer before logout.`);
    if(r.status === 'break') E(`${n} is on break. End the break before logging out.`);
    if(r.status !== 'available') E(`${n} is not logged in.`);
    const s = r.sessions[r.sessions.length - 1]; s.out = now(); r.status = 'out';
    S.day.queue = S.day.queue.filter(x => x !== id);
    log(n, `Logged out (exit ${r.sessions.filter(x => x.out != null).length}) – time inside this entry ${fmtDur(s.out - s.in)}`);
    return `${n} logged out`;
  },
  startBreak(id){
    const r = rec(id), n = sname(id);
    if(r.status === 'attending') E(`${n} is attending a customer. Complete the customer before starting a break.`);
    if(r.status === 'break') E(`${n} is already on break.`);
    if(r.status !== 'available') E(`${n} must be logged in to start a break.`);
    r.breaks.push({ start: now(), end: null }); r.status = 'break';
    log(n, `Started break ${r.breaks.length} – queue position retained`);
    return `${n} is on break`;
  },
  endBreak(id){
    const r = rec(id), n = sname(id);
    if(r.status !== 'break') E(`${n} is not on break.`);
    const b = r.breaks[r.breaks.length - 1]; b.end = now(); r.status = 'available';
    log(n, `Ended break ${r.breaks.length} (${fmtDur(b.end - b.start)}) – eligible again at retained position`);
    return `${n} is back from break`;
  },
  allocate(){ const id = eligibleId(); if(!id) E('No salesperson is available. Staff must be logged in, not on break and not attending a customer.'); return assign(id, 'regular'); },
  manual(id){
    const r = peek(id);
    if(r.status !== 'available') E(`${sname(id)} is not available (must be logged in, not on break and not attending).`);
    return assign(id, 'manual');
  },
  complete(id){
    const r = rec(id), n = sname(id);
    if(r.status !== 'attending' || r.cur == null) E(`${n} has no active customer.`);
    const c = S.day.customers.find(c => c.token === r.cur);
    if(c){ c.done = now(); }
    r.status = 'available'; r.cur = null;
    log(n, `Completed customer token #${c ? c.token : '?'} – attending duration ${c ? fmtDur(c.done - c.at) : '—'}`);
    return `Token #${c ? c.token : ''} completed by ${n}`;
  },
  moveQueue(id, dir){
    const q = S.day.queue, i = q.indexOf(id), j = i + dir;
    if(i < 0 || j < 0 || j >= q.length) E('Cannot move further.');
    [q[i], q[j]] = [q[j], q[i]];
    log(sname(id), `Queue order changed: moved ${dir < 0 ? 'up' : 'down'} to position ${j+1}`, { corr: `Manager changed sequence: ${sname(id)} → position ${j+1}` });
  }
};

/* Apply a change locally, then upload it. If another device changed the same day
   at the same moment, the change is re-applied on top of theirs automatically. */
async function commit(fn, opt = {}){
  const snapshot = JSON.stringify(S.day); const at = Date.now();
  let res;
  try{ FIXED_NOW = at; res = fn(); }
  catch(e){ S.day = JSON.parse(snapshot); throw e; }
  finally{ FIXED_NOW = null; }
  S.day.rev = (S.day.rev || 0) + 1; S.day.lastChangeAt = at;
  SYNC.pending.push({ fn, at, quiet: !!opt.quiet }); SYNC.dirty = true;
  await cacheDay();
  if(opt.wait){ await sync(); } else scheduleSync(0);
  return res;
}
async function act(fn, successMsg){
  if(BUSY) return null; BUSY = true;
  try{
    await checkRollover(false);
    const res = await commit(fn);
    render();
    scheduleExcel();
    const msg = typeof successMsg === 'function' ? successMsg(res) : (successMsg || (typeof res === 'string' ? res : null));
    if(msg) toast(msg, 'ok');
    return res;
  }catch(e){ toast(e.message, 'err'); return null; }
  finally{ setTimeout(() => { BUSY = false; }, 300); }
}
async function syncCheck(){}

/* ---------------- Daily rollover (9:00 AM IST) ---------------- */
async function checkRollover(initial){
  const wd = workingDate(Date.now());
  if(S.day && S.day.date === wd) return false;
  let server = null, online = true;
  try{ server = (await api('getDay', { storeId: S.storeId, date: wd })).day; }catch(e){ if(!e.offline) throw e; online = false; }
  if(S.day && S.day.status === 'active' && S.day.date !== wd){
    if(online && SYNC.dirty) await sync();
    const prev = S.day;
    if(prev.status === 'active'){
      prev.status = 'archived'; prev.archivedAt = Date.now();
      logTo(prev, '—', 'Working day closed (automatic 9:00 AM IST rollover). Records archived.');
      const fl = flagsOf(prev);
      if(fl.length) logTo(prev, '—', `${fl.length} unfinished record(s) flagged for manager review – no times were invented`);
      prev.rev = (prev.rev || 0) + 1; prev.lastChangeAt = Date.now();
      let done = false;
      if(online){ try{ await api('putDay', { storeId: S.storeId, day: strip(prev), baseRev: SYNC.base }); done = true; }catch(e){ if(e.conflict) done = true; else if(!e.offline) throw e; } }
      if(!done){ const box = (await Store.get('kv', 'cache:outbox')) || []; box.push({ day: prev, base: SYNC.base }); await Store.put('kv', 'cache:outbox', box); }
      if(FOLDER.state === 'granted') await saveExcelToFolder(prev, true);
    }
  }
  if(server){ S.day = server; SYNC.base = server.rev; SYNC.dirty = false; }
  else { S.day = newDay(wd); logTo(S.day, '—', 'New working day started – all staff Not Arrived, queue and counts reset'); SYNC.base = null; SYNC.dirty = true; }
  SYNC.pending = [];
  await cacheDay();
  if(online) await sync();
  if(!initial){ toast('A new working day has started. The previous day has been archived.', 'ok', 6000); render(); }
  return true;
}

/* =====================================================================
   XLSX WRITER (genuine Office Open XML, no external libraries)
   ===================================================================== */
const CRC_T = (() => { const t = new Uint32Array(256); for(let n = 0; n < 256; n++){ let c = n; for(let k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
function crc32(u8){ let c = 0xFFFFFFFF; for(let i = 0; i < u8.length; i++) c = CRC_T[(c ^ u8[i]) & 0xFF] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
function zipStore(files){
  const enc = new TextEncoder(); const parts = [], central = []; let offset = 0;
  const d = istD(now());
  const dosTime = (d.getUTCHours() << 11) | (d.getUTCMinutes() << 5) | Math.floor(d.getUTCSeconds() / 2);
  const dosDate = ((d.getUTCFullYear() - 1980) << 9) | ((d.getUTCMonth() + 1) << 5) | d.getUTCDate();
  for(const f of files){
    const name = enc.encode(f.name); const data = typeof f.data === 'string' ? enc.encode(f.data) : f.data;
    const crc = crc32(data), len = data.length;
    const lh = new Uint8Array(30 + name.length), lv = new DataView(lh.buffer);
    lv.setUint32(0, 0x04034b50, true); lv.setUint16(4, 20, true); lv.setUint16(6, 0x0800, true); lv.setUint16(8, 0, true);
    lv.setUint16(10, dosTime, true); lv.setUint16(12, dosDate, true); lv.setUint32(14, crc, true);
    lv.setUint32(18, len, true); lv.setUint32(22, len, true); lv.setUint16(26, name.length, true); lv.setUint16(28, 0, true);
    lh.set(name, 30); parts.push(lh, data);
    const ch = new Uint8Array(46 + name.length), cv = new DataView(ch.buffer);
    cv.setUint32(0, 0x02014b50, true); cv.setUint16(4, 20, true); cv.setUint16(6, 20, true); cv.setUint16(8, 0x0800, true);
    cv.setUint16(10, 0, true); cv.setUint16(12, dosTime, true); cv.setUint16(14, dosDate, true); cv.setUint32(16, crc, true);
    cv.setUint32(20, len, true); cv.setUint32(24, len, true); cv.setUint16(28, name.length, true);
    cv.setUint32(42, offset, true); ch.set(name, 46); central.push(ch);
    offset += lh.length + len;
  }
  const cdSize = central.reduce((a, c) => a + c.length, 0);
  const eo = new Uint8Array(22), ev = new DataView(eo.buffer);
  ev.setUint32(0, 0x06054b50, true); ev.setUint16(8, files.length, true); ev.setUint16(10, files.length, true);
  ev.setUint32(12, cdSize, true); ev.setUint32(16, offset, true);
  const all = parts.concat(central, [eo]); const size = all.reduce((a, c) => a + c.length, 0);
  const out = new Uint8Array(size); let p = 0; for(const c of all){ out.set(c, p); p += c.length; } return out;
}
const XS = { hdr: 1, txt: 2, dt: 3, t: 4, dur: 5, d: 6, num: 7, flag: 8 };
const xEsc = s => String(s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;').replace(/"/g,'&quot;');
function colL(i){ let s = ''; i++; while(i > 0){ const m = (i - 1) % 26; s = String.fromCharCode(65 + m) + s; i = Math.floor((i - 1) / 26); } return s; }
const xSerial = ms => (ms + IST) / DAY + 25569;
const xDate = ds => { const [y,m,d] = ds.split('-').map(Number); return Date.UTC(y, m-1, d) / DAY + 25569; };
const C = {
  s: (v, flag) => ({ t: 's', v, flag }), n: v => ({ t: 'n', v }), dt: v => (v == null ? null : { t: 'dt', v }),
  tm: v => (v == null ? null : { t: 't', v }), dur: v => (v == null ? null : { t: 'dur', v }), d: v => ({ t: 'd', v })
};
function cellXml(ref, c){
  if(c == null || c.v == null || c.v === '') return `<c r="${ref}" s="${XS.txt}"/>`;
  switch(c.t){
    case 'n': return `<c r="${ref}" s="${XS.num}"><v>${Number(c.v)}</v></c>`;
    case 'dt': return `<c r="${ref}" s="${XS.dt}"><v>${xSerial(c.v).toFixed(8)}</v></c>`;
    case 't': return `<c r="${ref}" s="${XS.t}"><v>${(((c.v + IST) % DAY) / DAY).toFixed(8)}</v></c>`;
    case 'dur': return `<c r="${ref}" s="${XS.dur}"><v>${(Math.max(0, c.v) / DAY).toFixed(8)}</v></c>`;
    case 'd': return `<c r="${ref}" s="${XS.d}"><v>${xDate(c.v)}</v></c>`;
    default: return `<c r="${ref}" t="inlineStr" s="${c.flag ? XS.flag : XS.txt}"><is><t xml:space="preserve">${xEsc(c.v)}</t></is></c>`;
  }
}
function sheetXml(sh){
  const nC = sh.cols.length, lastRow = sh.rows.length + 1, lastCol = colL(nC - 1);
  let x = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n<worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships">';
  x += `<dimension ref="A1:${lastCol}${lastRow}"/>`;
  x += '<sheetViews><sheetView workbookViewId="0"' + (sh.first ? ' tabSelected="1"' : '') + '><pane ySplit="1" topLeftCell="A2" activePane="bottomLeft" state="frozen"/><selection pane="bottomLeft" activeCell="A2" sqref="A2"/></sheetView></sheetViews>';
  x += '<sheetFormatPr defaultRowHeight="18" customHeight="1"/><cols>';
  sh.cols.forEach((c, i) => { x += `<col min="${i+1}" max="${i+1}" width="${c.w}" customWidth="1"/>`; });
  x += '</cols><sheetData>';
  x += '<row r="1" ht="30" customHeight="1">' + sh.cols.map((c, i) => `<c r="${colL(i)}1" t="inlineStr" s="${XS.hdr}"><is><t>${xEsc(c.h)}</t></is></c>`).join('') + '</row>';
  sh.rows.forEach((row, ri) => { const r = ri + 2; x += `<row r="${r}">` + sh.cols.map((c, ci) => cellXml(colL(ci) + r, row[ci])).join('') + '</row>'; });
  x += '</sheetData>';
  x += `<autoFilter ref="A1:${lastCol}${lastRow}"/>`;
  x += '<pageMargins left="0.5" right="0.5" top="0.6" bottom="0.6" header="0.3" footer="0.3"/><pageSetup orientation="landscape" fitToWidth="1" fitToHeight="0"/>';
  x += '</worksheet>';
  return x;
}
function buildSheets(day){
  const ids = dayStaffIds(day); const live = day.status === 'active';
  const D = C.d(day.date);
  // 1 Daily attendance
  const s1 = ids.map(id => {
    const s = stats(day, id);
    let lastOut = C.dt(s.lastOut);
    if(s.openSession) lastOut = live ? C.s('Still in store') : C.s('MISSING – manager review', true);
    const lbl = statusLabel(day, id);
    return [D, C.s(sname(id)), s.r.seq != null ? C.n(s.r.seq) : null, C.dt(s.first), s.entries ? lastOut : null,
      C.n(s.entries), C.n(s.exits), C.dur(s.inside), C.dur(s.brk), C.dur(s.net), C.s(lbl, /REVIEW/.test(lbl))];
  });
  // 2 Entry & exit history
  const s2 = [];
  ids.forEach(id => { peek(id, day).sessions.forEach((x, i) => {
    let out = C.dt(x.out), dur = x.out != null ? C.dur(x.out - x.in) : null;
    if(x.out == null){ if(live){ out = C.s('Still in store'); dur = C.dur(now() - x.in); } else out = C.s(x.reviewed ? 'Not recorded (reviewed)' : 'MISSING – manager review', !x.reviewed); }
    s2.push([C.s(sname(id)), C.n(i + 1), C.dt(x.in), out, dur]);
  }); });
  // 3 Customer history
  const s3 = day.customers.map(c => {
    const pend = c.done == null;
    return [C.n(c.token), C.s(c.staffName), C.dt(c.at), pend ? C.s(live ? 'In progress' : (c.reviewed ? 'Not recorded (reviewed)' : 'MISSING – manager review'), !live && !c.reviewed) : C.dt(c.done),
      pend ? null : C.dur(c.done - c.at), C.s(c.type === 'manual' ? 'Manual' : 'Regular'), C.s(pend ? (live ? 'Pending' : 'Pending – not completed') : 'Completed', pend && !live)];
  });
  // 4 Break history
  const s4 = [];
  ids.forEach(id => { peek(id, day).breaks.forEach((b, i) => {
    let end = C.dt(b.end), dur = b.end != null ? C.dur(b.end - b.start) : null;
    if(b.end == null){ if(live){ end = C.s('On break now'); dur = C.dur(now() - b.start); } else end = C.s(b.reviewed ? 'Not recorded (reviewed)' : 'MISSING – manager review', !b.reviewed); }
    s4.push([C.s(sname(id)), C.n(i + 1), C.dt(b.start), end, dur]);
  }); });
  // 5 Staff performance
  const s5 = ids.map(id => { const s = stats(day, id); return [C.s(sname(id)), C.n(s.alloc), C.n(s.done), C.n(s.pending), C.dur(s.attendMs), s.avg != null ? C.dur(s.avg) : null, C.dur(s.brk), C.dur(s.net)]; });
  // 6 Activity log
  const s6 = day.log.map(l => [C.d(istDateStr(l.ts)), C.tm(l.ts), C.s(l.staff), C.s(l.action), C.s(l.corr), C.s(l.manual)]);
  return [
    { name: 'DAILY ATTENDANCE', first: true, cols: [{h:'Date',w:13},{h:'Staff Name',w:20},{h:'Arrival Sequence',w:11},{h:'First Login Time',w:24},{h:'Final Logout Time',w:26},{h:'Total Entries',w:10},{h:'Total Exits',w:10},{h:'Total Time Inside Store',w:14},{h:'Total Break Duration',w:14},{h:'Net Working Hours',w:14},{h:'Attendance Status',w:32}], rows: s1 },
    { name: 'ENTRY AND EXIT HISTORY', cols: [{h:'Staff Name',w:20},{h:'Entry Number',w:10},{h:'Login Date & Time',w:24},{h:'Logout Date & Time',w:26},{h:'Duration Inside Store',w:14}], rows: s2 },
    { name: 'CUSTOMER HISTORY', cols: [{h:'Customer Token No.',w:12},{h:'Staff Name',w:20},{h:'Allocation Time',w:24},{h:'Completion Time',w:26},{h:'Customer Attending Duration',w:16},{h:'Regular / Manual Allocation',w:16},{h:'Status',w:24}], rows: s3 },
    { name: 'BREAK HISTORY', cols: [{h:'Staff Name',w:20},{h:'Break Number',w:10},{h:'Break Start Time',w:24},{h:'Break End Time',w:26},{h:'Total Break Duration',w:14}], rows: s4 },
    { name: 'STAFF PERFORMANCE', cols: [{h:'Staff Name',w:20},{h:'Total Customers Allocated',w:13},{h:'Total Customers Completed',w:13},{h:'Pending Customers',w:11},{h:'Total Customer Attending Duration',w:17},{h:'Average Customer Attending Duration',w:17},{h:'Total Break Duration',w:14},{h:'Net Working Hours',w:14}], rows: s5 },
    { name: 'ACTIVITY LOG', cols: [{h:'Date',w:13},{h:'Time',w:14},{h:'Staff Name',w:20},{h:'Action Performed',w:70},{h:'Manager Corrections',w:45},{h:'Manual Allocations',w:30}], rows: s6 }
  ];
}
function buildWorkbook(day){
  const sheets = buildSheets(day);
  const NS = 'http://schemas.openxmlformats.org/spreadsheetml/2006/main';
  const RNS = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships';
  const hdr = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>\n';
  const files = [];
  files.push({ name: '[Content_Types].xml', data: hdr + '<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>' + sheets.map((s, i) => `<Override PartName="/xl/worksheets/sheet${i+1}.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>`).join('') + '<Override PartName="/xl/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.styles+xml"/><Override PartName="/docProps/core.xml" ContentType="application/vnd.openxmlformats-package.core-properties+xml"/><Override PartName="/docProps/app.xml" ContentType="application/vnd.openxmlformats-officedocument.extended-properties+xml"/></Types>' });
  files.push({ name: '_rels/.rels', data: hdr + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/package/2006/relationships/metadata/core-properties" Target="docProps/core.xml"/><Relationship Id="rId3" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/extended-properties" Target="docProps/app.xml"/></Relationships>' });
  const iso = new Date().toISOString().replace(/\.\d+Z$/, 'Z');
  files.push({ name: 'docProps/core.xml', data: hdr + `<cp:coreProperties xmlns:cp="http://schemas.openxmlformats.org/package/2006/metadata/core-properties" xmlns:dc="http://purl.org/dc/elements/1.1/" xmlns:dcterms="http://purl.org/dc/terms/" xmlns:dcmitype="http://purl.org/dc/dcmitype/" xmlns:xsi="http://www.w3.org/2001/XMLSchema-instance"><dc:title>Pandoras ${xEsc(day.storeName || '')} – Staff Report ${fmtDateStr(day.date)}</dc:title><dc:creator>Pandoras Staff Management System</dc:creator><cp:lastModifiedBy>Pandoras Staff Management System</cp:lastModifiedBy><dcterms:created xsi:type="dcterms:W3CDTF">${iso}</dcterms:created><dcterms:modified xsi:type="dcterms:W3CDTF">${iso}</dcterms:modified></cp:coreProperties>` });
  files.push({ name: 'docProps/app.xml', data: hdr + '<Properties xmlns="http://schemas.openxmlformats.org/officeDocument/2006/extended-properties"><Application>Microsoft Excel</Application></Properties>' });
  files.push({ name: 'xl/workbook.xml', data: hdr + `<workbook xmlns="${NS}" xmlns:r="${RNS}"><bookViews><workbookView xWindow="0" yWindow="0" windowWidth="28800" windowHeight="15000" activeTab="0"/></bookViews><sheets>` + sheets.map((s, i) => `<sheet name="${xEsc(s.name)}" sheetId="${i+1}" r:id="rId${i+1}"/>`).join('') + '</sheets><definedNames>' + sheets.map((s, i) => `<definedName name="_xlnm._FilterDatabase" localSheetId="${i}" hidden="1">'${s.name}'!$A$1:$${colL(s.cols.length-1)}$${s.rows.length+1}</definedName>`).join('') + '</definedNames></workbook>' });
  files.push({ name: 'xl/_rels/workbook.xml.rels', data: hdr + '<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">' + sheets.map((s, i) => `<Relationship Id="rId${i+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet${i+1}.xml"/>`).join('') + `<Relationship Id="rId${sheets.length+1}" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/></Relationships>` });
  const border = '<border><left style="thin"><color rgb="FFD6CAB3"/></left><right style="thin"><color rgb="FFD6CAB3"/></right><top style="thin"><color rgb="FFD6CAB3"/></top><bottom style="thin"><color rgb="FFD6CAB3"/></bottom><diagonal/></border>';
  const al = '<alignment vertical="center"/>';
  files.push({ name: 'xl/styles.xml', data: hdr + `<styleSheet xmlns="${NS}"><numFmts count="4"><numFmt numFmtId="164" formatCode="dd-mm-yyyy hh:mm:ss AM/PM"/><numFmt numFmtId="165" formatCode="hh:mm:ss AM/PM"/><numFmt numFmtId="166" formatCode="[h]:mm:ss"/><numFmt numFmtId="167" formatCode="dd-mm-yyyy"/></numFmts>` +
    '<fonts count="3"><font><sz val="11"/><color theme="1"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFE4D9C6"/><name val="Calibri"/><family val="2"/></font><font><b/><sz val="11"/><color rgb="FFC62828"/><name val="Calibri"/><family val="2"/></font></fonts>' +
    '<fills count="4"><fill><patternFill patternType="none"/></fill><fill><patternFill patternType="gray125"/></fill><fill><patternFill patternType="solid"><fgColor rgb="FF353C26"/><bgColor indexed="64"/></patternFill></fill><fill><patternFill patternType="solid"><fgColor rgb="FFFBE6E6"/><bgColor indexed="64"/></patternFill></fill></fills>' +
    '<borders count="2"><border><left/><right/><top/><bottom/><diagonal/></border>' + border + '</borders>' +
    '<cellStyleXfs count="1"><xf numFmtId="0" fontId="0" fillId="0" borderId="0"/></cellStyleXfs>' +
    '<cellXfs count="9">' +
      '<xf numFmtId="0" fontId="0" fillId="0" borderId="0" xfId="0"/>' +
      '<xf numFmtId="0" fontId="1" fillId="2" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center" wrapText="1"/></xf>' +
      `<xf numFmtId="0" fontId="0" fillId="0" borderId="1" xfId="0" applyBorder="1" applyAlignment="1">${al}</xf>` +
      `<xf numFmtId="164" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1">${al}</xf>` +
      `<xf numFmtId="165" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1">${al}</xf>` +
      `<xf numFmtId="166" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>` +
      `<xf numFmtId="167" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1">${al}</xf>` +
      '<xf numFmtId="1" fontId="0" fillId="0" borderId="1" xfId="0" applyNumberFormat="1" applyBorder="1" applyAlignment="1"><alignment horizontal="center" vertical="center"/></xf>' +
      `<xf numFmtId="0" fontId="2" fillId="3" borderId="1" xfId="0" applyFont="1" applyFill="1" applyBorder="1" applyAlignment="1">${al}</xf>` +
    '</cellXfs><cellStyles count="1"><cellStyle name="Normal" xfId="0" builtinId="0"/></cellStyles></styleSheet>' });
  sheets.forEach((s, i) => files.push({ name: `xl/worksheets/sheet${i+1}.xml`, data: sheetXml(s) }));
  return zipStore(files);
}

/* ---------------- Excel saving: folder (File System Access API) or download ---------------- */
async function initFolder(){
  if(!FOLDER.supported){ FOLDER.state = 'unsupported'; FOLDER.reason = 'This browser does not support automatic folder saving.'; return; }
  if(Store.mode !== 'idb'){ FOLDER.state = 'none'; return; }
  try{
    const h = await Store.get('kv', 'folderHandle');
    if(!h){ FOLDER.state = 'none'; return; }
    FOLDER.handle = h; FOLDER.name = h.name;
    const p = await h.queryPermission({ mode: 'readwrite' });
    FOLDER.state = p === 'granted' ? 'granted' : 'prompt';
  }catch(e){ FOLDER.state = 'none'; FOLDER.lastError = e.message; }
}
async function selectFolder(){
  if(!FOLDER.supported){ toast('Automatic folder saving is not supported on this browser. Use "Download Daily Excel" instead.', 'err', 7000); return; }
  try{
    const h = await window.showDirectoryPicker({ id: 'pandoras-reports', mode: 'readwrite', startIn: 'documents' });
    let p = await h.queryPermission({ mode: 'readwrite' });
    if(p !== 'granted') p = await h.requestPermission({ mode: 'readwrite' });
    if(p !== 'granted'){ toast('Write permission was not granted for that folder.', 'err'); return; }
    FOLDER.handle = h; FOLDER.name = h.name; FOLDER.state = 'granted'; FOLDER.lastError = null;
    try{ await Store.put('kv', 'folderHandle', h); }catch(e){ toast('Folder selected for this session, but the browser could not remember it. You will need to select it again next time.', 'err', 7000); }
    await commit(() => logTo(S.day, '—', `Excel report folder selected on one device: ${h.name}`, { corr: 'Manager set report folder' }));
    toast(`Report folder selected: ${h.name}`, 'ok');
    await saveExcelToFolder(S.day); await flushPendingExcel(); render();
  }catch(e){
    if(e && e.name === 'AbortError') return;
    if(e && e.name === 'SecurityError'){ FOLDER.state = 'unsupported'; FOLDER.reason = 'Folder access is blocked for files opened this way.'; }
    toast('Could not use folder: ' + (e.message || e), 'err', 7000); render();
  }
}
async function reconnectFolder(){
  if(!FOLDER.handle) return selectFolder();
  try{
    const p = await FOLDER.handle.requestPermission({ mode: 'readwrite' });
    if(p === 'granted'){ FOLDER.state = 'granted'; FOLDER.lastError = null; toast('Report folder reconnected.', 'ok'); await saveExcelToFolder(S.day); await flushPendingExcel(); }
    else { FOLDER.state = 'prompt'; toast('Permission was not granted. Click Reconnect Folder again and choose "Allow".', 'err'); }
  }catch(e){ toast('Reconnect failed: ' + e.message + ' – try Select Excel Report Folder.', 'err', 7000); }
  render();
}
async function disconnectFolder(){
  if(!await confirmBox('Stop automatic saving to the selected folder? Existing Excel files are not deleted.', 'Disconnect folder')) return;
  FOLDER.handle = null; FOLDER.state = FOLDER.supported ? 'none' : 'unsupported'; FOLDER.name = '';
  try{ await Store.del('kv', 'folderHandle'); }catch(e){}
  render();
}
let excelTimer = null;
function scheduleExcel(){
  renderChrome();
  if(FOLDER.state !== 'granted') return;
  clearTimeout(excelTimer);
  excelTimer = setTimeout(() => saveExcelToFolder(S.day), 900);
}
function excelPending(day){ return (day.lastChangeAt || 0) > (day.excelSavedAt || 0); }
async function saveExcelToFolder(day, quiet){
  if(FOLDER.state !== 'granted' || !FOLDER.handle) return false;
  if(FOLDER.saving){ setTimeout(() => saveExcelToFolder(day, quiet), 700); return false; }
  FOLDER.saving = true; FOLDER.lastAttempt = now(); renderChrome();
  const stamp = now();
  try{
    const p = await FOLDER.handle.queryPermission({ mode: 'readwrite' });
    if(p !== 'granted'){ FOLDER.state = 'prompt'; throw new Error('Folder permission has expired – press Reconnect Folder.'); }
    const bytes = buildWorkbook(day);
    const fh = await FOLDER.handle.getFileHandle(fileNameFor(day), { create: true });
    const w = await fh.createWritable();
    await w.write(new Blob([bytes], { type: XLSX_MIME }));
    await w.close();
    day.excelSavedAt = stamp; FOLDER.lastError = null;
    const target = (S.day && S.day.date === day.date && S.day.storeId === day.storeId) ? S.day : day;
    target.excelSavedAt = stamp;
    if(target === S.day) cacheDay();
    return true;
  }catch(e){
    let m = e.message || String(e);
    if(e.name === 'NoModificationAllowedError' || /lock|in use|being used/i.test(m)) m = 'The Excel file is open in another program. Close it – saving will retry automatically.';
    FOLDER.lastError = m; if(!quiet) console.warn('Excel save failed', e);
    return false;
  }finally{ FOLDER.saving = false; renderChrome(); }
}
async function flushPendingExcel(){
  if(FOLDER.state !== 'granted') return;
  let days = []; try{ days = await storeDays(); }catch(e){ return; } let n = 0;
  for(const d of days.slice(0, 4)){ if(d.date !== S.day.date && d.status === 'archived' && excelPending(d)){ if(await saveExcelToFolder(d, true)) n++; } }
  if(n) toast(`${n} earlier day report(s) saved to the folder.`, 'ok');
}
function downloadBlob(blob, name){
  const url = URL.createObjectURL(blob); const a = document.createElement('a');
  a.href = url; a.download = name; a.rel = 'noopener'; document.body.appendChild(a); a.click();
  setTimeout(() => { URL.revokeObjectURL(url); a.remove(); }, 5000);
}
async function downloadExcel(day){
  try{
    const bytes = buildWorkbook(day);
    downloadBlob(new Blob([bytes], { type: XLSX_MIME }), fileNameFor(day));
    const stamp = now();
    if(S.day.date === day.date){ S.day.lastDownloadAt = stamp; cacheDay(); }
    else day.lastDownloadAt = stamp;
    toast(`Downloaded ${fileNameFor(day)} – check your Downloads folder.`, 'ok', 5000);
    renderChrome();
  }catch(e){ toast('Excel download failed: ' + e.message, 'err'); }
}

/* ---------------- Backup / restore of the whole online database (all stores) ---------------- */
function adminBody(){ return ADMIN_TOKEN ? { adminToken: ADMIN_TOKEN } : {}; }
function backupName(ext){ return 'Pandoras_Online_Backup_' + fmtDateStr(istDateStr(now())) + '_' + fmtTime(now()).replace(/[: ]/g, '') + ext; }
async function gzipText(text){
  if(typeof CompressionStream !== 'function') return null;
  const cs = new Blob([text]).stream().pipeThrough(new CompressionStream('gzip'));
  return new Uint8Array(await new Response(cs).arrayBuffer());
}
function unb64(s){ const bin = atob(s); const u = new Uint8Array(bin.length); for(let i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
async function exportBackup(silentName){
  if(!await requireAdmin('Downloading the complete backup needs the main admin PIN.')) return null;
  const j = await api('exportAll', adminBody(), 60000);
  const name = silentName || backupName('.json.gz');
  downloadBlob(new Blob([unb64(j.gz)], { type: 'application/gzip' }), name);
  return name;
}
async function restoreBackup(file){
  const buf = new Uint8Array(await file.arrayBuffer());
  let gzBytes = buf;
  if(!(buf[0] === 0x1f && buf[1] === 0x8b)){
    let data; try{ data = JSON.parse(new TextDecoder().decode(buf)); }catch(e){ toast('This file is not a valid backup.', 'err'); return; }
    if(!data || data.format !== 3){ toast('This backup is from the older one-device version and cannot be restored online.', 'err', 7000); return; }
    gzBytes = await gzipText(JSON.stringify(data)); if(!gzBytes){ toast('This browser cannot prepare the file. Use Chrome or Edge.', 'err'); return; }
  }
  const ok = await confirmBox('<b>Restore this backup?</b><br><br>This REPLACES all stores, staff, store PINs and <b>all daily records</b> on the online database – for every device and every store.<br><br>A safety backup of the current data will be downloaded first.', 'Restore and replace', true);
  if(!ok) return;
  try{
    await exportBackup('Pandoras_PRE-RESTORE_safety_backup_' + Date.now() + '.json.gz');
    const j = await api('restoreAll', Object.assign({ gz: b64(gzBytes) }, adminBody()), 60000);
    await Store.put('kv', 'cache:day:' + S.storeId, null); await Store.put('kv', 'cache:outbox', []);
    toast(`Backup restored (${j.restored} records). Reloading…`, 'ok');
    setTimeout(() => location.reload(), 1500);
  }catch(e){ toast('Restore failed: ' + e.message, 'err', 9000); }
}

/* ---------------- UI primitives: toast, modal, confirm, PIN ---------------- */
function toast(msg, kind = '', ms = 3500, html = false){
  const el = document.createElement('div'); el.className = 'toast ' + kind;
  if(html) el.innerHTML = msg; else el.textContent = msg;
  const box = $('#toasts'); box.appendChild(el);
  while(box.children.length > 3) box.firstChild.remove();
  setTimeout(() => { el.style.transition = 'opacity .4s'; el.style.opacity = '0'; setTimeout(() => el.remove(), 450); }, ms);
}
function openModal(o){
  return new Promise(resolve => {
    const wrap = document.createElement('div'); wrap.className = 'overlay';
    const dis = o.dismissible !== false;
    wrap.innerHTML = `<div class="modal ${o.wide ? 'wide' : ''}" role="dialog" aria-modal="true"><div class="modal-h"><h3>${o.title}</h3>${dis ? '<button class="x" data-m="__close" aria-label="Close">×</button>' : ''}</div><div class="modal-b">${o.body}</div><div class="modal-f">${(o.buttons || []).map((b, i) => `<button class="btn ${b.cls || ''}" data-m="${i}">${b.label}</button>`).join('')}</div></div>`;
    $('#modalRoot').appendChild(wrap);
    let closed = false, working = false;
    const close = v => { if(closed) return; closed = true; wrap.remove(); resolve(v); };
    wrap._close = close;
    wrap.addEventListener('click', async e => {
      const t = e.target.closest('[data-m]');
      if(!t){ if(e.target === wrap && dis) close(null); return; }
      if(t.dataset.m === '__close') return close(null);
      if(working) return;
      const b = o.buttons[+t.dataset.m];
      if(b.handler){ working = true; try{ const r = await b.handler(wrap); if(r === false) return; close(r === undefined ? b.value : r); } catch(err){ const m = wrap.querySelector('.merr'); if(m) m.textContent = err.message; else toast(err.message, 'err'); } finally{ working = false; } }
      else close(b.value);
    });
    wrap.addEventListener('keydown', e => {
      if(e.key === 'Enter' && e.target.tagName === 'INPUT' && e.target.type !== 'file'){ const di = (o.buttons || []).findIndex(b => b.default); if(di >= 0){ e.preventDefault(); wrap.querySelector(`[data-m="${di}"]`).click(); } }
      if(e.key === 'Escape' && dis) close(null);
    });
    if(o.onMount) o.onMount(wrap, close);
    const f = wrap.querySelector('input:not([type=checkbox]):not([type=file]),select');
    if(f && o.autofocus !== false) setTimeout(() => f.focus(), 60);
  });
}
function confirmBox(html, okLabel = 'Confirm', danger = false){
  return openModal({ title: danger ? 'Please confirm – important' : 'Please confirm', body: `<div style="font-size:16px;line-height:1.5">${html}</div>`,
    buttons: [{ label: 'Cancel', value: false }, { label: okLabel, cls: danger ? 'redfill' : 'primary', value: true }] }).then(v => !!v);
}
/* ---------------- PINs: main admin PIN (set in Netlify) + one manager PIN per store ---------------- */
function storeById(id){ return S.stores.find(x => x.id === id); }
function adminTokenValid(){ try{ const p = JSON.parse(atob(ADMIN_TOKEN.split('.')[0].replace(/-/g, '+').replace(/_/g, '/'))); return p.exp > Date.now() + 30000; }catch(e){ return false; } }
function isAdmin(){ return isMgr() && S.role === 'admin' && (SESSION && (SESSION.role === 'admin' || (ADMIN_TOKEN && adminTokenValid()))); }
/* remember PINs already checked online, so a manager can still unlock if the internet drops */
function rememberPin(pin, role, sid){ try{ const m = JSON.parse(localStorage.getItem('pandoras.pv') || '{}'); const salt = rand() + rand(); m[role + ':' + (role === 'admin' ? '*' : sid)] = { salt, h: sha256(salt + pin) }; localStorage.setItem('pandoras.pv', JSON.stringify(m)); }catch(e){} }
function offlinePin(pin, sid, adminOnly){ try{ const m = JSON.parse(localStorage.getItem('pandoras.pv') || '{}'); const a = m['admin:*'], st = m['manager:' + sid]; if(a && sha256(a.salt + pin) === a.h) return 'admin'; if(!adminOnly && st && sha256(st.salt + pin) === st.h) return 'manager'; }catch(e){} return null; }
async function verifyPin(pin, opt = {}){
  const sid = opt.storeId || S.storeId;
  try{
    const j = await api('elevate', { storeId: sid, pin, adminOnly: !!opt.adminOnly });
    if(j.adminToken) ADMIN_TOKEN = j.adminToken;
    rememberPin(pin, j.role, sid); return j.role;
  }catch(e){
    if(e.offline){ const r = offlinePin(pin, sid, opt.adminOnly); if(r) return r; E('No internet – this PIN has not been used on this device before, so it cannot be checked offline.'); }
    if(/Incorrect PIN|needs the main admin/.test(e.message)) return null;
    throw e;
  }
}
async function askPin(reason, opt = {}){
  const target = storeById(opt.storeId || S.storeId);
  const who = opt.adminOnly ? 'the <b>main admin PIN</b>' : `the <b>${esc(target ? target.name : '')} manager PIN</b> or the <b>main admin PIN</b>`;
  const role = await openModal({
    title: opt.adminOnly ? 'Main admin PIN required' : 'Manager PIN required',
    body: `<p style="margin-top:0">${esc(reason || 'This function is for the manager only.')}</p><p class="small muted">Enter ${who}.</p><input id="pinIn" class="inp pin" type="password" inputmode="numeric" pattern="[0-9]*" autocomplete="off" maxlength="8" aria-label="PIN"><div class="merr"></div><div class="note">PIN protection is basic access control, checked by your Netlify server. Too many wrong PINs locks entry for 5 minutes.</div>`,
    buttons: [{ label: 'Cancel', value: false }, { label: 'Unlock', cls: 'primary', default: true, handler: async w => {
      const v = w.querySelector('#pinIn').value.trim();
      w.querySelector('.merr').textContent = 'Checking…';
      const r = await verifyPin(v, opt);
      if(r && (!opt.adminOnly || r === 'admin')) return r;
      w.querySelector('#pinIn').value = '';
      w.querySelector('.merr').textContent = opt.adminOnly ? 'This needs the main admin PIN.' : 'Incorrect PIN.'; return false; } }]
  });
  if(role && !opt.noSession){ S.role = role; S.mgrUntil = now() + (S.settings.autoLockMin || 5) * 60000; renderChrome(); }
  return role || false;
}
async function requireManager(reason){
  if(isMgr()){ S.mgrUntil = now() + (S.settings.autoLockMin || 5) * 60000; return true; }
  const ok = await askPin(reason);
  if(ok) render();
  return !!ok;
}
async function requireAdmin(reason){
  if(isAdmin()){ S.mgrUntil = now() + (S.settings.autoLockMin || 5) * 60000; return true; }
  const ok = await askPin(reason || 'This function needs the main admin PIN.', { adminOnly: true });
  if(ok) render();
  return !!ok && isAdmin();
}
function pinFields(){ return `<label class="fl">New PIN (4–8 digits)</label><input id="p1" class="inp pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="new-password">
      <label class="fl">Confirm PIN</label><input id="p2" class="inp pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="new-password"><div class="merr"></div>`; }
function readNewPin(w){
  const a = w.querySelector('#p1').value.trim(), b = w.querySelector('#p2').value.trim();
  if(!/^\d{4,8}$/.test(a)) E('PIN must be 4 to 8 digits.');
  if(a !== b) E('The two PINs do not match.');
  return a;
}
async function setPinModal(st, needOld){
  return openModal({ title: `${esc(st.name)} – manager PIN`, dismissible: !!needOld || true,
    body: `<p style="margin-top:0">Set the <b>manager PIN</b> for <b>${esc(st.name)}</b>. It works on every device for this store.</p>${st.hasPin ? '<p class="small muted">Other devices of this store will be signed out and need the new PIN.</p>' : ''}${needOld ? '<label class="fl">Current store PIN</label><input id="p0" class="inp pin" type="password" inputmode="numeric" maxlength="8">' : ''}${pinFields()}`,
    buttons: [{ label: 'Cancel', value: false }, { label: 'Save PIN', cls: 'primary', default: true, handler: async w => {
      const pin = readNewPin(w);
      const j = await api('setStorePin', Object.assign({ storeId: st.id, pin, oldPin: needOld ? w.querySelector('#p0').value.trim() : '' }, adminBody()));
      applyConfig(j); keepToken(j); rememberPin(pin, 'manager', st.id); return true; } }] });
}
function keepToken(j){ if(j && j.token && SESSION){ SESSION.token = j.token; SESSION.exp = Date.now() + 59 * DAY; saveSession(); } }
/* sign out every other device of a store (lost or stolen tablet). Admin: no PIN needed; manager: store PIN. */
async function signOutStoreDevices(st, asAdmin){
  const ok = await openModal({ title: `${esc(st.name)} – sign out all devices`,
    body: `<p style="margin-top:0">Every phone, tablet and computer signed in to <b>${esc(st.name)}</b> will be signed out and will need the store PIN again. ${SESSION && SESSION.role === 'store' && SESSION.storeId === st.id ? 'This device stays signed in.' : ''}</p><p class="small muted">Use this if a device is lost or stolen, or a staff member who knew the PIN has left (then also change the PIN).</p>${asAdmin ? '' : '<label class="fl">Store PIN</label><input id="so" class="inp pin" type="password" inputmode="numeric" maxlength="8">'}<div class="merr"></div>`,
    buttons: [{ label: 'Cancel', value: false }, { label: 'Sign out all devices', cls: 'redfill', default: true, handler: async w => {
      const j = await api('signOutStore', Object.assign({ storeId: st.id }, asAdmin ? adminBody() : { pin: w.querySelector('#so').value.trim() }));
      applyConfig(j); keepToken(j); return true; } }] });
  if(ok) await act(() => log('—', `All devices signed out: ${st.name}`, { corr: `${asAdmin ? 'Admin' : 'Manager'} signed out all devices of ${st.name}` }), 'All other devices are signed out');
}

/* ---------------- Sign in (once per device) ---------------- */
async function signInScreen(){
  const logo = '<div class="brandlogo green" role="img" aria-label="Pandoras Art Jewellery"></div>';
  let hello;
  for(;;){
    try{ hello = await api('hello'); break; }
    catch(e){ await openModal({ title: 'Cannot reach the server', dismissible: false, body: `${logo}<p>${esc(e.message)}</p><p class="small muted">Check the internet connection, then try again.</p>`, buttons: [{ label: 'Try again', cls: 'primary', value: 1 }] }); }
  }
  applyConfig(hello);
  let chosen = null;
  const res = await openModal({ title: 'Sign in to Pandoras', dismissible: false, wide: true,
    body: `${logo}<p style="margin-top:0">Choose your store, then enter that store's <b>manager PIN</b> or the <b>main admin PIN</b>. You only need to do this once on each device – after that the link opens straight away.</p>
      <div class="pickgrid">${S.stores.filter(x => x.active).map(x => `<button class="btn" data-pick="${x.id}">${esc(x.name)}${x.hasPin ? '' : '<br><span class="small" style="font-weight:400">admin PIN only</span>'}</button>`).join('')}</div>
      <label class="fl" style="margin-top:16px">PIN</label><input id="siPin" class="inp pin" type="password" inputmode="numeric" pattern="[0-9]*" maxlength="8" autocomplete="off"><div class="merr"></div>`,
    onMount: w => w.querySelector('.pickgrid').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if(!b) return; chosen = b.dataset.pick; $$('[data-pick]', w).forEach(x => x.classList.toggle('sel', x === b)); w.querySelector('#siPin').focus(); }),
    autofocus: false,
    buttons: [{ label: 'Sign in', cls: 'primary', default: true, handler: async w => {
      if(!chosen) E('Please choose your store first.');
      const pin = w.querySelector('#siPin').value.trim(); if(!pin) E('Please enter the PIN.');
      w.querySelector('.merr').textContent = 'Checking…';
      const j = await api('signin', { storeId: chosen, pin });
      SESSION = { token: j.token, role: j.role === 'admin' ? 'admin' : 'store', storeId: j.storeId, exp: Date.now() + 59 * DAY };
      saveSession(); rememberPin(pin, j.role, j.storeId); applyConfig(j);
      return j; } }] });
  S.role = res.role; S.mgrUntil = now() + (S.settings.autoLockMin || 5) * 60000;
  try{ localStorage.setItem('pandoras.store', res.storeId); }catch(e){}
  const st = storeById(res.storeId);
  if(res.role === 'admin' && st && !st.hasPin) await setPinModal(st, false);
  return res.storeId;
}
async function signOut(){
  const warn = SYNC.dirty ? '<br><br><b class="flag">Some changes have not reached the server yet.</b> Connect to the internet first, or they will be lost.' : '';
  if(!await confirmBox('Sign out this device? You will need a store PIN or the admin PIN to sign in again. All records stay safe online.' + warn, 'Sign out', true)) return;
  SESSION = null; saveSession();
  try{ localStorage.removeItem('pandoras.store'); localStorage.removeItem('pandoras.pv'); }catch(e){}
  try{ for(const st of S.stores){ await Store.put('kv', 'cache:day:' + st.id, null); await Store.put('kv', 'cache:staff:' + st.id, null); } }catch(e){}
  location.reload();
}

/* ---------------- Load one store ---------------- */
async function openStore(sid){
  clearTimeout(excelTimer);
  S.storeId = sid; S.store = storeById(sid);
  S.staff = []; SYNC.staffDirty = false; SYNC.pending = [];
  const cs = await Store.get('kv', 'cache:staff:' + sid); if(cs){ S.staff = cs.list || []; SYNC.staffBase = cs.rev || 0; }
  await pullStaff();
  const cd = await Store.get('kv', 'cache:day:' + sid);
  S.day = cd && cd.day ? cd.day : null; SYNC.base = cd ? cd.base : null; SYNC.dirty = cd ? !!cd.dirty : false;
  S.histDate = null; S.histStaff = '';
  await checkRollover(true);
  await sync();
  await refreshFlags();
  $('#storeLabel').textContent = S.store.name;
  $('#footStore').textContent = S.store.name + ' Branch';
  document.title = 'PANDORAS – STAFF MANAGEMENT SYSTEM · ' + S.store.name;
}
async function switchStore(){
  if(!SESSION || SESSION.role !== 'admin'){
    const go = await openModal({ title: 'Switch store', body: `<p style="margin-top:0">This device is signed in to <b>${esc(S.store.name)}</b> with its store PIN.</p><p>To use another store on this device, sign out and sign in again with the other store's PIN (or the main admin PIN, which can open every store).</p>`, buttons: [{ label: 'Cancel', value: false }, { label: 'Sign out', cls: 'redfill', value: true }] });
    if(go) await signOut();
    return;
  }
  const list = S.stores.filter(x => x.active);
  const pick = await openModal({ title: 'Open another store', wide: true,
    body: `<p style="margin-top:0">Current store: <b>${esc(S.store.name)}</b>. Every store keeps its own staff, queue and reports.</p><div class="pickgrid">${list.map(x => `<button class="btn ${x.id === S.storeId ? 'sel' : ''}" data-pick="${x.id}">${esc(x.name)}</button>`).join('')}</div>`,
    onMount: (w, close) => w.addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if(b) close(b.dataset.pick); }), buttons: [{ label: 'Cancel', value: null }] });
  if(!pick || pick === S.storeId) return;
  if(SYNC.dirty) await sync();
  try{ localStorage.setItem('pandoras.store', pick); }catch(e){}
  await openStore(pick); S.tab = 'dashboard'; render();
  toast(`Now showing ${S.store.name}.`, 'ok');
}

/* =====================================================================
   CLOUD (Netlify functions): 10 PM WhatsApp report + Google Drive backup
   Secrets (WhatsApp token, Google refresh token) live only in Netlify
   environment variables – never in this page.
   ===================================================================== */
const CLOUD = { checked: false, ok: false, wa: false, drive: false, err: '' };
const REPORT = { busy: false };
function b64(u8){ let s = ''; const CH = 0x8000; for(let i = 0; i < u8.length; i += CH) s += String.fromCharCode.apply(null, u8.subarray(i, i + CH)); return btoa(s); }
function waNumbers(){ return String(S.settings.cloud.numbers || '').split(/[,;\n]+/).map(x => x.replace(/[^\d]/g, '')).filter(x => x.length >= 10); }
async function callFn(name, body, method = 'POST'){
  if(!onWeb()) E('Cloud features work only when the app is opened from your Netlify website link.');
  if(navigator.onLine === false) E('No internet connection.');
  const ctl = new AbortController(); const tm = setTimeout(() => ctl.abort(), 30000);
  let r;
  try{ r = await fetch('/.netlify/functions/' + name, { method, headers: Object.assign({ 'content-type': 'application/json' }, SESSION ? { authorization: 'Bearer ' + SESSION.token } : {}), body: body ? JSON.stringify(body) : undefined, signal: ctl.signal, cache: 'no-store' }); }
  catch(e){ E(e.name === 'AbortError' ? 'The server did not answer in time.' : 'Could not reach the Netlify server.'); }
  finally{ clearTimeout(tm); }
  let j = {}; try{ j = await r.json(); }catch(e){}
  if(r.status === 404) E('Netlify functions are not deployed. Deploy with Git or Netlify CLI (drag-and-drop does not deploy functions).');
  if(r.status === 401){ sessionExpired(); E('Session expired – please sign in again.'); }
  if(!r.ok || j.ok === false) E(j.error || ('Server error ' + r.status));
  return j;
}
async function checkCloud(){
  if(!onWeb()){ Object.assign(CLOUD, { checked: true, ok: false, err: 'Opened as a local file – WhatsApp and Google Drive need the Netlify website.' }); return; }
  try{ const j = await callFn('report-status', null, 'GET'); Object.assign(CLOUD, { checked: true, ok: true, wa: !!j.whatsapp, drive: !!j.drive, err: '' }); }
  catch(e){ Object.assign(CLOUD, { checked: true, ok: false, err: e.message }); }
  renderChrome(); if(S.tab === 'settings') render();
}
function reportDue(day){
  const [hh, mm] = String(S.settings.cloud.reportTime || '22:00').split(':').map(Number);
  const mins = (hh || 0) * 60 + (mm || 0);
  let due = dayStartMs(day.date) + (mins - DAY_START_H * 60) * 60000;
  if(mins < DAY_START_H * 60) due += DAY;
  return due;
}
function reportText(day, oneLine){
  const act = S.staff.filter(s => s.active);
  const present = dayStaffIds(day).filter(id => peek(id, day).sessions.length);
  const notArr = act.filter(s => !peek(s.id, day).sessions.length).map(s => s.name);
  const cs = day.customers, done = cs.filter(c => c.done != null), manual = cs.filter(c => c.type === 'manual').length;
  const avg = done.length ? done.reduce((a, c) => a + c.done - c.at, 0) / done.length : null;
  const per = present.map(id => { const st = stats(day, id); return `${sname(id)} ${st.done}/${st.alloc}`; });
  const review = flagsOf(day).length;
  const parts = [
    `Staff present: ${present.length} of ${act.length}` + (notArr.length ? ` (not arrived: ${notArr.join(', ')})` : ''),
    `Customers: ${cs.length} allocated, ${done.length} completed, ${cs.length - done.length} pending, ${manual} manual`,
    `Average attending time: ${avg != null ? fmtHM(avg) : '—'}`,
    `Completed/allocated by staff: ${per.length ? per.join(', ') : '—'}`
  ];
  if(review) parts.push(`${review} record(s) need manager review`);
  if(oneLine) return parts.join(' | ').slice(0, 900);
  return [`Pandoras Art Jewellery – ${day.storeName}`, `Daily staff report – ${fmtDateStr(day.date)} (as of ${fmtTime(now(), false)} IST)`, ''].concat(parts.map(x => '• ' + x)).concat(['', 'Full Excel report attached: ' + fileNameFor(day)]).join('\n');
}
async function sendDailyReport(day, opt = {}){
  const c = S.settings.cloud;
  if(REPORT.busy) return false;
  if(!c.wa && !c.drive){ if(opt.manual) toast('Automatic WhatsApp and Google Drive are switched off. Use "Share Report" instead.', 'err', 6000); return false; }
  const isToday = S.day && day.date === S.day.date && day.storeId === S.day.storeId;
  if(isToday && !opt.manual){
    // claim the job so two devices of the same store never both send the report
    try{
      await commit(() => { const r = S.day.report || {}; if(r.claim && r.claim.dev !== DEV && now() - r.claim.at < 10 * 60000) E('claimed'); S.day.report = Object.assign({}, r, { claim: { dev: DEV, at: now() } }); }, { quiet: true, wait: true });
    }catch(e){ return false; }
    if(SYNC.dirty || !(S.day.report && S.day.report.claim && S.day.report.claim.dev === DEV)) return false;
    day = S.day;
  }
  REPORT.busy = true; renderChrome();
  const res = Object.assign({}, day.report || {}); res.attempts = (res.attempts || 0) + 1; res.lastTry = now(); delete res.claim;
  try{
    const bytes = buildWorkbook(day), xlsx = b64(bytes), fname = fileNameFor(day);
    if(c.wa && (opt.manual || !(res.wa && res.wa.ok))){
      try{
        const to = waNumbers(); if(!to.length) E('No WhatsApp number entered in Manager Settings.');
        const j = await callFn('send-whatsapp', { store: day.storeName, date: fmtDateStr(day.date), summary: reportText(day, true), filename: fname, xlsxBase64: xlsx, to });
        res.wa = { ok: true, at: now(), sent: j.sent || to.length };
      }catch(e){ res.wa = { ok: false, at: now(), err: e.message }; }
    }
    if(c.drive && (opt.manual || !(res.drive && res.drive.ok))){
      try{
        const files = [{ name: fname, mime: XLSX_MIME, base64: xlsx }];   // the server adds a full backup of the online database
        const j = await callFn('drive-backup', { store: day.storeName, date: fmtDateStr(day.date), files });
        res.drive = { ok: true, at: now(), folder: j.folder || '', files: files.length };
      }catch(e){ res.drive = { ok: false, at: now(), err: e.message }; }
    }
    const w = (c.wa ? (res.wa && res.wa.ok ? `sent to ${res.wa.sent} number(s)` : 'FAILED – ' + (res.wa ? res.wa.err : '')) : 'off').replace(/\.+$/, '');
    const d = (c.drive ? (res.drive && res.drive.ok ? 'backup saved' : 'FAILED – ' + (res.drive ? res.drive.err : '')) : 'off').replace(/\.+$/, '');
    const line = `Daily report ${opt.manual ? '(sent manually)' : '(automatic' + (opt.late ? ', sent late' : '') + ')'} – WhatsApp: ${w} · Google Drive: ${d}`;
    if(isToday) await commit(() => { S.day.report = Object.assign({}, res); logTo(S.day, '—', line); }, { wait: true });
    else { day.report = res; logTo(day, '—', line); day.rev = (day.rev || 0) + 1; day.lastChangeAt = now(); try{ await saveDayObj(day); }catch(e){} }
    const allOk = (!c.wa || (res.wa && res.wa.ok)) && (!c.drive || (res.drive && res.drive.ok));
    toast(allOk ? `Daily report for ${fmtDateStr(day.date)}: WhatsApp ${w}, Google Drive ${d}.` : `Daily report problem – WhatsApp: ${w}. Google Drive: ${d}. Use "Share Report" as a backup.`, allOk ? 'ok' : 'err', 9000);
    if(isToday) scheduleExcel();
    return allOk;
  } finally { REPORT.busy = false; render(); }
}
async function reportScheduler(){
  if(!S.day || REPORT.busy || BUSY || !onWeb() || navigator.onLine === false) return;
  const c = S.settings.cloud; if(!c.wa && !c.drive) return;
  const t = now();
  const need = d => { const r = d.report || {}; return (c.wa && !(r.wa && r.wa.ok)) || (c.drive && !(r.drive && r.drive.ok)); };
  const retryOk = d => { const r = d.report || {}; return (r.attempts || 0) < 12 && t - (r.lastTry || 0) > 10 * 60000; };
  if(t >= reportDue(S.day) && need(S.day) && retryOk(S.day)){ await sendDailyReport(S.day); return; }
  // yesterday's report, if the app was closed at report time
  const y = new Date(Date.UTC(...S.day.date.split('-').map((v, i) => i === 1 ? v - 1 : +v)) - DAY).toISOString().slice(0, 10);
  let prev = null; try{ prev = await loadDay(y); }catch(e){ return; }
  if(prev && t - reportDue(prev) < 36 * 3600000 && t >= reportDue(prev) && need(prev) && retryOk(prev)) await sendDailyReport(prev, { late: true });
}
async function logShare(day, msg){ try{ if(day === S.day) await commit(() => logTo(S.day, '—', msg)); else { logTo(day, '—', msg); day.rev++; await saveDayObj(day); } }catch(e){} }
async function shareReport(day){
  const bytes = buildWorkbook(day), fname = fileNameFor(day), text = reportText(day, false);
  let file = null; try{ file = new File([bytes], fname, { type: XLSX_MIME }); }catch(e){}
  try{
    if(file && navigator.canShare && navigator.canShare({ files: [file] })){
      await navigator.share({ files: [file], title: 'Pandoras daily report – ' + day.storeName, text });
      await logShare(day, 'Daily report shared manually (share menu)'); return;
    }
  }catch(e){ if(e && e.name === 'AbortError') return; }
  // Fallback: download the Excel file and open WhatsApp with the summary text ready
  downloadBlob(new Blob([bytes], { type: XLSX_MIME }), fname);
  const num = waNumbers()[0];
  window.open((num ? 'https://wa.me/' + num : 'https://wa.me/') + '?text=' + encodeURIComponent(text), '_blank', 'noopener');
  await logShare(day, 'Daily report shared manually (Excel downloaded + WhatsApp opened)');
  toast('The Excel file was downloaded. In WhatsApp, tap the attach (📎) button and choose ' + fname + '.', 'ok', 9000);
}

/* =====================================================================
   RENDERING
   ===================================================================== */
const TABS = [
  ['dashboard', 'Dashboard'], ['attendance', 'Attendance'], ['rotation', 'Customer Rotation'], ['customers', 'Customer History'],
  ['breaks', 'Break History'], ['daily', 'Daily Reports'], ['history', 'Historical Reports', true], ['settings', 'Manager Settings', true]
];
function dispStatus(id, nextId){
  const st = peek(id).status;
  if(st === 'available') return id === nextId ? { cls: 'next', label: 'Next in Sequence' } : { cls: 'avail', label: 'Available' };
  return ({ na: { cls: 'na', label: 'Not Arrived' }, attending: { cls: 'att', label: 'Attending Customer' }, break: { cls: 'brk', label: 'On Break' }, out: { cls: 'out', label: 'Logged Out' } })[st] || { cls: 'na', label: st };
}
const pill = st => `<span class="pill ${st.cls}"><i class="dot"></i>${st.label}</span>`;
const lk = () => isMgr() ? '' : ' <span class="lock">(PIN)</span>';
function liveTimer(id){
  const r = peek(id);
  if(r.status === 'attending'){ const c = S.day.customers.find(c => c.token === r.cur); if(c) return `<div class="timer att"><small>CUSTOMER #${c.token}</small><span data-since="${c.at}">${fmtDur(now() - c.at)}</span></div>`; }
  if(r.status === 'break'){ const b = r.breaks[r.breaks.length - 1]; return `<div class="timer brk"><small>BREAK ${r.breaks.length}</small><span data-since="${b.start}">${fmtDur(now() - b.start)}</span></div>`; }
  return '<div class="timer muted" style="font-weight:400;font-size:14px">—</div>';
}

function renderChrome(){
  // manager button
  const mb = $('#mgrBtn');
  if(mb){ if(isMgr()){ mb.classList.add('on'); mb.textContent = `${S.role === 'admin' ? 'Admin' : 'Manager'}: Unlocked (${Math.max(1, Math.ceil((S.mgrUntil - now())/60000))} min) – Lock`; } else { mb.classList.remove('on'); mb.textContent = 'Manager: Locked'; } }
  if(!S.day) return;
  const chips = [];
  chips.push(`<span class="chip ok"><span class="d"></span>Store <b>${esc(S.store.name)}</b> <button data-act="switchStore">Switch</button></span>`);
  chips.push(`<span class="chip ok"><span class="d"></span>Working day <b>${fmtDateStr(S.day.date)}</b> (9:00 AM – 8:59 AM IST)</span>`);
  { const c = S.settings.cloud, r = S.day.report || {};
    if(c.wa || c.drive){
      const due = reportDue(S.day), pend = (c.wa && !(r.wa && r.wa.ok)) || (c.drive && !(r.drive && r.drive.ok));
      const bad = (r.wa && !r.wa.ok) || (r.drive && !r.drive.ok);
      chips.push(REPORT.busy ? `<span class="chip warn"><span class="d"></span>Daily report: <b>sending…</b></span>` : !pend ? `<span class="chip ok"><span class="d"></span>Daily report <b>sent</b> ${fmtTime((r.wa || r.drive).at, false)}</span>` : bad ? `<span class="chip err"><span class="d"></span>Daily report <b>failed</b> <button data-act="sendReportNow">Retry</button></span>` : `<span class="chip ok"><span class="d"></span>Daily report at <b>${fmtTime(due, false)}</b>${CLOUD.checked && !CLOUD.ok ? ' · <b>server not connected</b>' : ''}</span>`);
    } }
  if(SYNC.dirty || SYNC.staffDirty){
    chips.push(SYNC.state === 'offline' ? `<span class="chip warn"><span class="d"></span>Records: <b>offline – saved on this device</b>, uploading when the internet is back</span>`
      : SYNC.state === 'error' ? `<span class="chip err"><span class="d"></span>Upload problem: <b>${esc(SYNC.err)}</b> <button data-act="syncNow">Retry</button></span>`
      : `<span class="chip warn"><span class="d"></span>Records: <b>uploading…</b></span>`);
  } else chips.push(SYNC.state === 'offline' ? `<span class="chip warn"><span class="d"></span>Records: <b>offline</b> – showing the last saved copy</span>` : `<span class="chip ok"><span class="d"></span>Records: <b>saved online</b>${SYNC.last ? ' · synced ' + fmtTime(SYNC.last, false) : ''}</span>`);
  // excel
  const d = S.day;
  if(FOLDER.state === 'granted'){
    if(FOLDER.saving) chips.push(`<span class="chip warn"><span class="d"></span>Excel: <b>Saving…</b></span>`);
    else if(FOLDER.lastError) chips.push(`<span class="chip err"><span class="d"></span>Excel NOT saved: <b>${esc(FOLDER.lastError)}</b> <button data-act="saveNow">Retry</button></span>`);
    else if(excelPending(d)) chips.push(`<span class="chip warn"><span class="d"></span>Excel: <b>Unsaved changes – saving shortly</b></span>`);
    else chips.push(`<span class="chip ok"><span class="d"></span>Excel auto-save ON · <b>${esc(FOLDER.name)}</b> · last saved <b>${d.excelSavedAt ? fmtTime(d.excelSavedAt) : '—'}</b></span>`);
  } else if(FOLDER.state === 'prompt'){
    chips.push(`<span class="chip err"><span class="d"></span>Excel folder permission expired <button data-act="reconnectFolder">Reconnect Folder</button></span>`);
  } else if(FOLDER.state === 'none'){
    chips.push(`<span class="chip warn"><span class="d"></span>Excel: <b>No report folder selected</b> <button data-act="selectFolder">Select Folder</button> <button data-act="downloadToday">Download</button></span>`);
  } else {
    const unsaved = (d.lastChangeAt || 0) > (d.lastDownloadAt || 0);
    chips.push(`<span class="chip ${unsaved ? 'warn' : 'ok'}"><span class="d"></span>Excel: <b>Manual download mode</b>${unsaved ? ' · changes since last download' : ''} <button data-act="downloadToday">Download Daily Excel</button></span>`);
  }
  chips.push(`<span class="chip ok"><span class="d"></span>Works offline</span>`);
  $('#statusbar').innerHTML = chips.join('');

  // banners
  const b = [];
  if(S.otherWindow) b.push(`<div class="banner err"><div class="grow"><b>Warning: this application is open in another window or tab.</b> Use only ONE window to avoid conflicting records. Close the other window(s).</div></div>`);
  if((SYNC.dirty || SYNC.staffDirty) && SYNC.state === 'offline' && SYNC.last && Date.now() - SYNC.last > 15 * 60000) b.push(`<div class="banner warn"><div class="grow"><b>No internet for a while.</b> Everything is kept on this device and will upload automatically. Other devices will not see these changes until then.</div><button class="btn sm" data-act="syncNow">Try now</button></div>`);
  if(FOLDER.state === 'prompt') b.push(`<div class="banner warn"><div class="grow"><b>Excel report folder needs permission again</b> (the browser asks after restarting). Until reconnected, Excel files are not updated – records are still safe on this device.</div><button class="btn sm primary" data-act="reconnectFolder">Reconnect Folder</button></div>`);
  { const c = S.settings.cloud, r = S.day.report || {};
    if(now() >= reportDue(S.day) && !(c.wa && r.wa && r.wa.ok) && !REPORT.busy && !(c.wa && !r.wa)){
      const why = !c.wa ? 'Automatic WhatsApp is not switched on.' : 'Automatic WhatsApp sending failed: ' + esc(r.wa.err || '');
      b.push(`<div class="banner warn"><div class="grow"><b>Today's daily report is ready.</b> ${why} Share the Excel report yourself:</div><button class="btn sm gold" data-act="shareReport">Share Report on WhatsApp</button>${c.wa ? '<button class="btn sm" data-act="sendReportNow">Retry automatic</button>' : ''}</div>`);
    } }
  if(FLAGS_COUNT) b.push(`<div class="banner info"><div class="grow"><b>${FLAGS_COUNT} unfinished record(s) from previous days need manager review</b> (missing logout, break end or customer completion).</div><button class="btn sm primary" data-act="reviewFlags">Review now${lk()}</button></div>`);
  $('#banners').innerHTML = b.join('');
}
let FLAGS_COUNT = 0;
async function refreshFlags(){
  try{ const days = await storeDays(); S.histDays = days.sort((a, b) => b.date.localeCompare(a.date)); FLAGS_COUNT = days.reduce((a, d) => a + flagsOf(d).length, 0); }catch(e){}
}

function render(){
  if(!S.day) return;
  if(!isMgr() && TABS.find(t => t[0] === S.tab)[2]) S.tab = 'dashboard';
  $('#tabs').innerHTML = TABS.map(([k, l, m], i) => `<button class="tab ${S.tab === k ? 'active' : ''}" data-act="tab" data-tab="${k}"><span class="no">${pad(i + 1)}</span>${l}${m && !isMgr() ? '<span class="lk">PIN</span>' : ''}</button>`).join('');
  const fn = { dashboard: vDashboard, attendance: vAttendance, rotation: vRotation, customers: vCustomers, breaks: vBreaks, daily: vDaily, history: vHistory, settings: vSettings }[S.tab];
  const y = window.scrollY;
  $('#main').innerHTML = fn();
  if(S.tab === 'history') mountHistory();
  window.scrollTo(0, y);
  renderChrome();
}

function counts(){
  const act = S.staff.filter(s => s.active);
  const st = id => peek(id).status;
  const c = { total: act.length, inactive: S.staff.length - act.length, present: 0, na: 0, avail: 0, att: 0, brk: 0, out: 0 };
  act.forEach(s => { const x = st(s.id); if(['available','attending','break'].includes(x)) c.present++; if(x === 'na') c.na++; if(x === 'available') c.avail++; if(x === 'attending') c.att++; if(x === 'break') c.brk++; if(x === 'out') c.out++; });
  c.alloc = S.day.customers.length; c.done = S.day.customers.filter(x => x.done != null).length; c.manual = S.day.customers.filter(x => x.type === 'manual').length;
  return c;
}
function nextCardHtml(){
  const id = eligibleId();
  if(!id){
    const any = S.day.queue.length;
    return `<div class="nextcard none"><div class="lbl">Next available salesperson</div><div class="nm">None available</div><div class="meta">${any ? 'All staff in the queue are attending customers or on break.' : 'No staff logged in yet. Staff must press Login on the Attendance screen.'}</div></div>`;
  }
  const s = stats(S.day, id); const pos = S.day.queue.indexOf(id) + 1;
  return `<div class="nextcard"><div class="lbl">Next available salesperson ${pill({ cls: 'next', label: 'Next in Sequence' })}</div><div class="nm">${esc(sname(id))}</div><div class="meta">Queue position #${pos} · Arrival #${s.r.seq} · Customers today: ${s.alloc}</div></div>`;
}
function allocButtons(){
  return `<button class="btn xl gold" data-act="allocate">Allocate New Customer${lk()}</button>
    <button class="btn primary" style="min-height:60px;font-size:18px" data-act="manualPick">Manual Customer Allocation${lk()}</button>`;
}
function vDashboard(){
  const c = counts(); const nid = eligibleId();
  const card = (v, k, cls = '', txt = false) => `<div class="card ${cls}"><div class="v ${txt ? 'txt' : ''}">${v}</div><div class="k">${k}</div></div>`;
  return `<div class="hero">${nextCardHtml()}<div class="heroact">${allocButtons()}</div></div>
  <div class="cards">
    ${card(c.total, 'Total Registered Staff' + (c.inactive ? ` <span class="small">(+${c.inactive} inactive)</span>` : ''))}
    ${card(c.present, 'Staff Present', 'c-avail')}
    ${card(c.na, 'Staff Not Arrived', 'c-na')}
    ${card(c.avail, 'Available Staff', 'c-avail')}
    ${card(c.att, 'Staff Attending Customers', 'c-att')}
    ${card(c.brk, 'Staff On Break', 'c-brk')}
    ${card(c.out, 'Staff Logged Out', 'c-out')}
    ${card(c.alloc, 'Total Customers Allocated' + (c.manual ? ` <span class="small">(${c.manual} manual)</span>` : ''))}
    ${card(c.done, 'Total Customers Completed', 'c-avail')}
    ${card(nid ? esc(sname(nid)) : '—', 'Next Available Salesperson', 'c-next', true)}
  </div>
  <h3 class="sub">Live Customer Rotation Queue</h3>
  ${queueHtml()}`;
}
function queueHtml(){
  const q = S.day.queue;
  if(!q.length) return `<div class="panel empty">The queue is empty. Staff join the queue in arrival order when they press <b>Login</b> on the Attendance screen.</div>`;
  const nid = eligibleId();
  return `<div class="qhead"><div>Seq.</div><div>Staff</div><div>Status</div><div>Customers</div><div>Timer</div><div style="text-align:right">Actions</div></div><div class="qlist">` + q.map((id, i) => {
    const st = dispStatus(id, nid); const s = stats(S.day, id); const r = s.r;
    let acts = '';
    if(r.status === 'attending') acts += `<button class="btn sm blue" data-act="complete" data-id="${id}">Complete Customer${lk()}</button>`;
    if(r.status === 'available') acts += `<button class="btn sm orange" data-act="startBreak" data-id="${id}">Start Break</button>`;
    if(r.status === 'break') acts += `<button class="btn sm orangefill" data-act="endBreak" data-id="${id}">End Break</button>`;
    acts += `<button class="btn sm mv" data-act="qUp" data-id="${id}" ${i === 0 ? 'disabled' : ''} aria-label="Move up">▲</button><button class="btn sm mv" data-act="qDown" data-id="${id}" ${i === q.length - 1 ? 'disabled' : ''} aria-label="Move down">▼</button>`;
    const reentry = s.entries > 1 ? ` · Re-entered ${fmtTime(s.lastIn, false)}` : '';
    return `<div class="qrow ${st.cls}"><div class="qpos">${i + 1}</div><div class="qname"><div class="nm">${esc(sname(id))}</div><div class="sub">Arrived ${fmtTime(s.first, false)} · Arrival #${r.seq}${reentry}</div></div><div class="qstat">${pill(st)}</div><div class="qcount"><b>${s.done}</b> completed<br>${s.alloc} allocated</div><div class="qtimer">${liveTimer(id)}</div><div class="qact">${acts}</div></div>`;
  }).join('') + '</div><p class="small muted">Busy staff and staff on break keep their position and are skipped automatically. Allocated staff move to the bottom. ▲▼ reorder requires the manager PIN and is logged.</p>';
}
function vRotation(){
  return `<h2 class="sec">Customer Rotation</h2><div class="hero">${nextCardHtml()}<div class="heroact">${allocButtons()}</div></div>${queueHtml()}`;
}
function vAttendance(){
  const nid = eligibleId();
  const active = S.staff.filter(s => s.active), inactive = S.staff.filter(s => !s.active);
  const cards = active.map(st => {
    const id = st.id, r = peek(id), ds = dispStatus(id, nid), s = stats(S.day, id);
    let btns = '';
    if(r.status === 'na' || r.status === 'out') btns = `<button class="btn green" data-act="login" data-id="${id}">${r.status === 'out' ? 'Login Again' : 'Login'}</button>`;
    else if(r.status === 'available') btns = `<button class="btn orange" data-act="startBreak" data-id="${id}">Start Break</button><button class="btn red" data-act="logout" data-id="${id}">Logout</button>`;
    else if(r.status === 'break') btns = `<button class="btn orangefill" data-act="endBreak" data-id="${id}">End Break</button><button class="btn red dis" data-act="logout" data-id="${id}">Logout</button>`;
    else if(r.status === 'attending') btns = `<button class="btn red dis" data-act="logout" data-id="${id}">Logout</button>`;
    let meta = '';
    if(r.seq != null) meta += `Arrival #${r.seq} · In ${fmtTime(s.first, false)}`;
    if(s.entries > 1) meta += ` · Entries ${s.entries}`;
    if(r.status === 'out') meta += ` · Out ${fmtTime(s.lastOut, false)}`;
    if(!meta) meta = 'Not arrived yet today';
    const timer = (r.status === 'attending' || r.status === 'break') ? liveTimer(id) : '';
    return `<div class="scard ${ds.cls}"><div class="sc-top"><div class="sc-name">${esc(st.name)}</div>${pill(ds)}</div><div class="sc-meta">${meta}</div>${timer}<div class="sc-btns">${btns}</div>
      <div class="sc-foot"><span>Customers: <b>${s.done}</b>/${s.alloc} · Break ${fmtHM(s.brk)}</span><button class="btn sm" data-act="editRecords" data-id="${id}" data-day="${S.day.date}">Correct${lk()}</button></div></div>`;
  }).join('');
  return `<h2 class="sec">Staff Attendance</h2>
    <p class="muted" style="margin-top:-6px">Press <b>Login</b> when you physically enter the store and <b>Logout</b> when you leave. Your arrival order sets the customer sequence.</p>
    ${active.length ? `<div class="sgrid">${cards}</div>` : `<div class="panel empty">No staff members have been added for <b>${esc(S.store.name)}</b> yet.<br>The manager can add each staff member below – names are saved permanently.</div>`}
    <div class="panel addstaff"><div class="row"><b style="font-size:17px">Add Staff Member</b><span class="small muted">(manager only)</span></div>
      <div class="row" style="margin-top:10px"><input id="newStaffName" class="inp" style="flex:1 1 240px" placeholder="Enter new staff name" maxlength="30" autocomplete="off"><button class="btn primary" data-act="addStaff">Add Staff Member${lk()}</button></div></div>
    ${inactive.length ? `<details class="dt"><summary>Inactive staff (${inactive.length})</summary><div class="row">${inactive.map(s => `<span class="chip"><b>${esc(s.name)}</b> <button data-act="reactivate" data-id="${s.id}">Reactivate</button></span>`).join('')}</div></details>` : ''}`;
}
function tbl(head, rows, emptyMsg = 'No records yet.'){
  if(!rows.length) return `<div class="tblwrap"><div class="empty">${emptyMsg}</div></div>`;
  return `<div class="tblwrap"><table class="t"><thead><tr>${head.map(h => `<th>${h}</th>`).join('')}</tr></thead><tbody>${rows.map(r => `<tr>${r.map(c => `<td${typeof c === 'object' && c && c.cls ? ` class="${c.cls}"` : ''}>${typeof c === 'object' && c ? c.h : (c ?? '')}</td>`).join('')}</tr>`).join('')}</tbody></table></div>`;
}
function customerRows(day, withActions){
  const live = day.status === 'active';
  let list = day.customers.slice().reverse();
  if(withActions && S.custFilter === 'pending') list = list.filter(c => c.done == null);
  return list.map(c => {
    const pend = c.done == null;
    const done = pend ? (live ? '<span class="muted">In progress</span>' : `<span class="flag">${c.reviewed ? 'Not recorded (reviewed)' : 'MISSING – review'}</span>`) : fmtTime(c.done);
    const dur = pend ? (live ? `<span data-since="${c.at}" class="timer att" style="font-size:15px">${fmtDur(now() - c.at)}</span>` : '—') : fmtDur(c.done - c.at);
    const status = pend ? `<span class="tag ${live ? 'pend' : 'bad'}">${live ? 'Pending' : 'Not completed'}</span>` : '<span class="tag ok">Completed</span>';
    let acts = '';
    if(withActions){
      if(pend && live && peek(c.staffId, day).cur === c.token) acts += `<button class="btn sm blue" data-act="complete" data-id="${c.staffId}">Complete${lk()}</button> `;
      acts += `<button class="btn sm" data-act="editCustomer" data-day="${day.date}" data-token="${c.token}">Correct${lk()}</button>`;
    }
    const row = [`<b>#${c.token}</b>`, esc(c.staffName), fmtTime(c.at), done, dur, `<span class="tag ${c.type === 'manual' ? 'man' : 'reg'}">${c.type === 'manual' ? 'Manual' : 'Regular'}</span>`, status];
    if(withActions) row.push(acts);
    return row;
  });
}
function vCustomers(){
  const head = ['Token', 'Staff', 'Allocated', 'Completed', 'Attending Duration', 'Allocation', 'Status', 'Actions'];
  return `<h2 class="sec">Customer History – ${fmtDateStr(S.day.date)}</h2>
  <div class="row" style="margin-bottom:12px"><button class="btn ${S.custFilter === 'all' ? 'primary' : ''}" data-act="custFilter" data-f="all">All customers (${S.day.customers.length})</button><button class="btn ${S.custFilter === 'pending' ? 'primary' : ''}" data-act="custFilter" data-f="pending">Pending only (${S.day.customers.filter(c => c.done == null).length})</button></div>
  ${tbl(head, customerRows(S.day, true), 'No customers allocated today.')}`;
}
function breakRows(day, withActions){
  const live = day.status === 'active'; const rows = [];
  dayStaffIds(day).forEach(id => peek(id, day).breaks.forEach((b, i) => {
    const open = b.end == null;
    const end = open ? (live ? '<span class="tag pend" style="color:var(--orange)">On break now</span>' : `<span class="flag">${b.reviewed ? 'Not recorded (reviewed)' : 'MISSING – review'}</span>`) : fmtTime(b.end);
    const dur = open ? (live ? `<span data-since="${b.start}" class="timer brk" style="font-size:15px">${fmtDur(now() - b.start)}</span>` : '—') : fmtDur(b.end - b.start);
    const row = [esc(sname(id)), i + 1, fmtTime(b.start), end, dur];
    if(withActions) row.push(`<button class="btn sm" data-act="editRecords" data-id="${id}" data-day="${day.date}">Correct${lk()}</button>`);
    rows.push({ t: b.start, row });
  }));
  return rows.sort((a, b) => b.t - a.t).map(x => x.row);
}
function vBreaks(){
  return `<h2 class="sec">Break History – ${fmtDateStr(S.day.date)}</h2>${tbl(['Staff', 'Break No.', 'Break Start', 'Break End', 'Duration', 'Actions'], breakRows(S.day, true), 'No breaks recorded today.')}`;
}
function attendanceRows(day, withActions){
  return dayStaffIds(day).map(id => {
    const s = stats(day, id); const live = day.status === 'active';
    const lbl = statusLabel(day, id);
    const lastOut = s.openSession ? (live ? '<span class="muted">In store</span>' : '<span class="flag">MISSING</span>') : fmtTime(s.lastOut);
    const row = [s.r.seq ?? '—', `<b>${esc(sname(id))}</b>`, fmtTime(s.first), s.entries ? lastOut : '—', s.entries, s.exits, fmtDur(s.inside), fmtDur(s.brk), fmtDur(s.net), s.alloc, s.done, s.avg != null ? fmtDur(s.avg) : '—', /REVIEW/.test(lbl) ? `<span class="flag">${lbl}</span>` : lbl];
    if(withActions) row.push(`<button class="btn sm" data-act="editRecords" data-id="${id}" data-day="${day.date}">Correct${lk()}</button>`);
    return row;
  });
}
const ATT_HEAD = ['Arr. #', 'Staff', 'First Login', 'Final Logout', 'Entries', 'Exits', 'Time Inside', 'Break Time', 'Net Working', 'Allocated', 'Completed', 'Avg. Attending', 'Status'];
function logRows(day){ return day.log.slice().reverse().map(l => [fmtTime(l.ts), esc(l.staff), { cls: 'wrap', h: esc(l.action) }, l.corr ? `<span class="tag bad">${esc(l.corr)}</span>` : '', l.manual ? `<span class="tag man">${esc(l.manual)}</span>` : '']); }
function excelPanel(day){
  const live = day.status === 'active'; const fname = fileNameFor(day);
  let st;
  if(FOLDER.state === 'granted') st = day.excelSavedAt ? `Saved to folder <b>${esc(FOLDER.name)}</b> at ${fmtDT(day.excelSavedAt)}${excelPending(day) ? ' – <span class="flag">newer changes not yet saved</span>' : ''}` : '<span class="flag">Not yet saved to the folder</span>';
  else st = day.excelSavedAt ? `Last saved to folder at ${fmtDT(day.excelSavedAt)}` + (excelPending(day) ? ' – <span class="flag">newer changes not saved</span>' : '') : 'Not saved to a folder';
  if(day.lastDownloadAt) st += ` · Last downloaded ${fmtDT(day.lastDownloadAt)}`;
  return `<div class="panel"><div class="row"><div class="grow" style="flex:1 1 300px"><b>Excel workbook:</b> ${fname}<br><span class="small">${st}</span></div>
    ${FOLDER.state === 'granted' ? `<button class="btn primary" data-act="saveDay" data-day="${day.date}">Save to Folder Now</button>` : ''}
    <button class="btn gold" data-act="downloadDay" data-day="${day.date}">Download ${live ? 'Daily' : ''} Excel</button></div></div>`;
}
function vDaily(){
  const c = counts();
  return `<h2 class="sec">Daily Report – ${longDateOf(S.day.date)}</h2>
    ${excelPanel(S.day)}
    <div class="cards" style="margin-top:14px"><div class="card"><div class="v">${c.present + c.out}</div><div class="k">Staff attended today</div></div><div class="card c-na"><div class="v">${c.na}</div><div class="k">Not arrived</div></div><div class="card"><div class="v">${c.alloc}</div><div class="k">Customers allocated</div></div><div class="card c-avail"><div class="v">${c.done}</div><div class="k">Customers completed</div></div><div class="card c-next"><div class="v">${c.manual}</div><div class="k">Manual allocations</div></div></div>
    <h3 class="sub">Attendance & Staff Performance</h3>${tbl(ATT_HEAD.concat(['Actions']), attendanceRows(S.day, true))}
    <h3 class="sub">Activity Log (newest first)</h3>${tbl(['Time', 'Staff', 'Action', 'Manager Correction', 'Manual Allocation'], logRows(S.day))}`;
}

/* ---------- Historical reports ---------- */
function vHistory(){
  const days = S.histDays.map(d => d.date === S.day.date ? S.day : d);
  if(!days.some(d => d.date === S.day.date)) days.unshift(S.day);
  days.sort((a, b) => b.date.localeCompare(a.date));
  if(!S.histDate){ const arch = days.find(d => d.status === 'archived'); S.histDate = arch ? arch.date : S.day.date; }
  const min = days.length ? days[days.length - 1].date : S.day.date, max = days.length ? days[0].date : S.day.date;
  const sel = days.find(d => d.date === S.histDate);
  let body = '';
  if(!sel) body = `<div class="panel empty">No records exist for ${fmtDateStr(S.histDate)}. Pick another date (records exist from ${fmtDateStr(min)} to ${fmtDateStr(max)}).</div>`;
  else {
    const fl = flagsOf(sel);
    body = `<h3 class="sub">${longDateOf(sel.date)} <span class="tag ${sel.status === 'active' ? 'pend' : 'reg'}">${sel.status === 'active' ? 'Current working day' : 'Archived'}</span> ${fl.length ? `<span class="tag bad">${fl.length} need review</span>` : ''}</h3>
      ${excelPanel(sel)}
      ${fl.length ? `<div class="banner info"><div class="grow">${fl.map(f => esc(f.text)).join('<br>')}</div><button class="btn sm primary" data-act="reviewFlags">Review</button></div>` : ''}
      <h3 class="sub">Attendance & Performance</h3>${tbl(ATT_HEAD.concat(['Actions']), attendanceRows(sel, true))}
      <details class="dt"><summary>Customer history (${sel.customers.length})</summary>${tbl(['Token', 'Staff', 'Allocated', 'Completed', 'Attending Duration', 'Allocation', 'Status', 'Actions'], customerRows(sel, true), 'No customers.')}</details>
      <details class="dt"><summary>Break history</summary>${tbl(['Staff', 'Break No.', 'Break Start', 'Break End', 'Duration', 'Actions'], breakRows(sel, true), 'No breaks.')}</details>
      <details class="dt"><summary>Activity log (${sel.log.length})</summary>${tbl(['Time', 'Staff', 'Action', 'Manager Correction', 'Manual Allocation'], logRows(sel))}</details>`;
  }
  // day list
  const dayRows = days.map(d => { const done = d.customers.filter(c => c.done != null).length; const present = Object.values(d.staff).filter(r => r.sessions.length).length; const fl = flagsOf(d).length;
    return [`<b>${fmtDateStr(d.date)}</b>`, WDAYS[new Date(d.date + 'T00:00:00Z').getUTCDay()], present, d.customers.length, done, d.customers.filter(c => c.type === 'manual').length, fl ? `<span class="flag">${fl}</span>` : '0', d.status === 'active' ? 'Current' : 'Archived', `<button class="btn sm" data-act="histPick" data-day="${d.date}">View</button> <button class="btn sm gold" data-act="downloadDay" data-day="${d.date}">Excel</button>`]; });
  // staff history
  const staffOpts = S.staff.map(s => `<option value="${s.id}" ${S.histStaff === s.id ? 'selected' : ''}>${esc(s.name)}${s.active ? '' : ' (inactive)'}</option>`).join('');
  let staffTbl = '';
  if(S.histStaff){
    const rows = days.filter(d => d.staff[S.histStaff] && (d.staff[S.histStaff].sessions.length || d.customers.some(c => c.staffId === S.histStaff))).map(d => { const s = stats(d, S.histStaff); return [fmtDateStr(d.date), s.r.seq ?? '—', fmtTime(s.first), s.openSession ? (d.status === 'active' ? 'In store' : '<span class="flag">MISSING</span>') : fmtTime(s.lastOut), s.entries, fmtDur(s.inside), fmtDur(s.brk), fmtDur(s.net), s.alloc, s.done, s.avg != null ? fmtDur(s.avg) : '—']; });
    const tot = rows.length;
    staffTbl = `<p class="small muted">${tot} day(s) attended.</p>` + tbl(['Date', 'Arr. #', 'First Login', 'Final Logout', 'Entries', 'Time Inside', 'Break Time', 'Net Working', 'Allocated', 'Completed', 'Avg. Attending'], rows, 'No attendance records for this staff member.');
  }
  return `<h2 class="sec">Historical Reports</h2>
    <div class="panel"><div class="row"><label class="fl" style="margin:0">Select date</label><input type="date" id="histDate" class="inp" value="${S.histDate}" min="${min}" max="${max}"><span class="small muted">Records available: ${fmtDateStr(min)} – ${fmtDateStr(max)} (${days.length} day${days.length === 1 ? '' : 's'})</span></div></div>
    ${body}
    <h3 class="sub">Historical customer counts – all days</h3>${tbl(['Date', 'Day', 'Staff Present', 'Customers Allocated', 'Completed', 'Manual', 'Needs Review', 'Status', 'Actions'], dayRows)}
    <h3 class="sub">Individual staff history</h3><div class="panel"><div class="row"><select id="histStaff" class="inp" style="min-width:240px"><option value="">— Select staff member —</option>${staffOpts}</select></div></div>${staffTbl}
    <h3 class="sub">Backup & Restore</h3>
    <div class="panel"><p style="margin-top:0">Export a complete JSON backup of all staff, settings and every day's records. Keep copies on a USB drive or another computer.</p>
      <div class="row"><button class="btn gold" data-act="exportBackup">Export Complete JSON Backup</button><label class="btn red" style="position:relative;overflow:hidden">Restore JSON Backup…<input type="file" id="restoreFile" accept=".json,application/json" style="position:absolute;inset:0;opacity:0;cursor:pointer"></label></div>
      <div class="note">Restoring replaces all data on this device. A safety backup of the current data is downloaded automatically before any restore.</div></div>`;
}
function mountHistory(){
  const hd = $('#histDate'); if(hd) hd.addEventListener('change', () => { if(hd.value){ S.histDate = hd.value; render(); } });
  const hs = $('#histStaff'); if(hs) hs.addEventListener('change', () => { S.histStaff = hs.value; render(); });
  const rf = $('#restoreFile'); if(rf) rf.addEventListener('change', async () => { const f = rf.files[0]; rf.value = ''; if(f && await requireAdmin('Restoring a backup requires the main admin PIN.')) restoreBackup(f); });
}

/* ---------- Settings ---------- */
function vSettings(){
  const fsup = FOLDER.supported;
  let fstate = { granted: `<span class="tag ok">Connected</span> Folder: <b>${esc(FOLDER.name)}</b>`, prompt: `<span class="tag bad">Permission expired</span> Folder: <b>${esc(FOLDER.name)}</b>`, none: '<span class="tag pend">No folder selected</span>', unsupported: `<span class="tag bad">Not supported</span> ${esc(FOLDER.reason)}` }[FOLDER.state];
  const caps = [
    ['Offline record storage', Store.mode === 'idb' ? 'IndexedDB – OK' : Store.mode === 'local' ? 'localStorage fallback' : 'NOT AVAILABLE (temporary memory)', Store.mode !== 'memory'],
    ['Persistent storage grant', S.persistent === true ? 'Granted (browser will not auto-clear)' : S.persistent === false ? 'Best-effort (export backups regularly)' : 'Not supported', S.persistent === true],
    ['Automatic Excel folder saving', fsup ? 'Supported (File System Access API)' : 'Not supported – use Download Daily Excel', fsup],
    ['Excel download', 'Supported', true],
    ['Full-screen mode', (document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen) ? 'Supported' : 'Not supported – use "Add to Home Screen"', !!(document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen)],
    ['Multiple-window detection', 'BroadcastChannel' in window ? 'Supported' : 'Fallback (storage events)', true]
  ].map(([a, b, ok]) => [a, `<span class="tag ${ok ? 'ok' : 'bad'}">${ok ? 'OK' : 'Limited'}</span> ${b}`]);
  const staffRows = S.staff.map(s => { const st = peek(s.id).status; const inStore = ['available','attending','break'].includes(st);
    return [`<b>${esc(s.name)}</b>`, s.active ? '<span class="tag ok">Active</span>' : '<span class="tag bad">Inactive</span>', fmtDateStr(istDateStr(s.createdAt)),
      `<button class="btn sm" data-act="renameStaff" data-id="${s.id}">Rename</button> ` + (s.active ? `<button class="btn sm red ${inStore ? 'dis' : ''}" data-act="deactivate" data-id="${s.id}">Deactivate</button>` : `<button class="btn sm green" data-act="reactivate" data-id="${s.id}">Reactivate</button>`)]; });
  return `<h2 class="sec">Manager Settings</h2>
  <div class="grid2">
    <div class="panel"><h3 class="sub" style="margin-top:0">Excel Report Folder</h3>
      <p>${fstate}</p>
      <p class="small muted">Daily file: <b>${fileNameFor(S.day)}</b> – one workbook per working day, updated automatically after every action (no duplicate files).</p>
      <div class="row">${fsup ? `<button class="btn primary" data-act="selectFolder">${FOLDER.handle ? 'Change' : 'Select'} Excel Report Folder</button>` : ''}
      ${FOLDER.state === 'prompt' ? '<button class="btn gold" data-act="reconnectFolder">Reconnect Folder</button>' : ''}
      ${FOLDER.state === 'granted' ? '<button class="btn" data-act="saveNow">Save Now</button><button class="btn red" data-act="disconnectFolder">Disconnect</button>' : ''}
      <button class="btn gold" data-act="downloadToday">Download Daily Excel</button></div>
      <div class="note">Last successful save: <b>${S.day.excelSavedAt ? fmtDT(S.day.excelSavedAt) : '—'}</b>${FOLDER.lastError ? `<br><span class="flag">Last error: ${esc(FOLDER.lastError)}</span>` : ''}<br>Records are always kept in this browser even if Excel saving fails. Keep the Excel file closed while the app is saving, or the save will be retried.</div>
    </div>
    <div class="panel"><h3 class="sub" style="margin-top:0">PINs & Security</h3>
      <p>Signed in as: <b>${S.role === 'admin' ? 'Main admin (all stores)' : esc(S.store.name) + ' manager'}</b></p>
      <div class="row"><button class="btn primary" data-act="changeStorePin">Change ${esc(S.store.name)} PIN</button><button class="btn red" data-act="signOut">Sign out this device</button><button class="btn red" data-act="signOutAll">Sign out all ${esc(S.store.name)} devices</button></div>
      <p class="small muted">The main admin PIN is the <b>ADMIN_PIN</b> setting in Netlify (Site configuration → Environment variables). Change it there, then redeploy.</p>
      <label class="fl" style="margin-top:18px">Auto-lock manager mode after</label>
      <select id="autoLock" class="inp" data-act-change="autoLock">${[2,5,10,15,30,60].map(m => `<option value="${m}" ${S.settings.autoLockMin === m ? 'selected' : ''}>${m} minutes of no manager activity</option>`).join('')}</select>
      <div class="note">Each store has its own manager PIN, and the main admin PIN works in every store. PINs are checked by your Netlify server; this device stays signed in for 60 days. All manager corrections and manual changes are recorded with timestamps in the Activity Log.</div>
    </div>
  </div>
  ${vCloudPanel()}
  ${vStoresPanel()}
  <h3 class="sub">Staff Directory – ${esc(S.store.name)}</h3>
  ${tbl(['Name', 'Status', 'Added', 'Actions'], staffRows, 'No staff added yet for this store.')}
  <div class="panel addstaff"><div class="row"><input id="newStaffName2" class="inp" style="flex:1 1 240px" placeholder="New staff member name" maxlength="30"><button class="btn primary" data-act="addStaff" data-src="newStaffName2">Add Staff Member</button></div></div>
  <h3 class="sub">Device & Browser Check</h3>${tbl(['Feature', 'Status'], caps)}
  <h3 class="sub">Backup</h3><div class="panel"><div class="row"><button class="btn gold" data-act="exportBackup">Export Complete JSON Backup</button><button class="btn" data-act="tab" data-tab="history">Restore / Historical Reports</button><button class="btn" data-act="help">Operating Guide</button></div>
  <p class="small muted">Version ${APP_VERSION} · Records are stored on this device, in this browser${S.settings.cloud.drive ? ', with a nightly copy on Google Drive' : ''}.</p></div>`;
}
function vCloudPanel(){
  const c = S.settings.cloud, admin = S.role === 'admin', r = S.day.report || {};
  const due = reportDue(S.day);
  const st = (on, ok, err) => !on ? '<span class="tag">Off</span>' : ok ? '<span class="tag ok">Ready</span>' : `<span class="tag bad">Not ready</span> <span class="small">${esc(err || '')}</span>`;
  const server = !onWeb() ? '<span class="tag bad">Local file</span> Cloud features need the Netlify website link.' : !CLOUD.checked ? 'Checking…' : CLOUD.ok ? '<span class="tag ok">Connected</span> Netlify server reachable, key accepted.' : `<span class="tag bad">Not connected</span> ${esc(CLOUD.err)}`;
  const today = (x, on) => !on ? 'off' : !x ? (now() < due ? 'scheduled' : 'pending') : x.ok ? 'done ' + fmtTime(x.at, false) : '<span class="flag">failed: ' + esc(x.err || '') + '</span>';
  const dis = admin ? '' : 'disabled';
  return `<h3 class="sub">Daily 10 PM Report – WhatsApp & Google Drive</h3>
  <div class="grid2">
    <div class="panel">
      <p style="margin-top:0">Server: ${server}</p>
      <p>WhatsApp (Business Cloud API): ${st(c.wa, CLOUD.ok && CLOUD.wa, CLOUD.ok && !CLOUD.wa ? 'WhatsApp variables missing in Netlify' : '')}<br>Google Drive backup: ${st(c.drive, CLOUD.ok && CLOUD.drive, CLOUD.ok && !CLOUD.drive ? 'Google variables missing in Netlify' : '')}</p>
      <p class="small">Today (${fmtDateStr(S.day.date)}), due ${fmtTime(due, false)}: WhatsApp <b>${today(r.wa, c.wa)}</b> · Google Drive <b>${today(r.drive, c.drive)}</b></p>
      <div class="row"><button class="btn primary" data-act="sendReportNow">Send report now</button><button class="btn gold" data-act="shareReport">Share Report (WhatsApp / other)</button><button class="btn" data-act="checkCloud">Check connection</button></div>
      <div class="note">The report is sent automatically at the set time while this app is open on the tablet. If the tablet is closed or offline, it is sent as soon as the app is opened again (until the next morning). If WhatsApp sending fails, a banner offers <b>Share Report</b> so you can send the Excel file yourself.</div>
    </div>
    <div class="panel">
      ${admin ? '' : '<p class="small muted" style="margin-top:0">Only the main admin can change these settings.</p>'}
      <label class="fl" style="margin-top:0">WhatsApp number(s) for the report – with country code, comma separated</label><input id="cNums" class="inp" style="width:100%" placeholder="e.g. 919876543210" value="${esc(c.numbers)}" ${dis}>
      <label class="fl">Report time (IST)</label><input id="cTime" class="inp" type="time" value="${esc(c.reportTime)}" ${dis}>
      <div class="row" style="margin-top:12px"><label class="row small"><input type="checkbox" id="cWa" ${c.wa ? 'checked' : ''} ${dis} style="width:22px;height:22px"> Send WhatsApp automatically</label><label class="row small"><input type="checkbox" id="cDrive" ${c.drive ? 'checked' : ''} ${dis} style="width:22px;height:22px"> Back up to Google Drive automatically</label></div>
      ${admin ? '<div class="row" style="margin-top:12px"><button class="btn primary" data-act="saveCloud">Save report settings</button></div>' : ''}
    </div>
  </div>`;
}
function vStoresPanel(){
  const admin = S.role === 'admin';
  const rows = S.stores.map(x => [`<b>${esc(x.name)}</b>${x.id === S.storeId ? ' <span class="tag ok">Open now</span>' : ''}`, x.active ? '<span class="tag ok">Active</span>' : '<span class="tag bad">Inactive</span>', x.hasPin ? 'Set' : '<span class="flag">Not set</span>',
    admin ? `<button class="btn sm" data-act="renameStore" data-id="${x.id}">Rename</button> <button class="btn sm" data-act="resetStorePin" data-id="${x.id}">Set PIN</button> <button class="btn sm red" data-act="signOutStore" data-id="${x.id}">Sign out devices</button> ` + (x.id === S.storeId ? '' : x.active ? `<button class="btn sm red" data-act="storeActive" data-id="${x.id}" data-on="0">Deactivate</button>` : `<button class="btn sm green" data-act="storeActive" data-id="${x.id}" data-on="1">Reactivate</button>`) : '—']);
  return `<h3 class="sub">Stores</h3>${tbl(['Store', 'Status', 'Manager PIN', 'Actions (main admin)'], rows)}
  <div class="panel addstaff"><div class="row"><button class="btn gold" data-act="switchStore">${SESSION && SESSION.role === 'admin' ? 'Open another store' : 'Use another store on this device'}</button>${admin ? `<input id="newStoreName" class="inp" style="flex:1 1 220px" placeholder="New store name" maxlength="40"><button class="btn primary" data-act="addStore">Add Store</button>` : ''}</div>
  <p class="small muted">Each store has its own staff list, customer queue, Excel reports and manager PIN. All records are saved online, so every signed-in device sees the same data.</p></div>`;
}

/* ---------- Modals for manager functions ---------- */
async function manualPick(){
  const avail = S.day.queue.filter(id => peek(id).status === 'available');
  if(!avail.length){ toast('No staff are available for manual allocation. Staff must be logged in, not on break and not attending.', 'err', 5000); return; }
  let chosen = null;
  const res = await openModal({
    title: 'Manual Customer Allocation', wide: true,
    body: `<p style="margin-top:0">Returning customer asking for a specific salesperson? Select the salesperson. Only logged-in, available staff are shown. This counts as their regular turn and moves them to the bottom of the queue.</p>
      <div class="pickgrid">${avail.map(id => `<button class="btn" data-pick="${id}">${esc(sname(id))}<br><span class="small" style="font-weight:400">Queue #${S.day.queue.indexOf(id) + 1}</span></button>`).join('')}</div><div class="merr"></div>`,
    onMount: w => w.querySelector('.pickgrid').addEventListener('click', e => { const b = e.target.closest('[data-pick]'); if(!b) return; chosen = b.dataset.pick; $$('[data-pick]', w).forEach(x => x.classList.toggle('sel', x === b)); }),
    buttons: [{ label: 'Cancel', value: null }, { label: 'Allocate to selected', cls: 'primary', handler: async () => { if(!chosen) E('Please select a salesperson.'); return chosen; } }]
  });
  if(!res) return;
  const r = await act(() => A.manual(res), () => null);
  if(r) showAllocation(r, true);
}
function showAllocation(r, manual){
  const nid = eligibleId();
  toast(`${manual ? 'Manual allocation' : 'Customer allocated'}<br><b>Token #${r.tok} → ${esc(sname(r.id))}</b><br><span style="font-size:15px">Next available: ${nid ? esc(sname(nid)) : 'none'}</span>`, 'big ok', 5000, true);
}
async function addStaff(srcId){
  const inp = $('#' + (srcId || 'newStaffName'));
  const name = (inp ? inp.value : '').trim().replace(/\s+/g, ' ').toUpperCase();
  if(!name){ toast('Please type the new staff member\'s name first.', 'err'); inp && inp.focus(); return; }
  if(!await requireManager('Adding staff requires the manager PIN.')) return;
  if(S.staff.some(s => s.name.toUpperCase() === name)){ toast(`A staff member named ${name} already exists.`, 'err'); return; }
  S.staff.push({ id: 's' + Date.now().toString(36) + rand(), name, active: true, createdAt: now() });
  try{ await saveStaff(); }catch(e){ toast(e.message, 'err'); }
  await act(() => { log(name, 'Staff member added to permanent directory', { corr: `Manager added staff: ${name}` }); }, `${name} added to the staff list`);
}
async function renameStaff(id){
  if(!await requireManager('Renaming staff requires the manager PIN.')) return;
  const st = staffById(id); if(!st) return;
  const nn = await openModal({ title: 'Rename staff member', body: `<label class="fl">New name for ${esc(st.name)}</label><input id="rn" class="inp" style="width:100%" maxlength="30" value="${esc(st.name)}"><div class="merr"></div>`,
    buttons: [{ label: 'Cancel', value: null }, { label: 'Save', cls: 'primary', default: true, handler: async w => { const v = w.querySelector('#rn').value.trim().replace(/\s+/g, ' ').toUpperCase(); if(!v) E('Name cannot be empty.'); if(S.staff.some(s => s.id !== id && s.name.toUpperCase() === v)) E('Another staff member already has that name.'); return v; } }] });
  if(!nn || nn === st.name) return;
  const old = st.name; st.name = nn; await saveStaff();
  await act(() => { log(nn, `Staff renamed from ${old} to ${nn}`, { corr: `Manager renamed ${old} → ${nn}` }); }, 'Name updated');
}
async function setActive(id, active){
  if(!await requireManager((active ? 'Reactivating' : 'Deactivating') + ' staff requires the manager PIN.')) return;
  const st = staffById(id); if(!st) return;
  if(!active){
    if(['available','attending','break'].includes(peek(id).status)){ toast(`${st.name} is currently inside the store. Log them out first.`, 'err'); return; }
    if(!await confirmBox(`Deactivate <b>${esc(st.name)}</b>? They will be hidden from attendance and cannot log in. All their past records are kept and they can be reactivated at any time.`, 'Deactivate', true)) return;
  }
  st.active = active; await saveStaff();
  await act(() => { log(st.name, active ? 'Staff member reactivated' : 'Staff member deactivated', { corr: `Manager ${active ? 'reactivated' : 'deactivated'} ${st.name}` }); }, `${st.name} ${active ? 'reactivated' : 'deactivated'}`);
}
async function getDay(date){ if(S.day.date === date) return S.day; return await loadDay(date); }
async function commitDay(day, staffName, msgs){
  if(day === S.day){ await act(() => { msgs.forEach(m => log(staffName, m, { corr: m })); }, 'Correction saved and logged'); }
  else {
    msgs.forEach(m => logTo(day, staffName, m, { corr: m }));
    day.rev = (day.rev || 0) + 1; day.lastChangeAt = now();
    try{ await saveDayObj(day); }catch(e){ toast(e.message, 'err', 7000); await refreshFlags(); render(); return; }
    await commit(() => logTo(S.day, staffName, `Corrected records of ${fmtDateStr(day.date)}: ${msgs.length} change(s)`, { corr: `Historical correction (${fmtDateStr(day.date)})` }));
    if(FOLDER.state === 'granted') await saveExcelToFolder(day, true);
    scheduleExcel(); toast('Correction saved and logged', 'ok');
  }
  await refreshFlags(); render();
}
async function editRecords(id, date){
  if(!await requireManager('Correcting attendance records requires the manager PIN.')) return;
  const day = await getDay(date); if(!day){ toast('Day not found', 'err'); return; }
  const live = day.status === 'active'; const r = peek(id, day); const t = now();
  const sess = r.sessions.map((s, i) => {
    const isOpenLive = live && s.out == null;
    return `<div class="edrow"><b>Entry ${i + 1}</b><div><label class="fl">Login</label><input class="inp" type="datetime-local" data-k="s${i}in" value="${toInput(s.in)}"></div>
      <div><label class="fl">Logout</label>${isOpenLive ? '<div class="small muted" style="padding:12px 0">Still in store – use the Logout button</div>' : `<input class="inp" type="datetime-local" data-k="s${i}out" value="${toInput(s.out)}">`}</div>
      <div>${!live && s.out == null ? `<label class="small"><input type="checkbox" data-k="s${i}rev" ${s.reviewed ? 'checked' : ''}> Reviewed – leave blank</label>` : ''}</div></div>`; }).join('');
  const brks = r.breaks.map((b, i) => {
    const isOpenLive = live && b.end == null;
    return `<div class="edrow"><b>Break ${i + 1}</b><div><label class="fl">Start</label><input class="inp" type="datetime-local" data-k="b${i}st" value="${toInput(b.start)}"></div>
      <div><label class="fl">End</label>${isOpenLive ? '<div class="small muted" style="padding:12px 0">On break now – use End Break</div>' : `<input class="inp" type="datetime-local" data-k="b${i}en" value="${toInput(b.end)}">`}</div>
      <div>${!live && b.end == null ? `<label class="small"><input type="checkbox" data-k="b${i}rev" ${b.reviewed ? 'checked' : ''}> Reviewed – leave blank</label>` : ''}</div></div>`; }).join('');
  // undo accidental login (live day, available, latest session has no customers/breaks)
  let canUndo = false;
  if(live && r.status === 'available' && r.sessions.length){ const ls = r.sessions[r.sessions.length - 1]; canUndo = !day.customers.some(c => c.staffId === id && c.at >= ls.in) && !r.breaks.some(b => b.start >= ls.in); }
  const res = await openModal({
    title: `Correct records – ${esc(sname(id))} – ${fmtDateStr(day.date)}`, wide: true, autofocus: false,
    body: `<p class="small muted" style="margin-top:0">Times are India Standard Time. Every change is recorded in the Activity Log as a manager correction. Missing times are never filled automatically – enter the real time if known, or tick "Reviewed – leave blank".</p>
      <h4 style="margin:6px 0">Entries & exits</h4>${sess || '<p class="muted">No entries.</p>'}
      <h4 style="margin:16px 0 6px">Breaks</h4>${brks || '<p class="muted">No breaks.</p>'}
      ${canUndo ? `<div class="note"><b>Accidental login?</b> If ${esc(sname(id))} pressed Login by mistake, you can cancel the latest entry. <button class="btn sm red" data-undo="1" style="margin-left:8px">Cancel latest login</button></div>` : ''}
      <div class="merr"></div>`,
    onMount: (w, close) => { const u = w.querySelector('[data-undo]'); if(u) u.addEventListener('click', () => close('__undo')); },
    buttons: [{ label: 'Cancel', value: null }, { label: 'Save corrections', cls: 'primary', handler: async w => {
      const v = k => { const el = w.querySelector(`[data-k="${k}"]`); return el ? (el.type === 'checkbox' ? el.checked : el.value) : undefined; };
      const changes = []; const msgs = [];
      const chk = (label, oldv, raw, { required } = {}) => {
        if(raw === undefined) return oldv;
        const nv = raw === '' ? null : fromInput(raw);
        if(Number.isNaN(nv)) E(`${label}: invalid date/time.`);
        if(nv == null && required) E(`${label} cannot be empty.`);
        if(nv != null && nv > t + 60000) E(`${label} cannot be in the future.`);
        if(nv != null && Math.abs(nv - dayStartMs(day.date)) > 2 * DAY) E(`${label} is not within this working day.`);
        const same = (oldv == null && nv == null) || (oldv != null && nv != null && Math.floor(oldv / 60000) === Math.floor(nv / 60000));
        if(!same) msgs.push(`${label}: ${oldv == null ? 'blank' : fmtDT(oldv)} → ${nv == null ? 'blank' : fmtDT(nv)}`);
        return same ? oldv : nv;
      };
      const ns = r.sessions.map((s, i) => { const o = { ...s }; o.in = chk(`Entry ${i+1} login`, s.in, v(`s${i}in`), { required: true }); o.out = chk(`Entry ${i+1} logout`, s.out, v(`s${i}out`));
        if(!live && s.out == null && o.out == null){ const rv = !!v(`s${i}rev`); if(rv !== !!s.reviewed){ o.reviewed = rv; msgs.push(`Entry ${i+1}: missing logout marked ${rv ? 'reviewed (left blank)' : 'not reviewed'}`); } }
        if(o.out != null && o.out <= o.in) E(`Entry ${i+1}: logout must be after login.`); return o; });
      for(let i = 1; i < ns.length; i++){ if(ns[i-1].out != null && ns[i].in < ns[i-1].out) E(`Entry ${i+1} login overlaps entry ${i}.`); }
      if(live && ns.length && ns[ns.length-1].out == null && ['available','attending','break'].includes(r.status) === false) {}
      const nb = r.breaks.map((b, i) => { const o = { ...b }; o.start = chk(`Break ${i+1} start`, b.start, v(`b${i}st`), { required: true }); o.end = chk(`Break ${i+1} end`, b.end, v(`b${i}en`));
        if(!live && b.end == null && o.end == null){ const rv = !!v(`b${i}rev`); if(rv !== !!b.reviewed){ o.reviewed = rv; msgs.push(`Break ${i+1}: missing end marked ${rv ? 'reviewed (left blank)' : 'not reviewed'}`); } }
        if(o.end != null && o.end <= o.start) E(`Break ${i+1}: end must be after start.`); return o; });
      if(!msgs.length) E('No changes were made.');
      changes.push(ns, nb); return { ns, nb, msgs };
    } }]
  });
  if(!res) return;
  if(res === '__undo'){
    if(!await confirmBox(`Cancel the latest login of <b>${esc(sname(id))}</b>? Their latest entry is removed and they are taken out of the queue.`, 'Cancel login', true)) return;
    if(day !== S.day) return;
    await act(() => { const rr = rec(id); const ls = rr.sessions.pop(); rr.status = rr.sessions.length ? 'out' : 'na'; if(!rr.sessions.length) rr.seq = null; S.day.queue = S.day.queue.filter(x => x !== id);
      log(sname(id), `Accidental login cancelled (entry at ${fmtTime(ls.in)} removed)`, { corr: `Manager cancelled accidental login of ${sname(id)}` }); }, 'Accidental login cancelled');
    return;
  }
  const target = day === S.day ? null : day;
  if(target){ const rr = rec(id, target); rr.sessions = res.ns; rr.breaks = res.nb; await commitDay(target, sname(id), res.msgs); }
  else {
    await act(() => { const rr = rec(id); rr.sessions = res.ns; rr.breaks = res.nb; res.msgs.forEach(m => log(sname(id), 'Correction – ' + m, { corr: m })); }, 'Correction saved and logged');
    await refreshFlags(); render();
  }
}
async function editCustomer(date, token){
  if(!await requireManager('Correcting customer records requires the manager PIN.')) return;
  const day = await getDay(date); if(!day) return;
  const c = day.customers.find(x => x.token === +token); if(!c) return;
  const live = day.status === 'active'; const pendLive = live && c.done == null;
  const res = await openModal({ title: `Correct customer token #${c.token} – ${fmtDateStr(day.date)}`, autofocus: false,
    body: `<p class="small muted" style="margin-top:0">Salesperson: <b>${esc(c.staffName)}</b> · ${c.type === 'manual' ? 'Manual' : 'Regular'} allocation. Times are IST. Changes are logged.</p>
      <label class="fl">Allocation time</label><input class="inp" style="width:100%" type="datetime-local" id="ca" value="${toInput(c.at)}">
      <label class="fl">Completion time</label>${pendLive ? '<div class="muted">Customer is still being attended – use Complete Customer.</div>' : `<input class="inp" style="width:100%" type="datetime-local" id="cd" value="${toInput(c.done)}">`}
      ${!live && c.done == null ? `<label class="small" style="display:block;margin-top:10px"><input type="checkbox" id="crev" ${c.reviewed ? 'checked' : ''}> Reviewed – completion time unknown, leave blank</label>` : ''}<div class="merr"></div>`,
    buttons: [{ label: 'Cancel', value: null }, { label: 'Save correction', cls: 'primary', handler: async w => {
      const a = fromInput(w.querySelector('#ca').value); if(a == null || Number.isNaN(a)) E('Allocation time is required.');
      const cdEl = w.querySelector('#cd'); let d = c.done; if(cdEl){ d = cdEl.value ? fromInput(cdEl.value) : null; if(Number.isNaN(d)) E('Invalid completion time.'); }
      if(a > now() + 60000 || (d != null && d > now() + 60000)) E('Times cannot be in the future.');
      if(d != null && d <= a) E('Completion must be after allocation.');
      if(live && c.done != null && d == null) E('Completion time cannot be removed for today\'s completed customers.');
      const msgs = [];
      if(Math.floor(a / 60000) !== Math.floor(c.at / 60000)) msgs.push(`Token #${c.token} allocation: ${fmtDT(c.at)} → ${fmtDT(a)}`);
      if(!((d == null && c.done == null) || (d != null && c.done != null && Math.floor(d / 60000) === Math.floor(c.done / 60000)))) msgs.push(`Token #${c.token} completion: ${c.done == null ? 'blank' : fmtDT(c.done)} → ${d == null ? 'blank' : fmtDT(d)}`);
      const crev = w.querySelector('#crev'); let rv = c.reviewed; if(crev && d == null && crev.checked !== !!c.reviewed){ rv = crev.checked; msgs.push(`Token #${c.token}: missing completion marked ${rv ? 'reviewed (left blank)' : 'not reviewed'}`); }
      if(!msgs.length) E('No changes were made.');
      return { a, d, rv, msgs }; } }] });
  if(!res) return;
  if(day === S.day){
    await act(() => { const cc = S.day.customers.find(x => x.token === c.token); cc.at = res.a; cc.done = res.d; res.msgs.forEach(m => log(cc.staffName, 'Correction – ' + m, { corr: m })); }, 'Correction saved and logged');
  } else { c.at = res.a; c.done = res.d; c.reviewed = res.rv; await commitDay(day, c.staffName, res.msgs); }
}
async function reviewFlags(){
  if(!await requireManager('Reviewing unfinished records requires the manager PIN.')) return;
  await refreshFlags();
  const all = []; S.histDays.forEach(d => flagsOf(d).forEach(f => all.push(f)));
  if(!all.length){ toast('No unfinished records need review.', 'ok'); renderChrome(); return; }
  await openModal({ title: `Unfinished records – ${all.length} need review`, wide: true,
    body: `<p class="small muted" style="margin-top:0">These records were still open when a working day ended. No times were invented. Open each one to enter the real time, or mark it reviewed and leave it blank.</p>` +
      tbl(['Date', 'Issue', 'Action'], all.map(f => [fmtDateStr(f.day), { cls: 'wrap', h: esc(f.text) }, f.kind === 'customer' ? `<button class="btn sm primary" data-act="editCustomer" data-day="${f.day}" data-token="${f.token}" data-closemodal="1">Fix</button>` : `<button class="btn sm primary" data-act="editRecords" data-day="${f.day}" data-id="${f.id}" data-closemodal="1">Fix</button>`])),
    buttons: [{ label: 'Close', value: null }] });
}
function helpModal(){
  openModal({ title: 'Installation & Operating Guide', wide: true, body: `<div class="guide"><div class="brandlogo green" role="img" aria-label="Pandoras Art Jewellery"></div>
  <h4>1. Opening the application</h4>
  <ul><li>Open your website link (e.g. <b>https://pandoras-staff.netlify.app</b>) in Chrome, Edge or Safari on any device. Tap the browser menu → <b>Add to Home Screen</b> so it opens like an app.</li>
  <li>All records are saved <b>online</b>. Every signed-in phone, tablet or computer sees the same staff, queue and reports.</li>
  <li>If the internet drops, keep working – changes are kept on the device and upload automatically when the connection returns.</li></ul>
  <h4>2. Signing in (once per device)</h4>
  <ol><li>Choose the store and enter that store's <b>manager PIN</b> – or the <b>main admin PIN</b> (set in Netlify as ADMIN_PIN), which opens every store.</li><li>The device stays signed in for 60 days. To change store or hand the device to someone else, use <b>Manager Settings → Sign out this device</b>.</li><li>Main admin, first time: set each store's manager PIN (Manager Settings → Stores → Set PIN), add staff on the Attendance screen, and set up the 10 PM report.</li></ol>
  <h4>3. Daily use – staff</h4>
  <ol><li>On arrival, go to <b>Attendance</b> and press <b>Login</b> on your name. Arrival order = customer sequence.</li><li>Press <b>Start Break</b> / <b>End Break</b> for breaks. Your place in the queue is kept.</li><li>Press <b>Logout</b> when you leave the store. If you come back, press <b>Login Again</b> – you join the bottom of the queue.</li></ol>
  <h4>4. Daily use – manager</h4>
  <ol><li>When a customer walks in, press <b>Allocate New Customer</b>. The next eligible salesperson (purple) gets a token number.</li><li>When the salesperson finishes, press <b>Complete Customer</b>.</li><li>For a returning customer who asks for someone, press <b>Manual Customer Allocation</b>.</li><li>Use ▲▼ to change the order and <b>Correct</b> buttons to fix records. Everything is logged.</li></ol>
  <h4>5. Colours</h4><p>${pill({cls:'avail',label:'Available'})} ${pill({cls:'next',label:'Next in Sequence'})} ${pill({cls:'att',label:'Attending Customer'})} ${pill({cls:'brk',label:'On Break'})} ${pill({cls:'out',label:'Logged Out'})} ${pill({cls:'na',label:'Not Arrived'})}</p>
  <h4>6. 10 PM report and 9 AM reset</h4><p>At the report time (10:00 PM by default) the app sends the day's summary and Excel file to WhatsApp and saves the Excel file plus a full backup to Google Drive – <b>the app must be open on at least one signed-in device of that store</b>; if none is open, it sends as soon as one is opened again. If WhatsApp fails, a yellow banner offers <b>Share Report on WhatsApp</b>. At 9:00 AM the day is archived and everyone returns to Not Arrived. Unfinished records are flagged for review – the system never invents missing times.</p>
  <h4>7. Excel files and backups</h4><p>One workbook per store per day, e.g. <b>Pandoras_${esc(storeSlug(S.store ? S.store.name : 'Store'))}_DD-MM-YYYY.xlsx</b>, with six sheets. On Windows Chrome/Edge you can also choose a folder for automatic saving. Historical Reports shows the last 31 days. To restore a backup from Google Drive, download the Pandoras_Online_Backup .json.gz file and use <b>Historical Reports → Restore</b> (main admin PIN).</p>
  <h4>8. Security note</h4><p>The manager PIN is basic offline access control on this device only.</p></div>`, buttons: [{ label: 'Close', cls: 'primary', value: null }] });
}

/* =====================================================================
   EVENTS
   ===================================================================== */
const lastClick = new WeakMap();
document.addEventListener('click', async e => {
  const b = e.target.closest('[data-act]'); if(!b) return;
  if(b.disabled) return;
  const t = now(); if(lastClick.get(b) && t - lastClick.get(b) < 700) return; lastClick.set(b, t);   // prevent double taps
  const a = b.dataset.act, id = b.dataset.id;
  if(b.dataset.closemodal){ const ov = b.closest('.overlay'); if(ov && ov._close) ov._close(null); }
  const mgrAct = (fn, reason) => async () => { if(await requireManager(reason)) await fn(); };
  switch(a){
    case 'tab': {
      const tb = TABS.find(x => x[0] === b.dataset.tab);
      if(tb[2] && !await requireManager('This section is for the manager only.')) return;
      S.tab = tb[0]; if(S.tab === 'history') await refreshFlags(); render(); window.scrollTo(0, 0); break; }
    case 'login': await act(() => A.login(id)); break;
    case 'logout': await act(() => A.logout(id)); break;
    case 'startBreak': await act(() => A.startBreak(id)); break;
    case 'endBreak': await act(() => A.endBreak(id)); break;
    case 'allocate': if(await requireManager('Allocating customers requires the manager PIN.')){ const r = await act(() => A.allocate(), () => null); if(r) showAllocation(r, false); } break;
    case 'manualPick': if(await requireManager('Manual allocation requires the manager PIN.')) await manualPick(); break;
    case 'complete': await mgrAct(() => act(() => A.complete(id)), 'Completing a customer requires the manager PIN.')(); break;
    case 'qUp': await mgrAct(() => act(() => A.moveQueue(id, -1), 'Queue order updated'), 'Changing the sequence requires the manager PIN.')(); break;
    case 'qDown': await mgrAct(() => act(() => A.moveQueue(id, 1), 'Queue order updated'), 'Changing the sequence requires the manager PIN.')(); break;
    case 'addStaff': await addStaff(b.dataset.src); break;
    case 'renameStaff': await renameStaff(id); break;
    case 'deactivate': await setActive(id, false); break;
    case 'reactivate': await setActive(id, true); break;
    case 'editRecords': await editRecords(id, b.dataset.day || S.day.date); break;
    case 'editCustomer': await editCustomer(b.dataset.day, b.dataset.token); break;
    case 'reviewFlags': await reviewFlags(); break;
    case 'custFilter': S.custFilter = b.dataset.f; render(); break;
    case 'histPick': S.histDate = b.dataset.day; render(); window.scrollTo(0, 0); break;
    case 'selectFolder': if(await requireManager('Choosing the report folder requires the manager PIN.')) await selectFolder(); break;
    case 'reconnectFolder': await reconnectFolder(); break;
    case 'disconnectFolder': if(await requireManager()) await disconnectFolder(); break;
    case 'saveNow': { const ok = await saveExcelToFolder(S.day); toast(ok ? `Saved ${fileNameFor(S.day)}` : 'Excel save failed: ' + (FOLDER.lastError || 'unknown error') + ' – records are still safe on this device.', ok ? 'ok' : 'err', 6000); render(); break; }
    case 'saveDay': { const d = await getDay(b.dataset.day); const ok = d && await saveExcelToFolder(d); toast(ok ? `Saved ${fileNameFor(d)}` : 'Excel save failed: ' + (FOLDER.lastError || ''), ok ? 'ok' : 'err', 6000); await refreshFlags(); render(); break; }
    case 'downloadToday': await downloadExcel(S.day); break;
    case 'downloadDay': { const d = await getDay(b.dataset.day); if(d) await downloadExcel(d); await refreshFlags(); render(); break; }
    case 'exportBackup': try{ const n = await exportBackup(); if(n) toast('Backup downloaded: ' + n, 'ok', 6000); }catch(e){ toast('Backup failed: ' + e.message, 'err', 7000); } break;
    case 'changeStorePin': await changeStorePin(); break;
    case 'signOut': await signOut(); break;
    case 'syncNow': toast('Uploading…'); await sync(); toast(SYNC.state === 'ok' ? 'All records are saved online.' : 'Still not connected: ' + SYNC.err, SYNC.state === 'ok' ? 'ok' : 'err'); break;
    case 'switchStore': await switchStore(); break;
    case 'addStore': await storeAdmin('add'); break;
    case 'renameStore': await storeAdmin('rename', id); break;
    case 'resetStorePin': await storeAdmin('pin', id); break;
    case 'signOutStore': if(await requireAdmin('Signing out devices needs the main admin PIN.')) await signOutStoreDevices(storeById(id), true); break;
    case 'signOutAll': if(await requireManager()) await signOutStoreDevices(S.store, isAdmin()); break;
    case 'storeActive': await storeAdmin('active', id, b.dataset.on === '1'); break;
    case 'saveCloud': await saveCloud(); break;
    case 'checkCloud': toast('Checking connection…'); await checkCloud(); toast(CLOUD.ok ? 'Connected to the Netlify server.' : 'Not connected: ' + CLOUD.err, CLOUD.ok ? 'ok' : 'err', 6000); break;
    case 'sendReportNow': if(await requireManager('Sending the report requires the manager PIN.')){ toast('Sending report…'); await sendDailyReport(S.day, { manual: true }); } break;
    case 'shareReport': if(await requireManager('Sharing the report requires the manager PIN.')) await shareReport(b.dataset.day ? await getDay(b.dataset.day) : S.day); break;
    case 'mgrToggle': if(isMgr()){ S.mgrUntil = 0; S.role = null; toast('Manager mode locked.'); render(); } else if(await askPin('Unlock manager mode.')) render(); break;
    case 'help': helpModal(); break;
    case 'fullscreen': toggleFS(); break;
  }
});
document.addEventListener('change', async e => {
  if(e.target.id === 'autoLock'){ if(!await requireManager()) return; S.settings.autoLockMin = +e.target.value; await saveSettings(); S.mgrUntil = now() + S.settings.autoLockMin * 60000; toast('Auto-lock updated', 'ok'); renderChrome(); }
});
document.addEventListener('keydown', e => {
  if(e.key === 'Enter' && (e.target.id === 'newStaffName' || e.target.id === 'newStaffName2')){ e.preventDefault(); addStaff(e.target.id); }
});
async function changeStorePin(){
  if(!await requireManager()) return;
  const ok = await setPinModal(S.store, !isAdmin());
  if(ok) await act(() => log('—', `${S.store.name} manager PIN changed`, { corr: `${S.store.name} manager PIN changed` }), 'Store PIN changed');
}
async function storeAdmin(kind, id){
  if(!await requireAdmin('Managing stores needs the main admin PIN.')) return;
  const st = storeById(id);
  try{
    if(kind === 'add'){
      const inp = $('#newStoreName'); const nm = (inp ? inp.value : '').trim().replace(/\s+/g, ' ');
      if(!nm){ toast('Please type the new store name.', 'err'); return; }
      applyConfig(await api('saveStores', Object.assign({ stores: [{ name: nm }] }, adminBody())));
      await act(() => log('—', `New store added: ${nm}`, { corr: `Admin added store ${nm}` }), `${nm} added. Use "Set PIN" to give it a manager PIN.`);
    } else if(kind === 'rename'){
      const nn = await openModal({ title: 'Rename store', body: `<label class="fl">New name for ${esc(st.name)}</label><input id="rn" class="inp" style="width:100%" maxlength="40" value="${esc(st.name)}"><div class="merr"></div>`,
        buttons: [{ label: 'Cancel', value: null }, { label: 'Save', cls: 'primary', default: true, handler: async w => { const v = w.querySelector('#rn').value.trim().replace(/\s+/g, ' '); if(!v) E('Name cannot be empty.'); return v; } }] });
      if(!nn || nn === st.name) return;
      const old = st.name;
      applyConfig(await api('saveStores', Object.assign({ stores: [{ id, name: nn, active: st.active }] }, adminBody())));
      if(id === S.storeId){ $('#storeLabel').textContent = nn; $('#footStore').textContent = nn + ' Branch'; }
      await act(() => { if(id === S.storeId) S.day.storeName = nn; log('—', `Store renamed: ${old} → ${nn}`, { corr: `Admin renamed store ${old} → ${nn}` }); }, 'Store renamed');
    } else if(kind === 'pin'){
      const ok = await setPinModal(st, false);
      if(ok) await act(() => log('—', `${st.name} manager PIN set by admin`, { corr: `Admin set ${st.name} PIN` }), 'Store PIN saved');
    } else if(kind === 'active'){
      const on = arguments[2];
      if(!on && !await confirmBox(`Deactivate the store <b>${esc(st.name)}</b>? It will be hidden from sign-in. Its records are kept and it can be reactivated.`, 'Deactivate store', true)) return;
      applyConfig(await api('saveStores', Object.assign({ stores: [{ id, name: st.name, active: !!on }] }, adminBody())));
      await act(() => log('—', `Store ${on ? 'reactivated' : 'deactivated'}: ${st.name}`, { corr: `Admin ${on ? 'reactivated' : 'deactivated'} store ${st.name}` }), 'Store updated');
    }
  }catch(e){ toast(e.message, 'err', 6000); }
}
async function saveCloud(){
  if(!await requireAdmin('Report settings need the main admin PIN.')) return;
  const c = { numbers: $('#cNums').value.trim(), reportTime: $('#cTime').value || '22:00', wa: $('#cWa').checked, drive: $('#cDrive').checked };
  S.settings.cloud.numbers = c.numbers;
  if(c.wa && !waNumbers().length){ toast('Enter at least one WhatsApp number with country code (e.g. 919876543210).', 'err', 6000); return; }
  try{ applyConfig(await api('saveCloud', Object.assign({ cloud: c }, adminBody()))); }catch(e){ toast(e.message, 'err', 6000); return; }
  await act(() => log('—', `Report settings saved – WhatsApp ${c.wa ? 'on' : 'off'}, Google Drive ${c.drive ? 'on' : 'off'}, time ${c.reportTime}`, { corr: 'Admin changed report settings' }), 'Report settings saved for all devices');
  await checkCloud();
}
function toggleFS(){
  const el = document.documentElement; const req = el.requestFullscreen || el.webkitRequestFullscreen;
  const inFS = document.fullscreenElement || document.webkitFullscreenElement;
  if(inFS){ (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
  if(!req){ toast('Full-screen is not supported in this browser. On iPad/Android use the browser menu → "Add to Home Screen", or press F11 on Windows.', 'err', 7000); return; }
  try{ const p = req.call(el); if(p && p.catch) p.catch(() => toast('Full-screen was blocked. Press F11 on Windows.', 'err')); }catch(err){ toast('Full-screen was blocked. Press F11 on Windows.', 'err'); }
}
['fullscreenchange', 'webkitfullscreenchange'].forEach(ev => document.addEventListener(ev, () => { const f = $('#fsBtn'); if(f) f.textContent = (document.fullscreenElement || document.webkitFullscreenElement) ? 'Exit Full Screen' : 'Full Screen'; }));

/* ---------------- Clock / timers / rollover / auto-lock ---------------- */
let tickN = 0, wasMgr = false;
async function tick(){
  const t = now(); tickN++;
  $('#clockTime').textContent = fmtTime(t);
  $('#clockDate').textContent = longDateOf(istDateStr(t)) + ' · IST';
  $$('[data-since]').forEach(el => { el.textContent = fmtDur(t - +el.dataset.since); });
  const m = isMgr();
  if(wasMgr && !m){ toast('Manager mode locked automatically.'); render(); }
  wasMgr = m;
  if(tickN % 15 === 0) renderChrome();
  if(tickN % 10 === 0 && S.day && !BUSY){
    if(workingDate(t) !== S.day.date){ BUSY = true; try{ await checkRollover(false); await refreshFlags(); render(); } finally{ BUSY = false; } }
    else if(FOLDER.state === 'granted' && !FOLDER.saving && excelPending(S.day) && t - FOLDER.lastAttempt > 30000) saveExcelToFolder(S.day, true);
  }
  if(tickN % 30 === 5 && S.day) reportScheduler().catch(() => {});
  if(tickN % 300 === 7 && S.day && onWeb() && !CLOUD.ok && (S.settings.cloud.wa || S.settings.cloud.drive)) checkCloud();
  if(tickN % 30 === 15 && S.day && SESSION && document.visibilityState === 'visible' && !BUSY) sync().catch(() => {});      // see other devices' changes
  if(tickN % 120 === 45 && S.day && SESSION && document.visibilityState === 'visible'){ pullStaff().then(() => render()).catch(() => {}); }
  if(tickN % 600 === 90 && SESSION) pullConfig();
}
document.addEventListener('visibilitychange', () => { if(document.visibilityState === 'visible' && S.day && SESSION) sync().catch(() => {}); });
window.addEventListener('online', () => { if(S.day && SESSION) sync().catch(() => {}); });
['click', 'touchstart', 'keydown'].forEach(ev => document.addEventListener(ev, () => { if(isMgr()) S.mgrUntil = Math.max(S.mgrUntil, now() + (S.settings.autoLockMin || 5) * 60000); }, { passive: true }));

/* ---------------- Multiple-window detection ---------------- */
function initInstanceGuard(){
  const me = rand();
  const flag = () => { if(!S.otherWindow){ S.otherWindow = true; renderChrome(); toast('This app is open in another window. Use only one window.', 'err', 8000); } };
  if('BroadcastChannel' in window){
    const ch = new BroadcastChannel('pandoras-sms-jubilee');
    ch.onmessage = e => { const d = e.data || {}; if(d.id === me) return; if(d.t === 'hello'){ ch.postMessage({ t: 'here', id: me }); flag(); } if(d.t === 'here') flag(); };
    ch.postMessage({ t: 'hello', id: me });
  } else {
    try{ window.addEventListener('storage', e => { if(e.key === 'pandoras-ping' && e.newValue && !e.newValue.startsWith(me)) flag(); }); localStorage.setItem('pandoras-ping', me + ':' + now()); setInterval(() => { try{ localStorage.setItem('pandoras-ping', me + ':' + now()); }catch(e){} }, 20000); }catch(e){}
  }
}
window.addEventListener('beforeunload', e => {
  if(SYNC.dirty || SYNC.staffDirty){ e.preventDefault(); e.returnValue = 'Some changes have not been uploaded yet.'; return e.returnValue; }
  if(FOLDER.state === 'granted' && (FOLDER.saving || excelPending(S.day || {}))){ e.preventDefault(); e.returnValue = 'The Excel report is still being saved.'; return e.returnValue; }
});

/* ---------------- Start ---------------- */
async function start(){
  try{
    try{ S.settings = Object.assign({ autoLockMin: 5 }, JSON.parse(localStorage.getItem('pandoras.local') || '{}')); }catch(e){ S.settings = { autoLockMin: 5 }; }
    S.settings.cloud = { wa: false, drive: false, numbers: '', reportTime: '22:00' };
    if(!onWeb()){
      $('#main').innerHTML = `<div class="banner warn"><div class="grow"><b>Please open the app from your website link</b> (for example https://pandoras-staff.netlify.app). All records are saved online, so the app needs to be opened from Netlify, not as a file.</div></div>`;
      return;
    }
    await Store.init();
    if(navigator.storage && navigator.storage.persist){ try{ S.persistent = await navigator.storage.persisted() || await navigator.storage.persist(); }catch(e){ S.persistent = false; } }
    const cc = await Store.get('kv', 'cache:config'); if(cc) applyConfig(cc);
    await initFolder();
    tick(); setInterval(tick, 1000);
    if('serviceWorker' in navigator) navigator.serviceWorker.register('sw.js').catch(() => {});
    loadSession();
    let sid;
    if(!SESSION) sid = await signInScreen();
    else {
      await pullConfig();
      sid = SESSION.role === 'admin' ? (localStorage.getItem('pandoras.store') || SESSION.storeId) : SESSION.storeId;
      if(!storeById(sid)) sid = SESSION.storeId;
    }
    if(!storeById(sid)){ SESSION = null; saveSession(); location.reload(); return; }
    await openStore(sid);
    render();
    if(S.staff.length === 0) toast('No staff yet for this store. The manager adds staff at the bottom of the Attendance screen.', 'ok', 7000);
    if(FOLDER.state === 'granted'){ if(excelPending(S.day)) saveExcelToFolder(S.day, true); flushPendingExcel(); }
    checkCloud();
  }catch(e){
    console.error(e);
    $('#main').innerHTML = `<div class="banner err"><div class="grow"><b>The application could not start:</b> ${esc(e.message)}<br>Check the internet connection and reload the page.</div><button class="btn sm primary" onclick="location.reload()">Reload</button></div>`;
  }
}
// Expose a minimal hook for automated self-tests (no effect on normal use)
window.__PANDORAS__ = { S, A, act, buildWorkbook, checkRollover, workingDate, Store, sha256, render, flagsOf, stats, eligibleId, reportText, sendDailyReport, loadDay, dk, SYNC, sync, api };
start();
})();
</script>
</body>
</html>

`````

