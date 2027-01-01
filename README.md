# Smart Visa & Travel Document Tracker

A full-stack web app for travellers and administrators. Travellers store passports, visas, insurance and vaccination records, track expiry dates, get email reminders, check overstay risk, keep trip history, download destination checklists and ask for support. Administrators manage users, compliance, reminder delivery, destination requirements and support replies.

The app uses live data only. It ships with no demo accounts, no fake documents and no built-in visa rules.

## Tech stack

| Part | Tools |
| --- | --- |
| Client | React 19, Vite 6, React Router 7, Axios, plain CSS with variables |
| Server | Node.js, Express 4, Mongoose 8, MongoDB |
| Auth | JWT in an httpOnly cookie, bcrypt password hashes, roles `traveller` and `admin` |
| Files | Multer memory upload, AES-256-GCM encryption, MongoDB GridFS (`documentFiles` bucket) |
| Reminders | `node-cron` daily job, protected external cron endpoint, Brevo or SendGrid HTTP API |
| Tests | Node test runner, Supertest, `mongodb-memory-server` |

## Features

- Traveller registration, login, logout, profile name update and password change.
- CRUD for passport, visa, insurance and vaccination records.
- Optional PDF/JPG/PNG attachment, maximum 5 MB, checked by MIME type and file signature. Attachment bytes and document numbers are encrypted with AES-256-GCM before storage.
- Status badges: **Valid** (more than 90 days left), **Expiring Soon** (1–90 days left) and **Expired** (today or earlier).
- Email reminders at 90, 60 and 30 days before expiry by default. Users can choose 1–6 offsets from 1 to 365 days and pause emails. A unique delivery key prevents the same reminder from being sent twice.
- Overstay warning from entry date, permitted stay and visa expiry. The entry day counts as day 1. The last allowed day is the earlier of `entry date + permittedStayDays - 1` and the visa expiry date.
- Trip history, country visit counts, visa usage log and visa renewal log. Changing a visa expiry date adds a renewal entry.
- Admin-entered destination checklists, shown to users as a tick list and downloadable as a PDF. The PDF uses only admin-entered items and the user's own saved documents.
- Support queries from users with one admin reply.
- Admin panel: admins land on `/admin` and see a separate admin navigation. The panel shows users online now (activity in the last 5 minutes), accounts signed in during the last 24 hours, last sign-in time per user, user role and active status management, compliance counts by traveller, reminder delivery log, usage analytics, destination checklist CRUD and support replies. Admins cannot open travellers' document records or files.
- Loading, empty and error states on data pages, keyboard-visible focus, semantic labels and mobile layouts.
- Health endpoint for uptime checks: `GET /api/health`.

## Folder structure

```text
.
├── README.md
├── docs/
│   ├── API.md
│   ├── DEPLOYMENT.md
│   └── PRD.md
├── client/
│   ├── .env.example
│   ├── index.html
│   ├── package.json
│   ├── vercel.json
│   ├── vite.config.js
│   └── src/
│       ├── api/            Axios client and endpoint modules
│       ├── components/     Layout, route guards, dialogs, state blocks, admin tabs
│       ├── context/        AuthContext
│       ├── pages/          Login, Register, Dashboard, Documents, form, Reminders,
│       │                   Travel History, Destination Checklist, Profile, Support,
│       │                   Admin Panel, NotFound
│       ├── styles/         global.css, layout.css, pages.css
│       └── utils/          Date, file and label helpers
└── server/
    ├── .env.example
    ├── package.json
    ├── src/
    │   ├── app.js
    │   ├── server.js
    │   ├── config/         env.js, db.js
    │   ├── controllers/
    │   ├── jobs/           reminderJob.js
    │   ├── middleware/     auth, cronAuth, error, origin, rateLimiters, schemas, upload, validate
    │   ├── models/         User, Document, Trip, ReminderSetting,
    │   │                   NotificationLog, DestinationRequirement, SupportQuery
    │   ├── routes/
    │   ├── scripts/        createAdmin.js
    │   ├── services/       auth, document, encryption, file, email, reminder, expiry,
    │   │                   overstay, dashboard, trip, destination, support, admin, pdf
    │   └── utils/
    └── tests/              auth, documents, expiry, reminders, workflows
```

## Local setup

Requirements: Node.js 20.19 or newer, npm, a MongoDB database (Atlas or local MongoDB 6+), and optionally a Brevo or SendGrid account for real email delivery.

### 1. Server

```bash
cd server
npm install
cp .env.example .env
```

