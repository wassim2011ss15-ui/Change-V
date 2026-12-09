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

The seed command explicitly sets development mode and refuses to run unless `ALLOW_DEMO_SEED=true`. Never use it in staging or production.

## Database commands

- `pnpm db:validate` — validate the Prisma schema.
- `pnpm db:generate` — generate Prisma Client.
- `pnpm db:migrate:dev` — create/apply a development migration.
- `pnpm db:migrate:deploy` — apply committed migrations.
- `pnpm db:seed:dev` — insert synthetic local-only sample data.

## Quality commands

```sh
pnpm lint
pnpm format:check
pnpm typecheck
pnpm build
```

GitHub Actions validates the Prisma schema, applies migrations to an ephemeral PostgreSQL service, runs the guarded development seed, and builds the workspaces. It does not provision production infrastructure.

## Security and scope

The schema deliberately has no fields for third-party account passwords, recovery codes, verification codes, private email access, or authentication tokens. `Session.sessionSecretHash` is only a hash of a CHANGE V application's own session secret. The application must never ask users to provide credentials for external platforms.

Listings are informational and do not prove ownership or transfer eligibility. Check each platform's current terms before enabling any exchange-related workflow. This project does not implement automated account transfer or account credential collection.
