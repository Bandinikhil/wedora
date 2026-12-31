# Wedora project context

Wedora brings Indian wedding planning into a shared family workspace for events, guests, RSVP, tasks, shopping, budgets, expenses, vendors, invitations, photos, documents, and live-stream links.

| Experience | Planned capabilities |
| --- | --- |
| Public product | Landing page, email sign-in, create or join a wedding, and an interactive demo called Nikhil's Marriage |
| Private workspace | The owner and collaborators plan and manage their wedding |
| Public guest experience | Published invitation, RSVP, shared gallery, guest photo upload and event live-stream links without a guest account |

## Product rules

- A member account belongs to one wedding in V1. Multiple members collaborate in that wedding. The Admin owns it. All roles can view wedding details, celebrations and active membership. Only the Admin manages wedding settings and family access.
- Default events are Haldi, Mehndi, Sangeet, Wedding and Reception. Admins and Managers can create custom celebrations and edit, archive or restore any celebration in their wedding.
- Each wedding has one central guest list. Event attendance and RSVP are recorded as separate event-specific relationships. Admins and Managers choose the celebrations for each guest or household and share scoped RSVP links. Members have read access. Guests choose their own headcount for each celebration through the link without a member account.
- Tasks, shopping, expenses, documents, photos and vendors can reference events where supported. A vendor can serve multiple events. Budget belongs to expenses, photo uploads belong to gallery, and live-stream links belong to events and the published invitation.
- Each wedding can publish a shared invitation. Household RSVP links remain separate. The gallery is private by default. Scoped links or QR codes support guest access where permitted.

## Services

Better Auth supports email and password sign-in with MongoDB Atlas. Google sign-in is deferred. Admins and Managers can import contacts from a vCard, a supported device picker or an optional read-only Google Contacts connection, then assign celebrations in bulk. Google Places and Maps support vendor discovery. MongoDB Atlas stores application records and metadata. Private Google Cloud Storage holds documents. The [local gallery](GALLERY_PLAN.md) stores photos in private Cloudflare R2 buckets and serves short-lived signed previews. Hosted gallery access is disabled. See [ADR 0002](adr/0002-gallery-r2.md). Resend handles member invitations. Admins and Managers prepare guest invitations and reminders in bulk and send each one manually in WhatsApp. Guest email and SMS sending stays mocked in V1. Events can reference YouTube Live URLs.

V1 excludes AI assistance, vendor marketplace/payments, guest accounts, custom streaming infrastructure, built-in notifications, advanced localization and advanced analytics. CSV import and export are future feature work.

## Architecture and design

The Phase 0 brief describes earlier plans for Next.js and a separate Python/FastAPI service. The scaffold adopts one Next.js App Router application with server-only TypeScript modules. API and system design reconciliation is tracked in [ADR 0001](adr/0001-full-stack-nextjs.md).

The intended UI uses elegant pastels and a quiet, premium aesthetic with responsive layouts and accessible interactions. Use the existing Stitch design as the UI reference when it is available. The historical PDFs remain design inputs. [Workspace notes](WEDDING_WORKSPACE.md) document the implemented scope and decisions for Stitch screens 02 through 13.
