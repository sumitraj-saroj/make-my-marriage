<div align="center">

# Make My Marriage

**One calm, shared home for planning an Indian wedding.**

Built for couples, parents, and guests to organize multi-day ceremonies, family tasks, ceremony-specific guest RSVPs, INR expenses, vendors, themed wedding websites, and private QR photo memories.

[![CI](https://img.shields.io/github/actions/workflow/status/sumitraj-saroj/make-my-marriage/ci.yml?branch=main&style=for-the-badge&logo=githubactions&logoColor=white&label=CI)](https://github.com/sumitraj-saroj/make-my-marriage/actions/workflows/ci.yml)
![Next.js 16](https://img.shields.io/badge/Next.js_16-000000?style=for-the-badge&logo=nextdotjs&logoColor=white)
![React 19](https://img.shields.io/badge/React_19-20232A?style=for-the-badge&logo=react&logoColor=61DAFB)
![TypeScript](https://img.shields.io/badge/TypeScript-3178C6?style=for-the-badge&logo=typescript&logoColor=white)
![Tailwind CSS v4](https://img.shields.io/badge/Tailwind_CSS_v4-06B6D4?style=for-the-badge&logo=tailwindcss&logoColor=white)
[![License: MIT](https://img.shields.io/badge/License-MIT-D97706?style=for-the-badge&logo=opensourceinitiative&logoColor=white)](LICENSE)

</div>

---

## Overview

Indian weddings span multiple days, ceremonies, and family coordinators. **Make My Marriage** replaces scattered spreadsheets and endless WhatsApp threads with a single calm workspace shared across both families, paired with frictionless zero-login links for wedding guests.

> **Current Implementation Status:** The full interactive frontend workspace and public guest portal are live and backed by browser `localStorage` persistence (seeded with the **Sumit & Princi** demo wedding). Server-side MongoDB persistence, Cloudflare R2 media storage, and transactional email delivery are staged next (see [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md)).

---

## Features & Routes

### Public Marketing & Sign-In
- **Landing Page (`/`):** Interactive wedding workspace preview (`Overview`, `Events`, `Guests`, `Expenses`), 4-pillar capability explorer, guest RSVP & QR gallery diptych, and live 3-theme website switcher.
- **Sign In (`/login`):** Accessible authentication form with inline validation, sample workspace summary card, and demo credentials routing directly into the planning workspace.

### Couple & Family Planning Workspace (`(dashboard)`)
- **Overview (`/dashboard`):** Wedding countdown banner, quick actions, 6 live summary cards, upcoming ceremonies, and upcoming tasks.
- **Wedding Events (`/events`):** Chronological ceremony schedule with presets (`Roka` through `Reception` + `Custom`), venue & map links, dress codes, and cascade delete impact previews.
- **Family Tasks (`/tasks`):** `All Tasks`, `My Tasks`, and `Completed` views with status, ceremony, assignee, and priority filters.
- **Guests & RSVPs (`/guests`):** Ceremony-isolated household invitations, `maxGuests >= attendingCount` enforcement, CSV bulk import modal with row validation, email/reminder tracking, invite link copy, and WhatsApp (`wa.me`) deep-link sharing.
- **INR Expenses (`/expenses`):** Recorded spend ledger formatted in Indian numbering (`en-IN` lakh/crore grouping) with category breakdown bars and ceremony/vendor links.
- **Vendors & Discovery (`/vendors`):** Vendor directory CRUD (preserving expense history when removing a vendor) plus nearby vendor discovery for Kalyan.
- **Website Builder (`/website`):** Theme selector (`Classic Indian`, `Minimal Elegant`, `Modern Celebration`), draft/publish toggles, gallery visibility toggle, and couple welcome note editor.
- **Photos & QR Gallery (`/photos`):** Ceremony albums, local image upload validation (`JPEG`/`PNG`/`HEIC`/`HEIF`/`WebP` up to `15 MB`), downloadable SVG/PNG QR codes, printable venue standee card, and guest upload toggles.
- **Ceremony Livestream (`/livestream`):** YouTube URL parser with privacy-enhanced `youtube-nocookie.com` embed preview.
- **Settings & Members (`/settings`):** Wedding profile configuration and Admin-only collaborator management (`ADMIN` vs. `MANAGER`, last-Admin guard, automatic task unassignment on member removal).

### Zero-Login Guest Experience (`(public)`)
- **Hosted Wedding Website (`/w/[slug]`):** Public themed couple page with countdown, ceremony itinerary, optional YouTube livestream, and gallery showcase.
- **Private Guest Invitation (`/invite/[token]`):** Personalized invitation showing only ceremonies that household is invited to, with an editable RSVP form capped by `maxGuests`.
- **Shared QR Photo Gallery (`/g/[token]`):** Mobile-friendly album viewer and guest upload portal without guest delete controls.

---

## Tech Stack

| Layer | Technology |
| --- | --- |
| Framework | Next.js 16 (App Router, Turbopack) |
| UI Runtime | React 19, TypeScript |
| Styling | Tailwind CSS v4 (`Cormorant Garamond` + `Plus Jakarta Sans`) |
| Icons & Motion | `lucide-react`, `motion`, `border-beam` |
| QR Generation | `qrcode` (in-browser SVG & PNG export) |

---

## Quick Start

### Prerequisites
- Node.js `20+` (CI verifies on Node `22`)
- `npm`

### Run Locally

```bash
git clone https://github.com/sumitraj-saroj/make-my-marriage.git
cd make-my-marriage
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000) in your browser.

### Demo Credentials & Sample Links
- **Demo Workspace Login (`/login`):** `sumit@example.com` / `demo1234`
- **Direct Dashboard:** `http://localhost:3000/dashboard` (use **Switch Member View** in the sidebar to test `Admin` vs. `Manager` permissions, or **Reset demo** to restore initial seed data)
- **Sample Wedding Website:** `http://localhost:3000/w/sumit-princi-14022027`
- **Sample Private Guest Invite:** `http://localhost:3000/invite/X7K29P`
- **Sample QR Photo Gallery:** `http://localhost:3000/g/sp-kalyan-memories`

> No `.env` file is required right now to run the local workspace. Planned environment variables for Phase 1+ backend services are documented in [`.env.example`](.env.example).

### Verification Scripts

```bash
npm run typecheck   # Run TypeScript compiler check (tsc --noEmit)
npm run build       # Build production bundle
```

---

## Documentation

| Document | Purpose |
| --- | --- |
| [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) | Live feature log, active implementation boundary, and next milestones |
| [`docs/PRD.md`](docs/PRD.md) | Product requirements, roles, domain rules, and explicit V1 non-goals |
| [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md) | Deployment architecture, R2 media storage, email/WhatsApp, and embeds |
| [`docs/DATABASE_DESIGN.md`](docs/DATABASE_DESIGN.md) | MongoDB collections, indexes, integer paise currency, and cascade matrix |
| [`docs/API_DESIGN.md`](docs/API_DESIGN.md) | REST `/api/*` endpoints, validation bounds, and conflict guards |
| [`AGENTS.md`](AGENTS.md) | Contributor & AI agent engineering guidelines and UI conventions |

---

## Project Structure

```text
.
├── .github/                  # GitHub Actions CI, PR checklist, and issue templates
├── docs/                     # PRD, System Design, Database Design, API Design, Project Status
└── src/
    ├── app/
    │   ├── (auth)/           # Login route (/login)
    │   ├── (dashboard)/      # Couple & family planning routes (/dashboard, /events, ...)
    │   ├── (public)/         # Zero-login guest routes (/w/[slug], /invite/[token], /g/[token])
    │   ├── globals.css       # Tailwind v4 tokens and Warm Editorial styling
    │   ├── layout.tsx        # Root fonts and WorkspaceProvider
    │   └── page.tsx          # Editorial landing page (/)
    ├── components/
    │   ├── auth/             # Login form
    │   ├── dashboard/        # WorkspaceShell sidebar, mobile drawer, role switcher
    │   └── landing/          # Marketing sections and interactive previews
    ├── data/                 # Shared Sumit & Princi demo dataset
    ├── lib/
    │   ├── format/           # INR paise formatting (en-IN) & wedding countdown
    │   └── workspace/        # Store, seed data, labels, YouTube/CSV/WhatsApp helpers
    └── types/                # Domain TypeScript definitions
```

---

## Contributing & Community

Contributions are welcome! Please read [`CONTRIBUTING.md`](CONTRIBUTING.md), [`CODE_OF_CONDUCT.md`](CODE_OF_CONDUCT.md), and [`SECURITY.md`](SECURITY.md) before opening an issue or pull request.

## License

Licensed under the [MIT License](LICENSE).
