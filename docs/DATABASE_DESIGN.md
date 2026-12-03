# Make My Marriage — Database Design Document

**Version:** V1  
**Status:** Approved for Implementation  
**References:** [PRD.md](./PRD.md) | [SYSTEM_DESIGN.md](./SYSTEM_DESIGN.md)  
**Database Engine:** MongoDB Atlas (Managed Replica Set)  
**ODM & Validation:** Mongoose + Zod  

---

## 1. Database Architecture Principles

1. **Wedding-Scoped Multi-Tenancy:** `Wedding` is the root tenant boundary (PRD Rule 5). Every wedding-owned collection carries a required, indexed `weddingId` (`ObjectId`). Every repository method requires `weddingId` explicitly and filters by `{ _id, weddingId }`.
2. **Flat Referenced Collections (No Unbounded Embedded Arrays):** Entities that scale per wedding (`events`, `tasks`, `guests`, `expenses`, `vendors`, `photos`, `email_jobs`) live in their own collections rather than inside the `weddings` document. This keeps documents small, avoids MongoDB's 16 MB limit, and enables clean pagination and targeted updates.
3. **Database-Enforced Invariants:** Critical rules—such as **1 user = 1 wedding** (`memberships.userId` unique index), unique normalized emails, unique website slugs, unique tokens, and single active pending invite per `(weddingId, emailNormalized)`—are enforced via MongoDB unique/partial indexes rather than application checks alone.
4. **Transactions Only for Multi-Document Invariants:** MongoDB Atlas runs as a replica set, supporting multi-document ACID transactions. Use transactions specifically for coupled writes (wedding creation, invite acceptance, member removal, event/vendor deletion cascades, and final-admin protection).
5. **Serverless Connection Reuse:** Cache the `mongoose.connect()` promise on `globalThis` (`src/lib/db/mongoose.ts`) with `autoIndex: false` in production; sync indexes explicitly via a deployment/CLI script (`scripts/sync-indexes.ts`).
6. **Minor-Unit Integer Currency (Paise):** Store monetary values (`amountPaise`, `agreedCostPaise`) as non-negative safe integers in paise (`₹1,234.50` = `123450`) to eliminate floating-point arithmetic bugs.
7. **Timezone-Safe Dates:** Store the primary `weddingDate` as a date-only string (`YYYY-MM-DD`) alongside `timeZone` (default `"Asia/Kolkata"`), and store event `startsAt`/`endsAt` as UTC `Date`s rendered in `wedding.timeZone`.

---

## 2. Entity-Relationship Overview

```mermaid
erDiagram
    USERS ||--o{ SESSIONS : "has active"
    USERS ||--o{ PASSWORD_RESETS : "requests"
    USERS ||--o| MEMBERSHIPS : "belongs to at most 1 (Rule 1)"
    WEDDINGS ||--|{ MEMBERSHIPS : "managed by"
    WEDDINGS ||--o{ MEMBER_INVITES : "sends"
    WEDDINGS ||--o{ EVENTS : "schedules"
    WEDDINGS ||--o{ TASKS : "tracks"
    WEDDINGS ||--o{ GUESTS : "invites"
    WEDDINGS ||--o{ EXPENSES : "records"
    WEDDINGS ||--o{ VENDORS : "hires"
    WEDDINGS ||--o{ PHOTOS : "stores metadata"
    WEDDINGS ||--o{ EMAIL_JOBS : "queues"

    EVENTS ||--o{ TASKS : "optional link"
    USERS ||--o{ TASKS : "optional assignee"
    EVENTS ||--o{ EXPENSES : "optional link"
    VENDORS ||--o{ EXPENSES : "optional link"
    EVENTS ||--o{ PHOTOS : "optional album"
    GUESTS ||--o{ EMAIL_JOBS : "target of"
    EVENTS }o--o{ GUESTS : "invitedEventIds"
    EVENTS }o--o{ VENDORS : "eventIds"
```

---

## 3. Mongoose Connection & Global Schema Conventions

### Connection Settings (`src/lib/db/mongoose.ts`)

- Cache `{ conn, promise }` on `globalThis`.
- Recommended options for Vercel + MongoDB Atlas:
  - `bufferCommands: false` (fail fast if DB is unreachable rather than hanging serverless invocations)
  - `maxPoolSize: 10` (prevents connection spikes across concurrent Vercel lambdas)
  - `serverSelectionTimeoutMS: 5000`
  - `socketTimeoutMS: 20000`
  - `autoIndex: process.env.NODE_ENV !== "production"`

### Common Schema Conventions

