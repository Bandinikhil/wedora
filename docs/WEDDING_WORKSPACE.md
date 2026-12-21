# Wedding workspace review

[Local setup and walkthrough](../README.md#local-wedding-review) · [Routes and API](ROUTE_MAP.md) · [Architecture](adr/0001-full-stack-nextjs.md)

## Scope and visual references

The implementation follows Stitch project `9113658269868741167`, using its Quiet Celebration tokens, the existing local typefaces and photography, and the illustrations embedded in the supplied HTML. Stitch returned empty screenshot objects, so the comparison used local renders of both versions of every HTML file.

| Screen | Implementation |
| --- | --- |
| 02, 03, 04, 05 | Welcome, details, celebration selection and persisted success summary |
| 05A, 05B | Paste a link or open it directly, switch accounts, verify, accept or decline |
| 06 | Dashboard using desktop `node_8999990216029102882` and mobile `node_3892852767615837010` |
| 07, 07A | Family directory, Admin actions, invitation modal and mobile sheet |

Screen 06 keeps the top bar. Screen 07 keeps the sidebar and mobile drawer. They share the dashboard, celebrations and family destinations. On small screens the account menu exposes wedding edits and the celebration list has an Add action. The dashboard portrait is decorative artwork from the design. There is no profile photo upload. Unavailable modules have no active navigation. Invitees see only the permissions available now. Pending rows use the email because the invite form collects no name. Prototype state controls are omitted. The server selects each invitation state.

## Access and lifecycle

- The existing Better Auth session determines identity. Only a validated `/join/` path can override the normal post-login destination. No user or wedding identifier from a request grants rights. Individual pages and API operations check access on the server.
- The creator is the sole Admin. Only the Admin edits the wedding, adds or edits events, views pending invitations and administers other members. No mutation assigns Admin or changes the creator's membership. Manager and Member can read wedding details, events and the active directory including names and emails. Differentiated planning permissions remain open.
- Drafts use per-account session storage in the current tab and include unfinished custom event names. Back follows the preceding onboarding step when available. A link to celebrations without valid details opens the details step and waits for Continue. Successful creation clears the draft. Retrying a committed creation opens the existing workspace. At least one celebration is required, with up to 50 during onboarding.
- Dates are calendar days stored at UTC midnight. Event wall times are separate. The countdown and upcoming celebration use Asia/Kolkata and refresh every 30 seconds and on window focus. An event stays upcoming through its scheduled minute. Untimed events follow scheduled ones on the same date. Events without dates stay off the upcoming list.
- Dashboard reads use the active membership checked for that request. Changing membership resets open workspace forms and messages. Event pages query the selected event within that membership's wedding and omit other celebrations and the family directory.
- One transaction writes the wedding, owner membership and selected events. A private slug remains stable through edits. A second transaction pattern checks the invitation, verified profile and active membership, then creates the collaborator and consumes the link. Duplicate requests cannot create a second active membership. Removal preserves the inactive record and frees the account to join again.
- Invitations use 32 random bytes encoded as base64url, stored in MongoDB as a SHA-256 digest. The digest locates the invitation before membership exists. Subsequent writes include its wedding scope. A matching verified email is required to see wedding details, accept or decline. The seven-day deadline is checked at use time. Expired rows remain available for Admin review, resend or revocation. Resend rotates the token. Consumed links cannot be reused.
- The server requests a 30-minute Better Auth verification link only for a matching pending invitation. The invitation page rechecks verification when it regains focus and uses the server's one-minute resend deadline. New accounts still sign in separately. Verification does not accept the invitation. Keep invitation and verification URLs out of access logs and analytics.
- Delivery follows the database transaction. Temporary failures remain visible and recoverable from Family & members. A Resend response indicates queue acceptance only. Invitation and verification emails include HTML buttons and a plain-text link. The Admin sees a test-mode notice with a resend.dev sender. The optional server-only `RESEND_TEST_RECIPIENT` restricts that sender before saving an invitation. If Resend rejects a test recipient, the server revokes the rejected link so the Admin can correct the address. Live inbox delivery and production Atlas configuration require separate verification. File delivery is opt-in on loopback and contains the original links.
- Initial invitations and resends reserve one of 15 attempts per rolling minute in the same transaction as the invitation. Each wedding keeps at most 15 timestamps in `invitation_attempts`. Existing records need no migration. Delivery failures count toward this limit. An unexpired pending invitation has a one-minute cooldown, with immediate retry available after a delivery failure. Failed deliveries are listed separately from pending invitations.

## MongoDB indexes

Indexes initialize on first use through the existing connection pool. The database must support transactions and index creation. Audit existing duplicate emails or active memberships before connecting an existing deployment.

| Collection | Keys |
| --- | --- |
| users | Unique normalized email |
| weddings | Unique slug |
| wedding_members | Unique user_id filtered to active records, plus wedding_id and status |
| events | Unique wedding_id and normalized name_key, plus wedding_id and date |
| member_invitations | Unique token_hash, unique wedding_id and email filtered to pending rows, plus wedding_id, status and expires_at |

## Verification

Run `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:auth` and `npm run test:wedding` sequentially. The Playwright fixtures use disposable replica sets and synthetic accounts. Tests override Resend credentials. A provider mock checks both email formats, the verification journey, rejected addresses and malformed responses. The wedding suite covers the complete journey at desktop, tablet and mobile widths, server validation, transaction races, account switching, verified ownership, stale links, owner protection, cross-wedding access, removal and mail failure. Set `WEDORA_SCREENSHOTS` to a private output directory when running the wedding suite to save desktop and mobile captures. These contain synthetic data.
