# Make My Marriage — REST API Design Document

**Version:** V1  
**Status:** Approved for Implementation  
**References:** [PRD.md](./PRD.md) | [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md) | [DATABASE_DESIGN.md](./DATABASE_DESIGN.md)  
**API Style:** REST over HTTPS (Next.js App Router Route Handlers)  

---

## 1. Global API Conventions

### 1.1 Base Paths & Surface Separation

| Surface | Path Prefix | Authentication | Rate Limiting |
| :--- | :--- | :--- | :--- |
| **Authentication** | `/api/auth/*` | Public (`login`/`signup`/reset) or Session (`me`/`logout`) | Strict IP + normalized email buckets |
| **Private Workspace** | `/api/weddings/*`, `/api/members/*`, `/api/events/*`, `/api/tasks/*`, `/api/guests/*`, `/api/expenses/*`, `/api/vendors/*`, `/api/photos/*`, `/api/email-batches/*`, `/api/dashboard` | Required (`mmm_session` cookie + resolved `Membership`) | Upload-intent & discovery limits |
| **Public Guest & Website** | `/api/public/*` | Capability token (`[token]`) or published slug (`[slug]`) | Strict IP + HMAC-keyed token buckets |
| **Ops & Cron** | `/api/health`, `/api/internal/*` | Public health check / `Authorization: Bearer ${CRON_SECRET}` | N/A |

### 1.2 Standard Response Envelope

Every API route returns JSON using one deterministic envelope:

**Success (`200`, `201`, `202`):**
```json
{
  "ok": true,
  "data": {}
}
```

**Paginated Success:**
```json
{
  "ok": true,
  "data": {
    "items": [],
    "pagination": {
      "page": 1,
      "limit": 25,
      "total": 186,
      "totalPages": 8
    }
  }
}
```

**Cursor-Paginated Success (Photos):**
```json
{
  "ok": true,
  "data": {
    "items": [],
    "total": 412,
    "nextCursor": "opaque-base64url-cursor"
  }
}
```

**Error (`4xx` / `5xx`):**
```json
{
  "ok": false,
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable error summary.",
    "details": {
      "fieldErrors": {
        "attendingCount": ["Cannot exceed maximum allowed guests (4)."]
      }
    }
  }
}
```

### 1.3 Standard Error Codes

| HTTP Status | `error.code` | Common Business Sub-Codes & When Used |
| :--- | :--- | :--- |
| `400` | `VALIDATION_ERROR` | Invalid JSON, Zod failure, malformed `ObjectId`, `GUEST_LIMIT_EXCEEDED`, `PARTY_SIZE_CHANGED`, `INVALID_TOKEN`, `TOKEN_EXPIRED`, unsupported image MIME/magic bytes |
| `401` | `UNAUTHENTICATED` | Missing, expired, or revoked `mmm_session` cookie; invalid `CRON_SECRET` |
| `403` | `FORBIDDEN` | `MANAGER` attempting `ADMIN`-only action, user without wedding accessing workspace routes, guest uploads disabled |
| `404` | `NOT_FOUND` | Resource missing or belongs to another `weddingId` (never return `403` on cross-tenant IDs), invalid/disabled capability token |
| `409` | `CONFLICT` | `EMAIL_ALREADY_EXISTS`, `ALREADY_HAS_WEDDING`, `LAST_ADMIN`, `INVITATION_ALREADY_ACCEPTED`, `INVITATION_EMAIL_MISMATCH`, duplicate slug/Google Place, optimistic `__v` conflict |
| `429` | `RATE_LIMITED` | Rate limit exceeded (includes `Retry-After` seconds header) |
| `502` | `EXTERNAL_SERVICE_ERROR` | Resend, Cloudflare R2, or Google Places upstream failure (raw provider error details never exposed) |
| `500` | `INTERNAL_ERROR` | Unexpected server error (stack trace never exposed to client) |

### 1.4 Cross-Cutting Security, Origin & Logging Rules

