# API Documentation

Base URL (local): `http://127.0.0.1:5000/api`  
Base URL (production example): `https://smart-visa-api.onrender.com/api`

All request and response bodies are JSON unless marked as multipart or binary.

## Authentication

- `POST /auth/register` and `POST /auth/login` set an httpOnly cookie named `svtd_token`.
- Send the cookie on later requests. With Axios: `withCredentials: true`. With curl: `-b cookies.txt -c cookies.txt`.
- Protected endpoints return `401` when the cookie is missing, invalid, expired, the user is inactive or the token version no longer matches.
- Admin endpoints also require `role === "admin"`; travellers get `403`.
- State-changing requests from a browser must have an `Origin` or `Referer` matching an origin in the server's `CLIENT_URL` list. Production uses one exact https origin; local development may list fallback localhost ports separated by commas. Requests without either header (curl, server-to-server) are allowed. The cron endpoint has its own secret header.

### Response shape

Success:

```json
{ "success": true, "data": {} }
```

Error:

```json
{ "success": false, "message": "Human readable message." }
```

Validation error:

```json
{
  "success": false,
  "message": "Validation failed. Check the highlighted fields and try again.",
  "errors": [{ "field": "expiryDate", "message": "Use a valid date in YYYY-MM-DD format." }]
}
```

### Common status codes

| Code | Meaning |
| --- | --- |
| 200 | OK |
| 201 | Created |
| 204 | CORS preflight success |
| 400 | Bad request (file rules, current password wrong, self-protection rules, bad JSON) |
| 401 | Not signed in / invalid cron secret / bad login |
| 403 | Wrong role or request origin |
| 404 | Not found, or not owned by the signed-in user |
| 409 | Duplicate email or destination country |
| 422 | Schema validation failure |
| 429 | Rate limit exceeded |
| 503 | Health check database not connected |

Rate limits: `/api/*` 900 requests per 15 minutes per IP; `/auth/register` and `/auth/login` 30 requests per 15 minutes per IP. Limits are disabled in the test environment.

Dates are date-only values in `YYYY-MM-DD` form. JSON responses return them as UTC midnight ISO strings (for example `2027-01-01T00:00:00.000Z`). Timestamps such as `createdAt` are full ISO timestamps.

---

## Health

### `GET /health`

Public. Returns `200` when MongoDB is connected, otherwise `503`.

```json
{
  "success": true,
  "data": { "status": "ok", "database": "connected", "timestamp": "2026-12-26T10:00:00.000Z" }
}
```

---

## Auth

### `POST /auth/register`

Create a traveller account, default reminder settings (`[90, 60, 30]`, email enabled) and set the auth cookie.

Request:

```json
{ "name": "Asha Traveller", "email": "asha@example.com", "password": "StrongPass123" }
```

Rules: name 2–80; valid email, lowercased; password 8–72 characters with at least one letter and one number. The body is strict: unknown fields such as `role` are rejected with 422. Duplicate email: 409.

Response `201`:

```json
{
  "success": true,
  "data": {
    "id": "675d...",
    "name": "Asha Traveller",
    "email": "asha@example.com",
    "role": "traveller",
    "isActive": true,
    "lastLoginAt": "2026-12-26T10:00:00.000Z",
    "lastSeenAt": "2026-12-26T10:00:00.000Z",
    "createdAt": "2026-12-26T10:00:00.000Z",
    "updatedAt": "2026-12-26T10:00:00.000Z"
  }
}
```

### `POST /auth/login`

Request:

```json
{ "email": "asha@example.com", "password": "StrongPass123" }
```

Response `200`: same user object as register. Wrong email, wrong password and inactive account all return `401` with `{ "message": "Invalid email or password." }`.

### `POST /auth/logout`

Clears the auth cookie. Response `200`:

```json
{ "success": true, "data": { "message": "Signed out." } }
```

### `GET /auth/me`

Protected. Returns the signed-in user object.

### `PATCH /auth/profile`

