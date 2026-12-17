# Task Decomposition — S3T Pulse

## Decisions
| Decision | Choice | Why |
|---|---|---|
| Repository | New repo `s3t-pulse-capstone`, tree from slide 43 | Portfolio piece, own CI and deploys |
| Code source | Port Lab 5 + Lab 6 modules to TypeScript | Reuse verified work; slides 40–41 ask for a synthesis |
| Data | MongoDB only (Atlas); PostgreSQL + Prisma skipped | Optional in slide 42 |
| Team | Solo | — |
| Monorepo tool | npm workspaces | No extra tool; one lock file; works on Vercel and Render |

## M1 — Core Foundations (slide 43, days 1–3)

| # | Task | Files | Check |
|---|---|---|---|
| 1 | Root workspace config: strict shared tsconfig, ignore secrets, LF line endings | `package.json`, `tsconfig.base.json`, `.gitignore`, `.gitattributes` | `npm install` |
| 2 | API scaffold from Lab 6 HW3: env schema, Mongo, Firebase guard, errors, health | `apps/api/**` | typecheck; `/api/health` |
| 3 | Web scaffold: Vite, React 19, React Router v7, Zod, ESLint, Vitest | `apps/web` config, `package-lock.json` | build |
| 4 | Split context + pure UI reducer (theme, drawer, announcements) | `apps/web/src/state/*` | 5 tests |
| 5 | Lab 2/3 hooks: keyboard shortcuts, abortable resource, reduced motion, Zod `readJson` | `apps/web/src/hooks/*`, `lib/*` | 5 tests |
| 6 | Pages and route-param validation (`/dossier/:id`) | `apps/web/src/pages/*`, `lib/dossierId.ts` | 2 tests |
| 7 | Accessible shell: tokens (dark/light), landmarks, skip link, `@container` header, `<dialog>` drawer, code-split routes | `styles/*`, `components/layout/*`, `routes.tsx`, `App.tsx` | axe 0 (desktop/mobile, both themes), Esc closes drawer, `g t` navigates |
| 8 | Docs | `README.md`, `AGENTS.md`, this file, `COMMIT_HISTORY.md`, `AI_FAILURE_AUDIT.md` | — |

## M2 — Media & Feeds (planned)
Reels + recoil HUD, dossiers API, petition `$inc` with idempotency, signed Cloudinary upload, Man Dan FC tracker
(from Lab 6 HW3), Pusher Change Streams for both tracks.

## M3 — Dual-Agent Integration (planned)
WebMCP tools gated by `requestUserInteraction`, `/llms.txt`, injection guard; MCP Server v2 + ToolLoopAgent
(`isStepCount(15)`, `toolApproval`) in `packages/mcp-audit`.

## M4 — CI/CD & Production Hardening (planned)
`ci.yml` (typecheck, lint, Vitest, Playwright + axe), Sentry errors + Core Web Vitals, Vercel + Render + Atlas,
Lighthouse ≥ 95, final audit.
