# CHANGE V

CHANGE V is an early bilingual (Arabic/English) project foundation. The repository is now a pnpm monorepo with a Next.js web app, a Fastify API, shared TypeScript definitions, and a local PostgreSQL container.

## Workspace layout

- `apps/web` — Next.js, React, TypeScript, and Tailwind CSS. The current page is a starter shell, not a completed marketplace.
- `apps/api` — Fastify API with a basic health endpoint.
- `packages/shared` — shared platform constants and types.
- `database` — reserved for database schema and migrations.
- `docs` — audit and architecture documents.
- `legacy/index.html` — preserved original static prototype.

## Requirements

- Node.js 22+
- pnpm 10.17.1
- Docker Desktop or Docker Engine (for local PostgreSQL)

## Local setup

1. Copy `.env.example` to `.env` and keep local secrets out of Git.
2. Start PostgreSQL:

   ```sh
   docker compose up -d postgres
   ```

3. Install dependencies and build:

   ```sh
   pnpm install
   pnpm build
   ```

4. Start the web app and API:

   ```sh
   pnpm dev
   ```

The web app runs on the Next.js development port (normally 3000); the API health endpoint is at `http://localhost:4000/health`.

## Quality commands

```sh
pnpm lint
pnpm format:check
pnpm typecheck
pnpm build
```

GitHub Actions runs these checks for pull requests. GitHub Pages builds the static export from `apps/web/out`; the Fastify API is not hosted by GitHub Pages.

## Safety and scope

This foundation does not yet provide authentication, a shared offer database, private messaging, account verification, payments, or account-transfer functionality. Never request or store third-party account passwords, recovery codes, one-time codes, authentication tokens, or private email access. User-submitted claims are not proof of ownership. Check each platform's current rules; transfers may be restricted or prohibited.
