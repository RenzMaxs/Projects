# Liftrook

[Open the workout tracker](https://liftrook.liftrook.workers.dev) on both devices. This deployment is a single personal log with one owner password. The interface is public. The cloud log requires sign-in.

## First use

1. Open the site online. Use **Sign in** on desktop or the round profile icon on mobile. The owner password is the value after `APP_PASSWORD=` in the local, Git-ignored `.env.liftrook` file. Store that value in your password manager and use the same password on both devices. Do not send it in a message or commit the file.
2. Check **Settings → Cloud sync** for **Synced**. Signing in merges local records into the personal cloud log. Use trusted devices only. Signing out ends the cloud session but leaves offline data in that browser. To remove it, confirm sync and export a copy first, sign out and clear site data.
3. Choose **Settings → Install app**. On Android, use Chrome's install or home screen option. On iPhone or iPad, use Safari's Share menu and **Add to Home Screen**. On desktop use Chrome or Edge's install action. Open the installed app once online and sign in there if prompted. Allow the interface to load before going offline.
4. Tap **Start workout** to search or create an exercise. You can also tap Push, Pull, Legs or a saved routine. Use the three dots to edit a routine. Add sets, enter weight and reps, then tap the checkmark to start the rest timer. A blank weight counts as zero for bodyweight movements. **Finish workout** saves all filled sets and skips completely empty rows.
5. Change the date to record a past session. Open **History** to search by workout, exercise or date, and tap a result to change it. **Progress** shows daily maximum weight per exercise. Tap a point for the date and value. Records use the heaviest set, with reps breaking ties. The weekly record count is the number of current exercise records set that week. Volume is the sum of weight times reps.
6. Add body weight and circumference measurements in **Body**. Weight follows the selected kg or lb setting. Circumferences use cm. The chart shows the largest entry per date. Use **Settings → Export data** for a JSON backup, including the draft and preferences. There is no import feature.

## Data and offline operation

Local storage holds one versioned record per completed session, routine, custom exercise and measurement. A service worker caches the app files and never caches private API calls. One active workout, rest deadline, theme and display units are device-specific. Return to the app while online to send pending records. It checks at sign-in, on changes, on reconnection, when visible again and every 15 seconds while visible. You can also use **Sync now**. Wait for **Synced** before clearing browser storage.

Changes to different records merge. For concurrent edits to the same record, the latest timestamp wins with a random ID as a tie breaker. Keep both device clocks accurate. Deletion markers prevent a stale offline copy from restoring a deleted entry. Browser storage is finite and can be cleared by the browser or the user. Export periodically. The rest clock catches up after sleep, but cannot guarantee a background alarm while the phone is locked.

The Worker checks the owner password and issues an HTTP-only, same-site session cookie for 30 days. Production uses HTTPS. The password is a Cloudflare secret and is never embedded in the app. The database contains readable workout data. This design assumes one owner per deployment. Never share the password with a different lifter.

## Run locally

Use Node.js 22.19 or newer, npm and a recent browser. Run commands from this directory. Wrangler is already installed here. On a fresh clone, run `npm ci` to install the locked development dependency. No frontend build is required.

Generate a separate local password once, initialize the local database and run the development server.

```bash
test -f .dev.vars || (umask 077; printf 'APP_PASSWORD=%s\n' "$(openssl rand -hex 18)" > .dev.vars)
node_modules/.bin/wrangler d1 execute DB --local --file schema.sql
npm run dev -- --port 8787
```

Open [localhost](http://localhost:8787) and use the password from `.dev.vars`. Local D1 lives under `.wrangler/state` and is independent of the hosted database. For a clean development reload after changing cached files, bump the version in `public/sw.js`, close all tabs for the site and reopen. During development you can also use the browser's service worker bypass option.

## Deploy to Cloudflare Workers Free

For this existing deployment, use the same Cloudflare account and keep the D1 binding. Run `node_modules/.bin/wrangler login` if needed, then `npm run deploy`. Wrangler keeps the current remote secret. When changing the shell, update the cache version and the offline asset list first.

For a separate installation on a new account, follow these steps.

1. Sign up for Cloudflare Free. In **Workers & Pages**, register an available workers.dev subdomain if prompted. Choose a unique Worker name in `wrangler.jsonc`. Avoid overwriting an existing Worker.
2. Run `npm ci` in the new checkout. Run `node_modules/.bin/wrangler login` and authorize the intended account.
3. Run `node_modules/.bin/wrangler d1 create liftrook --no-update-config`. In `wrangler.jsonc`, replace `database_id` with the returned ID. Keep the binding named `DB`. This step is only for a new database.
4. Run `node_modules/.bin/wrangler d1 execute DB --remote --file schema.sql`. Review the database name before accepting. The schema creates the records table if absent.
5. Generate a fresh owner secret and deploy it with the site.

```bash
test -f .env.liftrook || (umask 077; printf 'APP_PASSWORD=%s\n' "$(openssl rand -hex 18)" > .env.liftrook)
node_modules/.bin/wrangler deploy --secrets-file .env.liftrook
```

6. Open the HTTPS address Wrangler prints. Sign in from two browsers. Log a set offline after the initial online load, reconnect, and verify **History** and **Progress** in the second browser.

To rotate a lost password, generate a new random value with `openssl rand -hex 18`, replace only the value in the private `.env.liftrook` file, then rerun the deployment command with `--secrets-file`. Previous sessions will need to sign in again. Keep the secret file owner-readable only.

## Free limits

- [Workers Free](https://developers.cloudflare.com/workers/platform/limits/) includes 100,000 dynamic requests per day with 10 ms of CPU per invocation. [Static asset requests are free and unlimited](https://developers.cloudflare.com/workers/platform/pricing/).
- [D1 Free pricing](https://developers.cloudflare.com/d1/platform/pricing/) includes 5 million rows read and 100,000 rows written per day, with 5 GB total storage. [D1 limits](https://developers.cloudflare.com/d1/platform/limits/) cap each free database at 500 MB.
- These quotas are shared by the account. This app reads the whole personal log on sync. Frequent syncs and long histories increase row reads. Exhausting a free quota can stop sync until reset or cleanup. Local logging remains available. No paid upgrade is required for ordinary personal use. [Workers Paid](https://developers.cloudflare.com/workers/platform/pricing/) starts at USD 5 per month plus usage above its allowances. The workers.dev address needs no domain purchase.

## Checks

Run `npm test` for the data model. With Python Playwright, Chromium and WebKit already available, run `python3 browser_check.py` against an empty local development database on port 8787. It creates test entries locally. The browser test uses two isolated browsers, tests an offline reload and sync in both directions, then checks settings, export, custom exercises and measurements.

## Files

| File | Purpose |
| --- | --- |
| `public/index.html` | Page structure, main navigation, dialog and install metadata |
| `public/style.css` | Layout, touch controls, themes, charts, focus and motion preferences |
| `public/check.css` | Set completion animation from transitions.dev with reduced motion support |
| `public/app.js` | Views, forms, exercise picker, timer, charts, account controls and export |
| `public/model.js` | Exercise catalog, starter routines, dates, units, volume and personal records |
| `public/store.js` | Browser records, sign-in, merge rules, retries and sync status |
| `public/sw.js` | Versioned offline shell and cache cleanup |
| `public/manifest.webmanifest` | PWA identity, colors, start page and icons |
| `public/_headers` | Security and service worker cache headers |
| `public/.assetsignore` | Keeps image provenance sidecars out of the public deployment |
| `public/barbell.webp`, `public/barbell-phone.webp`, `public/push.webp`, `public/pull.webp`, `public/legs.webp` | Generated monochrome barbell and three routine illustrations |
| `public/*.webp.json` | Image creation prompts |
| `public/icon-192.png`, `public/icon-512.png` | Small and large install icons |
| `public/icons.svg`, `public/icons-license.txt` | Local Lucide icon symbols and license |
| `public/figtree.ttf`, `public/font-license.txt` | Figtree variable font and SIL Open Font License |
| `public/gsap.min.js` | Unmodified GSAP library for short view transitions. Its license notice is in the file |
| `worker.js` | Password checks, session cookies and private D1 sync endpoint |
| `schema.sql` | D1 table and primary key |
| `wrangler.jsonc` | Worker, public asset directory and database binding |
| `package.json`, `package-lock.json` | Commands, Wrangler dependency and exact dependency versions |
| `model.test.js`, `browser_check.py` | Unit and local browser tests |
| `.gitignore` | Excludes secrets, dependency files, browser captures and local runtime data |
| `.dev.vars`, `.env.liftrook` | Private, untracked development and production secrets |
| `PRODUCT.md`, `DESIGN.md` | Product requirements and interface design rules |
| `.impeccable/design.json`, `.impeccable/surfaces/public-index-html.md` | Design tokens and first-screen decisions |
| `names.json` | Working name search record |
| `CHECKS.md` | Browser results, design review and limits of testing |
| `README.md` | Setup, usage and deployment guide |

All application and test functions have short comments. Third-party GSAP code retains its original minified distribution. Design review used [unslop by Damir Sokolovsky](https://heydamir.design/unslop), CC BY 4.0.
