# Make My Marriage — System Design & Architecture Document

**Version:** V1  
**Status:** Approved Architecture Baseline  
**PRD Reference:** [PRD.md](./PRD.md)  
**Architecture Style:** Modular Monolith (Next.js App Router + Node.js Runtime)  
**Primary Database:** MongoDB Atlas (managed by MongoDB.com)  

---

## 1. Architectural Overview, Scale Targets & Stack Summary

Make My Marriage V1 is designed as a **single-deployment modular monolith** using Next.js (App Router, TypeScript) running on the Node.js runtime on Vercel, backed by MongoDB Atlas (via Mongoose), a private Cloudflare R2 bucket for media storage, Resend + Vercel Cron for email delivery, and Google Places API for vendor discovery.

### V1 Scale & Isolation Targets

The architecture is sized to comfortably support without distributed infrastructure:

- Up to **~1,000 guests** per wedding
- Up to **~5,000 photos** per wedding
- **Thousands of weddings** over time with strict tenant isolation (`Wedding` = tenant boundary)

### Core Stack Decisions

| Concern | Choice | Rationale for Make My Marriage V1 |
| :--- | :--- | :--- |
| **Application & API** | Next.js (App Router, TypeScript, Node.js runtime) | Unifies authenticated dashboard UI, SSR public pages (`/w/[slug]`, `/invite/[token]`, `/g/[token]`), and REST Route Handlers in one codebase and deployment. |
| **Hosting & Scheduling** | Vercel + Vercel Cron | Zero-ops deployment, automatic TLS, and lightweight cron triggers for batched background email jobs. |
| **Database & ODM** | MongoDB Atlas + Mongoose | Managed cluster with automated backups, schema-level invariants, TTL indexes, and multi-document transactions. |
| **Validation** | Zod | Strict boundary validation for API payloads, CSV imports, and environment variables. |
| **Object Storage** | Private Cloudflare R2 bucket (S3-compatible) | Zero egress fees for photo-heavy wedding galleries; direct browser-to-R2 presigned staging uploads bypass Vercel's 4.5 MB payload limit while keeping the bucket completely private. |
| **Authentication** | Custom Email/Password + HTTP-only opaque sessions in MongoDB | Satisfies PRD V1 auth requirements with instant session revocation on member removal or password reset. |
| **Email & Bulk Queue** | Resend + MongoDB `email_jobs` + Vercel Cron | Immediate sends for auth/single invites; MongoDB-backed batch jobs avoid serverless timeouts for 500–1,000 guest campaigns without Redis/BullMQ. |
| **Vendor Discovery** | Google Places API (New) + MongoDB TTL Cache | Strong coverage for Indian local wedding vendors; 24-hour TTL caching in MongoDB cuts API cost and latency. |
| **QR & WhatsApp** | On-the-fly QR SVG/PNG + `wa.me` deep links | Zero external dependencies for QR generation or WhatsApp sharing. |

---

## 2. High-Level System Architecture

```mermaid
flowchart LR
    Member["Wedding Member Browser (Desktop / Mobile)"]
    Guest["Guest Mobile Browser (Zero-Login)"]

    subgraph Vercel["Vercel Platform (Next.js Node.js Monolith)"]
        SSR["App Router UI and SSR Pages (/dashboard, /w, /invite, /g)"]
        API["REST Route Handlers (/api/*)"]
        Cron["Vercel Cron (/api/internal/jobs/email)"]
        Modules["Domain Modules (Auth, Wedding, Guests, Gallery, Vendors)"]
        SSR --> Modules
        API --> Modules
        Cron --> Modules
    end

    Mongo[("MongoDB Atlas (Mongoose)")]
    R2[("Private Cloudflare R2 Bucket")]
    Resend["Resend Email API"]
    Places["Google Places API"]

    Member -->|"HTTPS + Session Cookie"| SSR
    Member -->|"HTTPS + Session Cookie"| API
    Guest -->|"HTTPS + Capability Token"| SSR
    Guest -->|"HTTPS + Capability Token"| API

    Modules -->|"Connection Pool + Transactions"| Mongo
    Modules -->|"Presigned PUT/GET, Head, Range, Copy, Delete"| R2
    Modules -->|"Single & Batched Emails"| Resend
    Modules -->|"Cached Vendor Search"| Places

    Member -.->|"Presigned Staging PUT / Signed GET"| R2
    Guest -.->|"Presigned Staging PUT / Signed GET"| R2
```