1. **Tenant Isolation:** `weddingId` is **never** accepted from query params, path params, or JSON bodies on private routes. It is resolved strictly from `Membership` for the authenticated `session.userId`. Cross-wedding ID lookups return `404 NOT_FOUND`.
2. **Same-Origin & CSRF Protection:** Keep APIs same-origin (no wildcard CORS). Enforce `SameSite=Lax` on `mmm_session` and validate `Origin`/`Host` headers against `APP_BASE_URL` on state-changing cookie-authenticated requests (`POST`/`PATCH`/`DELETE`).
3. **Request Body & ObjectId Validation:** Enforce strict JSON limits (e.g., `8 KiB` on standard routes, larger only for `/api/guests/import` JSON batches) and return `400 VALIDATION_ERROR` for malformed 24-hex ObjectIds before querying Mongoose.
4. **Monetary Units & Dates:** Currency fields use integer paise (`amountPaise`, `agreedCostPaise`). `weddingDate` uses `"YYYY-MM-DD"`; timestamps use ISO-8601 UTC strings with explicit offset (`Z`).
5. **Token Secrecy & Origin Construction:** Secret sharing links are always built from configured `APP_BASE_URL` (never the request `Host` header). Guest `inviteToken` and wedding `gallery.shareToken` are omitted from list/CRUD projections.
6. **Caching & Indexing Headers:** All `/api/photos/*`, `/api/guests/*/invitation-link`, `/api/public/invite/*`, and `/api/public/gallery/*` responses set `Cache-Control: no-store`; public token routes also set `X-Robots-Tag: noindex, nofollow` and `Referrer-Policy: no-referrer`.
7. **Log Redaction:** Log `requestId`, `method`, `route`, `status`, `userId`, `weddingId`, `durationMs`, and `errorCode`. **Never** log passwords, session tokens, reset tokens, member invite tokens, guest `inviteToken`, `gallery.shareToken`, R2 signed URLs, or token-bearing request paths.

---

## 2. Authentication & Session Routes (`/api/auth/*`)

### `POST /api/auth/signup`
- **Auth:** Public | **Rate Limit:** 10 / 15m per IP
- **Body:** `{ name: string (2..100), email: string, password: string (8..128) }`
- **Response (`201`):** Sets `mmm_session` (`HttpOnly; Secure; SameSite=Lax; Path=/`).
  ```json
  { "ok": true, "data": { "user": { "id": "...", "name": "Akshay", "email": "akshay@example.com" }, "hasWedding": false } }
  ```
- **Errors:** `409 CONFLICT` (`EMAIL_ALREADY_EXISTS`) if `emailNormalized` already exists.

### `POST /api/auth/login`
- **Auth:** Public | **Rate Limit:** 10 / 15m per IP + normalized email
- **Body:** `{ email: string, password: string }`
- **Response (`200`):** Sets `mmm_session` cookie.
  ```json
  {
    "ok": true,
    "data": {
      "user": { "id": "...", "name": "Akshay", "email": "akshay@example.com" },
      "hasWedding": true,
      "membership": { "id": "...", "weddingId": "...", "role": "ADMIN" }
    }
  }
  ```
- **Errors:** `401 UNAUTHENTICATED` (generic `"Invalid email or password."`).

### `POST /api/auth/logout`
- **Auth:** Optional/Session
- **Behavior:** Deletes current `Session` document by `SHA-256(cookie)` and clears `mmm_session` cookie.
- **Response (`200`):** `{ "ok": true, "data": { "loggedOut": true } }`

### `GET /api/auth/me`
- **Auth:** Session required
- **Response (`200`):** Returns `{ user, membership, wedding }` (`membership` and `wedding` are `null` if user has not created or joined a wedding yet).

### `POST /api/auth/forgot-password`
- **Auth:** Public | **Rate Limit:** 5 / 15m per IP + normalized email
- **Body:** `{ email: string }`
- **Behavior:** If account exists, creates 1h `PasswordReset` token and sends reset link synchronously via Resend. Always returns `200` to prevent email enumeration.
- **Response (`200`):** `{ "ok": true, "data": { "sent": true } }`

### `POST /api/auth/reset-password`
- **Auth:** Public | **Rate Limit:** 10 / 15m per IP
- **Body:** `{ token: string, newPassword: string (8..128) }`
- **Behavior:** Validates unexpired unused token, updates `passwordHash`, sets `usedAt`, and deletes all `Session` documents for that user.
- **Response (`200`):** `{ "ok": true, "data": { "reset": true } }`
- **Errors:** `400 VALIDATION_ERROR` (`INVALID_TOKEN` / `TOKEN_EXPIRED`).

---

## 3. Wedding, Settings & Dashboard Routes

### `POST /api/weddings`
- **Auth:** Authenticated user with **no** existing `Membership`
- **Body:**
  ```json
  {
    "brideName": "Princi",
    "groomName": "Akshay",
    "title": "Akshay & Princi",
    "description": "Join us in Dehradun",
    "weddingDate": "2027-02-14",
    "timeZone": "Asia/Kolkata",
    "location": {
      "formattedAddress": "Dehradun, Uttarakhand, India",
      "city": "Dehradun",
      "state": "Uttarakhand",
      "country": "India",
      "latitude": 30.3165,
      "longitude": 78.0322,
      "googlePlaceId": "ChIJ..."
    },
    "websiteTheme": "classic_indian",
    "welcomeMessage": "Optional greeting shown on the hosted wedding site.",
    "isPublished": false
  }
  ```
