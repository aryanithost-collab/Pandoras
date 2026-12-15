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
