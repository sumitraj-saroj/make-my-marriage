# Make My Marriage: Project Status & Feature Log

Live progress tracker for **Make My Marriage** alongside the architecture docs in `docs/`. Update this file whenever a major feature, integration, or phase milestone is implemented.

## Current Stage

- **Product & Technical Design (`docs/`):** Complete
- **Interactive Frontend Workspace & Public Guest Portal (`src/`):** Complete (client-side `localStorage` persistence seeded with Sumit & Princi demo wedding)
- **Authentication, Sessions & Wedding Onboarding (`Phase 1A`):** Complete (MongoDB + Mongoose models, `scrypt` hashing, HTTP-only `mmm_session` cookies, `/onboarding`, `/signup`, `/login`, `/create-wedding`, `/forgot-password`, `/reset-password`)
- **Workspace Domain APIs (`Phase 1B`):** Complete — **Slices 1–4 shipped** (MongoDB persistence for Wedding Profile, Settings, Website Builder, Gallery/Livestream settings, Events CRUD with transactional cascade delete, SSR Public Website `/w/[slug]`, Guests CRUD + CSV Import, Zero-Login `/invite/[token]` RSVP, Resend + `EmailJob` email invitations, Tasks CRUD, INR Expenses CRUD + category summary, Vendors CRUD + transactional delete, Family Member collaboration + `/accept-invite`, and Resend member invite & password reset emails)
- **Cloudflare R2 Photos, QR Gallery & Cover Images (`Phase 2`):** Complete (Code & Tests Shipped; `R2_*` env vars left blank in `.env.local` so live R2 uploads return `503 STORAGE_NOT_CONFIGURED` until bucket credentials are supplied) — Presigned direct-to-R2 photo & cover uploads with 16-byte magic signature verification, atomic `PENDING -> READY` promotion, `DELETED` tombstones, cursor pagination, SSR `/g/[token]` guest portal, signed `/w/[slug]` website gallery & cover previews, and demo-mode compatibility (`localStorage`)

---

## Completed Milestones & Features

### 1. Project Foundation & Architecture Docs
- Defined full V1 scope, roles (`ADMIN`, `MANAGER`, zero-login `Guest`), cascades, and non-goals in [`PRD.md`](PRD.md).
- Designed deployment topology, R2 media rules, email/WhatsApp delivery, and YouTube embed security in [`SYSTEM_DESIGN.md`](SYSTEM_DESIGN.md).
- Designed MongoDB collections, compound indexes, paise currency rules, and cascade matrix in [`DATABASE_DESIGN.md`](DATABASE_DESIGN.md).
- Specified `/api/*` Route Handlers, conflict checks (`409`), and validation bounds in [`API_DESIGN.md`](API_DESIGN.md).
- Bootstrapped project setup with Next.js 16 (App Router, Turbopack), React 19, TypeScript, Tailwind CSS v4, Warm Editorial typography (`Cormorant Garamond` + `Plus Jakarta Sans`) and palette (`#FAF8F5`, `#7C2D36`, `#B8863B`), INR paise formatting (`formatInrFromPaise`), and shared demo seed (`src/data/demoWedding.ts`).

### 2. Editorial Landing Homepage (`/`)
- Built responsive marketing homepage (`src/app/page.tsx`, `src/components/landing/*`) with sticky navigation + mobile drawer (`Navbar.tsx`), scroll-offset section anchors, hero CTAs, interactive workspace preview (`HeroWorkspace.tsx`), 4-pillar interactive feature explorer (`FeatureStage.tsx`), guest invite/QR diptych (`GuestExperienceDiptych.tsx`), 3-theme website showcase (`ThemeShowcase.tsx`), FAQ accordion, and footer (`FaqAndFooter.tsx`).

