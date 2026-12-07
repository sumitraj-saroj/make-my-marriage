# Security Policy

## Project Scope & Current State

Make My Marriage runs on Next.js App Router with MongoDB Atlas persistence, `scrypt` password hashing, HTTP-only sessions, Resend transactional/queued emails, and Cloudflare R2 private-bucket photo storage (with an interactive `localStorage` demo fallback for unauthenticated previews). See [`docs/SYSTEM_DESIGN.md`](docs/SYSTEM_DESIGN.md) and [`docs/PROJECT_STATUS.md`](docs/PROJECT_STATUS.md) for architecture and security controls.

## Supported Versions

Only the latest state on the `main` branch is actively maintained and receives fixes.

| Branch | Supported |
| --- | --- |
| `main` | Yes |

## Reporting a Vulnerability

Please **do not** disclose potential security vulnerabilities in public GitHub issues or pull requests.

Instead, report security concerns privately by:
1. Opening a private **GitHub Security Advisory** on [sumitraj-saroj/make-my-marriage](https://github.com/sumitraj-saroj/make-my-marriage/security/advisories/new), or
2. Emailing the maintainer directly at **sumitrajsaroj01@gmail.com**.

Please include:
- A clear description of the issue and affected route/file
- Step-by-step reproduction instructions
- Potential impact (e.g., cross-tenant data exposure, RSVP token bypass, XSS, or YouTube/upload validation bypass)

You can expect an acknowledgment within 48 hours and updates as the issue is reproduced and patched.
