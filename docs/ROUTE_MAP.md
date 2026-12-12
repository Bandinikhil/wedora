# Planned routes

All product routes below are unimplemented. The standalone scaffold page currently occupies `/`. Move it into `(marketing)` when implementing the landing page. App Router group names in parentheses are omitted from URLs.

| Experience | Planned paths |
| --- | --- |
| Marketing `(marketing)` | `/`, `/demo` |
| Auth and onboarding `(auth)` | `/sign-in`, `/onboarding`, `/join/[token]` |
| Private workspace `(workspace)` | `/dashboard`, `/events`, `/events/[eventId]`, `/guests`, `/rsvp`, `/tasks`, `/shopping`, `/expenses`, `/vendors`, `/vendors/discover`, `/vendors/[vendorId]`, `/invitations`, `/website`, `/gallery`, `/documents`, `/settings`, `/settings/members` |
| Public wedding site `(guest)` | `/w/[slug]` with event, venue and map, gallery, and live-stream sections |
| Scoped guest links `(guest)` | `/invitation/[token]`, `/rsvp/[token]`, `/photo-upload/[token]`, `/gallery/[token]` |

Future access checks must protect workspace pages, including `/rsvp` and `/gallery`, through member authentication and wedding authorization. Their token-scoped guest equivalents require server-side token checks. The established public wedding path is `/w/[slug]`.

## Planned API families

Use `/api/v1` for these future Route Handler families.

- Auth, weddings and members, and dashboard
- Events, guests and event attendance, and RSVP summary
- Tasks, shopping, and expenses and budget summary
- Vendors and event links, invitations and publishing
- Photos and signed upload/download URLs, and documents
- Public wedding, invitation, RSVP, and photo-upload endpoints

The browser paths above are UI proposals. Use the original API Design as the baseline for exact API paths when that document is available. Reconcile auth/session handling and the shared-gallery token API before implementing those endpoints.