Edit `server/.env`:

- Set `MONGO_URI` to your MongoDB connection string, including a real database password and database name. If the password has special characters, URL-encode it.
- If `create-admin` or startup fails with `querySrv ECONNREFUSED`, set `DNS_SERVERS=1.1.1.1,8.8.8.8` in `server/.env`. This makes Node use public DNS for the MongoDB SRV lookup.
- Generate a 64-character hex `ENCRYPTION_KEY`:
  `node -e "console.log(require('crypto').randomBytes(32).toString('hex'))"`
- Set a long random `JWT_SECRET` and `CRON_SECRET`.
- Leave `COOKIE_SECURE=false` and `COOKIE_SAMESITE=lax` for local HTTP.
- For real emails, set `EMAIL_PROVIDER` (`brevo` or `sendgrid`), the matching API key, `EMAIL_FROM` and `EMAIL_FROM_NAME`. With no key, the reminder job still runs, but delivery records are marked `failed` with a clear error.

Create the first administrator (no default admin exists):

```bash
npm run create-admin -- --name "Your Name" --email admin@example.com --password "StrongPass123"
```

You can also set `ADMIN_NAME`, `ADMIN_EMAIL` and `ADMIN_PASSWORD` in `server/.env` and run `npm run create-admin`. If the email already exists, the script makes that account an active admin, sets the given password and signs out its old sessions. The admin email and password are the app login. They are separate from the MongoDB password. The script needs `MONGO_URI` because the admin account is stored in MongoDB. After login, the Profile page can change the admin name and password.

Start the API:

```bash
npm run dev
```

The API listens on `http://127.0.0.1:5000` by default. Check `http://127.0.0.1:5000/api/health`.

### 2. Client

Open a second terminal:

```bash
cd client
npm install
npm run dev
```

Open `http://127.0.0.1:5173`. Vite proxies `/api` to `http://127.0.0.1:5000`. No client `.env` is needed for local development. If port 5173 is busy, Vite tries 5174; the prepared local `server/.env` allows both ports through `CLIENT_URL`. If Vite uses another port, add that local origin to `CLIENT_URL` (comma-separated) and restart the API.

To use a different API URL, copy `client/.env.example` to `client/.env` and set `VITE_API_URL` to the full API URL including `/api`, for example `https://smart-visa-api.onrender.com/api`.

## Server environment variables

| Variable | Purpose |
| --- | --- |
| `NODE_ENV` | `development`, `test` or `production` |
| `PORT`, `HOST` | API listen settings. Local: `5000`, `127.0.0.1`. Render: set `HOST=0.0.0.0` and keep the port Render provides. |
| `TRUST_PROXY` | Number of trusted reverse proxies for correct client IPs in rate limiting. Local `0`, Render `1`. |
| `MONGO_URI` | MongoDB connection string with database name |
| `DNS_SERVERS` | Optional comma-separated DNS server IPs for Node. Use `1.1.1.1,8.8.8.8` when SRV lookup fails with `querySrv ECONNREFUSED`. Leave empty to use system DNS. |
| `CLIENT_URL` | Exact client origin(s), no trailing slash, used by CORS and the request-origin check. Production must be one https origin. Local development may list fallback Vite ports separated by commas (for example `http://localhost:5173,http://localhost:5174`). |
| `JWT_SECRET`, `JWT_EXPIRES_IN` | Token signing secret (32+ characters) and lifetime (default `7d`) |
| `BCRYPT_ROUNDS` | Password hash cost, default `12` |
| `COOKIE_SECURE`, `COOKIE_SAMESITE` | Local: `false`, `lax`. Vercel + Render: `true`, `none`. |
| `ENCRYPTION_KEY` | 64 hex characters (32 bytes) for AES-256-GCM. Keep it stable and backed up. Changing it makes existing encrypted numbers and files unreadable. |
| `APP_TIMEZONE` | IANA timezone used to decide "today" for expiry, badges and overstay checks |
| `CRON_ENABLED` | `true` starts the in-process daily job |
| `REMINDER_CRON_SCHEDULE`, `REMINDER_CRON_TIMEZONE` | `node-cron` schedule and timezone, default `0 8 * * *` |
| `CRON_SECRET` | Secret required in the `x-cron-secret` header by `POST /api/cron/reminders` |
| `EMAIL_PROVIDER` | `brevo` or `sendgrid` |
| `BREVO_API_KEY`, `SENDGRID_API_KEY` | Provider API key. Only the key for the selected provider is used. |
| `EMAIL_FROM`, `EMAIL_FROM_NAME` | Verified sender email and display name |
| `ADMIN_NAME`, `ADMIN_EMAIL`, `ADMIN_PASSWORD` | Optional inputs for `npm run create-admin` |