### Key Architectural Constraints (Vercel + Serverless)

1. **No In-Memory State:** Vercel Node.js functions are stateless across invocations. Sessions, rate-limit buckets, email jobs, and vendor search caches live in MongoDB Atlas.
2. **Database Connection Reuse:** Cache the `mongoose.connect()` promise on `globalThis` so warm serverless instances reuse the connection pool instead of exhausting Atlas connections.
3. **Direct-to-R2 Uploads:** Vercel functions enforce a 4.5 MB request body limit. All photo uploads (gallery photos, wedding covers, event covers) go **directly from the browser to a private R2 staging key** via short-lived presigned `PUT` URLs.
4. **No Persistent Local Filesystem:** Never write uploaded photos, QR images, or CSV files to local disk. QR codes are generated on demand, and CSV parsing runs in-browser before validated JSON batches are sent to the API.

---

## 3. Codebase Structure (Modular Monolith)

Organize the single Next.js repository by **domain module** inside `src/modules/`, keeping Route Handlers thin (parse -> authenticate -> Zod validate -> call service -> map errors -> respond):

```text
src/
├── app/
│   ├── (auth)/                  # /login, /signup, /forgot-password, /reset-password, /accept-invite
│   ├── (dashboard)/             # Authenticated workspace: /dashboard, /events, /tasks, /guests,
│   │                            # /expenses, /vendors, /website, /photos, /livestream, /settings
│   ├── (public)/
│   │   ├── w/[slug]/            # Hosted Wedding Website (3 themes)
│   │   ├── invite/[token]/      # Private Guest Invitation + RSVP
│   │   └── g/[token]/           # Private Guest Gallery + Mobile Upload
│   └── api/
│       ├── health/route.ts
│       ├── auth/                # signup, login, logout, forgot-password, reset-password, me
│       ├── weddings/            # create, get, update, website settings, gallery settings, livestream
│       ├── members/             # list, invite, accept-invite, update-role, remove
│       ├── events/              # CRUD
│       ├── tasks/               # CRUD + filtering
│       ├── guests/              # CRUD, csv-import, send-invite, send-invites-bulk, send-reminders
│       ├── expenses/            # CRUD + summary
│       ├── vendors/             # CRUD + /api/vendors/discover
│       ├── photos/              # member list (signed URLs), upload-intent, confirm, delete, download-url
│       ├── public/
│       │   ├── invite/[token]/  # GET invitation details, PUT rsvp
│       │   └── gallery/[token]/ # GET gallery photos (signed URLs), POST upload-intent, POST confirm
│       └── internal/
│           └── jobs/email/      # Vercel Cron worker (CRON_SECRET protected)
├── modules/
│   ├── auth/                    # scrypt hashing, session lifecycle, password reset flow
│   ├── wedding/                 # wedding creation, immutable slug generation, structured location, settings
│   ├── membership/              # Rule 1 enforcement, member invites, last-Admin guardrails
│   ├── event/                   # event CRUD, transactional unlink cascade on delete
│   ├── task/                    # task CRUD, member unassignment when member removed
│   ├── guest/                   # guest CRUD, CSV batch validation, 128-bit invite token generation
│   ├── invitation/              # immediate + queued emails, open tracking, RSVP updates, WhatsApp URLs
│   ├── expense/                 # expense tracking, INR aggregation by category
│   ├── vendor/                  # My Vendors + GooglePlacesAdapter + MongoDB TTL cache
│   ├── website/                 # theme DTO, YouTube ID parser
│   └── gallery/                 # R2 staging presigned intents, 16-byte magic check, copy-to-final, signed GET
└── lib/
    ├── db/mongoose.ts           # Singleton Mongoose connection manager
    ├── storage/r2.ts            # S3Client + presigner configured for private Cloudflare R2
    ├── email/resend.ts          # EmailService + Resend adapter + templates
    ├── security/
    │   ├── tokens.ts            # crypto.randomBytes + SHA-256 helpers
    │   ├── guards.ts            # requireUser, requireWeddingMember, requireAdmin, requireCronSecret
    │   └── rate-limit.ts        # MongoDB atomic counter + TTL rate limiter
    ├── validation/              # Shared Zod schemas
    └── format/inr.ts            # Indian numbering system (en-IN) formatter
```

---

## 4. Authentication, Sessions & Authorization

### 4.1 Wedding Member Authentication