Protected. Request: `{ "name": "New Name" }` (2–80 characters). Returns the updated user object.

### `PATCH /auth/password`

Protected. Request:

```json
{ "currentPassword": "StrongPass123", "newPassword": "NewStrongPass456" }
```

Response `200`:

```json
{
  "success": true,
  "data": {
    "message": "Password updated. Other sessions have been signed out.",
    "user": { "id": "675d...", "name": "Asha Traveller", "email": "asha@example.com", "role": "traveller" }
  }
}
```

Effect: increments `tokenVersion` and sets a fresh cookie for this session. Other sessions get `401`. Errors: wrong current password `400`; same password `400`; weak new password `422`.

---

## Dashboard

### `GET /dashboard`

Protected. Live data for the signed-in user.

```json
{
  "success": true,
  "data": {
    "summary": {
      "totalDocuments": 3,
      "valid": 1,
      "expiringSoon": 1,
      "expired": 1,
      "upcomingTrips": 1,
      "activeTrips": 0,
      "overstayWarnings": 1,
      "remindersEnabled": true,
      "reminderOffsets": [90, 60, 30]
    },
    "documents": [
      {
        "id": "675e...",
        "type": "passport",
        "typeLabel": "Passport",
        "title": "Indian Passport",
        "numberMasked": "•••• 4567",
        "country": "India",
        "issueDate": "2020-01-01T00:00:00.000Z",
        "expiryDate": "2027-03-01T00:00:00.000Z",
        "entryDate": null,
        "permittedStayDays": null,
        "notes": "",
        "renewalLog": [],
        "file": { "filename": "passport.pdf", "contentType": "application/pdf", "size": 12345 },
        "status": "expiring_soon",
        "statusLabel": "Expiring Soon",
        "daysUntilExpiry": 65,
        "overstay": null,
        "createdAt": "2026-12-26T10:00:00.000Z",
        "updatedAt": "2026-12-26T10:00:00.000Z"
      }
    ],
    "overstayWarnings": [
      {
        "documentId": "675f...",
        "title": "Schengen Visa",
        "type": "visa",
        "typeLabel": "Visa",
        "expiryDate": "2027-06-01T00:00:00.000Z",
        "level": "overstay",
        "daysOverstayed": 12,
        "daysRemaining": 0,
        "allowedUntil": "2026-12-14",
        "allowedUntilLabel": "14 Dec 2026",
        "basis": "permitted stay",
        "message": "Overstay warning: your allowed stay ended on 14 Dec 2026 (permitted stay). You are 12 days past it."
      }
    ],
    "upcomingTrips": [
      {
        "id": "6760...",
        "destinationCountry": "Japan",
        "city": "Tokyo",
        "entryDate": "2027-01-10T00:00:00.000Z",
        "exitDate": "2027-01-20T00:00:00.000Z",
        "purpose": "tourism",
        "purposeLabel": "Tourism",
        "visa": { "id": "675f...", "title": "Japan Visa", "expiryDate": "2027-06-30T00:00:00.000Z" },
        "notes": "",
        "createdAt": "2026-12-26T10:00:00.000Z",
        "updatedAt": "2026-12-26T10:00:00.000Z"
      }
    ]
  }
}
```

`documents` has at most 6 records ordered by expiry date. `upcomingTrips` has at most 4 records ordered by entry date. Only upcoming trips whose entry date is on or after today are included. `activeTrips` counts trips with entry date <= today and no exit date or exit date >= today.

Document object fields used by all document endpoints:

| Field | Notes |
| --- | --- |
| `status` | `valid`, `expiring_soon` or `expired` |
| `daysUntilExpiry` | Whole days from today in `APP_TIMEZONE`; 0 means expiry is today |
| `overstay` | `null` or `{ level, daysOverstayed, daysRemaining, allowedUntil, allowedUntilLabel, basis, message }`; `level` is `overstay` or `at_risk` |
| `file` | `null` or `{ filename, contentType, size }`; GridFS id is never exposed |
| `renewalLog` | Array of `{ id, previousExpiryDate, newExpiryDate, previousEntryDate, newEntryDate, note, renewedAt }` |
| `numberMasked` | Always `•••• ` plus last 4 characters; full number is never returned |