- **Behavior:** Runs create-wedding transaction (creates `Wedding` with immutable `website.slug` `bride-groom-YYYYMMDD` + 22-char `gallery.shareToken`, plus `ADMIN` `Membership`; `websiteTheme`, `welcomeMessage`, and `isPublished` are optional and default to `"classic_indian"`, `null`, and `false`).
- **Response (`201`):** `{ "ok": true, "data": { "wedding": { ... }, "membership": { "role": "ADMIN" } } }`
- **Errors:** `409 CONFLICT` (`ALREADY_HAS_WEDDING`) if user already belongs to a wedding (Rule 1).

### `GET /api/weddings/current`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** Full wedding configuration (`website`, `gallery` flags excluding `shareToken`, `livestream`, structured `location`, and short-lived signed `coverPhotoUrl` if `coverPhotoKey` exists).

### `PATCH /api/weddings/current`
- **Auth:** `ADMIN` | `MANAGER`
- **Body (partial):** `{ brideName?, groomName?, title?, description?, weddingDate?, timeZone?, location?, coverPhotoKey? }`
- **Note:** Never updates `website.slug` (slug remains locked after creation).
- **Response (`200`):** Updated wedding object.

### `PATCH /api/weddings/current/website`
- **Auth:** `ADMIN` | `MANAGER`
- **Body (partial):** `{ theme?: "classic_indian" | "minimal_elegant" | "modern_celebration", isPublished?: boolean, welcomeMessage?: string | null, showGallery?: boolean }`
- **Response (`200`):** Updated `website` subdocument.

### `PATCH /api/weddings/current/gallery`
- **Auth:** `ADMIN` | `MANAGER`
- **Body (partial):** `{ isEnabled?: boolean, guestUploadEnabled?: boolean }`
- **Response (`200`):** Updated `gallery` flags.

### `PATCH /api/weddings/current/livestream`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ youtubeUrl: string | null }`
- **Behavior:** If non-null, validates YouTube URL (`watch?v=`, `youtu.be/`, `live/`, `embed/`) and extracts 11-char `videoId`; if `null`, clears both `youtubeUrl` and `videoId`.
- **Response (`200`):** `{ "ok": true, "data": { "youtubeUrl": "...", "videoId": "..." } }`

### `POST /api/weddings/current/cover/upload-intent`, `POST /api/weddings/current/cover/confirm` & `DELETE /api/weddings/current/cover`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Presigned R2 staging `PUT` + 16-byte image magic check + copy to `weddings/{weddingId}/covers/...` for wedding or event cover images (`target: "WEDDING" | "EVENT"`, `eventId?`). `DELETE` (`?eventId=...` optional) removes the R2 object and clears `coverPhotoKey`.

### `GET /api/dashboard`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):**
  ```json
  {
    "ok": true,
    "data": {
      "wedding": { "title": "Akshay & Princi", "weddingDate": "2027-02-14", "timeZone": "Asia/Kolkata" },
      "countdown": { "daysRemaining": 42, "phase": "UPCOMING" },
      "counts": {
        "events": 6,
        "tasksTotal": 48,
        "tasksCompleted": 32,
        "guestInvitations": 186,
        "rsvpResponded": 132,
        "attendingPeople": 310,
        "totalExpensesPaise": 124500000,
        "vendors": 8
      },
      "upcomingEvents": [],
      "upcomingTasks": []
    }
  }
  ```
  *(Note: `countdown.phase` is `"UPCOMING" | "WEDDING_DAY" | "COMPLETED"`.)*

---

## 4. Wedding Members & Invitations (`/api/members/*`)

### `GET /api/members`
- **Auth:** `ADMIN` | `MANAGER`
- **Note:** Accessible to Managers for task assignment dropdowns, returning active member display info only (no invite administration).
- **Response (`200`):** `{ "ok": true, "data": { "items": [{ "membershipId": "...", "userId": "...", "name": "...", "email": "...", "role": "ADMIN", "joinedAt": "..." }] } }`

### `GET /api/members/invites`
- **Auth:** `ADMIN` only (`403 FORBIDDEN` for `MANAGER`)
- **Response (`200`):** Lists `PENDING` (and optionally recent) `MemberInvite` records for the wedding.

### `POST /api/members/invite`
- **Auth:** `ADMIN` only
- **Body:** `{ email: string, role: "ADMIN" | "MANAGER" }`
- **Behavior:** Checks if invited email already has a `Membership` in this wedding (`409`); creates `MemberInvite` (7-day expiry, hashed token) and sends email synchronously via Resend.
- **Response (`201`):** `{ "ok": true, "data": { "invite": { "id": "...", "email": "...", "role": "MANAGER", "status": "PENDING", "expiresAt": "..." } } }`
- **Errors:** `409 CONFLICT` if active pending invite already exists or user is already a member of this wedding.