- `timestamps: true` on domain entities (`createdAt`, `updatedAt`).
- `strict: "throw"` on Mongoose schemas so unexpected fields fail loudly in development/tests.
- Readable string enums (e.g., `"IN_PROGRESS"`, `"ATTENDING"`) rather than numeric codes.
- Phone numbers stored as `String` (preserves `+91` and leading zeros).
- Exclude sensitive tokens/hashes from default projections (`select: false` on `users.passwordHash`, `guests.inviteToken`, and `member_invites.tokenHash`).

---

## 4. Collection Specifications & Indexes

### 4.1 `users` (Model: `User`)

Stores authenticated Wedding Members (never guests).

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Primary key |
| `name` | `String` | Required, trimmed, `2..100` chars | Display name |
| `email` | `String` | Required, trimmed | Original casing retained for display |
| `emailNormalized` | `String` | Required, lowercase, trimmed | Used for uniqueness & login lookup (no Gmail dot-stripping) |
| `passwordHash` | `String` | Required, `select: false` | `scrypt` format: `scrypt$<saltHex>$<hashHex>` |
| `createdAt`, `updatedAt` | `Date` | Auto | Mongoose timestamps |

**Indexes:**
- `{ emailNormalized: 1 }` — `unique: true`

---

### 4.2 `sessions` (Model: `Session`)

Stores opaque server-side session hashes for instant revocation.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `tokenHash` | `String` | Required | `SHA-256` hex of 32-byte cookie token |
| `userId` | `ObjectId` | Required, ref `User` | Session owner |
| `lastUsedAt` | `Date \| null` | Default `null` | Optionally updated on session activity |
| `expiresAt` | `Date` | Required | Default `+30 days` from login |
| `createdAt` | `Date` | Required, default `Date.now` | |

**Indexes:**
- `{ tokenHash: 1 }` — `unique: true` (per-request session authentication)
- `{ userId: 1 }` — (revoke all sessions on password reset or member removal)
- `{ expiresAt: 1 }` — `expireAfterSeconds: 0` (MongoDB TTL auto-cleanup)

---

### 4.3 `password_resets` (Model: `PasswordReset`)

Single-use password reset tokens.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `tokenHash` | `String` | Required | `SHA-256` hex of reset token |
| `userId` | `ObjectId` | Required, ref `User` | |
| `usedAt` | `Date \| null` | Default `null` | Set atomically on consumption |
| `expiresAt` | `Date` | Required | `+1 hour` from request |
| `createdAt` | `Date` | Required, default `Date.now` | |

**Indexes:**
- `{ tokenHash: 1 }` — `unique: true`
- `{ userId: 1 }`
- `{ expiresAt: 1 }` — `expireAfterSeconds: 0` (TTL cleanup)

---

### 4.4 `weddings` (Model: `Wedding`)

Root tenant entity around which all workspace data revolves.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | Tenant `weddingId` |
| `brideName` | `String` | Required, trimmed, `1..80` chars | |
| `groomName` | `String` | Required, trimmed, `1..80` chars | |
| `title` | `String` | Optional, default `${brideName} & ${groomName}` | Display header |
| `description` | `String \| null` | Optional, max `1000` chars | |
| `weddingDate` | `String` | Required, `"YYYY-MM-DD"` | Date-only string prevents UTC day-shift bugs |
| `timeZone` | `String` | Required, default `"Asia/Kolkata"` | IANA timezone for event rendering & countdown |
| `coverPhotoKey` | `String \| null` | Default `null` | Private R2 key (`weddings/{weddingId}/covers/...`) |
| `location` | `Object` | Required | Structured location subdocument |
| `location.formattedAddress` | `String` | Required, trimmed | Human-readable city/location |
| `location.city` | `String \| null` | Optional, trimmed | Default city for Vendor Discovery |
| `location.state` | `String \| null` | Optional | |
| `location.country` | `String \| null` | Optional, default `"India"` | |
| `location.latitude` | `Number \| null` | Optional | Google Places origin |
| `location.longitude` | `Number \| null` | Optional | Google Places origin |
| `location.googlePlaceId` | `String \| null` | Optional | |
| `website` | `Object` | Required | Embedded 1:1 website config |
| `website.slug` | `String` | Required, lowercase | Immutable default `bride-groom-YYYYMMDD` |
| `website.theme` | `String` | Enum: `"classic_indian" \| "minimal_elegant" \| "modern_celebration"`, default `"classic_indian"` | |
| `website.isPublished` | `Boolean` | Default `false` | |
| `website.welcomeMessage` | `String \| null` | Optional, max `1000` chars | |
| `website.showGallery` | `Boolean` | Default `false` | Opt-in website gallery section |
| `gallery` | `Object` | Required | Embedded 1:1 gallery config |
| `gallery.shareToken` | `String` | Required, 22 chars `base64url` | Stable secret token stored to render QR/URL `/g/[token]` anytime |
| `gallery.isEnabled` | `Boolean` | Default `true` | Master gallery visibility switch |
| `gallery.guestUploadEnabled` | `Boolean` | Default `true` | Guest upload kill switch |
| `livestream` | `Object` | Default `{}` | Embedded 1:1 livestream config |
| `livestream.youtubeUrl` | `String \| null` | Default `null` | Original validated URL |
| `livestream.videoId` | `String \| null` | Default `null` | 11-char YouTube ID for `youtube-nocookie` embed |
| `createdBy` | `ObjectId` | Required, ref `User` | Creator user |
| `deletedAt` | `Date \| null` | Default `null` | Soft-delete safeguard against catastrophic accidental deletion |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ "website.slug": 1 }` — `unique: true` (public website lookup `/w/[slug]`)
- `{ "gallery.shareToken": 1 }` — `unique: true` (public QR gallery lookup `/g/[token]`)
- `{ createdAt: -1 }`

---

### 4.5 `memberships` (Model: `Membership`)

Links Users to their single Wedding and Role.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `userId` | `ObjectId` | Required, ref `User` | |
| `role` | `String` | Required, enum `"ADMIN" \| "MANAGER"` | |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ userId: 1 }` — `unique: true` (**hard DB enforcement of PRD Rule 1: max 1 wedding per user**)
- `{ weddingId: 1, userId: 1 }` — `unique: true`
- `{ weddingId: 1, role: 1 }` — (list members & count remaining `ADMIN`s)

