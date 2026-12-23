# Commit History — S3T Pulse

Every row is a real commit on `main` (`git log --oneline`). Notes explain the commits whose message or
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
| 33 | *(this commit)* | test(m2-api): add HTTP contract tests for validation, auth and body limits | |
| 34 | *(this commit)* | docs(m2): record M2 commits, AI failure audit and task status | |
