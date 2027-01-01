# Deployment Guide

Target setup:

- Client: Vercel (`client/`), for example `https://smart-visa.vercel.app`
- Server: Render Web Service (`server/`), for example `https://smart-visa-api.onrender.com`
- Database: MongoDB Atlas
- Email: Brevo or SendGrid HTTP API
- Scheduler: external cron service calling the protected reminder endpoint

The client and API are on different sites. Cookies therefore need `SameSite=None; Secure`, and both sides must allow credentials for the exact client origin.

---

## 0. Before deployment

1. Push this project to a Git repository. Confirm `.env` files and `node_modules/` are not committed.
2. Keep a safe copy of `ENCRYPTION_KEY`. It must be the same key across restarts and deploys. Changing it makes saved document numbers and stored files unreadable.
3. Build once locally to confirm the project is healthy:

```bash
cd server && npm test
cd ../client && npm run build
```

---

## 1. MongoDB Atlas

1. Sign in to MongoDB Atlas and open your project/cluster.
2. Create a database user with read/write access. Use a strong password with letters and numbers. If the password contains special characters such as `@`, `:`, `/`, `?`, `#` or `%`, URL-encode them in the connection string.
3. Open **Network Access**. Render's outbound IPs are not fixed on the free plan, so allow access from `0.0.0.0/0` (or restrict to your paid static outbound IPs). Keep the database password strong because the database is reachable from the internet.
4. Copy the connection string and add the database name `smart_visa_tracker` before the options. Example:

```text
mongodb+srv://<user>:<url-encoded-password>@cluster0.xxxxx.mongodb.net/smart_visa_tracker?retryWrites=true&w=majority
```

If you use the cluster from this project's `server/.env`, the host is `cluster0.xarfj3r.mongodb.net`. Replace `<db_password>` with the real password (URL-encoded if needed) and keep `/smart_visa_tracker` as the database name.

---

## 2. Email provider

### Brevo

1. Create a Brevo account and verify a sender email or your sending domain (**Senders, Domains & Dedicated IPs**).
2. Create an API key under **SMTP & API → API Keys**.
3. Use `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY=<key>`, and set `EMAIL_FROM` to the verified sender.

### SendGrid

1. Verify a Single Sender or authenticate a domain in SendGrid.
2. Create an API key with Mail Send permission.
3. Use `EMAIL_PROVIDER=sendgrid`, `SENDGRID_API_KEY=<key>`, and set `EMAIL_FROM` to the verified sender.

`EMAIL_FROM_NAME` is the display name shown in the inbox. If the provider rejects the sender or key, the reminder run still completes and the delivery record shows `failed` with the provider error in the admin panel.

---

## 3. Deploy the API on Render

1. In Render, choose **New → Web Service** and connect the repository.
2. Settings:
   - **Root Directory:** `server`
   - **Runtime:** Node
   - **Build Command:** `npm install`
   - **Start Command:** `npm start`
   - **Health Check Path:** `/api/health`
   - **Instance type:** any plan that fits. Free instances sleep after inactivity.
3. Add environment variables:

| Variable | Value |
| --- | --- |
| `NODE_ENV` | `production` |
| `HOST` | `0.0.0.0` |
| `PORT` | leave unset; Render provides `PORT` |
| `TRUST_PROXY` | `1` |
| `MONGO_URI` | Atlas connection string with database name |
| `CLIENT_URL` | `https://<your-vercel-production-domain>` — one exact origin in production, no trailing slash, no comma list |
| `JWT_SECRET` | 32+ random characters |
| `JWT_EXPIRES_IN` | `7d` |
| `BCRYPT_ROUNDS` | `12` |
| `COOKIE_SECURE` | `true` |
| `COOKIE_SAMESITE` | `none` |
| `ENCRYPTION_KEY` | 64 hex characters (32 random bytes) |
| `APP_TIMEZONE` | your business timezone, for example `Asia/Kolkata` or `UTC` |
| `CRON_ENABLED` | `true` |
| `REMINDER_CRON_SCHEDULE` | `0 8 * * *` (08:00 in the cron timezone) |
| `REMINDER_CRON_TIMEZONE` | same as `APP_TIMEZONE` for simplicity |
| `CRON_SECRET` | long random secret (16+ characters) |
| `EMAIL_PROVIDER` | `brevo` or `sendgrid` |
| `BREVO_API_KEY` | key when using Brevo, otherwise blank |
| `SENDGRID_API_KEY` | key when using SendGrid, otherwise blank |
| `EMAIL_FROM` | verified sender email |
| `EMAIL_FROM_NAME` | `Smart Visa Tracker` |

