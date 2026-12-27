# ADR 0001 · Full-stack Next.js

**Status** Proposed — scaffold baseline, pending review

## Context

The Phase 0 brief describes the original V1 architecture as a Next.js frontend and a separate Python/FastAPI backend in one repository. The latest project direction puts the frontend and backend responsibilities in one Next.js application.

## Decision

Use a full-stack Next.js App Router modular monolith with one npm package. Future Route Handlers provide the `/api/v1` transport boundary and delegate business logic and authorization to server-only TypeScript services. Keep each domain's service and repository under `src/server/modules/<domain>/` as `service.ts` and `repository.ts` when needed. Add validation and contracts alongside them as the feature requires. UI features can introduce components, hooks, types and API clients where those are needed.

```text
Browser / React UI -> Next.js pages / Route Handlers (/api/v1)
                   -> server services -> repositories -> MongoDB Atlas
Server Components  -> server services when direct calls are appropriate
Browser            -> authorized signed URL -> private Google Cloud Storage
Server integrations -> Google OAuth, Google Maps, Resend, GCS signed URLs
```

Put public API handlers under `src/app/api/v1/`. Keep database access, secrets and authorization outside Client Components. Services must validate input, authenticate and authorize membership, and scope private data by `wedding_id`. Future Server Actions need the same safeguards. Public guest operations require server-side checks of publication or token scope.

Retain MongoDB Atlas, private Google Cloud Storage, the planned integrations, the V1 product scope, and the existing security model. Revise the system and API designs to reflect the replacement of FastAPI, using the original external paths as the planning baseline.

## Member authentication

Better Auth handles email and password authentication under `/api/v1/auth`. Its MongoDB adapter stores profiles in `users`, password hashes in `accounts` and sessions in `sessions`. The server validates sessions before returning a member identity. Email ownership is unverified at registration. Wedding membership and invitation acceptance require separate authorization. Google OAuth is deferred.

Valid registration requests return the same acknowledgement for new and existing addresses without starting a session. Members sign in separately. Sign-out clears the session cookie only after successful server-side revocation. MongoDB removes expired session records using a TTL index on `sessions.expiresAt`. The public pages can render without personalization during an outage. Private routes must still require a verified session.

## Open decisions

- Define Manager privileges for future modules. Managers can already create, edit, archive and restore celebrations. Members can view them.
- Decide how category and event budgets are stored.
- Reconcile expense and vendor notes with the database design.
- Define the shared-gallery token API.
- Confirm the delivery flows for Resend member invitations and mock-only guest messaging.
