# Wedora coding guidance

- Read [project context](docs/PROJECT_CONTEXT.md), [the implementation plan](docs/IMPLEMENTATION_PLAN.md), and relevant [ADRs](docs/adr/) before changing a feature. Check the [route map](docs/ROUTE_MAP.md) for route work.
- Keep changes within the requested phase. Introduce dependencies only when an implemented feature needs them. Preserve historical design documents and avoid unrelated refactors.
- Use strict TypeScript. Keep UI-facing feature code in `src/features/` and business logic and data access in server-only modules under `src/server/`. Keep Route Handlers thin and let Server Components call server services directly when appropriate.
- Keep secrets and authorization on the server. Validate input, authenticate members, authorize wedding membership, and scope private record queries by `wedding_id`. Apply the same checks to Server Actions when introduced.
- Expose published content and explicitly authorized data through guest routes. Validate the purpose and scope of guest tokens on the server before using them to access wedding data.
- Run `npm run lint`, `npm run typecheck`, and `npm run build` when relevant. Verify the affected route or behavior locally.

<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->
