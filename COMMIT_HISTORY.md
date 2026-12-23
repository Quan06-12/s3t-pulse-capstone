# Commit History — S3T Pulse

Every row is a real commit on `main` (`git log --oneline`). From A4 on, work lands through pull requests
that are squash-merged, so one row is one PR; the PR keeps the individual commits. Notes explain the commits whose message or
contents do not match the usual one-change-per-commit rule; history that was already pushed was not rewritten.

## M1 — Core Foundations

| # | Commit | Change | Note |
| --- | --- | --- | --- |
| 1 | `076ff74` | chore(m1): set up npm workspaces with a strict shared tsconfig and secret-safe ignores |  |
| 2 | `966f60a` | chore(m1-api): scaffold Express 5 + Mongoose 9 API with env schema, Firebase guard and health route |  |
| 3 | `c5dea34` | chore(m1-web): scaffold React 19 + React Router v7 + Zod web app with Vite, ESLint and Vitest |  |
| 4 | `59e128d` | feat(m1-web): add split UI state and dispatch contexts over a pure reducer |  |
| 5 | `f4789b5` | feat(m1-web): add keyboard go-to shortcuts, abortable resource hook and Zod response reader |  |
| 6 | `d9963e4` | feat(m1-web): add home, reels, dossier, tracker and not-found pages with route param validation |  |
| 7 | `6f05cb0` | feat(m1-web): add accessible app shell with theme tokens, container-query header and dialog drawer |  |
| 8 | `80bc2e5` | docs(m1): add readme, AGENTS.md, task decomposition, commit history and AI failure audit |  |

## M2 — Media & Feeds

| # | Commit | Change | Note |
| --- | --- | --- | --- |
| 1 | `727e448` | fix(m2-api): log startup connection failures without the raw driver error | Startup logging fix + `env.ts` comment |
| 2 | `e48840e` | fix(m2-api): log startup connection failures without the raw driver error | Docs only: CAP-05 in `AI_FAILURE_AUDIT.md` (pushed before the message could be corrected) |
| 3 | `a9550cb` | feat(m2-api): add Dossier model with slug, summary and signature count |  |
| 4 | `f9e6d06` | feat(m2-api): add dossier list and detail routes with id validation |  |
| 5 | `e46d662` | chore(m2-api): add dossier seed script |  |
| 6 | `783d699` | feat(m2-web): add Zod-checked dossier client that treats 404 as not found |  |
| 7 | `c4a414f` | feat(m2-web): load the dossier page from the API with loading, retry and not-found states |  |
| 8 | `7abe3c3` | feat(m2-api): add Signature model with unique indexes for one signature per user |  |
| 9 | `6693443` | feat(m2-api): add idempotent petition signing with a transaction and atomic counter |  |
| 10 | `00817a5` | chore(m2-web): add Firebase web SDK with typed public config |  |
| 11 | `20833c0` | feat(m2-web): add shared auth provider and accessible email sign-in dialog |  |
| 12 | `c2c4c51` | feat(m2-web): add bearer POST helper and Zod-checked sign request |  |
| 13 | `72c77a5` | feat(m2-web): add petition card with retry-safe request id and live count |  |
| 14 | `c6276a3` | feat(m2-api): broadcast committed signature counts and add signed-status route |  |
| 15 | `35adc22` | feat(m2-web): show already-signed state on load and live counts on the dossier page | Does not build on its own: its `git add` ran while the next commit's files were still in the wrong folder; fixed by `2de3bc6` |
| 16 | `2de3bc6` | feat(m2-web): add shared Pusher connection and Zod-checked live signature count |  |
| 17 | `53314f3` | chore(m2-api): add Cloudinary config with validated env and owned-URL check |  |
| 18 | `335b987` | feat(m2-api): add admin-only signed cover upload and cover save routes |  |
| 19 | `e22391e` | feat(m2-web): add direct Cloudinary upload with progress, cancel and file guard |  |
| 20 | `61b0de6` | feat(m2-web): add admin cover upload form and responsive cover image |  |
| 21 | `45ba234` | feat(m2-api): add evidence reel model and filtered reels route |  |
| 22 | `a5daa96` | chore(m2): seed six sample reels and add the three local handcam clips |  |
| 23 | `ed9e781` | feat(m2-web): add Zod-checked reels client and recoil telemetry rules |  |
| 24 | `ad72442` | feat(m2-web): add snap-scroll reels feed with telemetry HUD and URL filters |  |
| 25 | `f33a752` | fix(m2-web): show the full evidence frame instead of cropping reels |  |
| 26 | `8bd5b3d` | feat(m2-api): add pure league logic and demo season with streak-edge tests |  |
| 27 | `fa0d2ac` | feat(m2-api): add match and reaction models with idempotency and TTL indexes |  |
| 28 | `9cbe60b` | feat(m2-api): add tracker summary, admin match results and fan reaction routes |  |
| 29 | `8ffdc38` | feat(m2-api): broadcast tracker summaries and reactions from Change Streams |  |
| 30 | `c2f3446` | chore(m2-api): seed the deterministic Man Dan FC demo season |  |
| 31 | `1a09e8d` | feat(m2-web): add Zod-checked tracker client, text helpers and live hooks |  |
| 32 | `9767cad` | feat(m2-web): add Man Dan FC tracker page with table, streak hero and reactions |  |
| 33 | `f51a428` | test(m2-api): add HTTP contract tests for validation, auth and body limits |  |
| 34 | `129848a` | docs(m2): record M2 commits, AI failure audit and task status |  |