- **Password Hashing:** Use Node.js built-in `crypto.scrypt` with a 16-byte random salt per user and `crypto.timingSafeEqual` for verification. Avoids native C++ addon bundling issues on Vercel while providing strong memory-hard hashing.
- **No Email Verification in V1:** Users can create or join a wedding immediately after signup to minimize onboarding friction.
- **Opaque Session Cookies:**
  - On login/signup, generate a 32-byte cryptographically random token (`base64url`).
  - Store `SHA-256(token)` in `sessions` (`expiresAt` = 30 days, MongoDB TTL index).
  - Set cookie `mmm_session` with `HttpOnly`, `Secure`, `SameSite=Lax`, `Path=/`.
  - Deleting session documents in MongoDB revokes access **immediately** upon logout, password reset, or member removal.
- **Password Reset:**
  - Generate a 32-byte token, store `SHA-256(token)` in `password_resets` (1-hour TTL), and send via Resend synchronously.
  - Always return `200 OK` on forgot-password requests to prevent email enumeration.
  - Consuming a reset marks `usedAt`, updates `passwordHash`, and deletes all active `sessions` for that user.

### 4.2 Role-Based Access & Multi-Tenant Isolation

Every private API handler and Server Component invokes `requireWeddingMember(minRole?)`:

1. Read `mmm_session` cookie, hash with SHA-256, and load the active `session` and `user`.
2. Resolve the single `membership` by `userId`. If none exists, allow only `/create-wedding` or `/accept-invite`.
3. Derive `weddingId` **exclusively from `membership.weddingId`**—never trust a client-supplied `weddingId`. Every query and mutation filters by `{ _id, weddingId }` (object-level authorization).
4. Enforce role rules:
   - `ADMIN` and `MANAGER`: full read/write access to events, tasks, guests, invitations, expenses, vendors, website, livestream, gallery, and wedding details.
   - `ADMIN` only: access to `/settings/members` and `/api/members/*`.
   - **Final-Admin Protection:** Removing or demoting an `ADMIN` runs inside a MongoDB transaction checking `countDocuments({ weddingId, role: "ADMIN" }) > 1`, returning `409 Conflict` if they are the last Admin.

### 4.3 Member Invitation & Rule 1 Enforcement

1. Admin submits `{ email, role }` (`ADMIN` | `MANAGER`).
2. Server generates a 32-byte random token, stores `SHA-256(token)` in `member_invites` (7-day expiry), and sends `/accept-invite?token=...` immediately via Resend.
3. On `/accept-invite?token=...`:
   - **New user:** Signup form (Name + Password; email locked to invite) creates `users` + `memberships` + marks invite `ACCEPTED` inside a MongoDB transaction.
   - **Existing user with no wedding:** User signs in; server confirms no existing `membership` for `userId`, creates `memberships`, and marks invite `ACCEPTED`.
   - **Existing user already in another wedding:** Rejected with `409 Conflict` and a clear explanation (PRD Rule 1: one wedding per user in V1).
4. **Member Removal:** Removing a member runs inside a MongoDB transaction that deletes their `membership`, deletes their `sessions`, and runs `tasks.updateMany({ weddingId, assignedMemberId }, { $set: { assignedMemberId: null } })` so tasks become `Unassigned`.

### 4.4 Zero-Login Guest Capability Tokens

- **Guest Invitation Link (`/invite/[token]`):** Each guest receives a cryptographically random 16-byte `base64url` token (`~128 bits` of entropy, 22 URL-safe chars). Stored on `guests` so organisers can retrieve/copy the same link for WhatsApp sharing anytime, but **excluded from ordinary list queries and logs**.
- **Private Gallery & QR Link (`/g/[token]`):** Each wedding receives a 16-byte `base64url` `gallery.shareToken` on creation. This URL stays stable so printed QR cards continue working during and after the wedding.
- **Anti-Indexing & Caching Protection:** Serve `/invite/[token]` and `/g/[token]` with `X-Robots-Tag: noindex, nofollow`, `Cache-Control: no-store`, `Referrer-Policy: no-referrer`, and `<meta name="robots" content="noindex, nofollow" />`. Never log token-bearing URLs.

---

## 5. MongoDB Atlas Data Model & Indexing (Mongoose)

Use **separate wedding-scoped collections** rather than embedding unbounded arrays inside `weddings` so documents stay well under MongoDB's 16 MB limit and support clean pagination.

### Collections & Indexes