### 3. Authentication & Entry Flow (`/login`)
- Built accessible sign-in page (`src/app/(auth)/login/page.tsx`, `src/components/auth/LoginForm.tsx`) with email/password validation, aria-live error feedback, password visibility toggle, Remember me UI, muted sample workspace preview card, mobile stacked layout, and demo login (`sumit@example.com` / `demo1234`) routing directly to `/dashboard`.

### 4. Client Workspace Store & Shell
- Implemented centralized state and domain mutations in `src/lib/workspace/store.tsx` (`WorkspaceProvider` / `useWorkspace()`) backed by `localStorage` (`mmm_workspace_v1`, `mmm_active_member_id_v1`) with cross-tab `storage` sync, role switching (`Admin` vs `Manager`), and `Reset demo`.
- Built `WorkspaceShell` (`src/components/dashboard/WorkspaceShell.tsx`) with 264px desktop sidebar, mobile navigation drawer, couple countdown summary, and quick links to guest gallery and live wedding site.

### 5. Bride & Groom Planning Workspace (`(dashboard)`)
- **Dashboard Overview (`/dashboard`):** Wedding countdown banner, quick actions, 6 live metric cards, upcoming rituals, and upcoming tasks with one-click completion.
- **Wedding Events (`/events`):** Chronological ceremony schedule, preset Indian wedding ceremony pills (`Roka` through `Reception` + `Custom`), Create/Edit Event modal with optional cover image upload, and cascade delete confirmation displaying impact counts (`getEventDeleteImpact`).
- **Checklist & Tasks (`/tasks`):** `All Tasks`, `My Tasks`, and `Completed` tabs, filters (status, ceremony, assigned member, priority), inline status updates, and `Unassigned` handling on member removal.
- **Guests & RSVPs (`/guests`):** Summary metrics bar, ceremony-level invite checkboxes, `maxGuests >= attendingCount` conflict guard, CSV bulk import modal with column mapping (`Name`, `Email`, `Phone`, `Max Guests`) and row validation preview (`parseGuestCsv`), email invite/reminder status tracking, `Copy Link`, and `Share on WhatsApp` (`wa.me`) deep links.
- **INR Expenses (`/expenses`):** Pure spend/committed tracking formatted in `en-IN` INR, category spend breakdown bars, and ceremony/vendor linking (omitting budgets/variance per V1 non-goals).
- **Vendors & Discovery (`/vendors`):** `My Vendors` CRUD (retaining historical expenses with `vendorId = null` on vendor removal) and `Discover Nearby` Kalyan vendor catalog (`DISCOVER_VENDORS_CATALOG`) with duplicate import protection.
- **Website Builder (`/website`):** Theme selection (`Classic Indian`, `Minimal Elegant`, `Modern Celebration`), draft/publish toggle, shared gallery visibility toggle, welcome message editor, and editable `/w/[slug]` URL.
- **Photos & QR Gallery (`/photos`):** Event album tabs + `Other / Wedding Memories`, 15 MB image MIME upload validation, MIME-aware and seeded SVG photo downloads, printable QR standee card generated with `qrcode` (SVG & PNG downloads + print mode), and guest access toggles.
- **Ceremony Livestream (`/livestream`):** YouTube URL parser (`parseYouTubeVideoId`) with live `youtube-nocookie.com` embed preview.
- **Settings & Family Members (`/settings`):** Wedding profile editor (including city/state and cover photo upload) and Admin-only collaborator management (hiding member lists and invites from Managers, with invite, revoke, role switch, and remove member with last-Admin guard and task unassignment).

### 6. Zero-Login Public Guest Portal (`(public)`)
- **Hosted Wedding Website (`/w/[slug]`):** Public couple page reflecting selected theme, draft unpublished state, chronological schedule, optional livestream embed, and optional gallery preview.
- **Private Guest Invitation & RSVP (`/invite/[token]`):** Account-free personalized invite displaying only `guest.invitedEventIds` ceremonies and editable RSVP submission bounded to `1..maxGuests`.
- **Shared QR Photo Gallery (`/g/[token]`):** Mobile-friendly album viewer and guest photo uploader (`isEnabled` and `guestUploadEnabled` guards) without delete controls for guests.