## M3 — Dual-Agent Integration

| # | Commit | Change | Note |
| --- | --- | --- | --- |
| 1 | `85895ac` | feat(m3-web): add WebMCP registry, injection guard and agent store |  |
| 2 | `1106af8` | feat(m3-web): expose 5 WebMCP tools with consent dialog for mutating ones |  |
| 3 | `6102647` | feat(m3-web): add /agent console and llms.txt |  |
| 4 | `0eef49b` | test(m3-web): cover WebMCP tool schemas, consent and injection guard |  |
| 5 | `e815b56` | feat(m3-agent): port MCP v2 QA server and bounded ToolLoopAgent to packages/mcp-audit |  |
| 6 | `2d8f5bd` | docs(m3): document agent tool schemas and limits in AGENTS.md |  |

## Bonus A1 — Optimistic UI and offline queue

| # | Commit | Change | Note |
| --- | --- | --- | --- |
| 1 | `b584bc2` | feat(a1): echo clientRequestId and drop own Pusher echoes |  |
| 2 | `3ba8bd4` | feat(a1): add IndexedDB offline queue for fan reactions with flush on online |  |
| 3 | `8c5ddd3` | feat(a1): optimistic reaction cards with useOptimistic and Pending Sync badge | Includes the scroll fix for CAP-12 |

## Bonus A2 — PostgreSQL + Prisma

| # | Commit | Change | Note |
| --- | --- | --- | --- |
| 1 | `b884a42` | feat(a2): add Prisma 7 schema and migration for RBAC and append-only audit log on Neon |  |
| 2 | `1997645` | feat(a2): add Postgres client, role lookup, parameterized audit writes and admin seed |  |
| 3 | `59339c8` | feat(a2): read admin role from Postgres and audit match and cover moderation |  |
| 4 | `ab94d2e` | test(a2): cover requireAdmin decisions and Postgres RBAC/audit integration |  |
| 5 | `485e168` | fix(a2): generate the Prisma client before the seed scripts | CAP-13 |

## Bonus A3 — Remote MCP PR reviewer

| # | Commit | Change | Note |
| --- | --- | --- | --- |
| 1 | `773b09d` | feat(a3): serve read-only MCP tools over stateless Streamable HTTP with Origin and version guards |  |
| 2 | `6f02912` | feat(a3): add PR reviewer with axe, LCP/CLS, secret scan and bounded Gemini Interactions summary |  |
| 3 | `a635654` | ci(a3): run the MCP PR reviewer on pull requests with fork isolation and read-only scopes |  |
| 4 | `16e6131` | chore: trigger the PR reviewer | Empty test change on the PR #1 branch to start the workflow |
| 5 | `92dd6ef` | fix(a3): drop fake DB credentials from test config and scan the whole repo in PR reviews | CAP-14, found by the reviewer itself |
| 6 | `a4a5c0a` | Merge pull request #1 from Quan06-12/test/pr-review | Merge commit (PR #1 was merged, not squashed) |

## Bonus A4 and M4 — Hardening, CI/CD and deploy

| # | Commit | Change | Note |
| --- | --- | --- | --- |
| 1 | `c6248ac` | Bonus A4: security headers, magic-byte sniffing, INP batching, 44px targets (#2) | Squash of PR #2 |
| 2 | `e048150` | M4: CI, Playwright + axe e2e, Sentry, lazy Firebase, CSP and deploy config (#3) | Squash of PR #3 (CAP-16 – CAP-18 fixed inside) |
| 3 | `d8e6f3d` | fix(m4): allow the deployed Render API origin in the web CSP (#4) | CAP-19 |
| 4 | `630b86a` | fix(m4): init Firebase Auth without the popup resolver so the CSP never blocks gapi (#5) | CAP-20 |
| 5 | `d69b939` | docs(m4): record M3, bonus and M4 work, deploy URLs and audit entries (#6) |  |
| 6 | *(this PR)* | docs(m4): add production Lighthouse results and final commit hashes |  |