Production startup fails with a clear message when required secrets, `CLIENT_URL` (https), email settings or `CRON_SECRET` are missing.

## Scripts

| Folder | Command | What it does |
| --- | --- | --- |
| `server` | `npm run dev` | Start API with Node watch mode |
| `server` | `npm start` | Start API for production |
| `server` | `npm test` | Run all server tests |
| `server` | `npm run create-admin` | Create or promote the first admin |
| `client` | `npm run dev` | Start Vite dev server |
| `client` | `npm run build` | Production build to `client/dist` |
| `client` | `npm run preview` | Preview the production build locally |

## Tests

```bash
cd server
npm test
```

The test suite covers:

- **Auth:** registration, validation, role injection rejection, duplicate email, password hashing, cookie flags, login, logout, inactive login block, role guard, profile update, password change and session invalidation.
- **Expiry:** Valid, Expiring Soon and Expired boundaries, including 90 vs 91 days and expiry today.
- **Overstay:** permitted-stay limit, visa-expiry limit, tied limits, entry day as day 1, last allowed day, missing entry date, future entry and non-visa records.
- **Reminders:** 90/60/30 schedule, custom offsets, one catch-up email after a missed run, no duplicate sends, failed delivery retry, inactive and email-disabled users.
- **Documents:** encrypted number and encrypted GridFS file bytes, owner download, file replacement/removal, date and file validation, 5 MB limit, visa renewal log, ownership isolation, admin cannot open other users' documents or files, compliance report has no document details.
- **Workflows:** trips, countries, visa usage and renewals; admin-entered destination checklist and PDF; support queries and replies; reminder settings; protected cron endpoint with Brevo HTTP stubbed; failed delivery retry; admin user management, online/last-sign-in activity and analytics.

Tests use an in-memory MongoDB from `mongodb-memory-server` and the first run downloads the MongoDB binary. Tests do not connect to Atlas or send real email. The cron test replaces `globalThis.fetch` only around the simulated Brevo call.

## How reminders avoid duplicates

1. For each active user with email reminders enabled, the service reads documents that have not expired.
2. For a document with more than 0 days left, it picks the smallest configured offset that is at least the number of days remaining. With 90/60/30 offsets, a daily run sends at 90, 60 and 30 days. If a run is missed, the next run sends one catch-up email for the nearest missed offset.
3. Before sending, it creates a `NotificationLog` row with a unique `dedupeKey` of `userId:documentId:offsetDays:expiryDate`.
4. `sent` rows are never sent again. `failed` rows (provider rejected or was not configured) can be claimed once more on the next run. `pending` rows are not retried, so a crash after provider acceptance cannot create a duplicate email.
5. If a visa's expiry date changes after renewal, the new expiry date creates a new dedupe key, so fresh reminders can be sent for the new date.

## Security summary

- Passwords are hashed with bcrypt. Hashes are never returned by the API.
- JWT is stored in an httpOnly cookie. `tokenVersion` in the user record invalidates other sessions after a password change, and inactive users are rejected on every request.
- CORS allows only the configured `CLIENT_URL` origin list with credentials. Production accepts a single exact origin. State-changing requests with a browser `Origin` or `Referer` must match an allowed origin (CSRF protection). Server-to-server calls without those headers, such as the cron endpoint, must present `x-cron-secret`.
- Helmet security headers, 100 KB JSON limit, request validation with Zod, strict allowed fields, and rate limits (900 API requests per 15 minutes, 30 login/register attempts per 15 minutes per IP).
- Document numbers and file bytes use AES-256-GCM with a random 12-byte IV and 16-byte authentication tag.
- Every traveller-scoped query filters by the signed-in user's id. Admins use aggregate/count endpoints and cannot fetch another user's document, file or document number.
- Secrets stay in `.env`. `.env` files are ignored by Git; only `.env.example` is tracked.
- Uploads accept one file only, in memory, up to 5 MB. The real file signature must be PDF, JPEG or PNG and must match the declared MIME type.

## Documentation

- [PRD](docs/PRD.md)
- [API documentation](docs/API.md)
- [Deployment guide](docs/DEPLOYMENT.md) (Vercel client, Render server, MongoDB Atlas, cross-domain cookies and external scheduler)
