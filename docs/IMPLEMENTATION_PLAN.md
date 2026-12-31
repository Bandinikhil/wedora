# Implementation plan

| Phase | Status | Scope |
| --- | --- | --- |
| 0 | Complete | Next.js starter, toolchain, directory structure, environment placeholders and project documentation |
| 1 | Implemented | Better Auth sign-in, registration, verification and sign-out, shared MongoDB access, wedding membership and member invitations |
| 2 | Implemented for review | Wedding creation and joining, dashboard, celebration selection and scheduling, family administration. See [workspace notes](WEDDING_WORKSPACE.md). |
| 2.5 | Implemented for review | Shared workspace, dashboard reminders, timeline and grid, celebration details, archive and restore. See [workspace notes](WEDDING_WORKSPACE.md). |
| 3 | Implemented for review | Household guest list, contact import, bulk celebration assignment, event attendance, RSVP summary, private guest reply links, manual WhatsApp invitations and reminders. See [workspace notes](WEDDING_WORKSPACE.md). |
| 4 | Implemented for review | Tasks, shopping, expenses and budgets |
| 5 | Implemented for review | Vendors and documents |
| 6 | Implemented for review | Shareable digital invitations |
| 7 | Implemented for local review | YouTube streams and recordings, private [gallery](GALLERY_PLAN.md), guest contributions and selected sharing. Gallery access remains disabled on Vercel. |
| 8 | In progress | Landing page, interactive demo and module tests implemented. Production review and deployment remain. |

Test each feature as it lands and populate the dashboard as its underlying modules become available. Track unresolved choices in [ADR 0001](adr/0001-full-stack-nextjs.md).