### `DELETE /api/members/invites/[inviteId]`
- **Auth:** `ADMIN` only
- **Behavior:** Marks `PENDING` invite as `REVOKED`.
- **Response (`200`):** `{ "ok": true, "data": { "revoked": true } }`

### `PATCH /api/members/[memberId]`
- **Auth:** `ADMIN` only
- **Body:** `{ role: "ADMIN" | "MANAGER" }`
- **Behavior:** Transactional role change with final-Admin check (`409 LAST_ADMIN` if demoting the last `ADMIN`).
- **Response (`200`):** Updated membership summary.

### `DELETE /api/members/[memberId]`
- **Auth:** `ADMIN` only
- **Behavior:** Transactional removal: checks final-Admin guard (`409 LAST_ADMIN`), deletes `Membership`, deletes all user `Session`s (instant access revocation), and sets `assignedMemberId = null` on wedding `Task`s.
- **Response (`200`):** `{ "ok": true, "data": { "removed": true } }`

### `GET /api/members/invite-preview`
- **Auth:** Public | **Query:** `?token=...`
- **Behavior:** Validates invite token without revealing internal wedding details; tells UI whether `emailNormalized` already has a `User` account (`requiresSignup: boolean`) so `/accept-invite` shows either Signup or Login.
- **Response (`200`):** `{ "ok": true, "data": { "weddingTitle": "Akshay & Princi", "email": "rahul@example.com", "role": "MANAGER", "requiresSignup": true } }`

### `POST /api/members/accept-invite`
- **Auth:** Public (new user signup payload) OR Session (existing user logged in with matching `emailNormalized`)
- **Body:** `{ token: string, name?: string, password?: string }` (`name`+`password` required if `requiresSignup: true`)
- **Behavior:** Transactional Rule 1 check + membership creation + invite marked `ACCEPTED`; sets `mmm_session` cookie.
- **Errors:** `409 CONFLICT` (`ALREADY_HAS_WEDDING`, `INVITATION_ALREADY_ACCEPTED`, `INVITATION_EMAIL_MISMATCH`); `400 VALIDATION_ERROR` (`INVALID_TOKEN`, `TOKEN_EXPIRED`).

---

## 5. Events (`/api/events/*`)

### `GET /api/events`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** Chronological list (`startsAt ASC`) of wedding events with signed `coverPhotoUrl` if present.

### `POST /api/events`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ name, type?, startsAt, endsAt?, venueName?, address?, mapUrl?, description?, dressCode?, coverPhotoKey? }` (`endsAt`, if present, must be strictly after `startsAt`).
- **Response (`201`):** Created event.

### `GET /api/events/[eventId]` / `PATCH /api/events/[eventId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Scoped by `{ _id: eventId, weddingId }`. Partial updates validate merged `startsAt`/`endsAt`. Returns `404` if not found in user's wedding.

### `GET /api/events/[eventId]/delete-impact`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** `{ "ok": true, "data": { "invitedGuestsCount": 84, "tasksCount": 5, "expensesCount": 2, "photosCount": 14, "vendorsCount": 3 } }`

### `DELETE /api/events/[eventId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Transactional cascade: pulls `eventId` from `guests.invitedEventIds` and `vendors.eventIds`, sets `eventId = null` on `tasks`/`expenses`, sets `albumEventId = null` on `photos`, and deletes the `Event` document.
- **Response (`200`):** `{ "ok": true, "data": { "deleted": true } }`

---

## 6. Tasks (`/api/tasks/*`)

### `GET /api/tasks`
- **Auth:** `ADMIN` | `MANAGER`
- **Query Params:**
  - `view=all|mine|completed` (or `mine=true`)
  - `status=TODO|IN_PROGRESS|COMPLETED`, `priority=LOW|MEDIUM|HIGH`
  - `eventId` (`"none"` selects general wedding tasks with `eventId: null`)
  - `assignedMemberId` (`"none"` selects unassigned tasks with `assignedMemberId: null`)
  - `page` (default `1`), `limit` (default `25`, max `100`)
- **Response (`200`):** Paginated list of tasks with nullable `assignee` (`userId`, `name`, `role`) and `event` (`id`, `name`) summaries.

### `POST /api/tasks`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ title (1..200), description? (max 2000), assignedMemberId?, eventId?, dueDate?, priority?, status? }`
- **Validation:** Verifies `assignedMemberId` (if non-null) has an active `Membership` in `weddingId`, and `eventId` (if non-null) belongs to `weddingId`. Sets `completedAt` if created as `COMPLETED`.
- **Response (`201`):** Created task.

