# CHANGE V — Repository audit

Audit date: 2026-12-09
Scope: current default-branch files reviewed before restructuring.

## Existing structure

- `index.html`: single-page HTML/CSS/JavaScript prototype. UI, translations, styles, form handling, filtering, and persistence are all in one file.
- `README.md`: documents the static prototype, local-browser storage, GitHub Pages setup, and limitations.
- `ROADMAP.md`: separates the static demo from backend, trust-and-safety, and launch work.
- `SECURITY.md`: prohibits collecting passwords, private email access, recovery codes, and one-time codes; explains that listings are not proof of ownership and that platform transfer rules must be checked.
- `.github/workflows/pages.yml`: publishes the repository root as a static GitHub Pages artifact.

## Existing safety notices preserved

The following existing warnings remain authoritative and must be retained in the redesigned UI and project documentation:

1. README: this repository is a front-end demo; offers are stored only in the browser that created them; there is no real authentication, shared database, private messaging, ownership verification, escrow, payment handling, or dispute resolution.
2. README: never request or store passwords, recovery codes, one-time codes, or private email credentials; do not bypass platform security or transfer restrictions; some platforms may prohibit account transfers.
3. SECURITY: never collect account passwords, email passwords/private email access, recovery codes, one-time passwords, or authentication tokens.
4. SECURITY: a public listing is not proof of ownership; do not facilitate stolen, compromised, or unauthorized accounts; check current platform rules and use only platform-approved verification/transfer methods.
5. SECURITY: the static demo has no real moderation, enforcement, or dispute resolution; do not rely on it to protect a transaction.
6. SECURITY: vulnerability reports must not contain passwords, tokens, or other secrets.

These notices are intentionally restated here as an audit record, not as a replacement for the original README or SECURITY policy.

## Problems and risks found

- No package manager, workspace configuration, build pipeline, application source separation, or dependency lockfile.
- No backend or API; browser storage is local to one browser and is not a shared marketplace.
- No database schema, migrations, constraints, indexes, or backup/restore process.
- No account authentication, email verification, password reset, session lifecycle, or role enforcement.
- No server-side authorization or validation. Client-side checks are not security boundaries.
- No private messaging, notifications, matching engine, ratings, reporting workflow, moderator actions, or audit log.
- The demo form accepts user-provided free text and optional public contact text; there is no server-side secret detection, moderation, or abuse throttling.
- Listings are not verified and no ownership verification mechanism exists.
- No privacy policy, terms of use, retention/deletion policy, or legal review.
- No unit, integration, end-to-end, accessibility, or security tests.
- The Pages workflow publishes the repository root. A Next.js migration must deliberately replace or reconfigure static publishing; simply moving the old index would break the current Pages site.
- Existing browser storage data has no migration/export path. Moving the old page should preserve its source under `legacy/`, but its localStorage data will not automatically become database records.

## Missing before production

- Monorepo workspaces and reproducible dependency installation.
- Next.js/TypeScript/Tailwind web app and a separately deployed typed API.
- Shared Zod schemas and documented API contracts.
- PostgreSQL schema, Prisma migrations, safe development-only seed data, and production migration procedure.
- Secure authentication, session/refresh rotation, email delivery, role-based access control, rate limiting, strict CORS, security headers, and centralized error handling.
- Server-side offer validation, reciprocal matching rules, messaging safety controls, reporting, moderation, and auditable admin actions.
- Automated tests and CI, dependency/security scanning, secret scanning, and protected deployment environments.
- Operational monitoring, incident response, daily database backups, retention, and tested restoration.
- Privacy/terms drafts reviewed by qualified legal counsel and a platform-by-platform policy review.

## Migration constraints

- Preserve the original `index.html` under `legacy/` when the new app is ready to become the root experience.
- Preserve the warnings above in the new UI; do not imply that a listing is verified.
- Never add fields for credentials belonging to accounts offered for exchange. The app must never request passwords, recovery codes, authentication tokens, or private email access for those accounts.
- Do not implement a transfer workflow that bypasses a platform's rules. Check each platform's current terms before enabling any exchange-related feature.
- Treat the current prototype and any future local seed data as non-production. Never seed sample users or offers into production.
- Do not call the service production-ready until the security, privacy, legal, operational, and restoration checks have passed.

## Verification status

This audit is based on reading the five files listed in the scope. No application tests were present to run at audit time. No production services or credentials were configured or tested.
