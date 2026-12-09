# CHANGE V — Trust and moderation operations

## Implemented controls

- Authenticated users can report an account, a published offer, or a message in a conversation they can access.
- Users can block and unblock other users.
- Blocking removes the friendship, clears pending friend requests, declines pending private proposals, and closes the open conversation between the two users.
- Blocked users are excluded from user discovery, offer discovery, matching, and conversation lists; conversation reads and new messages are denied while a block exists.
- Moderators and administrators can view a paginated report queue, assign reports to themselves, and record warnings, hide/remove content, suspend a reported user, or dismiss a report.
- Suspending a user revokes active sessions.
- Moderation actions and report assignments are written to audit records.

## Operational handling

1. Review the report and the minimum context necessary to understand it.
2. Do not ask users to provide passwords, recovery codes, verification codes, session cookies, or third-party account credentials.
3. Use the least severe action that addresses the reported issue.
4. Record a clear reason for every action. Do not include secrets or unnecessary personal data in reasons.
5. Escalate suspected account compromise, threats, fraud, or safety emergencies to the service operator using a separately established incident process.
6. Do not promise review deadlines until staffed support coverage exists.

## Known limitations and launch blockers

- A formal appeal/review-against-decision workflow is not implemented.
- Moderator staffing, escalation contacts, response-time targets, and an incident-response rota are not defined.
- There is no independent proof of ownership or transfer eligibility for third-party accounts.
- Platform-specific transfer rules have not been independently reviewed.
- A full user data export/deletion workflow and retention schedule are not implemented.
- The current API rate limiter is in-memory and must be replaced by a shared store before running multiple API instances.
- Moderator role assignment must be performed through a controlled administrative process; there is no public role-escalation endpoint.
- Moderation actions are not a substitute for a legal review or independent security assessment.

Do not open the service to the public until these blockers are resolved and tested.