Generate local values without printing them into a file:

```bash
node -e "const c=require('crypto'); console.log('JWT_SECRET='+c.randomBytes(32).toString('hex')); console.log('ENCRYPTION_KEY='+c.randomBytes(32).toString('hex')); console.log('CRON_SECRET='+c.randomBytes(24).toString('hex'))"
```

4. Deploy. The first startup fails with a clear message if a required production variable is missing.
5. Open `https://<your-render-service>.onrender.com/api/health`. It must return `200` with `"database":"connected"`. A `503` means the API is up but MongoDB is not connected — check `MONGO_URI`, the database user password, URL encoding and Atlas Network Access.
6. Create the first administrator. In Render, open the service **Shell** and run:

```bash
npm run create-admin -- --name "Admin Name" --email admin@example.com --password "StrongPass123"
```

Alternatively run the same command locally with a temporary `server/.env` that points to the production `MONGO_URI`, or set `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` in Render and run `npm run create-admin` without arguments. Remove `ADMIN_PASSWORD` from the Render environment after use if you prefer.

---

## 4. Deploy the client on Vercel

1. In Vercel, choose **Add New → Project** and import the repository.
2. Settings:
   - **Root Directory:** `client`
   - **Framework Preset:** Vite
   - **Build Command:** `npm run build`
   - **Output Directory:** `dist`
3. Add environment variable:

| Variable | Value |
| --- | --- |
| `VITE_API_URL` | `https://<your-render-service>.onrender.com/api` |

The URL must end with `/api` and must not have a trailing slash. Vite puts this value into the browser bundle at build time, so set it before deploying. It contains no secret.
4. Deploy. Note the production URL, for example `https://smart-visa.vercel.app`.
5. Go back to Render and set `CLIENT_URL` to that exact URL. Redeploy or restart the API so CORS and cookie origin checks use it.
6. `client/vercel.json` rewrites all paths to `/index.html`, so React Router routes such as `/documents/123/edit` work on refresh and direct visits.

Only the production client URL is allowed. Vercel preview URLs use different origins and will get CORS or origin errors unless you add support for multiple origins in the server. Use the production URL for testing cross-domain login.

---

## 5. Make cookies work across Vercel and Render

The code already supports this; the production settings must match:

- Render:
  - `NODE_ENV=production`
  - `COOKIE_SECURE=true`
  - `COOKIE_SAMESITE=none`
  - `CLIENT_URL=https://<vercel-production-domain>` (no trailing slash)
  - `TRUST_PROXY=1`
- Server responses:
  - CORS allows exactly `CLIENT_URL` and sends `Access-Control-Allow-Credentials: true`.
  - Cookie is set as `svtd_token=<jwt>; Max-Age=...; Path=/; HttpOnly; Secure; SameSite=None`.
  - `PATCH /api/auth/password` and `POST /api/auth/logout` use the same attributes.
- Vercel:
  - `VITE_API_URL` is the HTTPS Render URL including `/api`.
  - Axios uses `withCredentials: true` (set in `client/src/api/client.js`).
- Browser checks:
  1. Open Vercel, sign in, open DevTools → Network → `login` response → `Set-Cookie`. It must show `HttpOnly`, `Secure`, `SameSite=None`.
  2. Request `GET /api/auth/me` must return `200` and include the cookie.
  3. Refresh the page; the session must restore.
  4. `POST`/`PUT`/`PATCH`/`DELETE` requests from the Vercel origin send an `Origin` header equal to `CLIENT_URL` and pass the origin check.

Common failures:

| Symptom | Likely cause |
| --- | --- |
| Login returns 200 but `/auth/me` is 401 | Cookie missing `Secure`/`SameSite=None`, `CLIENT_URL` does not match exactly, or `VITE_API_URL` points to the wrong host/protocol |
| Browser CORS error | `CLIENT_URL` has a trailing slash, uses `http`, includes a path, or is still `http://localhost:5173`; or you are testing a Vercel preview URL |
| `403 This request origin is not allowed.` | The browser `Origin`/`Referer` does not match `CLIENT_URL` |
| File upload fails only on Render | Check size (5 MB max) and type (PDF/JPG/PNG); also check `CLIENT_URL` and the Render logs |

Do not set `SameSite=None` without `Secure`, and do not use `Secure` cookies over plain `http://localhost` — local development uses `httpOnly`, `Secure=false`, `SameSite=Lax`.

---

## 6. Reminders when the server sleeps

The in-process `node-cron` job runs while Render is awake. Free Render services sleep after inactivity and may miss the scheduled minute. The protected endpoint below runs the same reminder service on demand:

