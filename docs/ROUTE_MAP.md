# Routes

The landing page at `/` and email sign-in at `/sign-in` are implemented. Registration at `/sign-in?mode=signup` leads to the same sign-in prompt at `/sign-in?mode=registered` for new and existing addresses. Sign-in preserves validated invitation paths. Otherwise `/dashboard` resolves the session and directs accounts without a wedding to `/onboarding`. Signed-in visitors can also open the workspace from the homepage.

Implemented private pages include `/onboarding` (welcome, details, celebrations, created and join steps), `/join/[token]`, `/dashboard`, `/events`, `/events/[eventId]` and `/settings/members`. Admins and Managers can open the celebration editor at `/events/[eventId]?edit=1`. Wedding edits at `/dashboard?edit=1` and invitations at `/settings/members?invite=1` remain Admin-only. The slug displayed as `/w/[slug]` is reserved for later publishing.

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
| GET, POST | `/weddings/{id}/events` | List active celebration summaries or add a celebration |
| GET, PATCH | `/events/{id}` | View or edit one active celebration within the current wedding |
| PATCH | `/events/{id}/status` | Admin or Manager archives or restores a celebration with `{"status":"archived"}` or `{"status":"active"}` |
| GET | `/weddings/{id}/members` | Active directory and Admin-only invitations |
| PATCH, DELETE | `/weddings/{id}/members/{target}` | Change a collaborator role or remove a membership |
| POST | `/weddings/{id}/members/invite` | Invite a Manager or Member |
| POST, DELETE | `/weddings/{id}/members/invitations/{target}` | Rotate and resend a link or revoke it |
| POST | `/member-invitations/resolve` | Validate a pasted link and return a local path |
| POST | `/member-invitations/{token}/verify`, `/accept`, `/decline` | Request verification or respond to the invitation |

The private `/events` page reads active and archived summaries directly from server services. Use `?view=grid` for cards and `?filter=upcoming`, `?filter=completed` or `?filter=archived` to narrow the list. The default timeline shows all active celebrations, including those without dates.

Only Admins and Managers can create, edit, archive and restore celebrations in their wedding. Event fields include `name`, `date`, `time`, `endTime`, `venue`, `address`, `mapsLink`, `description`, `dressCode` and `notes`. Use null for undecided dates and times and empty strings for blank text. A date is required for a start time. An end time must follow the start time on the same day. Schedule summaries omit addresses, map links, descriptions, dress codes and private notes. These fields are available on the authenticated celebration detail only.

For celebration edits, read `version` from `GET /events/{id}` and include it with at least one changed field in `PATCH /events/{id}`. For example, `{"version":3,"venue":"Garden Hall"}` leaves the schedule intact. Omitted fields keep their saved values. Send `"endTime":null` to clear the end time. The server validates the resulting schedule, so clearing a start time also requires clearing any existing end time in the same request.

Creating a celebration returns version 0. Each successful edit returns the incremented version. Archiving and restoring also advance it. A missing version fails validation with HTTP 400. A stale edit returns `409 EVENT_CHANGED`. Fetch the latest details and resolve any conflicting fields before saving again.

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
