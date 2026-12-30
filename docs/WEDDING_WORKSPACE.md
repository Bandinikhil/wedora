# Wedding workspace review

[Local setup and walkthrough](../README.md#local-wedding-review) · [Routes and API](ROUTE_MAP.md) · [Architecture](adr/0001-full-stack-nextjs.md)

## Scope and visual references

The implementation follows Stitch project `9113658269868741167`, using its Quiet Celebration tokens, the existing local typefaces and photography, and the illustrations embedded in the supplied HTML. Stitch returned empty screenshot objects. The Phase 2 review used local renders of the HTML files. Phase 2.5 used the Stitch HTML references and local browser screenshots of the implemented pages.

| Screen | Implementation |
| --- | --- |
| 02, 03, 04, 05 | Welcome, details, celebration selection and persisted success summary |
| 05A, 05B | Paste a link or open it directly, switch accounts, verify, accept or decline |
| 06 | Dashboard using desktop `node_8999990216029102882` and mobile `node_3892852767615837010` |
| 07, 07A | Family directory, Admin actions, invitation modal and mobile sheet |
| 08, 08A | Vivahly dashboard, shared desktop sidebar and mobile navigation drawer |
| 09, 09A | Celebration timeline, date groups, grid and status filters |
| 10, 10A | Details, incomplete fields and links to adjacent celebrations |
| 11, 11A | Add and edit dialog or mobile sheet with unsaved changes confirmation |
| 12, 12A, 13 | Confirm archive, view archived celebrations, restore and empty schedule |

Phase 2.5 uses the shared workspace navigation across Overview, Celebrations and Family & Members. The implementation uses the HTML references for screens 08 through 13 with existing local artwork and the Vivahly brand. The dashboard photograph is decorative. There is no profile photo upload. Unavailable modules have no active navigation. Invitees see only the permissions available now. Pending rows use the email because the invite form collects no name. Prototype state controls are omitted. The server selects each invitation state.

## Access and lifecycle

- The existing Better Auth session determines identity. Only a validated `/join/` path can override the normal post-login destination. No user or wedding identifier from a request grants rights. Individual pages and API operations check access on the server.
- The creator is the sole Admin. Only the Admin edits core wedding details, views pending invitations and administers other members. No mutation assigns Admin or changes the creator's membership. Managers and Members can read wedding details, events and the active directory including names and emails. Members have read-only access to celebrations.
- Drafts use per-account session storage in the current tab and include unfinished custom event names. Back follows the preceding onboarding step when available. A link to celebrations without valid details opens the details step and waits for Continue. Successful creation clears the draft. Retrying a committed creation opens the existing workspace. At least one celebration is required, with up to 50 during onboarding.
- Dates are calendar days stored at UTC midnight. Event wall times are separate. The countdown and upcoming celebration use Asia/Kolkata and refresh every 30 seconds and on window focus. An event stays in Upcoming through its end minute, or its start minute when no end is set. Untimed events follow scheduled ones on the same date. Events without dates stay off the upcoming list.
- Dashboard reads use the active membership checked for that request. Changing membership resets open workspace forms and messages. The event detail page reads one active event within that membership's wedding. It receives only IDs for the previous and next celebrations, and no family directory.
- The Admin and Managers can create, edit, archive and restore any celebration in their own wedding. The server checks the active membership on each write, including submissions from an editor opened before a role change. Status transitions match the current wedding, event ID and expected prior status in one update. Archived events retain their name reservation and all details. The dashboard and active detail pages exclude them. An empty active schedule is valid after onboarding.
- Celebration edits use optimistic concurrency. The server checks the event version, active status, wedding and event ID in the same database operation that applies the patch and increments the version. A missing version on a legacy record counts as zero. The editor keeps a stale draft in memory and asks the user to review the latest saved values. Each field edited differently by both people requires an explicit choice. Review does not save the combined draft.
- A partially filled native date or time input must be completed or cleared before saving. On short screens, the whole editor scrolls. Back and Forward within the app ask before discarding unsaved changes. Reloading or leaving the document uses the browser's own warning where supported. Drafts and private notes stay out of browser history and web storage.
- New text fields, venue address, Google Maps link and end time are optional. Existing records load with empty values and require no migration. Notes are private to the wedding's active members. Google Maps opens externally with a validated HTTPS link or an address search. No map service credentials are needed.
- One transaction writes the wedding, owner membership and selected events. A private slug remains stable through edits. A second transaction pattern checks the invitation, verified profile and active membership, then creates the collaborator and consumes the link. Duplicate requests cannot create a second active membership. Removal preserves the inactive record and frees the account to join again.
- Invitations use 32 random bytes encoded as base64url, stored in MongoDB as a SHA-256 digest. The digest locates the invitation before membership exists. Subsequent writes include its wedding scope. A matching verified email is required to see wedding details, accept or decline. The seven-day deadline is checked at use time. Expired rows remain available for Admin review, resend or revocation. Resend rotates the token. Consumed links cannot be reused.
- The server requests a 30-minute Better Auth verification link only for a matching pending invitation. The invitation page rechecks verification when it regains focus and uses the server's one-minute resend deadline. New accounts still sign in separately. Verification does not accept the invitation. Keep invitation and verification URLs out of access logs and analytics.
- Delivery follows the database transaction. Temporary failures remain visible and recoverable from Family & members. A Resend response indicates queue acceptance only. Invitation and verification emails include HTML buttons and a plain-text link. The Admin sees a test-mode notice with a resend.dev sender. The optional server-only `RESEND_TEST_RECIPIENT` restricts that sender before saving an invitation. If Resend rejects a test recipient, the server revokes the rejected link so the Admin can correct the address. Live inbox delivery and production Atlas configuration require separate verification. File delivery is opt-in on loopback and contains the original links.
- Initial invitations and resends reserve one of 15 attempts per rolling minute in the same transaction as the invitation. Each wedding keeps at most 15 timestamps in `invitation_attempts`. Existing records need no migration. Delivery failures count toward this limit. An unexpired pending invitation has a one-minute cooldown, with immediate retry available after a delivery failure. Failed deliveries are listed separately from pending invitations.

## Guests and RSVPs

See the [backend walkthrough](GUEST_RSVP_BACKEND.md) for retry handling, permissions, read consistency and test examples.

The guest list and summary reuse the shared workspace styles. The available Stitch references ended at screen 13. Admins and Managers can manage guests, select celebrations and create or revoke links. Members can view the list, contact information, notes and replies. No guest entry creates an account or sends an invitation.

- The guest list counts each person or household once. Only the RSVP link accepts headcounts. Each household chooses a total for each celebration. The guest editor never asks for a party size. The dashboard shows confirmed people and pending parties per celebration. The summary counts accepted, pending and declined parties separately.
- Changes to a party and its attendance records share one transaction and version. Refresh after a conflict. Removing the guest also removes replies for archived celebrations. Existing event headcounts are read from `attendee_count`. Older party size fields are ignored.
- The invitation preview, copied greeting and RSVP page add “and family” unless the saved name already ends in “family” or “household”. The guest list keeps the original name.
- Each party can have one live RSVP invitation. The manual URL and its WhatsApp alias share the same expiry, allowed events, reply limits and revocation. The server stores purpose-specific digests. A new invitation expires after 30 days. Replacing it, revoking it, changing the guest name or contact details, or changing the assigned celebrations invalidates it. Keep the raw link out of logs and analytics.
- Anyone with the link can view the saved guest name, both partners’ names, assigned active celebration names, dates, times and venue names, and the party’s current statuses and counts for those events. The cover uses a shared decorative wedding photograph. The scope is limited to events active and assigned at issue time. The guest page omits private notes, contact details, previous messages and other guests. It accepts up to ten successful submissions per minute per link. Each submission can include multiple celebrations.

### WhatsApp invitations and reminders

Both copied and WhatsApp invitations start with the server’s `APP_URL`. One domain serves every household, with a different private path such as `/rsvp/<token>` for each. On Vercel, [connect the domain and configure DNS](https://vercel.com/docs/domains/working-with-domains/add-a-domain), set the Production environment variable to the exact public origin (for example, `APP_URL=https://weddings.example`) and [redeploy](https://vercel.com/docs/environment-variables/managing-environment-variables). Use that same origin to open the app. A second domain is optional. Redirect aliases to the configured origin.

Localhost links only work on the host device. Prepare new messages from the deployed app and resend any localhost links. Open the underlined URL in the preview to verify the recipient. WhatsApp receives the full address on a separate line and controls how links appear in the chat. There is no WhatsApp business account, sending service or background job to configure.

1. Open **Guests & RSVP → WhatsApp** or use the chat icon beside a single guest. Guest list filters carry over to the selection. Each household needs an active celebration and a mobile number. Ten-digit Indian numbers get +91. Use an explicit country code for other numbers.
2. Choose **Invitations** for the assigned celebrations and personal RSVP link. The draft lists the date, IST time and venue name when known. Choose **Pending RSVPs** to ask only about unanswered events that are still open. Completed events stay in historical totals. This includes partial replies and guests whose invitation may have been sent outside the app. Check the recipients before sending.
3. Choose **Wedding reminder** for a separate greeting with the date and city, without a reply request. This option opens on the three calendar days before the wedding in India time. The dashboard shortcut includes all invited households, even those that declined. Deselect anyone you want to omit.
4. Select recipients or choose **Only unsent** for the current message type. **Review messages** prepares one private draft at a time. Check the number before opening WhatsApp. The app checks that the number and message still match when you click **Open WhatsApp**. Allow pop-ups for the app if prompted. Opening the [Click to Chat link](https://faq.whatsapp.com/5913398998672934) shares that number and draft with WhatsApp. Press Send in WhatsApp and return to mark the message sent. Skip advances without marking. Pause closes the queue. Reopening and selecting unsent uses your team’s saved confirmations, without restoring temporary selections.
5. Check **RSVP summary** for household progress and per-event headcounts. A household is complete once it has answered every active invitation, including declines. A partial response leaves at least one event unanswered. Marking a message sent never counts as an RSVP or confirms delivery.

Previewing an invitation or follow-up creates an RSVP invitation if needed. Otherwise it reuses the invitation without extending expiry or changing previously shared access. The WhatsApp alias is derived server-side from the invitation digest and scoped to the wedding and guest. Keep full invitation and WhatsApp URLs out of analytics and logs.

### Import contacts and assign celebrations

1. Sign in as an Admin or Manager. Open **Guests & RSVP → Import contacts**.
2. On a laptop, select people in [Google Contacts](https://contacts.google.com/) and choose **More actions → Export → vCard**. Use **Choose vCard file** to open the downloaded `.vcf`. You can also use [synthetic sample contacts](../tests/fixtures/sample-contacts.vcf), an iCloud export or the phone picker when the browser offers one.
3. Review names and phone numbers. For a contact with multiple numbers, the preferred vCard number appears first. Choose another or type a correction. Numbers that cannot be formatted for WhatsApp show a warning and can still be saved. Provide any missing names and numbers. Duplicate phone numbers are skipped across the wedding and within the import, including common Indian local and +91 formats. If households intentionally share a phone, add them manually.
4. Select individuals or search and select all matches across pages. Choose **Continue**. Set a side and optional group for the batch. Apply celebrations to everyone and adjust individual checkboxes. You can also import without celebrations and decide later.
5. Confirm the count. Only selected guest names, chosen phones, side, group and celebration IDs go to the workspace. Saved contacts are visible to wedding members. No invitations are sent. Each batch commits separately. After an interruption, review the saved count and retry the remaining rows.

To add celebrations later, filter the guest list, choose **Assign celebrations** and select guests. Existing invitations are locked and replies stay intact. Share fresh RSVP links for guests whose invitations change. Use the individual guest editor to remove a celebration.

### Enable direct Google Contacts access

This optional connection works locally without deployment. The vCard path works with no Google configuration.

1. In a Google Cloud project, [enable the People API](https://developers.google.com/people/v1/getting-started). Configure the [OAuth consent screen and audience](https://developers.google.com/workspace/guides/configure-oauth-consent), add `https://www.googleapis.com/auth/contacts.readonly` under Data Access and add the Google account holding your contacts as a test user when testing externally.
2. Create a [Web application OAuth client](https://developers.google.com/identity/oauth2/web/guides/get-google-api-clientid). For local development add both `http://localhost` and `http://localhost:3000` to Authorized JavaScript origins. Match the exact origin you open, including the port. For the disposable review server use `http://127.0.0.1:3100`. Register the deployed HTTPS origin separately and complete applicable Google verification before public release.
3. In `.env.local`, set `GOOGLE_CONTACTS_CLIENT_ID=your-client-id.apps.googleusercontent.com` and restart Next.js. Only the public client ID is needed. Keep the client secret out of the browser.
4. Choose **Connect Google Contacts** and select the synced account. The browser uses [Google Identity Services](https://developers.google.com/identity/oauth2/web/guides/use-token-model) to request read-only permission and reads [saved names and phone numbers](https://developers.google.com/people/api/rest/v1/people.connections/list) into memory. The app does not persist a Google token, sync changes in the background or modify the address book. This is separate from signing into the wedding app.

## MongoDB indexes

Indexes initialize on first use through the existing connection pool. The database must support transactions and index creation. Audit existing duplicate emails or active memberships before connecting an existing deployment.

| Collection | Keys |
| --- | --- |
| users | Unique normalized email |
| weddings | Unique slug |
| wedding_members | Unique user_id filtered to active records, plus wedding_id and status |
| events | Unique wedding_id and normalized name_key, plus wedding_id and date |
| guest_operations | Unique wedding_id, member_id and key, plus TTL on expires_at |
| guests | wedding_id and name, wedding_id and phone_key, unique sparse rsvp.token_hash and rsvp.whatsapp_hash |
| event_attendance | Unique wedding_id, guest_id and event_id, plus wedding_id, event_id and rsvp_status |
| member_invitations | Unique token_hash, unique wedding_id and email filtered to pending rows, plus wedding_id, status and expires_at |

## Verification

Run `npm run lint`, `npm run typecheck`, `npm run build`, `npm run test:auth` and `npm run test:wedding` sequentially. The Playwright fixtures use disposable replica sets and synthetic accounts. Tests override Resend credentials. A provider mock checks both email formats, the verification journey, rejected addresses and malformed responses. The wedding suite covers the timeline and grid, status filters, validation, private details, archiving and restoration, the complete journey at desktop, tablet and mobile widths, server validation, transaction races, account switching, verified ownership, stale links, owner protection, cross-wedding access, removal and mail failure. Set `WEDORA_SCREENSHOTS` to a private output directory when running the wedding suite to save desktop and mobile captures. These contain synthetic data.
