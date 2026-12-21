# Routes

The landing page at `/` and email sign-in at `/sign-in` are implemented. Registration at `/sign-in?mode=signup` leads to the same sign-in prompt at `/sign-in?mode=registered` for new and existing addresses. Sign-in preserves validated invitation paths. Otherwise `/dashboard` resolves the session and directs accounts without a wedding to `/onboarding`. Signed-in visitors can also open the workspace from the homepage.

Implemented private pages include `/onboarding` (welcome, details, celebrations, created and join steps), `/join/[token]`, `/dashboard`, `/events/[eventId]` and `/settings/members`. Use `/dashboard?edit=1` or `/settings/members?invite=1` for Admin dialogs. The slug displayed as `/w/[slug]` is reserved for later publishing.

## Full product map

App Router group names in parentheses are omitted from URLs.

| Experience | Planned paths |
| --- | --- |
| Marketing `(marketing)` | `/`, `/demo` |
| Auth and onboarding `(auth)` | `/sign-in`, `/onboarding`, `/join/[token]` |
| Private workspace `(workspace)` | `/dashboard`, `/events`, `/events/[eventId]`, `/guests`, `/rsvp`, `/tasks`, `/shopping`, `/expenses`, `/vendors`, `/vendors/discover`, `/vendors/[vendorId]`, `/invitations`, `/website`, `/gallery`, `/documents`, `/settings`, `/settings/members` |
| Public wedding site `(guest)` | `/w/[slug]` with event, venue and map, gallery, and live-stream sections |
| Scoped guest links `(guest)` | `/invitation/[token]`, `/rsvp/[token]`, `/photo-upload/[token]`, `/gallery/[token]` |

Access checks must protect workspace pages, including `/rsvp` and `/gallery`, through member authentication and wedding authorization. Their token-scoped guest equivalents require server-side token checks. The established public wedding path is `/w/[slug]`.

## API families

Better Auth handles `/api/v1/auth/[...all]`, including `sign-up/email`, `sign-in/email`, `get-session` and `sign-out`. Better Auth also processes signed verification links at `GET /api/v1/auth/verify-email`. The server initiates verification from an authorized member invitation.

### Workspace endpoints under `/api/v1`

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/weddings` | Create a private wedding, membership and celebrations |
| GET, PATCH | `/weddings/{id}` | View or update wedding details |
| GET | `/weddings/{id}/dashboard` | Wedding, countdown, events and authorized directory |
| GET, POST | `/weddings/{id}/events` | List or add celebrations |
| GET, PATCH | `/events/{id}` | View or edit one celebration within the current wedding |
| GET | `/weddings/{id}/members` | Active directory and Admin-only invitations |
| PATCH, DELETE | `/weddings/{id}/members/{target}` | Change a collaborator role or remove a membership |
| POST | `/weddings/{id}/members/invite` | Invite a Manager or Member |
| POST, DELETE | `/weddings/{id}/members/invitations/{target}` | Rotate and resend a link or revoke it |
| POST | `/member-invitations/resolve` | Validate a pasted link and return a local path |
| POST | `/member-invitations/{token}/verify`, `/accept`, `/decline` | Request verification or respond to the invitation |

Workspace mutations require a matching Origin. POST and PATCH take up to 16,000 bytes of UTF-8 JSON, including `{}` for actions with no fields. Larger bodies receive HTTP 413 even when streamed. The member and invitation targets are their respective record IDs. Errors have the shape `{error:{code,message}}`. Pages use server services directly for reads, including invitation review.

If wedding creation returns `409 MEMBERSHIP_EXISTS`, onboarding opens the current workspace. Invitation sends share a rolling limit of 15 attempts per wedding per minute. Resending an unexpired link within one minute of sending returns `429 RATE_LIMIT`. With a resend.dev sender, a test-recipient mismatch returns `400 TEST_RECIPIENT` so the Admin can correct the address. If Resend rejects the test recipient after creation, the server revokes the rejected link. After a transient delivery failure, `502 MAIL_FAILED` includes `error.invitationId` so the Admin can immediately retry the same record through the resend endpoint, subject to the wedding limit. If the link changes during delivery, the server returns `409 INVITATION_CHANGED`.

For a matching, pending invitation, a successful verification email request returns `asOf` and `retryAt` in Unix milliseconds. The invitation page reads the same deadline on reload and after a `429 RATE_LIMIT` response. If the user has already verified their email, the endpoint returns `{verified: true}` and skips delivery.

### Future API work

- Remaining event functionality, guests and event attendance, and RSVP summary
- Tasks, shopping, and expenses and budget summary
- Vendors and event links, invitations and publishing
- Photos and signed upload/download URLs, and documents
- Public wedding, invitation, RSVP, and photo-upload endpoints

Use the original API Design as the baseline for remaining API paths. Reconcile the shared-gallery token API before implementing those endpoints.
