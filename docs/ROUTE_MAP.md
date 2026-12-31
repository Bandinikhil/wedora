# Routes

The landing page at `/` and email sign-in at `/sign-in` are implemented. Registration at `/sign-in?mode=signup` leads to the same sign-in prompt at `/sign-in?mode=registered` for new and existing addresses. Sign-in preserves validated invitation paths. Otherwise `/dashboard` resolves the session and directs accounts without a wedding to `/onboarding`. Signed-in visitors can also open the workspace from the homepage.

Implemented private pages include `/onboarding` (welcome, details, celebrations, created and join steps), `/join/[token]`, `/dashboard`, `/events`, `/events/[eventId]`, `/guests`, `/rsvp` and `/settings/members`. Admins and Managers can open the celebration editor at `/events/[eventId]?edit=1`. Wedding edits at `/dashboard?edit=1` and invitations at `/settings/members?invite=1` remain Admin-only. The Admin can publish a general invitation separately from personal RSVP links. The [gallery](GALLERY_PLAN.md) is available in local development.

- `/gallery?event=<eventId>` filters the member gallery. Use `unassigned` for photos without a celebration or `review` for the Admin and Manager queue.
- `/api/v1/gallery` lists photos with `GET`, uploads one file with `PUT` and processes member changes with `POST`. `/api/v1/gallery/[id]` redirects to an authorized thumbnail or preview.
- `/photo-upload/[token]` accepts submissions via `PUT /api/v1/public/photo-upload/[token]`. Separate viewing links at `/gallery/[token]` use `GET /api/v1/public/gallery/[token]` and `GET /api/v1/public/gallery/[token]/[id]`.

## Full product map

App Router group names in parentheses are omitted from URLs.

| Experience | Planned paths |
| --- | --- |
| Marketing `(marketing)` | `/`, `/demo` |
| Auth and onboarding `(auth)` | `/sign-in`, `/onboarding`, `/join/[token]` |
| Private workspace `(workspace)` | `/dashboard`, `/events`, `/events/[eventId]`, `/guests`, `/rsvp`, `/tasks`, `/shopping`, `/expenses`, `/vendors`, `/vendors/discover`, `/vendors/[vendorId]`, `/invitations`, `/gallery`, `/documents`, `/settings`, `/settings/members` |
| Scoped guest links `(guest)` | `/invitation/[token]`, `/rsvp/[token]`, `/photo-upload/[token]`, `/gallery/[token]` |

Access checks must protect workspace pages, including `/rsvp` and `/gallery`, through member authentication and wedding authorization. Their token-scoped guest equivalents require server-side token checks.

## API families

Better Auth handles `/api/v1/auth/[...all]`, including `sign-up/email`, `sign-in/email`, `get-session` and `sign-out`. Better Auth also processes signed verification links at `GET /api/v1/auth/verify-email`. The server initiates verification from an authorized member invitation.

### Workspace endpoints under `/api/v1`

| Method | Path | Purpose |
| --- | --- | --- |
| POST | `/weddings` | Create a private wedding, membership and celebrations |
| GET, PATCH | `/weddings/{id}` | View or update wedding details |
| GET | `/weddings/{id}/dashboard` | Wedding, countdown, events, guest totals and authorized directory |
| GET, POST | `/weddings/{id}/events` | List active celebration summaries or add a celebration |
| GET, PATCH | `/events/{id}` | View or edit one active celebration within the current wedding |
| PATCH | `/events/{id}/status` | Admin or Manager archives or restores a celebration with `{"status":"archived"}` or `{"status":"active"}` |
| GET, POST | `/weddings/{id}/guests` | List or search parties with optional `q`, or create a guest |
| POST | `/weddings/{id}/guests/import` | Import selected contacts and optional celebration assignments |
| POST | `/weddings/{id}/guests/assign` | Add celebrations to existing guests without removing earlier replies |
| PATCH, DELETE | `/guests/{id}` | Edit a party and its assignments, or remove it with all its replies |
| GET, POST | `/events/{id}/guests` | List guests for an active event or assign a party by `guestId` and `version` |
| GET | `/weddings/{id}/rsvp/summary` | Count invited, complete and partial households, plus replies and attendees per event |
| POST | `/guests/{id}/whatsapp` | Prepare a personal draft, recheck it before opening WhatsApp or record manual confirmation |
| POST | `/guests/{id}/rsvp-link` | Issue, replace or revoke a private guest link |
| GET | `/weddings/{id}/members` | Active directory and Admin-only invitations |
| PATCH, DELETE | `/weddings/{id}/members/{target}` | Change a collaborator role or remove a membership |
| POST | `/weddings/{id}/members/invite` | Invite a Manager or Member |
| POST, DELETE | `/weddings/{id}/members/invitations/{target}` | Rotate and resend a link or revoke it |
| POST | `/member-invitations/resolve` | Validate a pasted link and return a local path |
| POST | `/member-invitations/{token}/verify`, `/accept`, `/decline` | Request verification or respond to the invitation |

