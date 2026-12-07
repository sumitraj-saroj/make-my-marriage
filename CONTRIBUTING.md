# Contributing to Make My Marriage

Thank you for helping improve **Make My Marriage**! Please review these guidelines before opening an issue or submitting a pull request.

## Before You Start

1. Read [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) to see what is already shipped and what is staged next.
2. Read [`docs/PRD.md`](docs/PRD.md) before proposing or building features so changes stay aligned with V1 scope and non-goals.
3. Follow the codebase and UI conventions in [`AGENTS.md`](AGENTS.md).

## Local Development Setup

```bash
git clone https://github.com/sumitraj-saroj/make-my-marriage.git
cd make-my-marriage
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). Copy `.env.example` to `.env.local` for MongoDB/Resend/R2 persistence, or explore the seeded demo directly via `/login` (`sumit@example.com` / `demo1234`) and `/dashboard`.

## Code & UI Guidelines

- **Keep domain logic centralized:** Place server-side invariants, transactions, and multi-tenant scoping in `src/modules/*` (with Zod schemas in `src/lib/validation/*`) and keep client API/demo orchestration inside `src/lib/workspace/store.tsx` rather than duplicating logic inside page components.
- **Respect V1 invariants:**
  - Only `ADMIN` and `MANAGER` member roles exist; never allow deleting or demoting the last `ADMIN`.
  - Keep guest RSVPs zero-login and ceremony-isolated (`1 <= attendingCount <= maxGuests`).
  - Store currency as integer paise (`amountPaise`) and display via `formatInrFromPaise`.
- **Responsive UI & cross-browser checks:** Verify visual changes on both desktop (`1274x596` or `1440x900`) and mobile (`375x812`) with zero horizontal overflow, properly centered native `<select>` controls, and zero console/hydration errors.
- **No secrets in commits:** Never commit real credentials or `.env*.local` files.

## Pull Request Process

1. Create a focused branch from `main` (e.g., `feat/rsvp-export` or `fix/mobile-header-wrap`).
2. Run both verification scripts locally before pushing:
   ```bash
   npm run typecheck
   npm run build
   ```
3. If your PR introduces a major new feature or milestone, update [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md).
4. Use Conventional Commits (`feat:`, `fix:`, `docs:`, `chore:`) and fill out the pull request checklist.