### 7. Responsive & Cross-Browser Polish
- Audited and verified responsive layouts across mobile (`320px`, `375px`), tablet (`768px`), and desktop (`1274px`, `1440px`) viewports with zero horizontal overflow, clean Chromium native `<select>` alignment, single-line dashboard headers, and zero hydration errors.
- Completed full-repo standards and spec audit fixes: Web Crypto capability tokens, integer RSVP validation, post-hydration form synchronization, centralized paise conversion, and aligned `Modern Celebration` theme preview tokens.

### 8. Real Authentication, Sessions & Wedding Onboarding (`Phase 1A`)
- Installed `mongoose` and `zod`, added singleton MongoDB connector (`src/lib/db/mongoose.ts`), explicit index sync script (`scripts/sync-indexes.ts`, `npm run db:sync-indexes`), health endpoint (`GET /api/health` returning `{ status: "healthy", db: "connected" }`), MongoDB fixed-window rate limiter (`src/lib/security/rate-limit.ts`), and standardized API envelopes + `APP_BASE_URL` same-origin checks (`src/lib/api/response.ts`).
- Implemented Mongoose schemas (`User`, `Session`, `PasswordReset`, `Wedding`, `Membership`, `RateLimit`) enforcing PRD Rule 1 (`memberships.userId` unique index), immutable `website.slug`, and 22-char `gallery.shareToken`.
- Built `crypto.scrypt` password hashing (`src/lib/security/tokens.ts`), `HttpOnly` `mmm_session` cookie management (`src/lib/security/session.ts`, omitting `gallery.shareToken` from auth projections), and auth guards (`src/lib/security/guards.ts`), plus `(dashboard)/layout.tsx` membership redirect to `/create-wedding` when an authenticated user has no wedding.
- Extracted domain logic into `src/modules/auth/service.ts` and `src/modules/wedding/service.ts` backed by shared Zod schemas (`src/lib/validation/auth.ts`), wired behind thin Route Handlers for `/api/auth/signup`, `/api/auth/login`, `/api/auth/logout`, `/api/auth/me`, `/api/auth/forgot-password`, `/api/auth/reset-password`, and transactional `POST /api/weddings`.
- Built `/signup`, `/create-wedding`, `/onboarding`, `/forgot-password`, `/reset-password`, updated `/login` and landing CTAs, and wired `WorkspaceProvider` / `WorkspaceShell` to hydrate authenticated wedding sessions while keeping the demo workspace accessible.
- Upgraded wedding onboarding (`src/components/onboarding/WeddingOnboarding.tsx`, `src/components/onboarding/WeddingPreviewCard.tsx`) into a multi-stage Warm Editorial studio supporting Couple & Date setup, starter Indian ceremony presets (`Roka` through `Reception`), live-previewed website theme selection (`Classic Indian`, `Minimal Elegant`, `Modern Celebration`), and inline visitor signup + workspace launch at `/onboarding` and `/create-wedding`.
- Added `GET /api/photos/share-info` for authenticated QR gallery link hydration (`src/app/api/photos/share-info/route.ts`), dynamic couple monogram initials (`formatCoupleInitials`) across public portals and QR standees, `noindex`/`no-store`/`no-referrer` headers on `/invite/*` and `/g/*`, cached authenticated workspace pre-hydration without persisting `shareToken` in `localStorage`, and demo-route fallbacks for `/w/[slug]`, `/invite/[token]`, and `/g/[token]`.
- Verified live MongoDB Atlas connectivity, index sync, typecheck, production build, and full auth + wedding onboarding flows.