The private `/events` page reads active and archived summaries directly from server services. Use `?view=grid` for cards and `?filter=upcoming`, `?filter=completed` or `?filter=archived` to narrow the list. The default timeline shows all active celebrations, including those without dates.

Only Admins and Managers can create, edit, archive and restore celebrations in their wedding. Event fields include `name`, `date`, `time`, `endTime`, `venue`, `address`, `mapsLink`, `description`, `dressCode` and `notes`. Use null for undecided dates and times and empty strings for blank text. A date is required for a start time. An end time must follow the start time on the same day. A celebration also accepts an optional YouTube `streamUrl` and `streamState` of Upcoming, Live or Recording. Schedule summaries omit addresses, map links, descriptions, dress codes and private notes. The Admin may share venues, addresses, maps, dress codes and video links on selected published celebrations. Notes and descriptions remain private.

For celebration edits, read `version` from `GET /events/{id}` and include it with at least one changed field in `PATCH /events/{id}`. For example, `{"version":3,"venue":"Garden Hall"}` leaves the schedule intact. Omitted fields keep their saved values. Send `"endTime":null` to clear the end time. The server validates the resulting schedule, so clearing a start time also requires clearing any existing end time in the same request.

Creating a celebration returns version 0. Each successful edit returns the incremented version. Archiving and restoring also advance it. A missing version fails validation with HTTP 400. A stale edit returns `409 EVENT_CHANGED`. Fetch the latest details and resolve any conflicting fields before saving again.

Workspace mutations require a matching Origin. POST and PATCH take up to 16,000 bytes of UTF-8 JSON, including `{}` for actions with no fields. Larger bodies receive HTTP 413 even when streamed. The member and invitation targets are their respective record IDs. Errors have the shape `{error:{code,message}}`. Pages use server services directly for reads, including invitation review.

If wedding creation returns `409 MEMBERSHIP_EXISTS`, onboarding opens the current workspace. Invitation sends share a rolling limit of 15 attempts per wedding per minute. Resending an unexpired link within one minute of sending returns `429 RATE_LIMIT`. With a resend.dev sender, a test-recipient mismatch returns `400 TEST_RECIPIENT` so the Admin can correct the address. If Resend rejects the test recipient after creation, the server revokes the rejected link. After a transient delivery failure, `502 MAIL_FAILED` includes `error.invitationId` so the Admin can immediately retry the same record through the resend endpoint, subject to the wedding limit. If the link changes during delivery, the server returns `409 INVITATION_CHANGED`.

For a matching, pending invitation, a successful verification email request returns `asOf` and `retryAt` in Unix milliseconds. The invitation page reads the same deadline on reload and after a `429 RATE_LIMIT` response. If the user has already verified their email, the endpoint returns `{verified: true}` and skips delivery.

### Guests and RSVPs

The private guest list supports `/guests?event={id}&status=pending` and the private `/rsvp` summary links to each status. Active members can read these pages. Admins and Managers can make changes.

Create a guest with `name` and optional `phone`, `email`, `relationship`, `side` (bride, groom, both or other), `group`, `notes` and `eventIds`. Hosts choose celebrations only. Assignments begin pending. PATCH accepts changed details and optional `add` and `remove` arrays of active event IDs. Removing an assignment deletes its reply. Archiving a celebration preserves its assignments.

For guest creation and both bulk endpoints, the app sends a UUID in the `Idempotency-Key` header. Reuse it with the same body when retrying a request. A successful transaction saves a receipt scoped to the wedding and membership for about 24 hours. Reusing a key with different validated input returns 409. Legacy clients that omit the header receive no replay protection.

Both bulk endpoints take a JSON array of 1–40 entries within the 16,000-byte request limit. Each import entry has `name`, `phone`, optional `side` and `group`, and `eventIds` (can be empty). Numbers already present are skipped. Assignment entries have `id`, `version` and nonempty `eventIds`. Each list accepts up to 200 distinct active celebrations in this wedding. Each request commits together and returns `{ saved }`, the number of guests added or changed. Changed assignments invalidate previous links.

