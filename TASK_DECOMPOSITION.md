# Task Decomposition — S3T Pulse

## Decisions
| Decision | Choice | Why |
|---|---|---|
| Repository | New repo `s3t-pulse-capstone`, tree from slide 43 | Portfolio piece, own CI and deploys |
| Code source | Port Lab 5 + Lab 6 modules to TypeScript | Reuse verified work; slides 40–41 ask for a synthesis |
| Data | MongoDB Atlas for content and live data; Neon Postgres + Prisma for roles and the moderation audit log (A2) | Atlas Change Streams drive Pusher; relational data (roles, append-only log) fits SQL |
| ORM version | Prisma 7.10 (`prisma-client` generator + `@prisma/adapter-pg`), not 8.0 | Stayed on the 7.x line the schema, migration and adapter were tested with |
| Deploy | Web on Vercel, API on Render (Blueprint), protected `main` with required checks | Free tiers; Render keeps a long-lived process for Change Streams |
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

## M2 — Media & Feeds (done)

| # | Task | Files | Check |
|---|---|---|---|
| 1 | Dossier model, list/detail routes (400 bad id, 404), seed | `models/Dossier.ts`, `routes/dossiers.ts`, `scripts/seed.ts` | `curl`: 200 / 200 / 400 / 404 |
| 2 | Dossier page from the API: Zod schema, 404 as "not found", retry on network errors | `lib/dossierApi.ts`, `pages/DossierPage.tsx` | 5 tests; API stopped → **Try again** works |
| 3 | Petition: one signature per user, `clientRequestId` replay, signature + `$inc` in one transaction; Firebase sign-in dialog | `models/Signature.ts`, `state/AuthProvider.tsx`, `components/dossier/PetitionCard.tsx` | 0 → 1, second click "already signed", DB count 1 |
| 4 | Live counts over Pusher (after commit only), signed status on load | `lib/realtime.ts` (api + web), `hooks/useLiveSignatureCount.ts` | Two browsers: 1 → 2 without reload |
| 5 | Admin cover image: signed direct upload to Cloudinary, owned-URL check, resized delivery | `lib/cloudinary.ts`, `routes/covers.ts`, `components/dossier/CoverUploadForm.tsx` | Upload with progress; non-admin 403; `.gif` rejected |
| 6 | Evidence reels + recoil HUD (Lab 5 HW1), URL filters, no autoplay with reduced motion | `models/Reel.ts`, `routes/reels.ts`, `components/reels/*`, `pages/ReelsPage.tsx` | 4 tests; NOMINAL / MARGINAL / DESYNC seen; filter survives F5 |
| 7 | Man Dan FC tracker (Lab 6 HW3): league logic, admin results, 24 h reactions, Change Streams → Pusher | `lib/league.ts`, `changeStream.ts`, `routes/tracker|matches|reactions.ts`, `components/tracker/*` | 18 API + 10 web tests; record 0–3 → both browsers 4 → 5, undo → 4; axe 0 |
| 8 | HTTP contract tests (validation, 401 on every write, 413, CORS) and docs | `apps/api/src/__tests__/routes.test.ts`, `vitest.config.ts`, docs | 13 tests, no database needed |

## M3 — Dual-Agent Integration (done)

| # | Task | Files | Check |
|---|---|---|---|
| 1 | WebMCP registry, injection guard, agent store | `apps/web/src/agent/*` | unit tests |
| 2 | 5 WebMCP tools; mutating ones need the consent dialog | `agent/tools.ts`, `components/agent/ConsentDialog.tsx` | deny → no request sent |
| 3 | `/agent` console and `/llms.txt` | `pages/AgentPage.tsx`, `public/llms.txt` | axe 0 |
| 4 | MCP v2 QA server + ToolLoopAgent (`stopWhen`, human approval) | `packages/mcp-audit/**` | 27 tests at M3 |

## Bonuses (done)

| # | Task | Files | Check |
|---|---|---|---|
| A1 | `useOptimistic` reactions, `clientRequestId` echo, IndexedDB queue, Pending Sync badge | `lib/reactionSync.ts`, `lib/offlineQueue.ts`, `hooks/useReactionOutbox.ts` | offline → Pending Sync → online → synced |
| A2 | Prisma schema + hand-written migration (append-only trigger, composite index), RBAC check in `requireAdmin`, audit writes | `apps/api/prisma/**`, `lib/rbac.ts`, `lib/audit.ts` | `migrate diff` empty; integration tests on Postgres 18 in CI; EXPLAIN uses the index |
| A3 | Streamable HTTP MCP server with guards; PR reviewer workflow | `packages/mcp-audit/src/http/*`, `review/*`, `.github/workflows/pr-review.yml` | PR #1–#5 comments; bot cannot merge |
| A4 | Security headers + CSP, magic bytes (client, server with `Range: bytes=0-15`), rAF batching, 44 px targets | `middleware/securityHeaders.ts`, `lib/imageSniff.ts`, `lib/uploadGuard.ts`, `lib/frameBatch.ts` | header test, hardening tests |

## M4 — CI/CD & Production Hardening (done)

| # | Task | Files | Check |
|---|---|---|---|
| 1 | CI: typecheck, lint, Vitest with a Postgres 18 service, web build; e2e job | `.github/workflows/ci.yml` | green on PR #3 |
| 2 | Playwright + axe on desktop and Pixel 7 with a mocked API, CSP watcher, keyboard-trap and target-size checks | `tests/e2e/**` | 40 passed |
| 3 | Sentry (web lazy-loaded, API 5xx only), route error boundary | `lib/monitoring.ts` (web + api), `RouteError.tsx` | events in Sentry |
| 4 | Bundle: lazy Firebase, vendor chunk groups, Zod jitless for CSP | `lib/firebase.ts`, `vite.config.ts`, `zodConfig.ts` | Lighthouse ≥ 95 locally |
| 5 | Deploy: Render Blueprint, Vercel project, CORS and CSP with the real hostnames | `render.yaml`, `apps/web/vercel.json` | production `/tracker` loads, sign-in + petition work |
| 6 | Production Lighthouse and docs | README, this file, `COMMIT_HISTORY.md`, `AI_FAILURE_AUDIT.md` | PageSpeed Insights |