---

## Documents

All routes are protected. Queries are scoped to `req.user._id`. There is no admin override.

### `GET /documents`

Optional query: `type=passport|visa|insurance|vaccination`, `status=valid|expiring_soon|expired`. Ordered by expiry date ascending, then newest first. Returns an array of document objects.

### `GET /documents/:id`

Returns one document object. `404` when missing or owned by another user.

### `POST /documents`

Multipart form-data (file optional). Field `file` holds one PDF, JPG or PNG up to 5 MB.

| Field | Required | Rules |
| --- | --- | --- |
| `type` | yes | `passport`, `visa`, `insurance`, `vaccination` |
| `title` | yes | 2–100 characters |
| `documentNumber` | yes | 2–60 characters; letters, numbers, spaces, hyphens, slashes; encrypted |
| `country` | no | up to 80 characters |
| `issueDate` | yes | `YYYY-MM-DD` |
| `expiryDate` | yes | `YYYY-MM-DD`, on or after issue date |
| `entryDate` | no | Visa only; `YYYY-MM-DD`, not after expiry |
| `permittedStayDays` | no | Visa only; whole number 1–3650 |
| `notes` | no | up to 1000 characters |
| `file` | no | PDF/JPG/PNG, max 5 MB, signature checked |

Fields for non-visa types: `entryDate` and `permittedStayDays` are ignored and stored as `null`.

Response `201`: document object. Invalid dates `422`; file errors `400`; validation failure leaves no document or orphan file.

### `PUT /documents/:id`

Multipart form-data. All fields optional; send only what changes. Unknown fields rejected. Accepted fields: `type`, `title`, `documentNumber`, `country`, `issueDate`, `expiryDate`, `entryDate`, `permittedStayDays`, `notes`, `renewalNote`, `removeFile`, `file`.

- Empty `documentNumber` keeps the current number. A new value replaces the encrypted number and last 4 digits.
- `entryDate` or `permittedStayDays` with an empty value clears the field.
- Changing type away from visa clears entry date, permitted stay and renewal log.
- Changing a visa's expiry date appends a renewal log entry; `renewalNote` is optional and used only for that entry.
- Sending a new `file` replaces the old file after a successful save.
- `removeFile=true` removes the current file when no new file is sent.

Response `200`: updated document object.

### `DELETE /documents/:id`

Deletes the document, its GridFS file and clears `visaDocument` on the owner's linked trips. Reminder logs remain for audit. Response `200`:

```json
{ "success": true, "data": { "message": "Document deleted." } }
```

### `GET /documents/:id/file`

Owner only. Decrypts the GridFS file and sends it with the stored content type, `Cache-Control: private, no-store`, `X-Content-Type-Options: nosniff` and a safe `Content-Disposition`. Add `?download=1` for `attachment`; otherwise `inline`.

- No file attached: `404` `{ "message": "This document has no attached file." }`
- Not owned / missing document: `404` `{ "message": "Document not found." }`
- Admins have no access to other users' files: `404`.

---

## Trips and travel history

All routes protected and scoped to the owner.

### `GET /trips`

Returns:

```json
{
  "success": true,
  "data": {
    "trips": [],
    "countries": [{ "country": "Japan", "visits": 2, "firstEntryDate": "2025-03-01T00:00:00.000Z", "lastEntryDate": "2026-12-01T00:00:00.000Z" }],
    "visaUsage": [
      {
        "id": "usage-6760...",
        "tripId": "6760...",
        "destinationCountry": "Japan",
        "entryDate": "2026-12-01T00:00:00.000Z",
        "exitDate": "2026-12-10T00:00:00.000Z",
        "visa": { "id": "675f...", "title": "Japan Visa", "expiryDate": "2027-06-30T00:00:00.000Z" }
      }
    ],
    "renewalLogs": [
      {
        "id": "6761...",
        "visaId": "675f...",
        "visaTitle": "Japan Visa",
        "currentExpiryDate": "2027-06-30T00:00:00.000Z",
        "previousExpiryDate": "2027-01-01T00:00:00.000Z",
        "newExpiryDate": "2027-06-30T00:00:00.000Z",
        "note": "Extended after renewal",
        "renewedAt": "2026-12-26T10:00:00.000Z"
      }
    ],
    "visaOptions": [{ "id": "675f...", "title": "Japan Visa", "expiryDate": "2027-06-30T00:00:00.000Z", "daysUntilExpiry": 186, "status": "valid" }]
  }
}
```