### 9. Phase 1B Slice 1: Wedding Profile, Events CRUD & SSR Public Website
- Added the remaining domain Mongoose schemas (`Event`, `Task`, `Guest`, `Expense`, `Vendor`, `MemberInvite`, `Photo`) and registered all 13 models in `scripts/sync-indexes.ts` (`npm run db:sync-indexes`), enabling real cross-collection delete-impact counts and transactional cascades from day one.
- Created shared Zod validation schemas in `src/lib/validation/wedding.ts` and `src/lib/validation/events.ts`, updated `createWeddingSchema` in `src/lib/validation/auth.ts` to insert `starterEvents` atomically inside `POST /api/weddings`, and added `parseObjectIdParam` in `src/lib/api/response.ts`.
- Implemented domain services (`src/modules/wedding/service.ts`, `src/modules/event/service.ts`, `src/modules/website/service.ts`) and thin Route Handlers for:
  - Wedding & Dashboard: `GET/PATCH /api/weddings/current`, `PATCH /api/weddings/current/website`, `PATCH /api/weddings/current/gallery`, `PATCH /api/weddings/current/livestream`, and `GET /api/dashboard`.
  - Events & Cascade Delete: `GET/POST /api/events`, `GET/PATCH/DELETE /api/events/[eventId]`, and `GET /api/events/[eventId]/delete-impact` (cleaning up `Guest.invitedEventIds`, `Vendor.eventIds`, `Task.eventId`, `Expense.eventId`, and `Photo.albumEventId` inside a MongoDB transaction).
  - Public Website: `GET /api/public/website/[slug]` (returning `404` when unpublished) and SSR `/w/[slug]` (`src/app/(public)/w/[slug]/page.tsx` + `src/components/public/PublicWeddingWebsiteView.tsx`) with signed-in planner draft preview and `sumit-princi-14022027` demo fallback.
- Migrated `WorkspaceProvider` (`src/lib/workspace/store.tsx`) so authenticated sessions hydrate and persist `wedding` and `events` 100% through `/api/*` with `Promise<ActionResult>` mutations and read-only locked `website.slug` post-creation, while preserving unauthenticated demo mode in `localStorage`.
- Updated `WeddingOnboarding`, `/settings`, `/events`, `/website`, `/livestream`, and `/photos` to await MongoDB persistence, show server errors/saving states, render real delete-impact previews, and surface the Phase 2 Cloudflare R2 notice on authenticated cover uploads.
- Verified with `npm run db:sync-indexes`, `npm run build`, `npm run typecheck`, and end-to-end headless browser QA across desktop (`1280x800`) and mobile (`375x812`) viewports.

### 10. Phase 1B Slice 2: Guests, Zero-Login RSVP & Resend Email Delivery
- Installed the `resend` SDK (`package.json`), added the `EmailJob` Mongoose model (`src/models/EmailJob.ts`) with idempotency, batch tracking, retry backoff, and 30-day TTL indexes, and synchronized all 14 models in `scripts/sync-indexes.ts` (`npm run db:sync-indexes`).
- Built `src/modules/email/resend.ts` with `RESEND_API_KEY` / `EMAIL_FROM` configuration checks (`EMAIL_NOT_CONFIGURED`), HTML escaping, Warm Editorial wedding invitation and RSVP reminder HTML/text templates, and safe provider error mapping.
- Added Zod validation schemas (`src/lib/validation/guests.ts`) and domain services (`src/modules/guest/service.ts`) covering:
  - Guest CRUD (`GET/POST /api/guests`, `GET/PATCH/DELETE /api/guests/[guestId]`, `GET /api/guests/rsvp-summary`) enforcing ceremony ownership, omitting `inviteToken`/`emailNormalized` from collection projections, enforcing `maxGuests >= attendingCount` (`409 CONFLICT`), and cancelling pending `EmailJob` rows on deletion.
  - CSV bulk import (`POST /api/guests/import`) deduplicating emails per wedding and returning row-level skip reasons.
  - On-demand private invite link lookup (`GET /api/guests/[guestId]/invitation-link`), synchronous single sends (`POST /api/guests/[guestId]/send-invite`, `/send-reminder`), bulk `EmailJob` queueing (`POST /api/guests/send-invites-bulk`, `/send-reminders`), batch status/retry endpoints (`GET /api/email-batches/[batchId]`, `POST /api/email-batches/[batchId]/retry-failed`), and `CRON_SECRET`-authenticated worker (`GET /api/internal/jobs/email`).
  - Zero-login guest portal (`GET /api/public/invite/[token]`, `PUT /api/public/invite/[token]/rsvp`, SSR `/invite/[token]` + `PublicGuestInviteView.tsx`) with `invitation.openedAt` tracking, MongoDB rate limits, `noindex, nofollow` metadata, atomic `1..maxGuests` RSVP updates, and demo fallback.