### `PATCH /api/tasks/[taskId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** Partial task fields (rejects empty body and server-owned `completedAt` / `weddingId`). Transitioning `status` to `"COMPLETED"` sets `completedAt`; transitioning out clears `completedAt`; editing metadata on an already-completed task preserves `completedAt`. Uses optimistic `__v` guard (`409 CONFLICT` on concurrent modification).
- **Response (`200`):** Updated task.

### `DELETE /api/tasks/[taskId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** `{ "ok": true, "data": { "deleted": true } }`

---

## 7. Guests, Invitations & Bulk Email (`/api/guests/*`)

### `GET /api/guests`
- **Auth:** `ADMIN` | `MANAGER`
- **Query Params:** `rsvpStatus=PENDING|ATTENDING|NOT_ATTENDING`, `eventId`, `invitationSent=true|false`, `search` (literal case-insensitive regex-escaped match on `name`/`email`/`phone`, max 120 chars), `page` (default `1`), `limit` (default `50`, max `100`)
- **Projection Rule:** Never includes `inviteToken` or `emailNormalized`. Returns `id, name, email, phone, maxGuests, invitedEventIds, invitedEvents, invitation (sentAt, lastSentAt, openedAt, lastReminderAt, reminderCount), rsvp, notes`.
- **Response (`200`):** Paginated list ordered by `name ASC, _id ASC`.

### `GET /api/guests/rsvp-summary`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** `{ "ok": true, "data": { "totalInvitations": 186, "pending": 54, "attending": 120, "notAttending": 12, "totalAttendingPeople": 287 } }`

### `POST /api/guests`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ name (1..120), email?, phone?, maxGuests (int 1..10000, default 1), invitedEventIds (ObjectId[], max 100), notes? (max 2000) }`
- **Behavior:** Validates every ID in `invitedEventIds` belongs to `weddingId`; generates 22-char `inviteToken`.
- **Response (`201`):** Created guest (without `inviteToken`).

### `GET /api/guests/[guestId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** Guest details + `invitedEvents` summaries (without exposing `inviteToken`).

### `GET /api/guests/[guestId]/invitation-link`
- **Auth:** `ADMIN` | `MANAGER` | **Headers:** `Cache-Control: no-store`
- **Behavior:** Explicitly projects `inviteToken` on the server to construct `invitationUrl` using `APP_BASE_URL` (never request `Host` header) and `whatsappShareUrl` (`https://wa.me/...`). Accessing this link does **not** mark the invitation as emailed or opened.
- **Response (`200`):** `{ "ok": true, "data": { "invitationUrl": "https://makemymarriage.com/invite/...", "whatsappShareUrl": "https://wa.me/?text=..." } }`

### `PATCH /api/guests/[guestId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** Partial guest fields (`name`, `email`, `phone`, `maxGuests`, `invitedEventIds`, `notes`); rejects server-owned `rsvp`, `inviteToken`, and `invitation` delivery fields.
- **Edge Case (`maxGuests` lowered below `rsvp.attendingCount`):** Rejects with `409 CONFLICT` (`GUEST_LIMIT_EXCEEDED`), preventing invalid `attendingCount > maxGuests` state. Uses `__v` optimistic guard.
- **Response (`200`):** Updated guest.

### `DELETE /api/guests/[guestId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Hard-deletes guest and marks any `PENDING` `email_jobs` for that `guestId` as `CANCELLED` (`finishedAt: now`).
- **Response (`200`):** `{ "ok": true, "data": { "deleted": true } }`

### `POST /api/guests/import`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ rows: Array<{ name, email?, phone?, maxGuests?, notes? }> (max 500), defaultEventIds?: ObjectId[] }`
- **Behavior:** Client parses CSV/Excel in browser and sends validated JSON batches. Server validates `defaultEventIds` belong to `weddingId`, generates unique `inviteToken` per row, skips rows failing validation or matching an existing guest `emailNormalized`, and reports row-level skip reasons.
- **Response (`201`):** `{ "ok": true, "data": { "createdCount": 140, "skippedCount": 3, "errors": [{ "row": 12, "reason": "Invalid email" }] } }`

### `POST /api/guests/[guestId]/send-invite`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Requires `guest.email` (`400` if missing). Sends single invitation email synchronously via Resend and updates `invitation.sentAt` (if null) and `invitation.lastSentAt`.
- **Response (`200`):** `{ "ok": true, "data": { "sentAt": "..." } }`

### `POST /api/guests/[guestId]/send-reminder`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Requires `guest.email` and `rsvp.status === "PENDING"`. Sends single RSVP reminder synchronously via Resend, updates `invitation.lastReminderAt`, and increments `invitation.reminderCount`.
- **Response (`200`):** `{ "ok": true, "data": { "lastReminderAt": "...", "reminderCount": 1 } }`