`trips` are sorted by entry date, newest first. `countries` sorted by visits descending, then country name. `renewalLogs` sorted by `renewedAt` descending.

### `POST /trips`

Request:

```json
{
  "destinationCountry": "Japan",
  "city": "Tokyo",
  "entryDate": "2026-12-01",
  "exitDate": "2026-12-10",
  "purpose": "tourism",
  "visaDocument": "675f...",
  "notes": "Winter trip"
}
```

- `destinationCountry` 2–80 chars required. `entryDate` required. `exitDate` optional, nullable, must be on or after entry date.
- `purpose`: `tourism` (default), `business`, `study`, `family`, `medical`, `other`.
- `visaDocument`: optional id or `null`; must belong to the user and have type `visa`, otherwise 422.
- `city` up to 80, `notes` up to 1000.

Response `201`: trip object. Invalid date order or foreign visa: 422.

### `PUT /trips/:id`

Same fields as create, all optional. Send `"exitDate": null` to clear the exit date and `"visaDocument": null` to unlink. Returns updated trip object.

### `DELETE /trips/:id`

Deletes the trip. Response `200`: `{ "success": true, "data": { "message": "Trip deleted." } }`.

---

## Reminders

All routes protected.

### `GET /reminders/settings`

Creates default settings on first call. Response:

```json
{ "success": true, "data": { "id": "6762...", "offsetsDays": [90, 60, 30], "emailEnabled": true, "updatedAt": "2026-12-26T10:00:00.000Z" } }
```

`offsetsDays` is returned sorted descending.

### `PUT /reminders/settings`

Request:

```json
{ "offsetsDays": [90, 60, 30], "emailEnabled": true }
```

Rules: 1–6 unique whole numbers from 1 to 365; `emailEnabled` boolean. Response `200`: updated settings object sorted descending. Duplicate or out-of-range offsets return `422`.

### `GET /reminders/logs`

Latest 50 reminder attempts for the signed-in user, newest first. Each item: `id`, `status` (`pending|sent|failed|skipped`), `channel`, `offsetDays`, `expiryDate`, `recipientEmail`, `subject`, `providerMessageId`, `error`, `attemptedAt`, `sentAt`, `createdAt`, `document` (`null` if deleted or `{ id, title, type }`), `user: null`.

---

## Destinations (traveller view)

Protected. Data comes only from admin-entered records.

### `GET /destinations`

Returns destinations sorted by country:

```json
{
  "success": true,
  "data": [{ "id": "6763...", "country": "Japan", "notes": "Admin note", "itemCount": 3, "updatedAt": "2026-12-26T10:00:00.000Z" }]
}
```

With no admin entries, `data` is `[]`.

### `GET /destinations/:id`

Returns:

```json
{
  "success": true,
  "data": {
    "destination": {
      "id": "6763...",
      "country": "Japan",
      "notes": "Admin note",
      "items": [
        { "id": "6763a...", "label": "Passport valid for the trip", "details": "Bring the original.", "required": true }
      ],
      "updatedBy": "Admin Name",
      "createdAt": "2026-12-26T10:00:00.000Z",
      "updatedAt": "2026-12-26T10:00:00.000Z"
    },
    "myDocuments": []
  }
}
```

`myDocuments` contains the signed-in user's document objects whose `country` matches the destination country (trimmed, case-insensitive).

