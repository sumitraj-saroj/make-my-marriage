# Make My Marriage: Project Guide for Agents

Multi-tenant Indian wedding planning workspace and hosted guest portal built with Next.js 16 (App Router, Turbopack), React 19, TypeScript, and Tailwind CSS v4.

## Architecture Docs & Project Status (Read Before Extending)

- **`docs/PROJECT_STATUS.md`**: Read to see shipped features, active implementation boundary, and staged next milestones; update it whenever building or shipping a major feature or phase change.
- **`docs/PRD.md`**: Read before changing user roles, feature scope, non-goals, or workflows across events, tasks, RSVPs, expenses, website themes, or QR photos.
- **`docs/SYSTEM_DESIGN.md`**: Read before wiring authentication sessions, MongoDB connections, Cloudflare R2 uploads, Resend emails, WhatsApp share links, or YouTube embeds.
- **`docs/DATABASE_DESIGN.md`**: Read before creating Mongoose/MongoDB schemas, compound indexes, paise currency fields, cascade deletes, or atomic RSVP updates.
- **`docs/API_DESIGN.md`**: Read before implementing `/api/*` Route Handlers, validation bounds, conflict guards (`409`), delete-impact previews, or CSV import endpoints.

## Current Workspace Boundary

The application ships full **Phase 1A, Phase 1B, and Phase 2** backend persistence across `/api/*` Route Handlers, Mongoose/MongoDB models (`src/models/*`), domain services (`src/modules/*`), Resend transactional/queued emails, and Cloudflare R2 private-bucket storage (`src/lib/storage/r2.ts`), while preserving an interactive `localStorage` demo mode (`mmm_workspace_v1` and `mmm_active_member_id_v1`, synced across tabs via `storage` events) for unauthenticated visitors and offline previews:

- **Backend Services & Validation (`src/modules/*`, `src/lib/validation/*`)**: Server-side domain invariants, multi-tenant `weddingId` scoping, RBAC checks, cascade transactions, and Zod validation live in `src/modules/*` and `src/lib/validation/*`. Keep `/api/*` Route Handlers thin.
- **Unified Client State & Demo Fallback (`src/lib/workspace/store.tsx`)**: `WorkspaceProvider` / `useWorkspace()` hydrates authenticated workspaces from `/api/*` and encapsulates demo-mode `localStorage` mutations so dashboard pages stay thin without duplicating `isAuthenticated` branching.
- **Seeded Demo Data (`src/data/demoWedding.ts`, `src/lib/workspace/seed.ts`)**: Anchored to **Sumit & Princi** (`2027-02-14`, `Asia/Kolkata`, `Kalyan, Maharashtra`, website slug `sumit-princi-14022027`, gallery token `sp-kalyan-memories`, sample invite `X7K29P`). Keep landing previews, login sample card, and dashboard defaults aligned with `demoWedding.ts`.
- **Route Groups (`src/app/`)**:
  - Public marketing & auth: `/`, `/login` (live accounts + demo `sumit@example.com` / `demo1234`), `/signup`, `/onboarding`, `/forgot-password`, `/reset-password`, `/accept-invite`.
  - Couple & family workspace (`(dashboard)` wrapped in `WorkspaceShell`): `/dashboard`, `/events`, `/tasks`, `/guests`, `/expenses`, `/vendors`, `/website`, `/photos`, `/livestream`, `/settings`.
  - Zero-login guest routes (`(public)`): `/w/[slug]`, `/invite/[token]`, `/g/[token]`.

## Non-Negotiable Domain Invariants (V1)

- **Two family roles only (`ADMIN` | `MANAGER`)**: Both plan everything; only `ADMIN` can invite members, change roles, or remove collaborators. Block removing or demoting the last `ADMIN`. Removing a member unassigns their tasks (`assignedMemberId = null`).
- **Event deletion cascades cleanly**: Warn with `getEventDeleteImpact(eventId)` counts first, then strip the event from `guests[].invitedEventIds` and `vendors[].eventIds`, set `eventId = null` on tasks/expenses, and move `albumEventId` photos to `null` ("Other / Wedding Memories").
- **Vendor deletion preserves ledger history**: Deleting a vendor sets `vendorId = null` on linked expenses rather than deleting spend entries.
- **Ceremony-isolated, zero-login guest RSVPs**: `/invite/[token]` displays only ceremonies in `guest.invitedEventIds` and enforces `1 <= attendingCount <= maxGuests` when attending. Never allow lowering `maxGuests` below an existing `attendingCount`. WhatsApp invites use `wa.me/?text=...` deep links (`buildWhatsAppShareUrl`), never automated messaging APIs.
- **INR integer paise & pure expense tracking**: Store money in `amountPaise` (`number`) and render exclusively via `formatInrFromPaise` (`en-IN` lakh/crore grouping). Track recorded/committed spend only; omit budgets, variance warnings, payment schedules, seating charts, and video uploads (`docs/PRD.md` non-goals).
- **Media & livestream safety**: Restrict photo uploads to `ALLOWED_IMAGE_MIME_TYPES` (`jpeg`, `png`, `heic`, `heif`, `webp`) up to `MAX_PHOTO_SIZE_BYTES` (`15 MB`). `/g/[token]` allows guests to view and upload when enabled, with no delete controls. Validate YouTube links via `parseYouTubeVideoId` and embed via `https://www.youtube-nocookie.com/embed/...`.

## UI Design & Cross-Browser Conventions

- **Warm Editorial aesthetic (`src/app/globals.css`, `src/app/layout.tsx`)**: Colors `#FAF8F5` (Alabaster), `#FFFFFF` (Ivory), `#F3EFE8` (Sand), `#E7E2DA` (Hairline), `#D8CEC2` (Input border), `#18181B` (Charcoal), `#57534E` (Stone), `#7C2D36` (Burgundy), `#B8863B` (Gold); fonts `--font-serif` (`Cormorant Garamond`) and `--font-sans` (`Plus Jakarta Sans`); use `.tabular-nums` on counts, dates, and INR amounts. Keep copy warm and parent-friendly without em-dashes or emojis.
- **SSR hydration safety**: Read `window.location.origin` inside `useEffect` (never directly during render) in Client Components so shared links and `href` values match SSR output.
- **Native `<select>` centering on Chromium**: Bare `min-h-*` aligns native `<select>` text toward the top, and putting `block` (`display: block`) on `<select>` hides the native dropdown arrow. Match explicit height and line-height (`h-[44px] leading-[42px]`, `h-[42px] leading-[40px]`, `h-[40px] leading-[38px]`, `h-[38px] leading-[36px]`) with `whitespace-nowrap overflow-hidden text-ellipsis`, tighten right padding (`pr-1.5` or `pr-2`) on compact selects so the caret sits cleanly beside the label, and wrap in `<div className="flex">` instead of adding `block` to `<select>`.
- **Dashboard page headers**: With the `264px` sidebar (`WorkspaceShell`), main content is ~`930px` wide at `1274px` laptops. Pair left heading columns with `min-w-0 max-w-xl` and right CTA buttons/groups with `shrink-0 whitespace-nowrap` so action buttons stay single-line and flush right.

## Verification & Git Workflow

- Run `npm run typecheck` (`tsc --noEmit`) after edits, run `npm run build` before major handoffs, and verify UI changes in a real headless browser across desktop (`1274x596` / `1440x900`) and mobile (`375x812`) with zero console/hydration errors and zero horizontal overflow.
- Log every newly built major feature, milestone, or phase transition in `docs/PROJECT_STATUS.md` before finishing and committing.
- Commit working changes cleanly on `main` using feature-scoped Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`).

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
