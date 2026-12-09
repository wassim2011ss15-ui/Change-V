# CHANGE V

CHANGE V is an early bilingual (Arabic/English) project foundation. The repository is a pnpm monorepo with a Next.js web app, a Fastify API, shared TypeScript definitions, and PostgreSQL managed through Prisma.

## Workspace layout

- `apps/web` — Next.js, React, TypeScript, and Tailwind CSS.
- `apps/api` — Fastify API and Prisma database client.
- `packages/shared` — shared platform constants and types.
- `database` — Prisma schema, PostgreSQL migrations, and development-only synthetic seed.
- `docs` — audit and architecture documents.
- `legacy/index.html` — preserved original static prototype.

## Requirements

- Node.js 22+
- pnpm 10.17.1
- Docker Desktop or Docker Engine

## Local database setup

1. Copy `.env.example` to `.env`. Never commit `.env`.
2. Start PostgreSQL: `docker compose up -d postgres`.
3. Install dependencies: `pnpm install`.
4. Generate Prisma Client: `pnpm db:generate`.
5. Apply migrations: `pnpm db:migrate:deploy`.
6. Optional: insert clearly synthetic development data with `pnpm db:seed:dev`.
7. Set a unique `JWT_ACCESS_SECRET` (at least 32 characters), `NEXT_PUBLIC_API_BASE_URL`, and the SMTP settings in `.env`.

The seed command explicitly sets development mode and refuses to run unless `ALLOW_DEMO_SEED=true`. Never use it in staging or production.

## Database commands

- `pnpm db:validate` — validate the Prisma schema.
- `pnpm db:generate` — generate Prisma Client.
- `pnpm db:migrate:dev` — create/apply a development migration.
- `pnpm db:migrate:deploy` — apply committed migrations.
- `pnpm db:seed:dev` — insert synthetic local-only sample data.

## Quality commands

```sh
pnpm test
pnpm lint
pnpm format:check
pnpm typecheck
pnpm build
```

GitHub Actions validates the Prisma schema, applies migrations to an ephemeral PostgreSQL service, runs the guarded development seed, executes Vitest authentication/authorization tests, and builds the workspaces. It does not provision production infrastructure.

## Security and scope

`User.passwordHash` is an Argon2id hash used only for CHANGE V sign-in. It is not a credential for any external platform. Email-verification and password-reset tokens are one-time values whose hashes alone are stored in `AuthToken`; refresh tokens are rotated and only their hashes are stored in `Session`. Never collect third-party account passwords, recovery codes, verification codes, private email access, or platform authentication tokens.

Authentication routes are deny-by-default: only explicitly public routes skip the session check. Roles are checked against the current database user on each protected request. Login, registration, refresh, password recovery, and verification endpoints have stricter rate limits. The SMTP provider is configured through `.env`; without SMTP, verification links are logged only in development. The built-in rate limiter is in-memory and must be replaced with a shared store before running multiple API instances. A production deployment, age/eligibility policy, formal appeal workflow, complete data deletion/export workflow, retention schedule, and independent security/legal/platform-policy reviews are still required.

The web app includes sign-in, registration, email verification, password reset, and a bilingual community dashboard. The dashboard provides public offer publishing and discovery, user search, friend requests, accepted-friend lists, private exchange proposals, and private conversations after a proposal is accepted. These screens call the API using `NEXT_PUBLIC_API_BASE_URL`.

Social routes are registered under the authenticated API and expose only public profile fields in user search. Friend requests are recipient-decided; private proposals are restricted to accepted friends, and accepted proposals link to a two-participant conversation. These features do not verify external account ownership or transfer eligibility. Authenticated users can submit rate-limited reports about users, published offers, and messages they can access. Users can block/unblock others; blocking removes friendship and pending requests/proposals, closes the conversation, and prevents further discovery or messaging between the pair. Moderators and admins have a protected report queue with assignment, warning, content hide/removal, user suspension, and dismissal actions; moderation actions and assignments are audited. The dashboard includes block controls and a role-gated moderation queue.

Listings are informational and do not prove ownership or transfer eligibility. Check each platform's current terms before enabling any exchange-related workflow. This project does not implement automated account transfer or account credential collection.


## Policy drafts and release status

- `PRIVACY-DRAFT.md` and `TERMS-DRAFT.md` are review drafts only, not approved legal notices. Do not publish them as final policies until the operator details, applicable jurisdictions, eligibility/minimum age, retention, deletion, and support processes are reviewed.
- `docs/MODERATION.md` describes implemented report, block, and moderator workflows plus their limitations.
- CHANGE V is not production-ready. Do not enable public account registration or promote account exchange until platform-specific rules, eligibility, privacy, security, and operational release gates have been reviewed and satisfied.