---

### 4.6 `member_invites` (Model: `MemberInvite`)

Pending and historical invitations for family members/friends to join a Wedding.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `email` | `String` | Required, trimmed | Display email |
| `emailNormalized` | `String` | Required, lowercase, trimmed | Target invitee email |
| `role` | `String` | Required, enum `"ADMIN" \| "MANAGER"` | Role granted on acceptance |
| `tokenHash` | `String` | Required, `select: false` | `SHA-256` of 32-byte invite token |
| `invitedBy` | `ObjectId` | Required, ref `User` | Admin who sent invite |
| `status` | `String` | Enum: `"PENDING" \| "ACCEPTED" \| "REVOKED"`, default `"PENDING"` | Expiry derived via `expiresAt < now` |
| `expiresAt` | `Date` | Required | `+7 days` from creation |
| `acceptedByUserId` | `ObjectId \| null` | Default `null` | Audit link |
| `acceptedAt` | `Date \| null` | Default `null` | |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ tokenHash: 1 }` — `unique: true` (invite lookup on `/accept-invite`)
- `{ weddingId: 1, emailNormalized: 1 }` — `unique: true`, `partialFilterExpression: { status: "PENDING" }` (at most one active pending invite per email per wedding)
- `{ weddingId: 1, status: 1, createdAt: -1 }` — (display pending invites in Settings)

---

### 4.7 `events` (Model: `Event`)

Multiple wedding ceremonies/functions per wedding.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `name` | `String` | Required, trimmed, `1..100` chars | e.g. `"Haldi"`, `"Sangeet"` |
| `type` | `String` | Enum: `"ROKA" \| "ENGAGEMENT" \| "MEHENDI" \| "HALDI" \| "SANGEET" \| "COCKTAIL" \| "WEDDING" \| "RECEPTION" \| "CUSTOM"` | |
| `startsAt` | `Date` | Required | UTC start timestamp, rendered in `wedding.timeZone` |
| `endsAt` | `Date \| null` | Optional | UTC end timestamp |
| `venueName` | `String \| null` | Optional, max `150` chars | |
| `address` | `String \| null` | Optional, max `400` chars | |
| `mapUrl` | `String \| null` | Optional, validated `http(s)` URL | Used on wedding website |
| `description` | `String \| null` | Optional, max `1000` chars | |
| `dressCode` | `String \| null` | Optional, max `150` chars | |
| `coverPhotoKey` | `String \| null` | Default `null` | Private R2 key (`weddings/{weddingId}/events/...`) |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ weddingId: 1, startsAt: 1 }` — (chronological itinerary, dashboard upcoming events, public website schedule)

---

### 4.8 `tasks` (Model: `Task`)