- Migrated `WorkspaceProvider` (`src/lib/workspace/store.tsx`) and `/guests` (`src/app/(dashboard)/guests/page.tsx`) to persist guests in MongoDB, surface Resend errors and bulk campaign queue progress, and preserve demo mode on `localStorage`.
- Verified with `npm run db:sync-indexes`, `npm run build`, `npm run typecheck`, and end-to-end live browser QA across `/guests` and `/invite/[token]` at `1280x800` and `375x812`.

### 11. Phase 1B Slices 3 & 4: Tasks, Expenses, Vendors, Members & Accept-Invite Collaboration
- Added Zod validation schemas (`src/lib/validation/tasks.ts`, `src/lib/validation/expenses.ts`, `src/lib/validation/vendors.ts`, `src/lib/validation/members.ts`) and domain services (`src/modules/task/service.ts`, `src/modules/expense/service.ts`, `src/modules/vendor/service.ts`, `src/modules/membership/service.ts`).
- Implemented Tasks, Expenses, and Vendors APIs:
  - `GET/POST /api/tasks` and `PATCH/DELETE /api/tasks/[taskId]` verifying member/event ownership, managing `completedAt` on status transitions, and enforcing optimistic `__v` version checks (`409 CONFLICT`).
  - `GET/POST /api/expenses`, `GET /api/expenses/summary`, and `GET/PATCH/DELETE /api/expenses/[expenseId]` tracking integer `amountPaise` (`INR`) and aggregating category spend.
  - `GET/POST /api/vendors` and `GET/PATCH/DELETE /api/vendors/[vendorId]` with duplicate `externalPlaceId` checks (`409 CONFLICT`) and transactional deletion that preserves expense history (`Expense.vendorId = null`).
- Implemented Wedding Members, `/accept-invite`, and Resend Auth/Invite Emails:
  - Added Warm Editorial Member Invitation and Password Reset email templates in `src/modules/email/resend.ts` and wired `requestPasswordReset` (`src/modules/auth/service.ts`) to dispatch reset links via Resend.
  - Added `GET /api/members` (`ADMIN | MANAGER`), Admin-only `GET /api/members/invites`, `POST /api/members/invite`, `DELETE /api/members/invites/[inviteId]`, `PATCH/DELETE /api/members/[memberId]` (with transactional `LAST_ADMIN` `409` guard, immediate `Session` revocation, and `Task.assignedMemberId = null` unassignment), plus public `GET /api/members/invite-preview` and transactional `POST /api/members/accept-invite` (enforcing PRD Rule 1 `ALREADY_HAS_WEDDING` `409`).
  - Built `/accept-invite` (`src/app/(auth)/accept-invite/page.tsx`, `src/components/auth/AcceptInviteForm.tsx`) with `noindex`/`no-store`/`no-referrer` headers in `next.config.ts`.
