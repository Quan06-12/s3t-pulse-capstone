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
| M3 Dual-Agent Integration | WebMCP tools with consent dialog, `/llms.txt`, injection guard; MCP Server v2 + bounded ToolLoopAgent (`packages/mcp-audit`) | Done |
| M4 CI/CD & Hardening | `ci.yml` (typecheck, lint, Vitest + Postgres, Playwright + axe), Sentry errors + Web Vitals, live deploy, Lighthouse ≥ 95, audit | Done |

| Bonus (slide 42) | Scope | Status |
|---|---|---|
| A1 Optimistic + offline | `useOptimistic` reaction cards, `clientRequestId` echo, IndexedDB queue with "Pending Sync" badge, flush on `online` | Done |
| A2 PostgreSQL + Prisma | Neon Postgres, Prisma 7 + `@prisma/adapter-pg`, RBAC (`User`/`Role`/`UserRole`), append-only `ModerationAuditLog` (trigger + composite index) | Done |
| A3 Remote MCP reviewer | Stateless Streamable HTTP MCP server (Origin/Host/version guards), PR reviewer in GitHub Actions (axe, LCP/CLS, secret scan, Gemini Interactions summary), read-only and fork-isolated | Done |
| A4 Hardening | Strict security headers + CSP, magic-byte image checks (client and server), rAF-batched live updates for INP, 44 px targets | Done |

## Live deployment

| Part | URL | Host |
|---|---|---|
| Web | https://s3t-pulse-seven.vercel.app | Vercel (root `apps/web`, strict CSP from `vercel.json`) |
| API | https://s3t-pulse-api-73cb.onrender.com/api/health | Render free plan, Singapore (`render.yaml` Blueprint; first request after idle takes ~1 min) |
| Data | MongoDB Atlas (`s3t_pulse`) + Neon Postgres (`neondb`, ap-southeast-1) | — |
| Monitoring | Sentry projects `s3t-pulse-web` and `s3t-pulse-api` | — |

Lighthouse on production (PageSpeed Insights, mobile, 24 Dec 2026, after PR #5):

| Page | Performance | Accessibility | Best Practices | SEO |
|---|---|---|---|---|
| `/` | 100 | 100 | 100 | 100 |
| `/tracker` | 100 | 100 | 100 | 100 |
| `/reels` | 98 | 100 | 100 | 100 |
| `/agent` | 100 | 100 | 100 | 100 |

Desktop `/` scored 100 in all four. Before PR #5, mobile Best Practices was 92 (CAP-20).

`main` is protected by the `protect-main` ruleset: pull request required, checks `verify`, `e2e` and `review`
must pass, no force pushes. The PR reviewer bot can only comment; a human merges.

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
│   └── api/                  Express 5 + Mongoose 9 + Firebase Bearer guard + Pusher + Prisma (Postgres)
├── packages/mcp-audit/       MCP Server v2 + ToolLoopAgent (M3), Streamable HTTP server + PR reviewer (A3)
├── tests/e2e/                Playwright + axe, desktop and Pixel 7 (M4)
├── render.yaml               API Blueprint (build runs prisma generate + migrate deploy)
└── .github/workflows/        ci.yml (verify, e2e), pr-review.yml (A3)
```

## Lab traceability (slide 41)

| Lab | Skill | Where in S3T Pulse |
|---|---|---|
| 01 | Semantic HTML, CSS Grid/Flex, WCAG | `AppShell` landmarks, skip link, 44 px targets, `@container` header + `<dialog>` drawer |
| 02 | DOM events, async, validation | `g h / g r / g t` keyboard shortcuts (`lib/hotkeys.ts`), Zod-validated route params |
| 03 | Hooks, design tokens, AbortController | `styles/tokens.css`, `useResource` (abortable, keeps last good data), `usePrefersReducedMotion` |
| 04 | React Router, REST API | `/dossier/:id` route, Express 5 API |
| 05 | Split context, reels, Change Streams, WebMCP | `UiStateContext` + `UiDispatchContext`, reels and petition, Pusher live counts, `/agent` WebMCP tools |
| 06 | TS strict, signed media, MCP v2, CI | strict `tsconfig.base.json`, Cloudinary signing, `packages/mcp-audit`, `ci.yml` + Sentry |

## Run locally

```powershell
npm install                       # one lock file for every workspace
npm run typecheck; npm run lint; npm test
npm run dev:web                   # http://localhost:5173
copy apps\api\.env.example apps\api\.env   # Atlas URI, DATABASE_URL/DIRECT_URL (Neon), Pusher, Cloudinary, service account
npm run db:migrate -w @s3t-pulse/api   # apply Prisma migrations (RBAC + audit log)
npm run db:seed -w @s3t-pulse/api      # roles and the first admin
npm run seed -w @s3t-pulse/api    # demo dossiers, reels and season (clears petition signatures)
npm run dev:api                   # http://localhost:5003/api/health
npm run e2e -w @s3t-pulse/e2e        # Playwright + axe against a mocked API
npm run review -w @s3t-pulse/mcp-audit  # A3 reviewer locally (needs a built web app)
```

Secrets live only in `.env` files (gitignored), Render environment variables / Secret Files, Vercel variables
and the `GEMINI_API_KEY` Actions secret. `VITE_*` values are public by design and hold no secrets.

## AI-assisted development
AI tools helped plan, write and review this project. Every AI mistake that actually happened is logged in
[AI_FAILURE_AUDIT.md](AI_FAILURE_AUDIT.md) with its root cause and the verified fix.