### `POST /api/guests/send-invites-bulk`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ scope: "ALL_UNSENT" | "SELECTED", guestIds?: ObjectId[] }`
- **Behavior:** Enqueues `GUEST_INVITE` jobs in `email_jobs` (using unique `batchId` + `idempotencyKey`) for matching guests who have an email address.
- **Response (`202`):** `{ "ok": true, "data": { "batchId": "...", "queuedCount": 420, "skippedNoEmailCount": 38 } }`

### `POST /api/guests/send-reminders`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ scope: "ALL_PENDING_RSVP" | "SELECTED", guestIds?: ObjectId[] }`
- **Behavior:** Enqueues `RSVP_REMINDER` jobs in `email_jobs` for matching `PENDING` guests with an email address.
- **Response (`202`):** `{ "ok": true, "data": { "batchId": "...", "queuedCount": 64, "skippedNoEmailCount": 12 } }`

### `GET /api/email-batches/[batchId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Scoped by `{ batchId, weddingId }`.
- **Response (`200`):** `{ "ok": true, "data": { "batchId": "...", "total": 420, "pending": 10, "processing": 25, "sent": 385, "failed": 0, "cancelled": 0, "completed": false } }`

### `POST /api/email-batches/[batchId]/retry-failed`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Resets `FAILED` jobs in that `batchId` (scoped by `weddingId`) back to `PENDING` (`attempts: 0`, `nextAttemptAt: now`, `finishedAt: null`).
- **Response (`200`):** `{ "ok": true, "data": { "requeuedCount": 3 } }`

---

## 8. Expenses (`/api/expenses/*`)

### `GET /api/expenses`
- **Auth:** `ADMIN` | `MANAGER`
- **Query Params:** `category`, `eventId`, `vendorId`, `fromDate`, `toDate`, `page` (default `1`), `limit` (default `50`, max `100`)
- **Response (`200`):** Paginated list (`expenseDate DESC, _id DESC`) with `amountPaise` and `currency: "INR"`.

### `GET /api/expenses/summary`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** `{ "ok": true, "data": { "totalPaise": 174250000, "currency": "INR", "byCategory": [{ "category": "VENUE", "totalPaise": 60000000, "count": 2 }] } }`

### `POST /api/expenses`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ title, amountPaise (int >= 0), expenseDate, category, eventId?, vendorId?, notes? }`
- **Validation:** Validates `eventId` and `vendorId` belong to `weddingId` if provided.
- **Response (`201`):** Created expense.

### `GET /api/expenses/[expenseId]` / `PATCH /api/expenses/[expenseId]` / `DELETE /api/expenses/[expenseId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Scoped by `{ _id: expenseId, weddingId }`; validates cross-entity references on update.

---

## 9. Vendors & Vendor Discovery (`/api/vendors/*`)

### `GET /api/vendors`
- **Auth:** `ADMIN` | `MANAGER`
- **Query Params:** `category`, `eventId`, `search` (literal match on `name`/`contactPerson`), `page`, `limit`
- **Response (`200`):** Paginated list of saved `My Vendors`.

### `POST /api/vendors`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ name, category, contactPerson?, phone?, email?, address?, website?, agreedCostPaise?, eventIds?, notes? }` (`source: "MANUAL"`)
- **Validation:** Validates `eventIds` belong to `weddingId`.
- **Response (`201`):** Created vendor.

### `POST /api/vendors/from-place`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ googlePlaceId: string, category: string, eventIds?: ObjectId[], agreedCostPaise?: number, notes?: string }`
- **Behavior:** Fetches trusted Place Details server-side from Google Places (or cache) rather than trusting client-submitted place metadata, creates `Vendor` with `source: "GOOGLE_PLACES"`, and rejects duplicates with `409 CONFLICT`.
- **Response (`201`):** Created vendor.

### `GET /api/vendors/[vendorId]` / `PATCH /api/vendors/[vendorId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Scoped by `{ _id: vendorId, weddingId }`.

### `DELETE /api/vendors/[vendorId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Transactional cascade: sets `vendorId = null` on linked `Expense` documents and deletes the `Vendor`.
- **Response (`200`):** `{ "ok": true, "data": { "deleted": true } }`

### `GET /api/vendors/discover`
- **Auth:** `ADMIN` | `MANAGER` | **Rate Limit:** 30 / 15m per wedding
- **Query Params:** `category` (required), `query?`, `city?`, `lat?`, `lng?` (defaults to `wedding.location`)
- **Behavior:** Checks `vendor_search_cache` (24h TTL); on miss, calls Google Places API (`places:searchText`) with strict `FieldMask`, caches normalized DTOs, and flags `alreadySaved: boolean` against `vendors.externalPlaceId` for `weddingId`.
- **Response (`200`):** `{ "ok": true, "data": { "items": [{ "externalPlaceId": "...", "name": "...", "rating": 4.8, "ratingCount": 120, "address": "...", "phone": "...", "website": "...", "latitude": 30.31, "longitude": 78.03, "alreadySaved": false }], "cached": true } }`
- **Errors:** `502 EXTERNAL_SERVICE_ERROR` (`"Vendor discovery is temporarily unavailable."`).