### `GET /destinations/:id/checklist.pdf`

Returns an A4 PDF generated from admin-entered items and notes plus the user's matching documents. Headers: `Content-Type: application/pdf`, `Content-Disposition: attachment; filename="destination-checklist-<slug>.pdf"`, `Cache-Control: private, no-store`.

---

## Support (traveller view)

Protected.

### `GET /support`

Returns the signed-in user's queries, newest first. Query object:

```json
{
  "id": "6764...",
  "subject": "Reminder email not received",
  "category": "reminders",
  "categoryLabel": "Reminders",
  "message": "I did not get my last reminder email.",
  "status": "answered",
  "reply": {
    "message": "Please check your spam folder and your reminder settings.",
    "repliedAt": "2026-12-26T11:00:00.000Z",
    "repliedBy": { "id": "6765...", "name": "Support Admin" }
  },
  "createdAt": "2026-12-26T10:00:00.000Z",
  "updatedAt": "2026-12-26T11:00:00.000Z"
}
```

`reply` is `null` when unanswered.

### `POST /support`

Request:

```json
{ "subject": "Reminder email not received", "category": "reminders", "message": "I did not get my last reminder email." }
```

Rules: subject 3–120; category `account|documents|reminders|technical|other` (default `other`); message 5–3000. Creates an `open` query. Response `201`: query object.

---

## Admin

All routes require authentication and `role === "admin"`. A traveller gets `403`. Admin responses never contain password hashes, other users' file ids, encrypted numbers, file names or attachments.

### `GET /admin/overview`

```json
{
  "success": true,
  "data": {
    "stats": {
      "totalUsers": 4,
      "activeUsers": 3,
      "onlineUsers": 2,
      "loggedInLast24h": 3,
      "totalDocuments": 8,
      "totalTrips": 2,
      "uniqueDestinations": 2,
      "openQueries": 1,
      "newUsersLast30": 4,
      "remindersSentLast30": 3
    },
    "usersByRole": { "traveller": 3, "admin": 1 },
    "documentsByType": { "passport": 3, "visa": 2, "insurance": 2, "vaccination": 1 },
    "documentsByStatus": { "valid": 4, "expiring_soon": 2, "expired": 2 },
    "remindersByStatus": { "pending": 0, "sent": 3, "failed": 0, "skipped": 0 },
    "supportByStatus": { "open": 1, "answered": 0 },
    "generatedAt": "2026-12-26T10:00:00.000Z"
  }
}
```

`activeUsers` counts enabled accounts. `onlineUsers` counts enabled accounts with activity in the last 5 minutes (including the requesting admin). `loggedInLast24h` counts enabled accounts with a sign-in in the last 24 hours.

### `GET /admin/users`

Optional query: `search` (name or email, case-insensitive, max 100), `role` (`traveller|admin`), `status` (`active|inactive`). Returns users newest first, each with `id`, `name`, `email`, `role`, `isActive`, `lastLoginAt`, `lastSeenAt`, `isOnline`, `createdAt`, `updatedAt`, `documentCount`, `tripCount`. `isOnline` is true when the account is enabled and has activity in the last 5 minutes. No password hash.

### `PATCH /admin/users/:id`

Request (at least one field):

```json
{ "role": "admin", "isActive": true }
```

- `role`: `traveller|admin`; `isActive`: boolean.
- Changing role takes effect on the target's next request; their existing cookie works with the new role because role is read from the database.
- Admins cannot remove their own admin role or deactivate their own account (`400`).
- Deactivating a user blocks login and invalidates existing sessions on their next request.
- Unknown user id: `404`; invalid id: `422`.

Response `200`: updated user object (safe fields).

### `GET /admin/compliance`

Per-traveller document counts and compliance rate. No document titles, numbers, files or ids.

