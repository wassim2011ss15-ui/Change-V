# CHANGE V release checklist

This checklist separates code that exists from the operational and legal decisions still required. A green CI run is not production approval.

## 1. Repository integration

- [ ] Review and merge PR #6 (authentication) only after explicit owner approval.
- [ ] Review and merge PR #7 (friends and private proposals) after PR #6 is integrated.
- [ ] Review and merge PR #8 (blocking) after PR #7 is integrated.
- [ ] Review and merge PR #9 (moderation actions and policy drafts) after PR #8 is integrated.
- [ ] Protect the release branch and require all CI checks.

## 2. Production infrastructure

- [ ] Choose the web host, API host, and managed PostgreSQL provider.
- [ ] Provision separate development, preview, and production environments.
- [ ] Configure DATABASE_URL, JWT_ACCESS_SECRET, WEB_BASE_URL, WEB_ORIGIN, NEXT_PUBLIC_API_BASE_URL, and SMTP credentials through the hosting secret manager.
- [ ] Replace the in-memory rate limiter with a shared store before running multiple API instances.
- [ ] Configure HTTPS, secure cookies, strict CORS origins, health checks, structured logs, and error monitoring.
- [ ] Configure automated backups and successfully test a restore.
- [ ] Define a support contact, incident response procedure, and operational owner.

## 3. Trust, safety, and legal review

- [ ] Decide the minimum age and parental-consent requirements for each launch jurisdiction.
- [ ] Complete and legally review the privacy notice, terms, data-retention periods, and account-deletion process.
- [ ] Review current transfer rules for eFootball, Free Fire, Instagram, TikTok, and Facebook individually. Disable categories where transfers are prohibited or not clearly permitted.
- [ ] Decide whether the product should support account exchanges at all; public listings are not ownership verification.
- [ ] Implement an appeals process and moderator dashboard UI.
- [ ] Assign trained moderators and define response targets and escalation procedures.
- [ ] Complete independent security review and accessibility review.

## 4. Android release

- [ ] Deploy the web app and API to stable HTTPS addresses.
- [ ] Set the production API URL in the web build and verify sign-in, offers, reports, blocking, and messaging against production services.
- [ ] Choose the Android packaging approach (Capacitor or Trusted Web Activity) after the production domain exists.
- [ ] Configure app ID, app name, icon, splash screen, and Android permissions with least privilege.
- [ ] Store Android signing keys only in a secure secret manager; never commit them to Git.
- [ ] Build a signed release APK/AAB in CI and test installation, login, Arabic/English layout, and network failure behavior on a physical Android device.
- [ ] Publish only after the trust/safety and legal gates above are complete.

## Current status

The repository has passing CI for the current feature branches, including authentication, social features, blocking, moderation API decisions, formatting, type checking, and workspace builds. There is no production hosting configuration, no production database, no Android project or signed APK yet. Do not describe the app as publicly launched or production-ready.
