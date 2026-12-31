# How guest invitations and RSVPs stay consistent

Follow one example through the app. A planner adds **Mokshith and family** to Haldi and the reception. They share an invitation. The family replies with four people for Haldi and two for the reception.

## Where the data lives

| MongoDB collection | What it represents in the example |
| --- | --- |
| `wedding_members` | The planner’s membership, wedding and current role |
| `events` | The two celebrations, their schedules and venues |
| `guests` | One household with contact details, version, private invitation details and manual send history |
| `event_attendance` | Two rows connecting the household to the two celebrations. Both start pending. Each gets its own status, headcount and optional note |
| `guest_operations` | A short-lived receipt for a successful guest creation, contact import batch or assignment batch |

The unique attendance index on `wedding_id`, `guest_id` and `event_id` keeps each invitation to a celebration distinct. Four people at Haldi and two at the reception could include the same people. The host can plan each meal from its own count. Adding those counts would give six attendances, with no way to infer six unique people.

## 1. What happens when you click Save guest?

1. [The guest editor](../src/features/guests/editor.tsx) collects the fields and selected event IDs. [The request helper](../src/features/weddings/client.ts) makes a random UUID for this save and sends it in the `Idempotency-Key` header. A UUID is an identifier that the browser can generate locally.
2. [The API wrapper](../src/server/common/api.ts) checks the request origin, login, content type and byte limit. [The route](../src/app/api/v1/weddings/%5Bid%5D/guests/route.ts) passes the authenticated user, wedding ID, body and key to [createGuest](../src/server/modules/guests/service.ts).
3. The server checks that the user belongs to this wedding as an Admin or Manager. [Zod validation](../src/server/modules/guests/validation.ts) checks the shape and values. An event ID that looks valid still needs a database check to prove that it belongs to this wedding and is active.
4. MongoDB starts a **transaction**. Think of this as one save that covers multiple documents. It either commits all changes or rolls them all back. The service checks access again inside the transaction and looks for a matching receipt.
5. For a new operation, it creates one guest, the two pending attendance rows and the receipt. A successful commit makes them visible together. The browser gets a guest ID, version zero and a success message.

### Why a retry could create a second household

A server can finish a save while the browser is offline. The browser sees a connection error in both of the following situations.

| When the connection fails | State in MongoDB | Retrying the unchanged form |
| --- | --- | --- |
| Before the server receives the request | No guest or receipt | The server performs the save |
| After the transaction commits, before the browser receives the response | One guest and its receipt | The server returns the original result |

This property is called **idempotency**. Repeating the same operation has the effect of doing it once. A fingerprint, calculated from the action and validated fields, lets the server reject a key reused for different data with HTTP 409. Receipts contain that fingerprint and the result, with no copy of names, phone numbers, notes or RSVP URLs.

The unique receipt index includes the wedding, membership and key. MongoDB schedules receipts for automatic cleanup after 24 hours. The browser keeps its current key in memory until success, a different submission or closing the form. If you close or reload after a network error, check the guest list first. A fresh form represents a new operation. Two families may deliberately use the same phone.

### Why bulk assignments used to fail on retry

Suppose the browser submits version 3 of a guest and adds the reception. MongoDB increments the version to 4. If the response is lost, the browser still holds version 3. The old code tried applying the assignment again and returned a conflict. Now the receipt lookup runs before the version check. The same batch receives its original saved count. A different operation using version 3 still fails, which protects newer changes.

[The bulk editor](../src/features/guests/bulk.tsx) sends at most 40 contacts per request, using smaller batches when the JSON would exceed 16,000 bytes. Each batch has its own receipt. The editor removes rows from the queue only after it receives a successful result. For a 205-person import, if batch two commits but loses its response, the screen still shows 40 saved. Retry recovers batch two’s saved count and continues with the remaining batches.

## 2. Why check permissions twice?

The first check rejects unauthorized users early. A transaction can then encounter a **write conflict** when two operations try to change the same document. MongoDB’s driver may run the transaction callback again. The original permission check used to sit outside that callback.

