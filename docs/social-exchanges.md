# Friends and private exchanges

The social API requires an authenticated CHANGE V session. User search returns public display names and avatar URLs only; it never returns email addresses.

## Public offers

- `GET /offers` — browse published public offers with platform filters and pagination.
- `POST /offers` — publish a listing after acknowledging platform rules.
- `PATCH /offers/:id` and `DELETE /offers/:id` — update or remove your own listing.

## User discovery and friendships

- `GET /users?q=<display-name>&page=1&pageSize=20` — search active users.
- `GET /friends` — list accepted friends.
- `DELETE /friends/:friendId` — remove an accepted friendship.
- `GET /friend-requests` — list pending incoming and outgoing requests.
- `POST /friend-requests` with `{ "recipientId": "<user-uuid>" }` — send a request.
- `POST /friend-requests/:id/accept` — accept a request addressed to the current user.
- `POST /friend-requests/:id/decline` — decline a request addressed to the current user.

Pending requests are unique for an unordered user pair. A declined request can be sent again. Self-requests and requests to inactive accounts are rejected.

## Private exchange proposals

- `GET /exchange-proposals` — list proposals where the current user is sender or recipient.
- `POST /exchange-proposals` with `{ "recipientId": "...", "senderOfferId": "...", "recipientOfferId": "..." }` — send a proposal to an accepted friend. `recipientOfferId` is optional.
- `POST /exchange-proposals/:id/accept` — only the intended recipient can accept; this creates a private conversation.
- `POST /exchange-proposals/:id/decline` — only the intended recipient can decline.

Both referenced offers must be published and owned by the corresponding user. Proposal lists are scoped to the sender and recipient. The resulting conversation uses the existing participant-only messaging checks.

- `GET /blocks` — list accounts you have blocked.
- `POST /blocks` with `{ "userId": "<user-uuid>" }` — block an active user. This removes an existing friendship, declines pending friend requests and proposals in either direction, and closes open conversations between the pair.
- `DELETE /blocks/:userId` — unblock an account you previously blocked. Unblocking does not reopen old conversations or restore friendships and requests.
- `POST /reports` — submit a report about an active user, a published offer, or a message in a conversation you can access. Reports are rate-limited and enter the existing moderation queue.

## Safety

CHANGE V does not collect external platform passwords, verification codes, recovery codes, or login tokens. A public profile or offer is not proof of account ownership. Users should check each platform's current rules and only proceed with activity permitted by those rules.

The home dashboard supports Arabic and English, creates public listings, searches for friends, manages requests, sends private proposals, and opens accepted proposal conversations. Blocking is available through the authenticated API; the web dashboard still needs a dedicated block-management interface.
Blocking prevents direct social contact and closes private conversations, but it does not remove public offers or hide public listings. Reports remain available for content that violates the rules.