1. **`users`**: `_id`, `name`, `email`, `emailNormalized` (lowercase), `passwordHash`, `createdAt`, `updatedAt`  
   - Indexes: `{ emailNormalized: 1 }` (`unique`)
2. **`sessions`**: `_id`, `tokenHash`, `userId`, `lastUsedAt`, `expiresAt`, `createdAt`  
   - Indexes: `{ tokenHash: 1 }` (`unique`), `{ userId: 1 }`, `{ expiresAt: 1 }` (TTL `0`)
3. **`password_resets`**: `_id`, `tokenHash`, `userId`, `usedAt`, `expiresAt`, `createdAt`  
   - Indexes: `{ tokenHash: 1 }` (`unique`), `{ expiresAt: 1 }` (TTL `0`)
4. **`weddings`**:
   - `_id`, `brideName`, `groomName`, `title`, `description`
   - `weddingDate` (`"YYYY-MM-DD"` string), `timeZone` (default `"Asia/Kolkata"`), `deletedAt` (`Date | null`)
   - `location`: `{ formattedAddress, city, state, country, latitude, longitude, googlePlaceId }` (supports both structured Google place coordinates for Vendor Discovery and plain city fallback)
   - `coverPhotoKey` (`string | null`)
   - `website`: `{ slug, theme ("classic_indian" | "minimal_elegant" | "modern_celebration"), isPublished (false), welcomeMessage, showGallery (false) }`
   - `gallery`: `{ shareToken, isEnabled (true), guestUploadEnabled (true) }`
   - `livestream`: `{ youtubeUrl, videoId }`
   - `createdBy`, `createdAt`, `updatedAt`
   - Indexes: `{ "website.slug": 1 }` (`unique`), `{ "gallery.shareToken": 1 }` (`unique`)
5. **`memberships`**: `_id`, `weddingId`, `userId`, `role` (`"ADMIN" | "MANAGER"`), `createdAt`, `updatedAt`  
   - Indexes: `{ userId: 1 }` (`unique` — **enforces PRD Rule 1 at DB level**), `{ weddingId: 1, userId: 1 }` (`unique`), `{ weddingId: 1, role: 1 }`
6. **`member_invites`**: `_id`, `weddingId`, `email`, `emailNormalized`, `role`, `tokenHash`, `invitedBy`, `status` (`"PENDING" | "ACCEPTED" | "REVOKED"`), `expiresAt`, `createdAt`  
   - Indexes: `{ tokenHash: 1 }` (`unique`), `{ weddingId: 1, emailNormalized: 1 }` (`unique` partial where `status: "PENDING"`), `{ weddingId: 1, status: 1, createdAt: -1 }`
7. **`events`**: `_id`, `weddingId`, `name`, `type` (`"ROKA" | "ENGAGEMENT" | "MEHENDI" | "HALDI" | "SANGEET" | "COCKTAIL" | "WEDDING" | "RECEPTION" | "CUSTOM"`), `startsAt` (UTC `Date`), `endsAt`, `venueName`, `address`, `mapUrl`, `description`, `dressCode`, `coverPhotoKey`, `createdAt`, `updatedAt`  
   - Indexes: `{ weddingId: 1, startsAt: 1 }`
8. **`tasks`**: `_id`, `weddingId`, `title`, `description`, `assignedMemberId` (`ObjectId | null`), `eventId` (`ObjectId | null`), `dueDate`, `priority` (`"LOW" | "MEDIUM" | "HIGH"`), `status` (`"TODO" | "IN_PROGRESS" | "COMPLETED"`), `completedAt`, `createdBy`, `createdAt`, `updatedAt`  
   - Indexes: `{ weddingId: 1, status: 1, dueDate: 1 }`, `{ weddingId: 1, assignedMemberId: 1, status: 1 }`, `{ weddingId: 1, eventId: 1 }`
9. **`guests`**: `_id`, `weddingId`, `name`, `email`, `emailNormalized`, `phone`, `maxGuests` (`>= 1`), `invitedEventIds` (`ObjectId[]`), `inviteToken`, `invitation: { sentAt, lastSentAt, openedAt, lastReminderAt, reminderCount }`, `rsvp: { status ("PENDING" | "ATTENDING" | "NOT_ATTENDING"), attendingCount, respondedAt, updatedAt }`, `notes`, `__v`, `createdAt`, `updatedAt`  
   - Indexes: `{ inviteToken: 1 }` (`unique`), `{ weddingId: 1, "rsvp.status": 1, name: 1 }`, `{ weddingId: 1, invitedEventIds: 1 }`