Wedding planning tasks assigned to Wedding Members and optionally tied to an Event.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `title` | `String` | Required, trimmed, `1..150` chars | |
| `description` | `String \| null` | Optional, max `1000` chars | |
| `assignedMemberId` | `ObjectId \| null` | Ref `User`, default `null` | Null = Unassigned (cleared on member removal) |
| `eventId` | `ObjectId \| null` | Ref `Event`, default `null` | Cleared on event deletion |
| `dueDate` | `Date \| null` | Default `null` | Used for upcoming tasks widget |
| `priority` | `String` | Enum: `"LOW" \| "MEDIUM" \| "HIGH"`, default `"MEDIUM"` | |
| `status` | `String` | Enum: `"TODO" \| "IN_PROGRESS" \| "COMPLETED"`, default `"TODO"` | |
| `completedAt` | `Date \| null` | Default `null` | Set when `status` transitions to `"COMPLETED"` |
| `createdBy` | `ObjectId` | Required, ref `User` | |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ weddingId: 1, status: 1, dueDate: 1 }` — (All Tasks, Completed Tasks, Dashboard upcoming incomplete tasks)
- `{ weddingId: 1, assignedMemberId: 1, status: 1, dueDate: 1 }` — (My Tasks view & member removal cleanup)
- `{ weddingId: 1, eventId: 1 }` — (filter by event & event deletion unlink)

---

### 4.9 `guests` (Model: `Guest`)

Represents one invitation unit (individual or family household, up to `maxGuests` attendees).

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `name` | `String` | Required, trimmed, `1..120` chars | e.g. `"Rajesh Sharma"` |
| `email` | `String \| null` | Optional, trimmed | Null allowed (WhatsApp-only guests) |
| `emailNormalized` | `String \| null` | Optional, lowercase, trimmed | Not globally unique (households may share email) |
| `phone` | `String \| null` | Optional, trimmed | Stored as `String` |
| `maxGuests` | `Number` | Integer `>= 1`, default `1` | Hard cap enforced on RSVP |
| `invitedEventIds` | `ObjectId[]` | Default `[]`, refs `Event` | Events visible on guest's invitation |
| `inviteToken` | `String` | Required, 22 chars `base64url`, `select: false` | Stable sharing exception: excluded from default CRUD reads/logs; projected explicitly for email/WhatsApp sharing |
| `invitation` | `Object` | Default `{ reminderCount: 0 }` | |
| `invitation.sentAt` | `Date \| null` | Default `null` | First email send timestamp |
| `invitation.lastSentAt` | `Date \| null` | Default `null` | Most recent email send/resend |
| `invitation.openedAt` | `Date \| null` | Default `null` | First visit to `/invite/[token]` |
| `invitation.lastReminderAt` | `Date \| null` | Default `null` | Most recent RSVP reminder |
| `invitation.reminderCount` | `Number` | Integer `>= 0`, default `0` | Total reminders sent |
| `rsvp` | `Object` | Default `{ status: "PENDING", attendingCount: 0 }` | |
| `rsvp.status` | `String` | Enum: `"PENDING" \| "ATTENDING" \| "NOT_ATTENDING"`, default `"PENDING"` | |
| `rsvp.attendingCount` | `Number` | Integer `0..maxGuests`, default `0` | `0` if `PENDING`/`NOT_ATTENDING`; `1..maxGuests` if `ATTENDING` |
| `rsvp.respondedAt` | `Date \| null` | Default `null` | First RSVP timestamp |
| `rsvp.updatedAt` | `Date \| null` | Default `null` | Last RSVP edit timestamp |
| `notes` | `String \| null` | Optional, max `500` chars | |
| `__v` | `Number` | Mongoose version key | Used for optimistic concurrency on RSVP updates |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ inviteToken: 1 }` — `unique: true` (public `/invite/[token]` resolution)
- `{ weddingId: 1, "rsvp.status": 1, name: 1 }` — (guest list filtering, RSVP counts, pending reminders)
- `{ weddingId: 1, name: 1 }` — (sorted guest list pagination)
- `{ weddingId: 1, invitedEventIds: 1 }` — (multikey index for event filter & event deletion `$pull`)
- `{ weddingId: 1, emailNormalized: 1 }` — `partialFilterExpression: { emailNormalized: { $type: "string" } }` (CSV import dedupe checks)

---

### 4.10 `expenses` (Model: `Expense`)

