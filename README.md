# S3T Pulse — Verified Civic & Media Hub

**Lab 6 capstone mini project (slides 40–44)** · Pham Minh Quan · 24521448 · UIT

One production-style full-stack app that unifies Labs 1–6 around two live storylines:

- **Track A — #JusticeForHimassTanVuu:** Handcam POV evidence reels with a recoil telemetry HUD, verified
  evidence dossiers (`/dossier/:id`) and an atomic, double-submit-safe petition counter.
- **Track B — Man Dan FC crisis tracker:** live consecutive losing streak, 2nd-from-bottom table delta and
  post-match fan reaction stories.

Two AI agents sit on top: a **WebMCP** browser agent with consent gates and a **custom MCP Server v2** QA agent
bounded by `stopWhen` and human approval.

## Status

| Milestone (slide 43) | Scope | Status |
|---|---|---|
| M1 Core Foundations | npm workspaces, TS strict, React 19 + React Router v7, split context + pure reducer, accessible shell, Express 5 API scaffold | Done |
| M2 Media & Feeds | Reels + HUD, dossiers, petition `$inc`, signed Cloudinary upload, Man Dan FC tracker, Pusher Change Streams | Done |
| M3 Dual-Agent Integration | WebMCP tools with `requestUserInteraction`, `/llms.txt`, MCP Server v2 + ToolLoopAgent | Planned |
| M4 CI/CD & Hardening | `ci.yml`, Playwright + axe, Sentry Core Web Vitals, live deploy, Lighthouse ≥ 95, audit | Planned |

## Repository layout

```text
s3t-pulse-capstone/
├── AGENTS.md                 rules for AI coding agents (stack, checks, forbidden patterns)
├── AI_FAILURE_AUDIT.md       AI mistakes that actually happened, with verified fixes
├── TASK_DECOMPOSITION.md     milestones, tasks, checks
├── COMMIT_HISTORY.md         commits with their purpose
├── tsconfig.base.json        shared strict compiler options
├── apps/
│   ├── web/                  React 19 + TS strict + React Router v7 + Zod (Vite)
│   └── api/                  Express 5 + Mongoose 9 + Firebase Bearer guard + Pusher
├── packages/mcp-audit/       (M3) MCP Server v2 + ToolLoopAgent
└── tests/e2e/                (M4) Playwright + axe
```

## Lab traceability (slide 41)

| Lab | Skill | Where in S3T Pulse |
|---|---|---|
| 01 | Semantic HTML, CSS Grid/Flex, WCAG | `AppShell` landmarks, skip link, 44 px targets, `@container` header + `<dialog>` drawer |
| 02 | DOM events, async, validation | `g h / g r / g t` keyboard shortcuts (`lib/hotkeys.ts`), Zod-validated route params |
| 03 | Hooks, design tokens, AbortController | `styles/tokens.css`, `useResource` (abortable, keeps last good data), `usePrefersReducedMotion` |
| 04 | React Router, REST API | `/dossier/:id` route, Express 5 API |
| 05 | Split context, reels, Change Streams, WebMCP | `UiStateContext` + `UiDispatchContext`, (M2) reels and petition, (M3) WebMCP |
| 06 | TS strict, signed media, MCP v2, CI | strict `tsconfig.base.json`, (M2) Cloudinary signing, (M3) MCP agent, (M4) CI + Sentry |

## Run locally

```powershell
npm install                       # one lock file for every workspace
npm run typecheck; npm run lint; npm test
npm run dev:web                   # http://localhost:5173
copy apps\api\.env.example apps\api\.env   # Atlas URI (database s3t_pulse), Pusher, Cloudinary, ADMIN_UIDS, service account
npm run seed -w @s3t-pulse/api    # demo dossiers, reels and season (clears petition signatures)
npm run dev:api                   # http://localhost:5003/api/health
```

## AI-assisted development
AI tools helped plan, write and review this project. Every AI mistake that actually happened is logged in
[AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md) with its root cause and the verified fix.