10. **`expenses`**: `_id`, `weddingId`, `title`, `amountPaise` (integer minor units), `currency` (`"INR"`), `expenseDate`, `category`, `eventId` (`ObjectId | null`), `vendorId` (`ObjectId | null`), `notes`, `createdBy`, `createdAt`, `updatedAt`  
    - Indexes: `{ weddingId: 1, expenseDate: -1, _id: -1 }`, `{ weddingId: 1, category: 1 }`, `{ weddingId: 1, eventId: 1 }`, `{ weddingId: 1, vendorId: 1 }`
11. **`vendors`**: `_id`, `weddingId`, `name`, `category`, `contactPerson`, `phone`, `email`, `address`, `website`, `agreedCostPaise`, `eventIds` (`ObjectId[]`), `notes`, `source` (`"MANUAL" | "GOOGLE_PLACES"`), `externalPlaceId`, `createdAt`, `updatedAt`  
    - Indexes: `{ weddingId: 1, category: 1 }`
12. **`photos`**: `_id`, `weddingId`, `uploadKey`, `objectKey` (`weddings/{weddingId}/gallery/{photoId}.{ext}`), `albumEventId` (`ObjectId | null`), `uploadedByType` (`"MEMBER" | "GUEST"`), `uploadedByUserId` (`ObjectId | null`), `mimeType`, `sizeBytes`, `etag`, `status` (`"PENDING" | "READY" | "DELETED"`), `expiresAt`, `deletedAt`, `createdAt`  
    - Indexes: `{ uploadKey: 1 }` (`unique`), `{ objectKey: 1 }` (`unique`), `{ weddingId: 1, status: 1, createdAt: -1, _id: -1 }`, `{ weddingId: 1, status: 1, albumEventId: 1, createdAt: -1, _id: -1 }`
13. **`email_jobs`**: `_id`, `weddingId`, `guestId`, `toEmail`, `type` (`"GUEST_INVITE" | "RSVP_REMINDER"`), `batchId`, `idempotencyKey`, `status` (`"PENDING" | "PROCESSING" | "SENT" | "FAILED" | "CANCELLED"`), `attempts` (`0`), `maxAttempts` (`3`), `nextAttemptAt`, `lockedAt`, `lockId`, `lastAttemptAt`, `sentAt`, `providerMessageId`, `errorMessage`, `finishedAt`, `createdAt`  
    - Indexes: `{ idempotencyKey: 1 }` (`unique`), `{ status: 1, nextAttemptAt: 1, createdAt: 1 }`, `{ status: 1, lockedAt: 1 }`, `{ weddingId: 1, status: 1 }`, `{ finishedAt: 1 }` (30d TTL)
14. **`vendor_search_cache`** & **`rate_limits`**:
    - `vendor_search_cache`: `_id`, `cacheKey` (`unique`), `results`, `expiresAt` (24-hour TTL)
    - `rate_limits`: `_id`, `bucketKey` (`unique`), `count`, `expiresAt` (window TTL)

---

## 6. Key End-to-End Workflows

### 6.1 Immediate vs. Queued Email Architecture (`email_jobs` + Vercel Cron)

- **Immediate Synchronous Emails:** Password resets, single Wedding Member invitations, and single-guest invitation sends execute synchronously via `EmailService -> ResendAdapter`.
- **Bulk Guest Invitations & Pending Reminders (up to 1,000 guests):** Sending 500–1,000 emails inside one HTTP request risks Vercel function timeouts and partial failures. Instead:

```mermaid
sequenceDiagram
    actor Admin as Admin / Manager
    participant API as Next.js API
    participant DB as MongoDB Atlas
    participant Cron as Vercel Cron (/api/internal/jobs/email)
    participant Resend as Resend API

    Admin->>API: POST /api/guests/send-reminders (or send-invites-bulk)
    API->>DB: Insert PENDING documents in email_jobs
    API-->>Admin: 202 Accepted (queued count)

    loop Every 1 minute via Vercel Cron (CRON_SECRET)
        Cron->>DB: Atomically claim 25-50 PENDING jobs (PENDING -> PROCESSING)
        Cron->>Resend: Send batch via ResendAdapter
        alt Success
            Cron->>DB: Mark job SENT + update guest.invitation timestamps
        else Failure
            Cron->>DB: Increment attempts; retry until 3 attempts, then FAILED
        end
    end
```

