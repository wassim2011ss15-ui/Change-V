# CHANGE V — Product roadmap

This roadmap separates the existing demo from work that requires a real backend and operational safeguards.

## Phase 1 — Static prototype
- [x] Arabic and English interface
- [x] eFootball, Free Fire, Instagram, TikTok, and Facebook categories
- [x] Search, category filters, and sorting
- [x] Demo offer form
- [x] Local-browser demo storage
- [x] Safety notice and clear prototype limitations
- [x] GitHub Pages deployment workflow

## Phase 2 — Shared marketplace foundation
- [x] Select and implement the application stack: Next.js, Fastify, Prisma, PostgreSQL, and pnpm workspaces
- [x] Add secure CHANGE V authentication, sessions, email verification, password reset, and role checks
- [x] Store listings server-side with validation and ownership authorization
- [x] Add listing ownership controls for editing and removal
- [ ] Implement automatic listing expiry and a complete account/data deletion workflow
- [x] Add API rate limits and audit records for moderation actions
- [ ] Replace the in-memory rate limiter with a shared production store; complete backup restore drills
- [ ] Finalize and publish legally reviewed privacy and terms notices, retention rules, and support contact details
- [ ] Define and implement age/eligibility requirements before public registration

## Phase 3 — Trust and safety
- [ ] Design a platform-compliant ownership/eligibility process without collecting passwords
- [x] Add user reports, blocking/unblocking, moderator assignment, content actions, and account suspension
- [ ] Implement an appeal/re-review workflow and staffed escalation procedures
- [ ] Complete fraud and suspected-compromise incident response procedures
- [ ] Independently review whether each supported platform permits the proposed account-related activity
- [ ] Complete independent security, privacy, legal, and platform-policy reviews before public launch

## Phase 4 — Controlled launch
- [ ] Select and configure production web/API hosting, managed PostgreSQL, SMTP, and secrets
- [ ] Run a private test with a small group after eligibility and moderation staffing are approved
- [ ] Complete accessibility, mobile, end-to-end, and independent security testing
- [ ] Configure monitoring, incident response, backup restoration, and support operations
- [ ] Build and test the Android package against a deployed HTTPS service
- [ ] Public launch only after all critical safety and operational requirements are met

**Important:** No payment, escrow, automatic account transfer, or ownership verification is implemented in the current repository. Do not advertise these features until they exist and have been reviewed.