Tracks committed or spent wedding expenses (no budgets or variance).

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `title` | `String` | Required, trimmed, `1..150` chars | |
| `amountPaise` | `Number` | Required, integer `>= 0` | Minor units (`₹1,234.50` = `123450`) |
| `currency` | `String` | Required, enum `["INR"]`, default `"INR"` | Explicit currency tag |
| `expenseDate` | `Date` | Required | |
| `category` | `String` | Enum: `"VENUE" \| "CATERING" \| "PHOTOGRAPHY" \| "VIDEOGRAPHY" \| "DECORATION" \| "CLOTHING" \| "JEWELLERY" \| "ENTERTAINMENT" \| "INVITATIONS" \| "GIFTS" \| "TRAVEL" \| "MAKEUP" \| "MISCELLANEOUS"` | |
| `eventId` | `ObjectId \| null` | Ref `Event`, default `null` | Cleared on event deletion |
| `vendorId` | `ObjectId \| null` | Ref `Vendor`, default `null` | Cleared on vendor deletion |
| `notes` | `String \| null` | Optional, max `500` chars | |
| `createdBy` | `ObjectId` | Required, ref `User` | |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ weddingId: 1, expenseDate: -1, _id: -1 }` — (paginated expense list)
- `{ weddingId: 1, category: 1, expenseDate: -1 }` — (category filtering & aggregation)
- `{ weddingId: 1, eventId: 1 }` — (event filter & unlink)
- `{ weddingId: 1, vendorId: 1 }` — (vendor filter & unlink)

---

### 4.11 `vendors` (Model: `Vendor`)

Application-owned vendor records in **My Vendors**.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `name` | `String` | Required, trimmed, `1..150` chars | |
| `category` | `String` | Enum: `"PHOTOGRAPHER" \| "VIDEOGRAPHER" \| "VENUE" \| "CATERER" \| "DECORATOR" \| "DJ" \| "MAKEUP_ARTIST" \| "MEHENDI_ARTIST" \| "PANDIT" \| "CHOREOGRAPHER" \| "FLORIST" \| "WEDDING_PLANNER" \| "TRANSPORT" \| "OTHER"` | |
| `contactPerson` | `String \| null` | Optional | |
| `phone` | `String \| null` | Optional | Stored as `String` |
| `email` | `String \| null` | Optional, lowercase | Often added manually after Google Places import |
| `address` | `String \| null` | Optional | |
| `website` | `String \| null` | Optional, validated `http(s)` URL | |
| `agreedCostPaise` | `Number \| null` | Optional, integer `>= 0` | Minor units (paise) |
| `eventIds` | `ObjectId[]` | Default `[]`, refs `Event` | |
| `notes` | `String \| null` | Optional, max `1000` chars | |
| `source` | `String` | Enum: `"MANUAL" \| "GOOGLE_PLACES"`, default `"MANUAL"` | |
| `externalPlaceId` | `String \| null` | Default `null` | Google `place.id` |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ weddingId: 1, category: 1, name: 1 }` — (vendor list & category filter)
- `{ weddingId: 1, eventIds: 1 }` — (event deletion `$pull`)
- `{ weddingId: 1, externalPlaceId: 1 }` — `unique: true`, `partialFilterExpression: { externalPlaceId: { $type: "string" } }` (prevents duplicate imports of the same Google Place)

---

### 4.12 `photos` (Model: `Photo`)

Metadata for wedding gallery photos stored in private Cloudflare R2. Uses staging keys, `DELETED` tombstones, and atomic `PENDING -> READY` promotion to eliminate upload race conditions.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `uploadKey` | `String` | Required | Server-issued staging R2 key: `staging/{weddingId}/{photoId}` |
| `objectKey` | `String` | Required | Set to `uploadKey` while `PENDING`; replaced atomically with `weddings/{weddingId}/gallery/{photoId}.{ext}` on `READY` |
| `albumEventId` | `ObjectId \| null` | Ref `Event`, default `null` | `null` = `Other / Wedding Memories` |
| `uploadedByType` | `String` | Required, enum `"MEMBER" \| "GUEST"` | |
| `uploadedByUserId` | `ObjectId \| null` | Ref `User`, default `null` | Null for guest uploads |
| `mimeType` | `String` | Enum: `"image/jpeg" \| "image/png" \| "image/heic" \| "image/heif" \| "image/webp"` | Verified by 16-byte magic signature |
| `sizeBytes` | `Number` | Integer `1..15728640` (15 MB) | Verified via R2 `HeadObject` |
| `etag` | `String \| null` | Default `null` | R2 ETag pinned during `CopyObject` |
| `status` | `String` | Enum: `"PENDING" \| "READY" \| "DELETED"`, default `"PENDING"` | Only `READY` rows enter gallery queries; `DELETED` tombstones prevent late confirms from resurrecting deleted photos |
| `expiresAt` | `Date` | Required | Presigned PUT URL / confirmation window expiry |
| `deletedAt` | `Date \| null` | Default `null` | Set when marked `DELETED` |
| `createdAt`, `updatedAt` | `Date` | Auto | `createdAt` is the stable gallery pagination key |

**Indexes:**
- `{ uploadKey: 1 }` — `unique: true`
- `{ objectKey: 1 }` — `unique: true`
- `{ weddingId: 1, status: 1, createdAt: -1, _id: -1 }` — (keyset cursor pagination for full gallery)
- `{ weddingId: 1, status: 1, albumEventId: 1, createdAt: -1, _id: -1 }` — (keyset cursor pagination per event album)

> **Note:** Do **not** attach a MongoDB TTL index that drops `PENDING` `photos` documents before an R2 reconciliation process can inspect unconfirmed keys; instead, pair a 24-hour R2 lifecycle rule on `staging/` with future orphan reconciliation on `PENDING` rows.

---

### 4.13 `email_jobs` (Model: `EmailJob`)