- **Concurrency & Crash Safety:** Claim jobs atomically (`findOneAndUpdate` setting `status: "PROCESSING"` and `lockedAt: now`); also recover stale `PROCESSING` jobs whose `lockedAt` is older than 5 minutes so overlapping cron ticks never double-send or stall.

### 6.2 Guest Invitation, Open Tracking & Zero-Login RSVP

1. **Delivery:** Member sends via email (single or queued bulk) or clicks **Share on WhatsApp** (`https://wa.me/?text=...` with `/invite/[inviteToken]`).
2. **Open Tracking:** When a guest visits `GET /invite/[token]`, the server resolves the guest, loads only active invited events for that wedding, and sets `invitation.openedAt` if currently `null`.
3. **RSVP Submission (`PUT /api/public/invite/[token]/rsvp`):**
   - Server validates `status` (`ATTENDING` | `NOT_ATTENDING`) and enforces `1 <= attendingCount <= guest.maxGuests` when attending (`0` otherwise).
   - Guests submit **one overall RSVP** covering their invited events and can revisit the same link to edit their response.
   - Protected by MongoDB rate limiting (e.g., per-IP and per-invitation buckets).

### 6.3 Private R2 Gallery Upload (Staging Key + Magic-Byte Check + Signed Reads)

All media remains in a **completely private Cloudflare R2 bucket** (`R2_PUBLIC_BASE_URL` is not used for gallery photos).

```mermaid
sequenceDiagram
    actor Guest as Guest Phone Browser
    participant App as Next.js API (Vercel)
    participant DB as MongoDB Atlas
    participant R2 as Private Cloudflare R2

    Guest->>App: Scans QR -> GET /g/{shareToken}
    App->>DB: Verify gallery.isEnabled and load READY photos
    App->>R2: Sign short-lived GET URLs for gallery photos
    App-->>Guest: Render mobile gallery + upload UI

    Guest->>App: POST /api/public/gallery/{shareToken}/upload-intent
    Note right of Guest: { mimeType, sizeBytes, albumEventId }
    App->>App: Check rate limit, guestUploadEnabled, allowlisted image MIME, size <= 15MB
    App->>DB: Insert photo (status: PENDING, uploadKey, expiresAt)
    App->>R2: Generate presigned PutObject URL for uploadKey
    App-->>Guest: { photoId, uploadUrl }

    Guest->>R2: PUT uploadUrl (binary image directly to uploadKey)
    R2-->>Guest: 200 OK

    Guest->>App: POST /api/public/gallery/{shareToken}/confirm { photoId }
    App->>R2: HeadObject(uploadKey) + GetObject Range bytes=0-15 (magic-byte check)
    App->>R2: CopyObject(uploadKey -> final objectKey with CopySourceIfMatch: ETag) + Delete uploadKey
    App->>DB: Atomically promote PENDING -> READY (objectKey = finalKey)
    App-->>Guest: 200 OK (photo visible in gallery)
```

- **Why Staging + Magic-Byte Verification:** Prevents an attacker from spoofing `Content-Type: image/jpeg` to upload arbitrary HTML/SVG/executables, and ensures unconfirmed uploads never become visible.
- **Images Only in V1:** Allowlist `image/jpeg`, `image/png`, `image/heic`, `image/heif`, `image/webp` (max `15 MB` per file). Videos are rejected in both UI and `upload-intent`.
- **Signed Downloads:** Wedding Members download originals via `/api/photos/[id]/download`, which issues a short-lived presigned `GetObjectCommand` with `ResponseContentDisposition: attachment`.

### 6.4 Event Deletion & Data Integrity

When deleting an Event (`DELETE /api/events/[id]`):

1. Return impact counts (invited guests + linked tasks, expenses, photos, vendors) for UI confirmation.
2. Inside a MongoDB multi-document transaction:
   - Pull `eventId` from `guests.invitedEventIds` and `vendors.eventIds`.
   - Set `eventId: null` on `tasks` and `expenses`, and `albumEventId: null` on `photos` (preserving financial, task, and photo records under General / Unassigned).
   - Delete the `events` document.

### 6.5 Vendor Discovery Adapter + Structured Location

