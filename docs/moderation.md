# Moderation workflow

All moderation endpoints require an authenticated account with the MODERATOR or ADMIN role. Regular users cannot read or change the moderation queue.

## Queue

- GET /moderation/reports — list up to 50 oldest reports with status OPEN or REVIEWING.
- PATCH /moderation/reports/:id — assign, action, or dismiss an open report.

Request body fields: status (REVIEWING, ACTIONED, or DISMISSED), optional action (WARNING, HIDE_CONTENT, REMOVE_CONTENT, SUSPEND_USER, RESTORE_CONTENT, or DISMISS_REPORT), and reason.

For REVIEWING, omit action; the report is assigned to the current moderator. For ACTIONED, an action is required. For DISMISSED, the report is closed without a content action.

## Supported decisions

- WARNING — send a moderation notice to the reported user.
- SUSPEND_USER — suspend an active user and revoke their active sessions.
- HIDE_CONTENT — pause a published offer or hide a sent message.
- REMOVE_CONTENT — remove a published offer or mark a sent message deleted.
- RESTORE_CONTENT — restore a paused/removed offer or hidden/deleted message.
- DISMISS_REPORT — dismiss a report without applying an enforcement action.

Each enforcement decision is recorded in ModerationAction and every review decision creates an AuditLog entry. Actions and report updates are performed in one database transaction. Invalid target/action combinations and stale content states are rejected.

## Remaining release work

The current workflow does not yet provide an appeals interface, moderator dashboard UI, staffed review coverage, or an incident-response process. Those are release blockers, not implied capabilities. Moderator actions should be used only by trained, authorized reviewers with a documented policy.