MongoDB-backed queue for bulk guest invitations and RSVP reminders processed by Vercel Cron.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `weddingId` | `ObjectId` | Required, ref `Wedding` | |
| `guestId` | `ObjectId` | Required, ref `Guest` | |
| `toEmail` | `String` | Required, lowercase | Snapshot at enqueue time |
| `type` | `String` | Required, enum `"GUEST_INVITE" \| "RSVP_REMINDER"` | |
| `batchId` | `String \| null` | Optional | Groups bulk send campaigns for progress counts |
| `idempotencyKey` | `String` | Required | e.g., `${guestId}:${type}:${batchId}` (prevents duplicate enqueue) |
| `status` | `String` | Enum: `"PENDING" \| "PROCESSING" \| "SENT" \| "FAILED" \| "CANCELLED"`, default `"PENDING"` | |
| `attempts` | `Number` | Default `0` | |
| `maxAttempts` | `Number` | Default `3` | Stops retrying at 3 |
| `nextAttemptAt` | `Date` | Required, default `Date.now` | Supports backoff (`+5m`, `+30m`) |
| `lockedAt` | `Date \| null` | Default `null` | Used for stale lock recovery (> 10 mins) |
| `lockId` | `String \| null` | Default `null` | Per-invocation worker UUID |
| `lastAttemptAt` | `Date \| null` | Default `null` | |
| `sentAt` | `Date \| null` | Default `null` | |
| `providerMessageId` | `String \| null` | Default `null` | Resend message ID for tracing |
| `errorMessage` | `String \| null` | Default `null` | Last Resend error message |
| `finishedAt` | `Date \| null` | Default `null` | Set on `SENT`, `FAILED`, or `CANCELLED` for 30-day TTL cleanup |
| `createdAt`, `updatedAt` | `Date` | Auto | |

**Indexes:**
- `{ idempotencyKey: 1 }` — `unique: true`
- `{ status: 1, nextAttemptAt: 1, createdAt: 1 }` — (claim due `PENDING` jobs oldest-first)
- `{ status: 1, lockedAt: 1 }` — (reclaim stale `PROCESSING` locks)
- `{ weddingId: 1, status: 1 }` — (campaign overview)
- `{ batchId: 1, status: 1 }` — (bulk campaign progress counts)
- `{ guestId: 1, status: 1 }` — (cancel pending jobs when guest is deleted)
- `{ finishedAt: 1 }` — `expireAfterSeconds: 2592000` (auto-prune finished jobs after 30 days)

---

### 4.14 `vendor_search_cache` (Model: `VendorSearchCache`)

Caches Google Places responses to reduce latency and billing cost.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `cacheKey` | `String` | Required | Normalized `sha256(city\|lat\|lng\|category\|query)` |
| `results` | `Mixed[]` | Required | Normalized `DiscoveredVendorDTO[]` |
| `expiresAt` | `Date` | Required | `+24 hours` |
| `createdAt` | `Date` | Default `Date.now` | |

**Indexes:**
- `{ cacheKey: 1 }` — `unique: true`
- `{ expiresAt: 1 }` — `expireAfterSeconds: 0` (24-hour TTL)

---

### 4.15 `rate_limits` (Model: `RateLimit`)

Stateless fixed-window rate limiter for Vercel serverless endpoints.

| Field | Type | Constraints / Default | Notes |
| :--- | :--- | :--- | :--- |
| `_id` | `ObjectId` | Auto | |
| `bucketKey` | `String` | Required | HMAC key of `route:identifier:windowStart` |
| `count` | `Number` | Required, default `1` | Atomic `$inc` |
| `expiresAt` | `Date` | Required | Window end + buffer |

**Indexes:**
- `{ bucketKey: 1 }` — `unique: true`
- `{ expiresAt: 1 }` — `expireAfterSeconds: 0` (TTL cleanup)

---

## 5. Multi-Document Transactions & Atomic State Transitions

### 5.1 Create Wedding + Initial Admin (`WeddingService.createWedding`)

Inside `mongoose.startSession()` + `withTransaction()`:
1. Check `Membership.exists({ userId })` — if true, abort with `409 Conflict` (Rule 1).
2. Generate immutable `website.slug` (`brideName-groomName-YYYYMMDD`, suffixed `-2`, `-3` on collision) and 22-char `gallery.shareToken`.
3. Insert `Wedding` document (`deletedAt: null`).
4. Insert `Membership` (`weddingId`, `userId`, `role: "ADMIN"`). Duplicate `userId` (`E11000`) aborts cleanly.

### 5.2 Accept Member Invitation (`MembershipService.acceptInvite`)

Inside `withTransaction()`:
1. Load `MemberInvite` matching `tokenHash` with `status: "PENDING"` and `expiresAt > now`.
2. Verify user account (either create `User` for invited email, or verify signed-in `User.emailNormalized === invite.emailNormalized`).
3. Verify no existing `Membership` for `userId` (`E11000` on `memberships.userId` prevents race conditions).
4. Insert `Membership` (`weddingId: invite.weddingId`, `userId`, `role: invite.role`).
5. Atomically update `MemberInvite` (`status: "ACCEPTED"`, `acceptedByUserId`, `acceptedAt`).