---

## 10. Authenticated Gallery & Photos (`/api/photos/*`)

All `/api/photos/*` responses set `Cache-Control: no-store`.

### `GET /api/photos`
- **Auth:** `ADMIN` | `MANAGER`
- **Query Params:** `albumEventId?` (`"other"` selects `albumEventId: null` for `Other / Wedding Memories`, or `eventId`, or omit for all), `cursor?`, `limit` (default `24`, max `48`)
- **Behavior:** Queries `{ weddingId, status: "READY" }` via keyset pagination `(createdAt DESC, _id DESC)` using an opaque cursor encoding timestamp, ID, and active filter, plus filtered `total` count. Signs short-lived R2 `GET` URLs (15–30 min TTL).
- **Response (`200`):** `{ "ok": true, "data": { "items": [{ "id": "...", "url": "...", "albumEventId": "...", "uploadedByType": "GUEST", "mimeType": "image/jpeg", "sizeBytes": 4200000, "createdAt": "..." }], "total": 412, "nextCursor": "..." } }`

### `POST /api/photos/upload-intent`
- **Auth:** `ADMIN` | `MANAGER` | **Rate Limit:** 120 / member / 15m, then 600 / wedding / 15m (checked after input validation)
- **Body:** `{ mimeType: "image/jpeg" | "image/png" | "image/heic" | "image/heif" | "image/webp", sizeBytes (1..15728640), albumEventId?: ObjectId | null }`
- **Behavior:** Validates `albumEventId` belongs to `weddingId` (if set), creates `Photo` (`status: "PENDING"`, `uploadKey: staging/${weddingId}/${photoId}`), and signs a 10-minute R2 `PUT` URL binding `Content-Type` and `Content-Length`.
- **Response (`201`):** `{ "ok": true, "data": { "photoId": "...", "uploadUrl": "https://...", "expiresAt": "..." } }`

### `POST /api/photos/confirm`
- **Auth:** `ADMIN` | `MANAGER`
- **Body:** `{ photoId: ObjectId }`
- **Behavior:** Idempotent confirmation (valid up to 24h after PUT expiry; deleted photos cannot be re-confirmed). Verifies `HeadObject` length/MIME + 16-byte magic signature, performs ETag-conditional `CopyObject` to final key, and atomically promotes `PENDING -> READY`.
- **Response (`200`):** `{ "ok": true, "data": { "photo": { "id": "...", "url": "...", "status": "READY", "mimeType": "...", "sizeBytes": 4200000 } } }`
- **Errors:** `400 VALIDATION_ERROR` on magic-byte/size mismatch; `404` / `409` if missing or `DELETED`.

### `GET /api/photos/[photoId]/download`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** `{ "ok": true, "data": { "url": "https://..." } }` (short-lived presigned R2 `GET` with `ResponseContentDisposition: attachment`).

### `DELETE /api/photos/[photoId]`
- **Auth:** `ADMIN` | `MANAGER`
- **Behavior:** Deletes R2 object first (storage failure returns `502` without tombstoning so member can retry), then marks `Photo` as `status: "DELETED"`, `deletedAt: now`.
- **Response (`200`):** `{ "ok": true, "data": { "deleted": true } }`

### `GET /api/photos/share-info`
- **Auth:** `ADMIN` | `MANAGER`
- **Response (`200`):** `{ "ok": true, "data": { "galleryUrl": "https://makemymarriage.com/g/<shareToken>", "isEnabled": true, "guestUploadEnabled": true } }` (used for Copy Link and client-side QR rendering/printing).

---

## 11. Public Guest & Website Endpoints (`/api/public/*`)

### `GET /api/public/website/[slug]`
- **Auth:** Public
- **Behavior:** Looks up `Wedding` by `website.slug` (`deletedAt: null`). If `website.isPublished === false`, returns `404 NOT_FOUND` so unpublished weddings are not leaked. Otherwise returns public `WeddingWebsiteDTO` (couple details, theme, `events` ordered by `startsAt`, `livestream.videoId`, signed `coverPhotoUrl`, and signed gallery preview URLs only if `website.showGallery && gallery.isEnabled`).
- **Response (`200`):** Public `WeddingWebsiteDTO`.

