# CHANGE V — Proposed technical architecture

Status: proposal only. This document does not create or deploy any of the components described below.

## 1. Architecture goals

- Replace the browser-only demo with a maintainable bilingual web application and a shared API.
- Keep the web client, API, shared validation contracts, and database concerns separated.
- Enforce authorization and validation on the server; never trust client-side checks.
- Preserve privacy and safety constraints from `SECURITY.md`.
- Keep the initial deployment small and operable. Add queues or extra services only when a real requirement justifies them.

## 2. Recommended stack

| Layer | Proposal | Responsibility |
|---|---|---|
| Monorepo | pnpm workspaces + Turborepo (optional) | Shared scripts, dependency management, and task orchestration. |
| Web app | Next.js + TypeScript + Tailwind CSS | Responsive Arabic/English UI, accessible pages, forms, and server-rendered public content where appropriate. |
| API | Node.js + Fastify + TypeScript | REST endpoints, authentication integration, authorization, validation, rate limits, and business rules. |
| Contracts | Zod in a shared package; OpenAPI generated from API schemas | Reusable request/response validation and documented API contracts. |
| Database | PostgreSQL | Shared persistent data and relational constraints. |
| ORM and migrations | Prisma | Typed database access, schema management, and reviewed migrations. |
| Tests | Vitest + API integration tests + Playwright | Unit, API, and browser end-to-end coverage. |
| CI | GitHub Actions | Install, lint, typecheck, test, build, and security checks on pull requests. |
| Hosting | Managed Next.js hosting + separately hosted API + managed PostgreSQL | Independent deployment and scaling boundaries. Exact providers remain a deployment decision. |

Use maintained, mutually compatible versions and commit the package-manager lockfile. Avoid adding Redis, a message broker, or microservices in the first release unless measured load or a concrete feature requires them.

## 3. Proposed repository layout

```text
change-v/
├── apps/
│   ├── web/                 # Next.js frontend
│   │   ├── app/
│   │   ├── components/
│   │   ├── features/
│   │   ├── messages/         # Arabic and English translations
│   │   └── public/
│   └── api/                 # Fastify HTTP API
│       └── src/
│           ├── modules/
│           ├── plugins/
│           ├── middleware/
│           └── server.ts
├── packages/
│   ├── contracts/            # Zod schemas and shared API types
│   ├── config/               # Shared lint/TypeScript configuration
│   └── ui/                   # Optional reusable UI primitives
├── prisma/
│   ├── schema.prisma
│   ├── migrations/
│   └── seed.ts               # Development-only sample data
├── docs/
│   ├── AUDIT.md
│   └── ARCHITECTURE.md
├── tests/
│   └── e2e/
├── legacy/
│   └── index.html            # Move here only when replacement is ready
├── .github/
│   └── workflows/
├── .env.example
├── package.json
├── pnpm-workspace.yaml
├── pnpm-lock.yaml
└── README.md
```

This is a target layout, not a claim that these files or directories currently exist.

## 4. Runtime request flow

1. The browser loads the Next.js application.
2. The web application calls the API over HTTPS.
3. The API validates input using shared Zod schemas and authenticates the request.
4. Module-level authorization checks whether the current user may perform the requested action.
5. The API applies business rules and accesses PostgreSQL through Prisma.
6. The API returns a typed response; the web application renders it.

The browser must never connect directly to PostgreSQL or receive server secrets.

## 5. Initial API modules

Organize the API as a modular monolith with clear module boundaries:

- **Auth and sessions:** sign-in, sign-out, session lifecycle, recovery, and account deletion. Prefer a mature authentication implementation; use secure, HttpOnly, SameSite cookies and CSRF protections where cookie-based sessions are used.
- **Users:** public profile fields, privacy preferences, and account status.
- **Offers:** create, list, search, edit, expire, and delete offers. Enforce ownership and status transitions on the server.
- **Matching:** suggest compatible offers without implying that an account is verified or transferable.
- **Messaging:** only after abuse controls, blocking, reporting, and moderation processes are ready.
- **Reports and moderation:** report intake, review queues, moderator decisions, appeals, and auditable actions.
- **Admin and audit:** least-privilege administrative operations and append-only security-relevant audit events.

