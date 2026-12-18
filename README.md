# Wedora

Plan together. Celebrate beautifully.

Wedora, formerly Make My Marriage, is a collaborative platform for Indian weddings. It helps families plan events, manage guests, track expenses, coordinate vendors, and share wedding memories.

Members can create a wedding, schedule celebrations and invite family by email. Better Auth handles email and password registration, sign-in, verification and sign-out. MongoDB stores the private workspace.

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
npm run build
npm start
```

`npm start` serves the production build after `npm run build`. Both test suites build the app and use disposable local MongoDB replica sets with synthetic accounts. The first run downloads a MongoDB binary. Tests use installed Chrome by default. To use Playwright Chromium, run `npx playwright install chromium` and `PLAYWRIGHT_CHANNEL=chromium npm run test:auth`.

## Local wedding review

With dependencies installed, run `npm run review` and open [127.0.0.1:3100](http://127.0.0.1:3100). This builds the application, starts a disposable local MongoDB replica set and overrides database, auth and mail settings. The first run may download MongoDB. Use synthetic addresses. Stopping the process with Ctrl+C discards the review database.

1. Register, then sign in. Choose **Create a wedding**, enter both names, pick a date or mark it undecided, and choose celebrations. Try adding a custom event.
2. Open the dashboard. Edit details, add a celebration and open its card. Reload to check persistence.
3. Under **Family & members**, invite a second address. Read the newest JSON file in `.next/local-mail/`. Open its invitation URL in a private browser window. Register and sign in there with the second address.
4. Request verification and open the newest verification URL in that same window. Accept the invitation. Check both workspaces, change the role as Admin and remove the collaborator. Try a fresh invitation to test decline, resend or revoke.
5. To test pasted links, sign in with an unassigned account and choose **Join a wedding**. Paste the entire URL from its invitation.

For regular development, use a development replica set or Atlas database and the settings in [the environment template](.env.example). Set `WEDORA_LOCAL_MAIL=true` for a loopback-only file outbox. In development, a missing API key on loopback also selects local delivery. Messages contain sensitive links. Keep the directory private. Rebuilding clears the outbox, so read messages before running builds or test suites. For real delivery, leave local mail disabled and configure `RESEND_API_KEY` and `RESEND_FROM_EMAIL` with an authorized sender. A queued message still requires provider delivery.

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
