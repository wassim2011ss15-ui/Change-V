# CHANGE V — Privacy notice draft

**Status: draft for review, not a legally approved privacy policy. Do not use this document as a public legal notice until the operator, hosting locations, applicable jurisdictions, retention periods, contact details, and user-rights process have been confirmed by qualified counsel.**

## Information the application may process

- Account information: email address, display name, and an Argon2id password hash for CHANGE V sign-in.
- Security information: session identifiers, hashed refresh tokens, one-time email verification and password-reset token hashes, and session expiry/revocation data.
- User content: public offer descriptions, friend requests, private proposals, private messages, notifications, and reports submitted by users.
- Safety records: blocks, report status, moderator actions, and audit events.
- Technical information: request metadata needed to operate and secure the API. The current application stores a limited user-agent value on sessions. Hosting and infrastructure logs may also exist depending on the deployment provider.

CHANGE V must never request or store passwords, verification codes, recovery codes, private email access, or authentication tokens for third-party gaming or social-media accounts.

## Why information is used

Information is processed to operate CHANGE V accounts, show listings, enable user-selected social features, deliver notifications, secure sessions, prevent abuse, review reports, and maintain service reliability.

## Visibility and sharing

Public offers and limited profile information may be visible to other users. Friend requests, private proposals, private conversations, reports, blocks, and security records are not intended to be public. Access must be restricted by server-side authorization.

The service must not sell personal information. Any infrastructure, email, hosting, database, or monitoring provider must be identified and reviewed before production use. This draft does not identify any production provider because none has been selected.

## Retention and deletion

A complete retention schedule and self-service account/data deletion workflow have not yet been implemented. These are release blockers. Before public launch, the operator must define retention periods for accounts, messages, reports, moderation actions, security logs, and backups, and implement a documented deletion/request process subject to applicable law.

## Security

Passwords are stored only as Argon2id hashes. Refresh tokens and one-time authentication tokens are stored as hashes. The application uses authenticated API routes and role checks, but this does not replace independent security testing or secure production infrastructure.

## User choices and requests

Before launch, publish a verified contact channel and explain how users can access, correct, export, or request deletion of their information where applicable. Do not invent a contact address or promise response times before an operator and support process exist.

## Changes and operator details

The operator's legal identity, service address, jurisdiction, effective date, and privacy contact remain to be completed. This notice must be reviewed and updated before it is shown to users.