```text
POST https://<your-render-service>.onrender.com/api/cron/reminders
Header: x-cron-secret: <CRON_SECRET>
No body required
```

Use any external scheduler that sends POST with custom headers.

### cron-job.org

1. Create a free account and add a cron job.
2. URL: `https://<your-render-service>.onrender.com/api/cron/reminders`
3. Schedule: daily at 08:00 in your chosen timezone (or every 15 minutes if you want to wake the service more often).
4. Method: `POST`.
5. Add header `x-cron-secret` with the exact `CRON_SECRET` value. Do not put the secret in the URL query string.
6. Enable the job. Each run should return HTTP 200 with a summary such as `{"success":true,"data":{"sent":1,"failed":0,...}}`.

### GitHub Actions alternative

Add this workflow in the repository (set `API_URL` and add repository secret `CRON_SECRET`):

```yaml
name: Daily visa reminders

on:
  schedule:
    - cron: '30 2 * * *' # 08:00 IST
  workflow_dispatch:

jobs:
  run-reminders:
    runs-on: ubuntu-latest
    steps:
      - name: Call reminder endpoint
        run: |
          curl --fail --silent --show-error --request POST \
            --header "x-cron-secret: ${{ secrets.CRON_SECRET }}" \
            "${{ vars.API_URL }}/api/cron/reminders"
```

Set `API_URL` to `https://<your-render-service>.onrender.com`.

### Safety

- The endpoint compares `x-cron-secret` in constant time. Missing or wrong secret: `401`.
- It is safe to run the external scheduler and the in-process job together. The unique dedupe key and atomic `failed → pending` claim prevent duplicate sends. `sent` and `pending` rows are never sent again.
- A `failed` delivery is retried on a later run. One reminder per user/document/offset/expiry is sent.
- To run only the external scheduler, set `CRON_ENABLED=false` on Render.

---

## 7. Post-deployment verification

1. Register a new traveller on the Vercel URL. The account must land on the Dashboard.
2. Add a document without a file, then with a PDF/JPG/PNG under 5 MB. Check the masked number and the status badge.
3. Download the file as the owner; it must match the original.
4. Create a second traveller and confirm the first traveller's documents/files are not reachable (`404`).
5. Sign in as the admin created in step 3. Open **Admin Panel → Destinations**, add a destination and a few items as an administrator. Switch to the traveller and download the checklist PDF.
6. Send a support query as the traveller; reply as admin; check the reply on the traveller Support page.
7. Set a test document to expire in exactly one configured offset (for example 30 days), then trigger the external scheduler. Check **Admin Panel → Reminder delivery** for a `sent` row or a `failed` row with the provider error. Trigger again and confirm no second email is sent for the same offset.
8. Confirm `GET https://<render-service>/api/health` returns 200.
9. Check that `.env` files are absent from the repository and that no API keys appear in the client bundle (`client/dist`).

---

## 8. Troubleshooting and operations

| Problem | Check |
| --- | --- |
| API exits at startup with "Invalid server configuration" | Read the listed variable names; production requires `MONGO_URI`, strong `JWT_SECRET`, 64-hex `ENCRYPTION_KEY`, https `CLIENT_URL`, 16+ char `CRON_SECRET`, `EMAIL_FROM` and the provider key |
| Startup says `MONGO_URI still contains a placeholder password` | Replace `<db_password>` or `<password>` with the real Atlas password |
| Health returns 503 | Atlas user/password, URL-encoding, Network Access, cluster hostname |
| `429 Too many requests` | Rate limit hit. Check `TRUST_PROXY=1` on Render so client IPs are read from `X-Forwarded-For` correctly |
| Stored files fail to decrypt | `ENCRYPTION_KEY` changed or differs between environments. Restore the original key |
| Uploads return 400 | File missing, empty, not PDF/JPG/PNG by signature or MIME, attached in the wrong field (must be `file`), more than 5 MB, or multiple files |
| Emails show `failed` in admin log | Provider API key, verified sender, provider account status; error text is stored in the log and is not shown publicly |
| Admin cannot sign in after deployment | Run `npm run create-admin` against the production database |
| Pages 404 on refresh in Vercel | Confirm `client/vercel.json` rewrite is deployed and the root directory is `client` |

Back up `ENCRYPTION_KEY`, `JWT_SECRET` and `MONGO_URI` in a password manager. Rotating `JWT_SECRET` signs everyone out. Rotating `ENCRYPTION_KEY` breaks access to existing encrypted document numbers and files unless the data is re-encrypted first.