### 5.3 Remove / Demote Member (`MembershipService.removeMember` / `updateRole`)

Inside `withTransaction()`:
1. Load target `Membership` by `{ _id: memberId, weddingId }`.
2. If target `role === "ADMIN"` and action is removal or demotion to `MANAGER`, run `Membership.countDocuments({ weddingId, role: "ADMIN" })`. If `<= 1`, abort with `409 Conflict` (*"A wedding must have at least one Admin"*).
3. On removal:
   - Delete `Membership`.
   - Delete all `Session` documents for `target.userId` (immediate logout).
   - `Task.updateMany({ weddingId, assignedMemberId: target.userId }, { $set: { assignedMemberId: null } })` (tasks become Unassigned).

### 5.4 Event Deletion Cascade (`EventService.deleteEvent`)

Inside `withTransaction()`:
1. `Guest.updateMany({ weddingId, invitedEventIds: eventId }, { $pull: { invitedEventIds: eventId } })`
2. `Vendor.updateMany({ weddingId, eventIds: eventId }, { $pull: { eventIds: eventId } })`
3. `Task.updateMany({ weddingId, eventId }, { $set: { eventId: null } })`
4. `Expense.updateMany({ weddingId, eventId }, { $set: { eventId: null } })`
5. `Photo.updateMany({ weddingId, albumEventId: eventId }, { $set: { albumEventId: null } })`
6. `Event.deleteOne({ _id: eventId, weddingId })`

### 5.5 Vendor Deletion Cascade (`VendorService.deleteVendor`)

Inside `withTransaction()`:
1. `Expense.updateMany({ weddingId, vendorId }, { $set: { vendorId: null } })`
2. `Vendor.deleteOne({ _id: vendorId, weddingId })`

### 5.6 Atomic RSVP Update (`InvitationService.submitRsvp`)

Prevents lost updates or invalid capacity when an organiser edits `maxGuests` concurrently with a guest submitting an RSVP:

- Condition on `{ _id: guest._id, weddingId: guest.weddingId, inviteToken, __v: guest.__v, ...(status === "ATTENDING" ? { maxGuests: { $gte: attendingCount } } : {}) }`.
- Atomically `$set` `rsvp.status`, `rsvp.attendingCount`, `rsvp.updatedAt`, `rsvp.respondedAt` (preserving first `respondedAt` when already set), and `$inc: { __v: 1 }`.
- If the conditional update returns `null`, re-check to distinguish `404` (invalid token), `400` (`attendingCount > maxGuests`), or `409` (concurrent edit conflict).

### 5.7 Atomic Photo Confirmation & Tombstone Deletion (`GalleryService`)

- **Confirm (`confirmUpload`):**
  1. Verify `Photo` exists for `{ _id: photoId, weddingId }` and `status === "PENDING"` (reject `DELETED` or non-existent).
  2. Read R2 `HeadObject(uploadKey)` + `GetObject` range `bytes=0-15` to verify length, MIME, and magic bytes.
  3. Copy staging object to a distinct final key `weddings/{weddingId}/gallery/{photoId}-{copyNonce}.{ext}` with `CopySourceIfMatch: etag`.
  4. Atomically run `Photo.findOneAndUpdate({ _id: photoId, weddingId, status: "PENDING" }, { $set: { status: "READY", objectKey: finalKey, sizeBytes, etag } })`.
  5. If the update returns `null` (lost race to concurrent confirm or photo was deleted), delete the newly copied `finalKey` from R2. Otherwise best-effort delete `uploadKey` from R2.
- **Delete (`deletePhoto`):**
  1. Delete `objectKey` (and `uploadKey` if different) from R2 first so storage never leaks deleted content.
  2. Update `Photo` to `{ status: "DELETED", deletedAt: now }` tombstone rather than removing the row, preventing in-flight confirmations from resurrecting it.

### 5.8 Atomic Email Job Claim (`EmailJobService.claimBatch`)

Loop up to `batchSize` (25–50) calling `EmailJob.findOneAndUpdate`:
```ts
{
  $or: [
    { status: "PENDING", nextAttemptAt: { $lte: now } },
    { status: "PROCESSING", lockedAt: { $lt: lockTimeout } },
  ],
},
{
  $set: { status: "PROCESSING", lockedAt: now, lockId, lastAttemptAt: now },
  $inc: { attempts: 1 },
},
{ sort: { nextAttemptAt: 1, createdAt: 1 }, new: true }
```
- On success: set `status: "SENT"`, `sentAt: now`, `finishedAt: now`, `providerMessageId`, and update `Guest.invitation` (`sentAt` / `lastSentAt` / `lastReminderAt` / `$inc: { reminderCount: 1 }`).
- On failure: if `attempts >= maxAttempts` (3), set `status: "FAILED"` and `finishedAt: now`; otherwise revert to `status: "PENDING"`, clear `lockedAt`/`lockId`, and schedule `nextAttemptAt` (`+5 min` after attempt 1, `+30 min` after attempt 2).