The WhatsApp endpoint accepts `kind` (invite, pending or wedding), `action` (prepare, open or confirm), guest `version`, `weddingDate` and `previous` (last confirmation timestamp for the kind, or null). The server verifies current membership, phone, assignments, pending replies and the wedding reminder window as appropriate. Prepare returns `message`, `phone` and the current `version`. For invitations and pending reminders, `url` contains the same private RSVP address as the final line of the message. The general wedding reminder has no RSVP link. A newly created RSVP invitation increments the version and clears prior invitation and pending confirmations. Use the returned version for open and confirm, and reset `previous` to null when a new link was created. Open checks current eligibility and returns the draft plus a signed `proof`. Only hand off if the phone and text match the preview. Include the proof on confirm. A guest reply between open and confirm is allowed. Confirmation stores the planner’s timestamp without changing the RSVP version. The endpoint never transmits messages. Open the pending list at `/guests?whatsapp=pending` or the wedding reminder at `/guests?whatsapp=wedding`.

Use the current guest `version` for every change, including links and replies. Send it as a query parameter for DELETE and in JSON for other writes. Stale versions return 409 outside the explicit retry and confirmation cases above.

Send `action` of `issue` or `revoke` with the version to the link endpoint. Issuing returns the URL once. The public page `/rsvp/[token]` accepts one or more replies through `POST /api/v1/public/rsvp/{token}`. Send the current `version` and a `replies` array. Each entry includes a distinct `eventId`, `status` (accepted or declined), `attendeeCount` and an optional `message`. Accepted replies require a positive whole number chosen by the guest. Declines require zero. The route checks Origin and the token scope for every event. A completed celebration returns 409 and prevents the entire submission. It saves changes together and retains any omitted replies or blank messages. This endpoint accepts up to 640,000 UTF-8 bytes with at most 500 characters per note. No member session is required. See [workspace notes](WEDDING_WORKSPACE.md) for expiry and access rules.

### Planning and guest pages

All paths below are under `/api/v1`. See [planning contracts](../src/lib/planning.ts) and [publication settings](../src/lib/experience.ts).

| Method | Path | Purpose |
| --- | --- | --- |
| GET, POST | `/weddings/{id}/{kind}` | List or create tasks, shopping, expenses, budgets, vendors or documents |
| GET, PATCH, DELETE | `/{kind}/{id}` | Read, update or remove one record. Include version in the PATCH body or DELETE query. |
| POST | `/weddings/{id}/tasks/checklist` | Add selected checklist indexes, skipping existing names |
| GET | `/weddings/{id}/budget/summary` | Limits, commitments, payments, outstanding amounts and breakdowns |
| POST | `/vendors/search` | Search Google Places by query and location when configured |
| GET | `/documents/{id}/download` | Authorize each request, then redirect to a two-minute signed GCS URL or return a local attachment |
| GET, PATCH | `/weddings/{id}/invitations` | Preview, save, publish or unpublish one invitation design per wedding |
| GET | `/public/invitation/{token}` | Published fields only. Missing or unpublished returns 404. |

Planning amounts are integer paise. Submit the fields for the corresponding kind. The route supplies the kind. Vendors accept a full `eventIds` list. Other records have a single optional `eventId`. Expense payments are cumulative. Budgets with neither event nor category apply to the whole wedding. An optional UUID Idempotency-Key protects non-document creates against retries while the record exists. Document creation takes a base64 `pdf` and metadata up to 4,016,000 JSON bytes total. PDF replacement requires a new document. Unlink dependent records before deleting a vendor or expense.

Deleting a document immediately blocks new downloads through the app. Local PDF bytes and metadata change in one transaction. Cloud deletions are queued in `pdf_cleanup` and attempted after the response. Failed attempts become eligible again after one minute. Loading a dashboard or list that includes documents retries up to five eligible jobs for that wedding. Interrupted uploads become eligible after one hour. Cleanup for an inactive wedding waits for the next visit.

The planning collection indexes wedding, kind and creation date. Writes check active enrollment and serialize linked changes within one wedding transaction. Admins and Managers manage tasks, shopping, vendors and documents. Members can PATCH just the status of assigned tasks and shopping. Only Admins manage expenses, budgets and invitation publication. Public invitations use a separate purpose-specific token digest. Unpublishing removes the digest and nonce. Unpublishing drops archived celebrations even if the editor was open before archiving. Invitation settings and version are stored on the wedding. See [local setup](../README.md#planning-and-sharing).
