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

## M3 — Dual-Agent Integration (planned)
WebMCP tools gated by `requestUserInteraction`, `/llms.txt`, injection guard; MCP Server v2 + ToolLoopAgent
(`isStepCount(15)`, `toolApproval`) in `packages/mcp-audit`.

## M4 — CI/CD & Production Hardening (planned)
`ci.yml` (typecheck, lint, Vitest, Playwright + axe), Sentry errors + Core Web Vitals, Vercel + Render + Atlas,
Lighthouse ≥ 95, final audit.