---

## 6. Key Read & Aggregation Queries

### 6.1 Wedding Dashboard (`DashboardService.getSummary`)

Run parallel indexed queries scoped by `weddingId` (and `deletedAt: null` on `Wedding`):

1. **Counts & Sums:**
   - `Event.countDocuments({ weddingId })`
   - `Vendor.countDocuments({ weddingId })`
   - `Task.aggregate([{ $match: { weddingId } }, { $group: { _id: "$status", count: { $sum: 1 } } }])`
   - `Guest.aggregate([{ $match: { weddingId } }, { $group: { _id: "$rsvp.status", invitations: { $sum: 1 }, attendingPeople: { $sum: "$rsvp.attendingCount" } } }])`
   - `Expense.aggregate([{ $match: { weddingId } }, { $group: { _id: null, totalPaise: { $sum: "$amountPaise" } } }])`
2. **Upcoming Events:** `Event.find({ weddingId, startsAt: { $gte: startOfTodayInWeddingTz } }).sort({ startsAt: 1 }).limit(5)`
3. **Upcoming Incomplete Tasks:** `Task.find({ weddingId, status: { $ne: "COMPLETED" }, dueDate: { $ne: null } }).sort({ dueDate: 1 }).limit(5)`

### 6.2 Expense Category Breakdown (`ExpenseService.getSummary`)

```ts
Expense.aggregate([
  { $match: { weddingId } },
  {
    $group: {
      _id: "$category",
      totalPaise: { $sum: "$amountPaise" },
      count: { $sum: 1 },
    },
  },
  { $sort: { totalPaise: -1 } },
]);
```

### 6.3 Gallery Cursor Pagination (`GalleryService.listPhotos`)

Support up to 5,000+ photos efficiently using keyset cursor pagination `(createdAt, _id)`:

- Filter: `{ weddingId, status: "READY", ...(albumEventId ? { albumEventId } : {}) }`
- If cursor `(cursorDate, cursorId)` is supplied:
  ```ts
  $or: [
    { createdAt: { $lt: cursorDate } },
    { createdAt: cursorDate, _id: { $lt: cursorId } },
  ]
  ```
- Sort `{ createdAt: -1, _id: -1 }` and `.limit(limit + 1)` to compute `nextCursor`.

---

## 7. Deletion & Retention Matrix

| Entity | Delete Mode | Side Effects / Cascade |
| :--- | :--- | :--- |
| **Wedding** | Soft delete (`deletedAt`) | Prevents catastrophic accidental loss of all wedding records & 5,000+ photos. |
| **User / Membership** | Hard delete `Membership` + `Session`s | Unassigns tasks (`assignedMemberId = null`); blocks removing final `ADMIN`. |
| **Event** | Hard delete | Pulls from `guests.invitedEventIds` and `vendors.eventIds`; sets `eventId = null` on `tasks`/`expenses` and `albumEventId = null` on `photos`. |
| **Task** | Hard delete | None. |
| **Guest** | Hard delete | Cancels `PENDING` `email_jobs` (`status: "CANCELLED"`, `finishedAt: now`). |
| **Expense** | Hard delete | None. |
| **Vendor** | Hard delete | Sets `vendorId = null` on linked `expenses`. |
| **Photo** | R2 delete + `DELETED` tombstone | Deletes R2 object first, then sets `status: "DELETED"` so in-flight confirmations cannot resurrect it. |
| **Sessions / Resets / Cache / Rate Limits** | TTL Auto-Delete | Automatically removed by MongoDB TTL background monitor. |
| **Finished `email_jobs`** | TTL Auto-Delete (30d) | Keeps recent delivery/failure audit trail for 30 days via `finishedAt` TTL index. |

---

## 8. Atlas Operations, Index Sync & Backups

1. **Replica Set Requirement:** Ensure the MongoDB Atlas cluster is a standard replica set (all Atlas M0/Flex/M10+ clusters are replica sets by default) so multi-document transactions succeed.
2. **Explicit Index Sync (`scripts/sync-indexes.ts`):** Run `Model.syncIndexes()` in CI/CD or pre-deploy rather than relying on `autoIndex: true` in production serverless functions.
3. **Backups:** Enable MongoDB Atlas automated continuous/snapshot backups in production (M10+ cluster), and keep separate Atlas projects/databases for `local-dev`, `preview`, and `production` with distinct `MONGODB_URI` credentials.
