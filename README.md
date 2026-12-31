# Vivahly

Plan Your Wedding Together

Vivahly, previously called Wedora and Make My Marriage, is a shared workspace for families planning Indian weddings. Families can manage guests and track replies per celebration. They can also share tasks, shopping lists, budgets, expenses, vendor bookings, private PDFs and digital invitations. Try [Nikhil’s Marriage](http://localhost:3000/demo) locally without an account.

Wedding Admins and Managers can create, edit, archive and restore celebrations. Members can view them. Admins can also invite family by email. Better Auth handles email and password registration, sign-in, verification and sign-out. MongoDB stores the private workspace.

## Local development

Use Node.js 26.15.0 LTS and npm 12.2.3, the versions used for this scaffold. The Node version is pinned in `.nvmrc` for nvm.

```sh
nvm use
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). For sign-in, set `MONGODB_URI`, `MONGODB_DB_NAME` and `AUTH_SECRET` in a local `.env` file. Generate the secret once per environment with `openssl rand -base64 32`. See [`.env.example`](.env.example).

Set `APP_URL` to the exact site origin without a path. Only `npm run dev` defaults to `http://localhost:3000`. The production server requires an explicit origin and HTTPS for non-loopback addresses.

MongoDB must support transactions and allow the application to create indexes. Atlas must allow the backend's outbound IP. If your local public IP changes, update the Atlas project access list. The next auth request retries failed database initialization automatically. If sign-out reports a failure, retry it when connectivity returns.

```sh
npm run lint
npm run typecheck
npm run test:auth
npm run test:wedding
npm run test:planning
npm run test:gallery
npm run build
npm start
```

`npm start` serves the production build after `npm run build`. The test suites build the app and use disposable local MongoDB replica sets with synthetic accounts. The first run downloads a MongoDB binary. Tests use installed Chrome by default. To use Playwright Chromium, run `npx playwright install chromium` and `PLAYWRIGHT_CHANNEL=chromium npm run test:auth`.

## Private photo gallery

Run `npm run dev`, sign in and open [Gallery](http://localhost:3000/gallery). Select a celebration and choose **Upload photos**. The [gallery guide](docs/GALLERY_PLAN.md) covers R2 settings, local guest link testing, limits and cleanup. Gallery writes require the local development server. Keep `R2_GALLERY_ENABLED=false` on Vercel and keep development keys off the host. The browser tests use a local object store with fake keys.

## Deploying to Vercel

Use the Next.js preset at the repository root, Node.js 26.x, `npm ci` and `npm run build`. Leave the output directory on automatic. The app needs server functions for authentication, database access and email.

Start with a protected [Preview deployment](https://vercel.com/docs/deployments/environments) of the branch containing the workspace. Check its commit before testing. Set these server-only variables separately for Preview and Production, then redeploy after changes.

| Variable | Value |
| --- | --- |
| `APP_URL` | Exact HTTPS origin without a path. Use the stable branch URL for that preview branch and the canonical site URL for production. Open the matching URL when testing writes and email links. |
| `MONGODB_URI`, `MONGODB_DB_NAME` | Separate Atlas database and database user per environment. Allow transactions and index creation. Check that [Atlas network access](https://www.mongodb.com/docs/atlas/security/ip-access-list/) permits the function's [outbound IPs](https://vercel.com/docs/networking/static-ips). |
| `AUTH_SECRET` | Generate once per environment with `openssl rand -base64 32`. Keep it stable across deploys. |
| `RESEND_API_KEY`, `RESEND_FROM_EMAIL` | Use a verified sender domain for real recipients. For a restricted preview, see the test sender instructions below. |
| `WEDORA_LOCAL_MAIL`, `RESEND_TEST_RECIPIENT` | Set local mail to `false`. Leave the test recipient unset in production. |

**Verify before opening access.** A successful build and homepage can hide a failed database connection. In a signed-out browser, `/api/v1/auth/get-session` should return HTTP 200 with `null` and `/dashboard` should redirect to sign-in. Register a test account, sign in, create a wedding, reload it and sign out. Use a controlled second inbox to check invitation and verification links on the same origin. Confirm the tested code is on the production branch and repeat the checks on the production domain.

## Planning and sharing

- Use **Tasks → Use checklist** to start a shared list. Admins and Managers manage tasks, shopping, vendors and documents. Members can update the status of tasks and purchases assigned to them. All active members can view expenses and download documents.
- Only the Admin changes budgets and expenses. Set one wedding limit, then optional category and celebration limits. These are independent views of the same expenses. Enter the full cost and update the cumulative amount paid as instalments are made. Vendor balances use the higher of the quote and recorded costs, less payments. Enter shopping purchases as expenses to count them in the budget.
- **Vendors → Discover vendors** opens Google Maps without credentials. For inline search, enable Google Places API (New) and set a server-only `GOOGLE_MAPS_API_KEY`. Search sends the typed service and location to Google. The app keeps the selected place ID for the map link. Planners enter their own business and contact details.
- **Documents** accepts PDFs up to 3 MB. For deployment set `GCS_BUCKET_NAME` and `GCP_PROJECT_ID` for a private bucket. Configure application default credentials with object read, create, delete and URL signing permissions. Only loopback installations without a bucket store file bytes in MongoDB. Treat attachments as untrusted. The server checks file size and PDF markers and does not scan for malware.
- Add a YouTube URL and stream status under **Celebrations → Edit → Additional details**. The Admin can preview and publish a digital card under **Invitations**. Guests see selected active celebrations, names, date, city and any enabled location, dress code and video details. Changes to shared fields appear live. Unpublishing revokes invitation links.
- Share a QR code or link with guests. Use **Guests & RSVP** for each household’s private RSVP link. WhatsApp opens a manual draft. Email and SMS guest previews do not send messages. Family access invitations still use Resend.

## Contact import

Try **Guests & RSVP → Import contacts** with a [sample vCard](tests/fixtures/sample-contacts.vcf) or a Google Contacts vCard export. See [import and assignment](docs/WEDDING_WORKSPACE.md#import-contacts-and-assign-celebrations) and [optional direct Google Contacts setup](docs/WEDDING_WORKSPACE.md#enable-direct-google-contacts-access).

## WhatsApp invitations

Use **Guests & RSVP → WhatsApp** to prepare invitations, follow up on unanswered celebrations or send a general wedding reminder during the preceding three days. Each message requires manual sending. See the [sharing and RSVP guide](docs/WEDDING_WORKSPACE.md#whatsapp-invitations-and-reminders). Use a reachable HTTPS app origin for real guests.

## Local wedding review

With dependencies installed, run `npm run review` and open [127.0.0.1:3100](http://127.0.0.1:3100). The review server uses a disposable MongoDB replica set and its own auth secret. It loads your email settings and can send real email. The first run may download MongoDB. Stopping the process discards the review database and invalidates its links.

For Resend testing, put `RESEND_API_KEY`, `RESEND_FROM_EMAIL=onboarding@resend.dev` and `WEDORA_LOCAL_MAIL=false` in `.env`. This [test sender](https://resend.com/docs/knowledge-base/403-error-resend-dev-domain) only reaches the address registered with Resend. Optionally set `RESEND_TEST_RECIPIENT` to that address to catch mistakes before saving invitations. Use another address for the wedding Admin. Restart after changing settings.

1. Register, then sign in. Choose **Create a wedding**, enter both names, pick a date or mark it undecided, and choose celebrations. Try adding a custom event.
2. Open the dashboard and follow a reminder to fill in a missing date or venue. Under **Celebrations**, switch between Timeline and Grid, open a celebration, edit its details and reload. Archive it from the actions menu, then restore it from **Archived**.
3. Under **Family & members**, invite your Resend account address. Open **View invitation** from the email in a private window on the computer running Wedora. Register and sign in there with the invited address.
4. Request verification and open **Verify email** in the same private window. Accept the invitation. Check both workspaces, change the role as Admin and remove the collaborator. Try a fresh invitation to test decline, resend or revoke.
5. To test pasted links, sign in with an unassigned account and choose **Join a wedding**. Paste the entire URL from its invitation.
6. Open **Guests & RSVP** and add a household with two celebrations. Use **RSVP link** to create a personalized invitation. Open the link in a private window, choose a different headcount for each event and submit the replies together. Check **RSVP summary** and the dashboard, then disable the link and confirm it no longer opens.

For offline review, run `npm run review -- --local-mail` and use synthetic accounts. Open the links from the newest JSON files in `.next/local-mail/` instead of checking an inbox. These files contain sensitive links and builds clear them. Automated tests always override real credentials.

For `npm run dev`, configure the database and auth settings in [the environment template](.env.example). File delivery requires explicit `WEDORA_LOCAL_MAIL=true` on loopback. Missing Resend credentials otherwise produce a delivery error. For production, use a verified sender, set `APP_URL` to the public HTTPS origin, and disable local mail. A queued message means Resend accepted the request. Delivery can be checked in Resend.

[Workspace implementation notes](docs/WEDDING_WORKSPACE.md) include access rules, indexes, design decisions and test coverage.

## Repository layout

The frontend and backend share one full-stack Next.js App Router application and one npm package. The scaffold uses strict TypeScript, the `@/*` alias for `src/`, Tailwind CSS 4 through PostCSS, and ESLint 10 with Next.js Core Web Vitals, React Hooks, and TypeScript rules. The dev and build scripts use Next.js in Webpack mode.

| Path | Purpose |
| --- | --- |
| `src/app/` | UI route groups and `/api/v1` route handlers |
| `src/components/`, `src/features/` | Shared UI and feature-specific UI modules |
| `src/server/` | Server-only services, repositories and integrations |
| `src/config/`, `src/hooks/`, `src/lib/`, `src/types/` | Shared non-secret configuration, reusable client hooks, environment-agnostic utilities and contracts |
| `public/` | Future static image and icon assets |
| `docs/` | Product context, route planning and architecture decisions |

## Project docs

- [Project context](docs/PROJECT_CONTEXT.md)
- [Planned routes and API families](docs/ROUTE_MAP.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [ADR 0001 · Full-stack Next.js](docs/adr/0001-full-stack-nextjs.md)
- [Coding-agent guidance](AGENTS.md)