- **Wedding Location:** Captured using Google Places Autocomplete (with manual city fallback) and saved as structured fields (`formattedAddress`, `city`, `state`, `country`, `latitude`, `longitude`, `googlePlaceId`).
- **Search Flow (`VendorDiscoveryAdapter`):**
  1. Default search origin comes from `wedding.location` (`latitude`/`longitude` or `city`), editable by the user.
  2. Check `vendor_search_cache` (`<city>:<category>:<query>`); return immediately if cached within 24 hours.
  3. Otherwise query Google Places API (`places:searchText`) with a strict `FieldMask` (`id`, `displayName`, `formattedAddress`, `rating`, `nationalPhoneNumber`, `websiteUri`) to minimize billing tier.
  4. **Add to My Vendors:** Copies selected fields into `vendors` (`source: "GOOGLE_PLACES"`, `externalPlaceId`) so missing details (e.g., email) can be filled in manually and internal records never depend on Google staying online.

### 6.6 Hosted Wedding Website & YouTube Livestream

- **Immutable Default Slug:** On wedding creation, generate `${brideName}-${groomName}-${YYYYMMDD}` (e.g., `akshay-princi-14022027`, suffixed `-2` on collision). Keep the slug locked after creation so editing names or dates does not break already-shared links.
- **Rendering (`/w/[slug]`):**
  - If `website.isPublished === false`, show a clean *"Wedding website is not published yet"* page (`noindex`).
  - Render one of 3 themes (`classic_indian`, `minimal_elegant`, `modern_celebration`) over the same `WeddingWebsiteDTO`.
  - Keep `website.showGallery` off by default so galleries remain invite/QR-only unless explicitly opted in.
- **YouTube Embed Validation:** Extract the 11-character `videoId` from `watch?v=`, `youtu.be/`, `live/`, or `embed/` URLs; reject other domains and render via `https://www.youtube-nocookie.com/embed/${videoId}`.

---

## 7. Security, Rate Limiting & Edge Cases

| Threat / Edge Case | Mitigation in V1 Architecture |
| :--- | :--- |
| **Brute-force on `/invite/[token]` or `/g/[token]`** | 128-bit random tokens + MongoDB `rate_limits` counters (`429 Too Many Requests`). |
| **Guest upload abuse / non-image files** | Rate limit `upload-intent`, enforce 15 MB + image allowlist, verify 16-byte magic signature before copying out of R2 staging, plus `guestUploadEnabled` kill switch. |
| **Cross-wedding data leakage (IDOR)** | `weddingId` is always derived from `membership.weddingId`; every query filters `{ _id, weddingId }`. |
| **Login / password-reset brute-force** | Rate limit `/api/auth/login`, `/api/auth/signup`, and `/api/auth/forgot-password` by IP + normalized email. |
| **Cron endpoint unauthorized trigger** | Require `Authorization: Bearer ${CRON_SECRET}` on `/api/internal/jobs/email`. |
| **CSV guest import timeouts / bad data** | Parse CSV client-side (PapaParse), preview validation errors, and submit Zod-validated JSON batches (max 500 rows/request). |
| **Currency formatting** | Store numeric INR cleanly and format via `Intl.NumberFormat('en-IN', { style: 'currency', currency: 'INR', maximumFractionDigits: 0 })` (`₹12,45,000`). |

---

## 8. Environment Variables & Deployment Topology

### Required Environment Variables (Vercel)

```text
APP_BASE_URL=https://makemymarriage.com
MONGODB_URI=mongodb+srv://...
CRON_SECRET=...

R2_ACCOUNT_ID=...
R2_ACCESS_KEY_ID=...
R2_SECRET_ACCESS_KEY=...
R2_BUCKET_NAME=makemymarriage-media

RESEND_API_KEY=re_...
EMAIL_FROM=invitations@makemymarriage.com

GOOGLE_PLACES_API_KEY=...
```

### Cloudflare R2 CORS & Lifecycle Policy

- Configure R2 bucket CORS to allow `PUT` and `GET` from `APP_BASE_URL` (and localhost in dev), exposing `ETag` and allowing `Content-Type`.
- Configure an R2 lifecycle rule on the `staging/` prefix to automatically expire unconfirmed objects after 24 hours so abandoned uploads never accumulate storage cost.

### Observability & Health Checks

- **`GET /api/health`:** Executes `db.command({ ping: 1 })` against MongoDB Atlas (`200` / `503`).
- **Structured Logging:** Log `requestId`, `route`, `weddingId`, `operation`, and error details to Vercel Logs (never log passwords, session tokens, or guest/gallery capability tokens).
- **Analytics & Monitoring:** Track PRD Section 15 metrics directly from DB timestamps (`invitation.sentAt`, `invitation.openedAt`, `rsvp.respondedAt`, `photos.createdAt`) and add Sentry in Phase 7 for production error tracking.