### `GET /api/public/invite/[token]`
- **Auth:** Guest Capability Token | **Headers:** `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`
- **Behavior:** Resolves `Guest` by `inviteToken` (ensuring `Wedding.deletedAt === null`), sets `invitation.openedAt` if currently `null`, and loads only active `events` matching `guest.invitedEventIds`. Never exposes database IDs of other guests, contact details, or internal notes.
- **Response (`200`):**
  ```json
  {
    "ok": true,
    "data": {
      "wedding": { "title": "Akshay & Princi", "weddingDate": "2027-02-14", "timeZone": "Asia/Kolkata", "location": "Dehradun, Uttarakhand" },
      "guest": { "name": "Rajesh Sharma", "maxGuests": 4, "rsvp": { "status": "PENDING", "attendingCount": 0 }, "version": 0 },
      "invitedEvents": []
    }
  }
  ```

### `PUT /api/public/invite/[token]/rsvp`
- **Auth:** Guest Capability Token | **Rate Limit:** 20 / 15m per invitation token (consumed first) + 300 / min shared (HMAC-keyed)
- **Body:** `{ status: "ATTENDING" | "NOT_ATTENDING", attendingCount: number, version: number }`
- **Validation & Atomicity:** Rejects `attendingCount < 1 || attendingCount > guest.maxGuests` when `ATTENDING` (must be `0` when `NOT_ATTENDING`). Identical repeat submissions are idempotent. Conditional update matches `inviteToken`, `__v: version`, and `maxGuests >= attendingCount`.
- **Response (`200`):** `{ "ok": true, "data": { "rsvp": { "status": "ATTENDING", "attendingCount": 3, "updatedAt": "..." }, "version": 1 } }`
- **Errors:** `400 VALIDATION_ERROR` (`GUEST_LIMIT_EXCEEDED` / `PARTY_SIZE_CHANGED`), `404 NOT_FOUND`, `409 CONFLICT`, `429 RATE_LIMITED`.

### `GET /api/public/gallery/[token]`
- **Auth:** Gallery Capability Token | **Headers:** `Cache-Control: no-store`, `X-Robots-Tag: noindex, nofollow`, `Referrer-Policy: no-referrer`
- **Query Params:** `albumEventId?`, `cursor?`, `limit` (default `24`, max `48`)
- **Behavior:** Verifies `Wedding` by `gallery.shareToken` (`deletedAt: null` and `gallery.isEnabled === true`). Returns cursor-paginated `READY` photos with signed R2 `GET` URLs, album filter options (events), and `guestUploadEnabled`.
- **Errors:** `404 NOT_FOUND` if token invalid or `gallery.isEnabled === false`.

### `POST /api/public/gallery/[token]/upload-intent`
- **Auth:** Gallery Capability Token | **Rate Limit:** 20 / hour per IP + per gallery
- **Body:** `{ mimeType, sizeBytes (1..15728640), albumEventId?: ObjectId | null }`
- **Behavior:** Requires `gallery.isEnabled && gallery.guestUploadEnabled` (`403 FORBIDDEN` if guest uploads disabled). Creates `PENDING` photo record (`uploadedByType: "GUEST"`) and returns presigned 10m R2 staging `PUT` URL.
- **Response (`201`):** `{ "ok": true, "data": { "photoId": "...", "uploadUrl": "https://...", "expiresAt": "..." } }`

### `POST /api/public/gallery/[token]/confirm`
- **Auth:** Gallery Capability Token | **Rate Limit:** 30 / hour per IP
- **Body:** `{ photoId: ObjectId }`
- **Behavior:** Verifies `photoId` belongs to the token's `weddingId` (`PENDING`), checks R2 `HeadObject` + 16-byte magic signature, copies to final key, atomically marks `READY`, and returns signed `GET` URL.
- **Response (`200`):** `{ "ok": true, "data": { "photo": { "id": "...", "url": "...", "status": "READY" } } }`

---

## 12. Ops & Background Job Endpoints

### `GET /api/health`
- **Auth:** Public
- **Behavior:** Pings MongoDB (`mongoose.connection.db.admin().ping()`).
- **Response (`200` / `503`):** `{ "ok": true, "data": { "status": "healthy", "db": "connected" } }`

### `GET /api/internal/jobs/email`
- **Auth:** `Authorization: Bearer ${CRON_SECRET}` (invoked by Vercel Cron)
- **Behavior:** Recovers stale `PROCESSING` jobs (`lockedAt < now - 10m`), atomically claims up to 25–50 due `PENDING` `email_jobs`, sends via `ResendAdapter`, updates `SENT` + `Guest.invitation` timestamps or schedules backoff retry (`+5m`, `+30m`, `FAILED` after 3 attempts).
- **Response (`200`):** `{ "ok": true, "data": { "claimed": 30, "sent": 29, "retried": 1, "failed": 0 } }`
