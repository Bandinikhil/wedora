# Wedora

Plan together. Celebrate beautifully.

Wedora, formerly Make My Marriage, is a collaborative platform for Indian weddings. It helps families plan events, manage guests, track expenses, coordinate vendors, and share wedding memories.

The project is at Phase 0. The starter renders a single page, and the folder structure and documentation are ready for feature work.

## Local development

Use Node.js 26.15.0 LTS and npm 12.2.3, the versions used for this scaffold. The Node version is pinned in `.nvmrc` for nvm.

```sh
nvm use
npm ci
npm run dev
```

Open [localhost:3000](http://localhost:3000). The starter runs without environment variables. [`.env.example`](.env.example) documents settings reserved for future integrations.

```sh
npm run lint
npm run typecheck
npm run build
npm start
```

`npm start` serves the production build after `npm run build`.

## Repository layout

The frontend and future backend share one full-stack Next.js App Router application and one npm package. The scaffold uses strict TypeScript, the `@/*` alias for `src/`, Tailwind CSS 4 through PostCSS, and ESLint 10 with Next.js Core Web Vitals, React Hooks, and TypeScript rules. The dev and build scripts use Next.js in Webpack mode.

| Path | Purpose |
| --- | --- |
| `src/app/` | Starter page, future UI route groups and `/api/v1` route handlers |
| `src/components/`, `src/features/` | Shared UI and feature-specific UI modules |
| `src/server/` | Future server-only services, repositories and integrations |
| `src/config/`, `src/hooks/`, `src/lib/`, `src/types/` | Shared non-secret configuration, reusable client hooks, environment-agnostic utilities and contracts |
| `public/` | Future static image and icon assets |
| `docs/` | Product context, route planning and architecture decisions |

## Project docs

- [Project context](docs/PROJECT_CONTEXT.md)
- [Planned routes and API families](docs/ROUTE_MAP.md)
- [Implementation plan](docs/IMPLEMENTATION_PLAN.md)
- [ADR 0001 · Full-stack Next.js](docs/adr/0001-full-stack-nextjs.md)
- [Coding-agent guidance](AGENTS.md)