Do not build payments, escrow, automated account transfer, or account credential collection into the initial architecture.

## 6. Initial data model

A minimal relational model may include:

- `User`: internal ID, authentication-provider reference, account status, timestamps.
- `Profile`: user-owned public display name and carefully limited public profile fields.
- `Offer`: owner ID, platform category, wanted category, public description, status, created/updated/expiry timestamps.
- `Report`: reporter ID, target type/ID, reason, status, review timestamps.
- `Block`: blocker ID, blocked user ID, created timestamp.
- `ModerationAction`: moderator ID, action type, target, reason, timestamp.
- `AuditEvent`: actor, event type, target reference, timestamp, and minimal non-secret metadata.

Add foreign keys, uniqueness constraints, indexes for common searches, and explicit deletion/retention behavior. Do not put passwords, recovery codes, one-time codes, private email access, or authentication tokens for listed third-party accounts into any model.

## 7. Security, privacy, and trust boundaries

- Validate every request on the server; client validation is for usability only.
- Enforce object-level authorization on every read and write involving private or user-owned data.
- Use secure sessions, CSRF defenses where applicable, rate limits, strict CORS allowlists, security headers, and centralized safe error handling.
- Keep secrets in the hosting provider's secret manager. Commit only placeholder values in `.env.example`.
- Redact credentials and sensitive personal data from logs. Do not log message contents by default.
- Minimize public contact information; prefer in-app communication only after moderation and abuse controls exist.
- Add report, block, moderation, appeal, and incident-response workflows before opening the service to the public.
- Treat ownership claims as unverified unless a platform-approved, independently reviewed process exists. Never request account passwords or bypass platform controls.
- Review current transfer rules for every supported platform before enabling any exchange-related flow.
- Establish privacy notices, terms, retention/deletion procedures, and a data-subject request process before production.

## 8. CI, testing, and release gates

For every pull request, CI should run:

1. Frozen-lockfile dependency installation.
2. Formatting/lint checks.
3. TypeScript type checking.
4. Unit tests for shared contracts and business rules.
5. API integration tests against an ephemeral test database.
6. Prisma schema/migration validation.
7. Production builds for web and API.
8. Dependency and secret scanning.

Playwright should cover critical user journeys, Arabic/English direction and navigation, access-control boundaries, and report/block flows. Add accessibility checks and manual review for sensitive workflows.

Deploy only from protected branches after required checks pass. Run database migrations as an explicit release step with a rollback/forward-fix plan. Keep production secrets and environments separate from preview and development.

## 9. Operations and backups

- Use managed PostgreSQL with encryption in transit and at rest where supported.
- Configure automated backups and point-in-time recovery according to the service's capabilities and the project's recovery objectives.
- Test restoration regularly; a successful backup job alone is not proof of recoverability.
- Add health checks, structured logs, error monitoring, uptime monitoring, and an incident-response runbook.
- Define retention periods and deletion behavior for accounts, offers, reports, and audit events.

## 10. Migration sequence

1. **Foundation:** add workspace configuration, TypeScript settings, shared linting, and CI without removing the current live prototype.
2. **Web shell:** build the Next.js bilingual shell and reproduce the existing categories and responsive design.
3. **API and database:** add Fastify, PostgreSQL, Prisma migrations, and shared Zod contracts.
4. **Identity and offers:** implement authentication, server-side offer CRUD, authorization, and rate limits.
5. **Safety controls:** implement reporting, blocking, moderation, audit events, privacy controls, and operational procedures.
6. **Verification:** add full tests, accessibility review, security review, platform-policy review, backup restoration test, and legal review.
7. **Cutover:** move the old `index.html` to `legacy/` only after the new deployment is healthy and the Pages workflow has been replaced with the correct deployment configuration.

## 11. Open decisions before implementation

- Choose the API hosting provider, web hosting provider, and managed PostgreSQL provider.
- Decide whether authentication is handled by a mature managed provider or a reviewed self-hosted solution.
- Confirm the legal and platform-policy position for every account category.
- Define supported jurisdictions, minimum age, privacy requirements, and moderation staffing.
- Set recovery-point and recovery-time objectives for backups.
- Decide whether private messaging is appropriate at all for the first public release.

No implementation, deployment, or production-readiness claim is implied by this proposal.