The [editor's write function](../src/server/modules/guests/service.ts) now updates a small counter on the original membership document. Its filter requires the original user, membership, wedding, active status and a permitted role. An Admin changing that role writes to the same document. If the demotion wins, a retried save checks the new role, matches no permitted membership and returns 403. No guest or receipt is created by the rejected save. This check also runs before returning an existing receipt.

Public guests have a separate path. They can reply without a planner account. The server checks the private link, its expiry, the wedding, each assigned event and the current guest version. The app stores digests of the private tokens. Anyone who receives a working link can reply for that household, so keep links out of logs and group chats.

## 3. Why does WhatsApp need three steps?

[The dialog](../src/features/guests/whatsapp.tsx) and [the server](../src/server/modules/guests/whatsapp.ts) handle three actions on the same endpoint.

| Action | What the server checks or changes |
| --- | --- |
| `prepare` | Checks current access, guest version, number, date and event eligibility. Creates a private link only if needed and returns the preview |
| `open` | Rechecks those details. Returns fresh message text, phone and a signed value called `proof`. The browser compares the phone and text with the preview before navigating to WhatsApp |
| `confirm` | Checks the signed value, recipient, invitation, schedule and previous send timestamp. Records the planner’s confirmation without altering the guest’s RSVP version |

**Lost first preview.** Creating the first invitation changes the guest version from 0 to 1. A retry used to look like a stale version 0 request. The new grant records a server-generated fingerprint of the original preparation. A matching retry exactly one version behind can reuse the live invitation. It cannot extend its expiry or bring back a revoked invitation. The server regenerates the same WhatsApp URL from the invitation digest and its secret.

**Changed phone or pending reply.** A planner could open a preview, then another planner could correct the number. The old button contained a ready-to-open URL with the old details. Now the click opens a blank tab while the app checks again. A changed recipient, newly answered pending request or changed message prevents the handoff. The app cannot recall text already handed over to WhatsApp. Check the recipient in WhatsApp before pressing Send.

**Fast RSVP.** The signed value binds a confirmation to what was opened. A server secret allows the app to reproduce the value for the same details. The browser carries the value back when the planner clicks Mark sent. It proves which draft the app authorized. Only the planner knows whether they actually pressed Send.

| Moment | Guest version | Reply counter | Version minus reply counter |
| --- | ---: | ---: | ---: |
| New household | 0 | 0 | 0 |
| First WhatsApp link created and opened | 1 | 0 | 1 |
| Guest submits a reply before the host returns | 2 | 1 | 1 |
| Host marks the message sent | 2 | 1 | 1 |
| Planner changes the phone | 3 | 1 | 2 |

An RSVP increases both counters. Their difference stays at 1. The server includes that difference and the original opened version in the signed value, so the same confirmation still works. A planner edit changes the difference. Another planner marking the same message sent changes its previous timestamp. Both cases prevent the stale confirmation. Normal edits and RSVP submissions continue to check the full version.

## 4. Which celebrations can a guest answer?

[The public RSVP service](../src/server/modules/guests/links.ts) reads the invitation, attendance, couple and events from one MongoDB **snapshot**. That means all four reads see one point in time. Without it, a response arriving between reads could put a newer count beside an older version. A later submission still checks for changes since that snapshot.

The invitation and pending reminder list the assigned event dates, times in IST and venue names when provided. A Haldi-only guest sees the Haldi schedule. General wedding reminders still give the wedding date and city and include households that already replied. Both guest-list entry points respect the current filters. Clear filters to include everyone.

The existing [schedule rule](../src/lib/wedding.ts) closes replies after the end time in India, falling back to the start time when no end is set, and the end of the day for date-only events. Undated events remain open. The server checks again on submission, even if the browser tab was open overnight. A request mixing closed and open events fails together. Refresh to submit only the open ones. Completed events retain their historical totals. An unanswered past celebration can still appear as pending in those totals while being absent from the reminder list.

## 5. Why could a valid Kannada message fail?

A text field counts length in JavaScript string units. The server measures the full JSON request in UTF-8 bytes. Many Kannada characters use three bytes each. Twelve notes of 500 such characters can use roughly 18,000 bytes before including IDs, statuses and JSON formatting. The old 16,000-byte limit returned HTTP 413.

Only the public RSVP endpoint now permits up to 640,000 bytes. This leaves room for 200 full notes, even with JSON escaping, plus the other fields. The browser measures the encoded request before sending. The server checks the actual stream as well as the declared content length. Each note keeps its 500-unit limit. The other workspace routes keep their previous size limit.

## 6. How do contact imports stay fast?

[The vCard parser](../src/features/guests/contacts.ts) ranks numeric preferences before removing duplicate numbers. A preference of 1 outranks 2. Equal ranks keep file order. Older preferred-number flags also work. The editor and importer warn when a number can be saved but cannot be formatted for WhatsApp. This checks the number’s format only.

[The import service](../src/server/modules/guests/bulk.ts) used to fetch every phone in the wedding for every batch. At 40 contacts per batch, importing 1,000 new contacts into an empty list meant reading 0 + 40 + 80 and so on through 960, or 12,000 existing rows. Now each guest stores a normalized `phone_key`. A compound index on wedding and phone key lets the service look up the incoming keys directly. The next import fills missing keys on older records in that wedding. Manual creation and editing maintain the field too. The index allows intentionally shared numbers.

## 7. How to check the fixes

The [regression tests](../tests/wedding.spec.ts) use synthetic households, a temporary MongoDB replica set and Chrome. Search for `loseCommittedResponse`. It lets the real application commit a request, then drops the browser response. An immediate network abort alone would never test that failure. Other tests hold a role change open until a save conflicts, inspect snapshot reads, check duplicate household prevention, intercept WhatsApp navigation and submit twelve full Kannada notes.

Run `npm run test:wedding` to build and run the wedding suite. The [route map](ROUTE_MAP.md) describes request fields, and the [workspace guide](WEDDING_WORKSPACE.md) covers the planner workflow.