```json
{
  "success": true,
  "data": {
    "generatedAt": "2026-12-26T10:00:00.000Z",
    "totals": { "travellers": 3, "documents": 8, "valid": 4, "expiringSoon": 2, "expired": 2, "overallRate": 50 },
    "rows": [
      {
        "user": { "id": "675d...", "name": "Asha Traveller", "email": "asha@example.com", "isActive": true, "createdAt": "2026-12-20T09:00:00.000Z" },
        "total": 2,
        "valid": 1,
        "expiringSoon": 0,
        "expired": 1,
        "complianceRate": 50
      }
    ]
  }
}
```

`complianceRate` is `Math.round(valid / total * 100)`, or `null` when the traveller has no documents. Includes travellers only, not admins.

### `GET /admin/reminders`

Optional query `status=pending|sent|failed|skipped`. Returns the latest 100 matching log records with populated user name/email and document title/type, plus a summary across all statuses.

```json
{
  "success": true,
  "data": {
    "summary": { "pending": 0, "sent": 3, "failed": 1, "skipped": 0 },
    "logs": [
      {
        "id": "6766...",
        "status": "failed",
        "channel": "email",
        "offsetDays": 30,
        "expiryDate": "2027-01-25T00:00:00.000Z",
        "recipientEmail": "asha@example.com",
        "subject": "Reminder: Indian Passport expires in 30 days",
        "providerMessageId": "",
        "error": "Brevo API error (401): Key not found",
        "attemptedAt": "2026-12-26T08:00:00.000Z",
        "sentAt": null,
        "createdAt": "2026-12-26T08:00:00.000Z",
        "user": { "id": "675d...", "name": "Asha Traveller", "email": "asha@example.com" },
        "document": { "id": "675e...", "title": "Indian Passport", "type": "passport" }
      }
    ]
  }
}
```

### `GET /admin/destinations`

Returns all destination checklists sorted by country, with full `items`, `notes`, `updatedBy` name and timestamps.

### `POST /admin/destinations`

Request:

```json
{
  "country": "Japan",
  "notes": "Source: official embassy list.",
  "items": [
    { "label": "Passport valid for the trip", "details": "Bring the original passport.", "required": true },
    { "label": "Recent passport photos", "details": "Two copies.", "required": false }
  ]
}
```

Rules: country 2–80 unique case-insensitive; notes up to 2000; 1–30 items; label 2–150; details up to 500; required defaults true. Duplicate country returns `409`. Response `201`: destination object.

### `PATCH /admin/destinations/:id`

Same fields as create, all optional. Updates `updatedBy` to the current admin. Response `200`: destination object. Duplicate renamed country returns `409`.

### `DELETE /admin/destinations/:id`

Deletes the checklist for all users. Response `200`: `{ "success": true, "data": { "message": "Destination checklist deleted." } }`.

### `GET /admin/support`

Optional query `status=open|answered`. Returns all queries, newest first, each with `user: { id, name, email }` and optional `reply` with admin name.

### `PATCH /admin/support/:id/reply`

Request: `{ "message": "Clear answer for the traveller." }` (2–3000 characters). Sets or replaces the reply, sets `status` to `answered`, records the admin and time. Response `200`: updated query object.

---

## Protected cron endpoint

### `POST /cron/reminders`

Not cookie-authenticated. Requires header:

```text
x-cron-secret: <CRON_SECRET from server .env>
```

No `Origin` or `Referer` header is required. Missing or wrong secret returns `401`. Uses constant-time comparison. Meant for an external scheduler (cron-job.org, GitHub Actions, Render cron) when the in-process `node-cron` job may not run because a free server sleeps.

Response `200`:

```json
{
  "success": true,
  "data": {
    "runAt": "2026-12-26T08:00:00.000Z",
    "documentsChecked": 5,
    "remindersClaimed": 2,
    "sent": 2,
    "failed": 0,
    "alreadySentOrPending": 1,
    "errors": []
  }
}
```

Calling this endpoint while the in-process job also runs is safe: the unique `dedupeKey` and atomic status claim prevent duplicate emails.

Example:

```bash
curl -X POST https://smart-visa-api.onrender.com/api/cron/reminders \
  -H "x-cron-secret: $CRON_SECRET"
```
