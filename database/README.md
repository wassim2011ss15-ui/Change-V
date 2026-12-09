# Database

PostgreSQL schema and migrations are managed by Prisma.

- Schema: `schema.prisma`
- Migrations: `migrations/`
- Seed: `seed.ts` (development-only synthetic data)

The models intentionally contain no fields for third-party account passwords, recovery codes, verification codes, private email access, or third-party authentication tokens.

`Session.sessionSecretHash` is exclusively for a CHANGE V application's own session secret, stored as a hash. It is not for any listed platform's credentials.

The demo seed refuses to run unless both `NODE_ENV=development` and `ALLOW_DEMO_SEED=true` are set. Never enable it in staging or production.