- Migrated `WorkspaceProvider` (`src/lib/workspace/store.tsx`) and `/tasks`, `/expenses`, `/vendors`, `/settings`, and `/dashboard` to async MongoDB persistence while preserving demo mode in `localStorage`.
- Verified with `tsc --noEmit`, `next build`, end-to-end API & RBAC verification against MongoDB Atlas + Resend, and live preview browser checks across desktop (`1274x800`) and mobile (`375x812`).

### 12. Phase 2: Cloudflare R2 Photos, Private QR Gallery (`/g/[token]`) & Cover Images
- Installed `@aws-sdk/client-s3` and `@aws-sdk/s3-request-presigner` (`package.json`) and built the S3-compatible R2 storage client in `src/lib/storage/r2.ts` with private-bucket presigned `PUT` (binding `Content-Type` and `Content-Length`), presigned `GET` (inline and `ResponseContentDisposition: attachment`), ETag-conditional `CopyObject`, R2-first object deletion, 16-byte image magic-byte container validation (`jpeg`, `png`, `webp`, `heic`/`heif`), and graceful `503 STORAGE_NOT_CONFIGURED` errors when `R2_*` credentials are absent.
- Built shared Zod schemas (`src/lib/validation/photos.ts`), client-side presigned upload flow helpers (`src/lib/storage/upload-client.ts`, extension MIME fallback via `resolveImageMimeType`), and `src/modules/gallery/service.ts` implementing cursor-paginated photo queries (`Album` + `Other Memories` keyset cursors), `PENDING -> READY` atomic promotion within 24h confirmation grace, `DELETED` tombstones, wedding & event cover confirmation/removal, and public `/g/[token]` queries & guest uploads.
- Added Route Handlers with `Cache-Control: no-store` on `/api/photos/*` and `/api/weddings/current/cover/*`, and `PUBLIC_INVITE_SECURITY_HEADERS` (`no-store`, `noindex, nofollow`, `no-referrer`) + rate limits on `/api/public/gallery/[token]`, `/upload-intent`, and `/confirm`.
- Updated `src/modules/wedding/service.ts`, `src/modules/event/service.ts`, `src/lib/security/session.ts`, `src/modules/website/service.ts`, and `GET /api/public/website/[slug]` to sign `wedding.coverDataUrl`, `events[].coverDataUrl`, and public website gallery previews when `website.showGallery && gallery.isEnabled`, and clean up deleted event cover keys from R2 post-transaction.
- Migrated `WorkspaceProvider` (`src/lib/workspace/store.tsx`), `/dashboard`, `/photos`, `/settings`, `/events`, and SSR `/g/[token]` (`src/app/(public)/g/[token]/page.tsx` + `PublicGuestGalleryView.tsx`) to direct-to-R2 uploads, server album filtering, `photosAllTotal` counts, cursor `Load More`, attachment downloads, cover management, and guest lightbox viewing without guest delete controls.
- Verified with `tsc --noEmit`, `next build`, magic-byte verification, live MongoDB Atlas API & security header checks, and Playwright browser checks on desktop (`1274x800`) and mobile (`375x812`). *(Live R2 object transfers await adding `R2_ACCOUNT_ID`, `R2_ACCESS_KEY_ID`, `R2_SECRET_ACCESS_KEY`, and `R2_BUCKET_NAME` in `.env.local`.)*

---

## Staged Next Milestones

- **Testing, Favicon & Deployment Setup:** Add repeatable Vitest + Playwright API/E2E scripts (`package.json`), brand `icon.svg` favicon (eliminating `/favicon.ico` 404s), and `vercel.json` cron configuration for `/api/internal/jobs/email`.
- **Live Vendor Search (`Phase 3`):** Add `VendorSearchCache` + `GET /api/vendors/discover` & `POST /api/vendors/from-place` (Google Places API when configured, or free cardless OpenStreetMap/curated fallback).
- **Live Cloud Media Activation (Optional / As Needed):** Populate `R2_*` credentials in `.env.local` with CORS + `staging/` lifecycle rules, or add a cardless storage fallback adapter.
