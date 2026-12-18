# Planned routes

The landing page at `/` and email sign-in at `/sign-in` are implemented. Registration at `/sign-in?mode=signup` leads to the same sign-in prompt at `/sign-in?mode=registered` for new and existing addresses. Successful sign-in returns members to the homepage, where they can sign out. Other UI paths are planned. App Router group names in parentheses are omitted from URLs.

| Experience | Planned paths |
| --- | --- |
| Marketing `(marketing)` | `/`, `/demo` |
| Auth and onboarding `(auth)` | `/sign-in`, `/onboarding`, `/join/[token]` |
| Private workspace `(workspace)` | `/dashboard`, `/events`, `/events/[eventId]`, `/guests`, `/rsvp`, `/tasks`, `/shopping`, `/expenses`, `/vendors`, `/vendors/discover`, `/vendors/[vendorId]`, `/invitations`, `/website`, `/gallery`, `/documents`, `/settings`, `/settings/members` |
| Public wedding site `(guest)` | `/w/[slug]` with event, venue and map, gallery, and live-stream sections |
| Scoped guest links `(guest)` | `/invitation/[token]`, `/rsvp/[token]`, `/photo-upload/[token]`, `/gallery/[token]` |

Future access checks must protect workspace pages, including `/rsvp` and `/gallery`, through member authentication and wedding authorization. Their token-scoped guest equivalents require server-side token checks. The established public wedding path is `/w/[slug]`.

## Planned API families

Better Auth handles `/api/v1/auth/[...all]`, including `sign-up/email`, `sign-in/email`, `get-session` and `sign-out`. Use `/api/v1` for these future Route Handler families.

- Weddings and members, and dashboard
- Events, guests and event attendance, and RSVP summary
- Tasks, shopping, and expenses and budget summary
- Vendors and event links, invitations and publishing
- Photos and signed upload/download URLs, and documents
- Public wedding, invitation, RSVP, and photo-upload endpoints

Use the original API Design as the baseline for remaining API paths. Reconcile the shared-gallery token API before implementing those endpoints.