---

## 9. Critical Security & Isolation Verification Checklist

Automated tests before V1 launch must explicitly assert:

1. Wedding A Admin/Manager cannot read or mutate Wedding B events, tasks, guests, expenses, vendors, or photos.
2. `MANAGER` cannot invite, remove, or change roles of Wedding Members (`403 Forbidden`).
3. Removing or demoting the final `ADMIN` fails with `409 Conflict`.
4. Invited user already belonging to another wedding cannot accept a second wedding invitation (`409 Conflict`).
5. Guest token from Guest A cannot read or update Guest B's invitation or RSVP.
6. Guest RSVP submission exceeding `guest.maxGuests` is rejected server-side (`400 Bad Request`).
7. Invalid/disabled `gallery.shareToken` or `guestUploadEnabled: false` rejects `upload-intent` and `confirm`.
8. Non-image or magic-byte-spoofed files in R2 staging fail `confirm` and are never marked `READY`.
9. Expired or already-used password reset and member invite tokens are rejected.

---

## 10. Architectural Decisions (ADRs) & Explicit V1 Exclusions

### Key ADRs

- **ADR-01 Modular Monolith:** Single Next.js App Router deployment; no microservices or separate Express/NestJS server.
- **ADR-02 MongoDB Atlas + Mongoose:** Separate `weddingId`-indexed collections (no unbounded embedded arrays); transactions used for multi-write invariants (wedding creation, invite acceptance, member removal, event delete cascade, final-admin check).
- **ADR-03 Custom Auth + Opaque MongoDB Sessions:** `crypto.scrypt` + SHA-256 session hashes; instant revocation without external auth SaaS.
- **ADR-04 Private R2 + Staging-Key Copy Flow:** Presigned direct uploads + magic-byte inspection + signed reads; zero image binaries in MongoDB or Vercel payloads.
- **ADR-05 MongoDB + Vercel Cron Email Queue:** `email_jobs` collection processed in 25–50 email batches; avoids Redis/BullMQ for V1 scale.
- **ADR-06 Google Places with 24h TTL Cache:** Provider isolated behind `VendorDiscoveryAdapter` with `FieldMask` cost minimization.

### Explicitly Excluded from V1

- Microservices, separate Node/Express API server, GraphQL
- Redis, BullMQ, Kafka, RabbitMQ, dedicated worker servers
- WebSockets, Server-Sent Events, real-time collaborative cursors
- Kubernetes, Docker production clusters, custom load balancers
- Third-party auth SaaS (Clerk, Auth0, Better Auth) and signup email verification
- Video uploads, photo moderation queues, and custom image-transcoding servers

---

## 11. Alignment with PRD Release Phases

| PRD Phase | Technical Deliverables in This Architecture |
| :--- | :--- |
| **Phase 1: Foundation** | Next.js App Router scaffold, Mongoose singleton + index bootstrap, `scrypt` auth, opaque `sessions`, `weddings` (structured location + immutable slug) + `memberships` (Rule 1), `member_invites` via Resend, Dashboard shell. |
| **Phase 2: Planning** | `events` CRUD + transactional delete cascade, `tasks` CRUD + filters + member-removal unassignment. |
| **Phase 3: Guests** | `guests` CRUD + client-parsed CSV import, 128-bit `inviteToken` generation, `/invite/[token]` SSR + open tracking + RSVP endpoint, `email_jobs` + Vercel Cron batch delivery, `wa.me` share links. |
| **Phase 4: Financial & Vendors** | `expenses` CRUD + MongoDB aggregation by category (`en-IN` INR formatting), `vendors` CRUD, `GooglePlacesAdapter` + `vendor_search_cache`. |
| **Phase 5: Wedding Experience** | `/w/[slug]` SSR with 3 themes, publish toggle, YouTube URL parser + `youtube-nocookie` embed. |
| **Phase 6: Memories** | Private R2 staging presigned `upload-intent` + 16-byte magic check + `CopyObject` confirm, signed `GET` gallery rendering, `/g/[token]` mobile-first gallery & upload, album filtering, client-side QR download/print view. |
| **Phase 7: Production Readiness** | MongoDB rate limiter, R2 CORS + `staging/` 24h lifecycle rule, Zod validation audit, `noindex` headers, security/isolation test checklist, Sentry + `/api/health`. |
