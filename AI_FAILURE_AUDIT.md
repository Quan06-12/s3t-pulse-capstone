# AI Failure Audit — S3T Pulse

Only mistakes an AI tool actually produced are logged (prompt → faulty output → root cause → verified fix).
Earlier lab audits (Lab 6 `AI_FAILURE_AUDIT.md`) cover the modules this project reuses.
Problems that were not caused by an AI tool are kept separately under **Environment incidents**.

## Incident log

| ID | Where | Mistake | Severity | Fix | Status |
|---|---|---|---|---|---|
| CAP-01 | M1 workspace setup | API pinned TypeScript 7 while the web app used TypeScript 6; npm hoisted TS 7 to the root and `eslint .` crashed (`Cannot read properties of undefined (reading 'Intrinsic')`) | Medium | One TypeScript major (`~6.0.3`) in every workspace; rule added to AGENTS.md | Fixed before delivery |
| CAP-03 | M1 app shell (`shell.css`) | Inline-nav breakpoint set at `760px`; at ~960px the brand, nav links and theme button wrapped onto two lines | Low | Breakpoint raised to `1000px`; `white-space: nowrap` on brand, nav links and header buttons | Fixed, checked by resizing the window |
| CAP-04 | API startup (`server.ts`) | A failed MongoDB connection at startup was left unhandled, so Node printed the whole driver error object (hostnames, replica-set topology, TLS errors, stack traces), breaking rule W11 | Medium | `connectDb()` wrapped in `try/catch`; logs `name: message` only, then `process.exit(1)` | Fixed, verified with a real failed connection |
| CAP-06 | M2 dossier list (`routes/dossiers.ts`) | `sort({ createdAt: -1 })` alone: the seed inserts all dossiers in the same millisecond, so the "newest first" order was undefined (the API returned oldest first) | Low | Tie-break on `_id`: `sort({ createdAt: -1, _id: -1 })` | Fixed before commit, checked with `curl` (case-003 → 001) |
| CAP-07 | M2 manual test commands | `curl.exe ... -d "{\"clientRequestId\":...}"` for Windows PowerShell 5.1, which does not pass `\"` through to native programs; curl got a broken body (`URL rejected: Found a backslash`) | Low | JSON body written to a file and sent with `--data-binary "@sign-body.json"` | Fixed, the 401 checks then ran as expected |
| CAP-08 | M2 Cloudinary setup instructions | Told the user to append `CLOUDINARY_*` lines from HW1 to `apps/api/.env` without first checking the file; it already had them (from HW3), so two keys were duplicated and could have mixed two Cloudinary accounts | Medium | Removed the two appended lines; listed variable names to confirm each appears once | Fixed; signed uploads then worked |
| CAP-09 | M2 reels (`reels.css`) | `object-fit: cover` on landscape evidence clips in a portrait card cropped both sides of every frame and hid burned-in text | Medium | `object-fit: contain`: evidence is shown whole, with letterboxing | Fixed in `f33a752`, checked in the browser |
| CAP-10 | M2 petition card (`PetitionCard.tsx`) | First draft reset state with `setState` directly inside an effect when the signed-in user changed; `react-hooks/set-state-in-effect` failed lint | Low | Sign controls moved into a child keyed by `uid`, so React resets the state; the effect only reads the API | Fixed before delivery (lint run in the sandbox) |
| CAP-11 | M2 Atlas connection diagnosis | Stated that Cloudflare WARP was the cause of the failed MongoDB connection; turning WARP off did not fix it. The real cause was the Atlas IP Access List (CAP-05) | Medium | Checked the Atlas Network Access page instead of guessing; added `0.0.0.0/0` | Corrected; lesson recorded in CAP-05 |
| CAP-12 | A1 optimistic reactions (`ReactionStories.tsx`) | The new "Sending…" card was inserted first in a `scroll-snap` row, but the browser kept the old snap point, so the new card was pushed off-screen; the first proposed fix (`overflow-anchor: none`) changed nothing | Low | `useLayoutEffect` sets `scrollLeft = 0` when the first card is a local one | Fixed, checked online and offline in the browser |
| CAP-13 | A2 seed scripts (`package.json`) | `npm run db:seed` failed with `ERR_MODULE_NOT_FOUND`: the Prisma client is generated into a gitignored folder, and only `dev`/`test` had a `prisma generate` pre-script | Low | `preseed` / `predb:seed` run `prisma generate` too | Fixed in `485e168` |
| CAP-14 | A2 test config (`apps/api/vitest.config.ts`) | Fallback `DATABASE_URL` written as `postgresql://test:test@…`, a credential-shaped string in the repo; the AI's own secret scan only looked at `src/` and missed it. The A3 Gemini reviewer flagged it on PR #1 | Medium | Credentials removed (`postgresql://127.0.0.1:1/...`); the PR reviewer now scans the whole repo | Fixed in `92dd6ef`, re-run of the reviewer clean |
| CAP-15 | A3 branch ruleset (GitHub UI) | The `protect-main` ruleset was first targeted at **All branches**, which would have required PRs for every feature-branch push | Medium | Target changed to the default branch only | Fixed before any push was blocked |
| CAP-16 | M4 lazy Firebase (`AuthDialog.tsx`) | After moving Firebase to a dynamic import, the 120 kB chunk was still `modulepreload`-ed on every page, because the dialog kept a value import of `FirebaseError` | Medium | Duck-typed `authCode(error)` instead of `instanceof FirebaseError`; Firebase now loads on idle or on demand | Fixed, built `index.html` has no Firebase preload |
| CAP-17 | M4 strict CSP | Zod 4 probes `new Function` at start-up to choose its JIT; with `script-src 'self'` every page logged a CSP violation | Low | `z.config({ jitless: true })` in `zodConfig.ts`, imported first so it runs before any schema | Fixed, `watchCsp` e2e helper reports 0 violations |
| CAP-18 | M4 CI (`ci.yml`) | The `verify` job ran the mcp-audit tests without a browser; `auditWcagRoute` needs Chromium, so CI failed on the first run | Low | Install Playwright Chromium in the `verify` job | Fixed, second run green |
| CAP-19 | M4 deploy (`apps/web/vercel.json`) | CSP `connect-src` named a guessed API origin (`s3t-pulse-api.onrender.com`); Render assigned `s3t-pulse-api-73cb.onrender.com`, so the web app would have been blocked from its own API | Medium | Origin updated after the service was live (PR #4) | Fixed, production console shows no CSP errors on `/tracker` |
| CAP-20 | M4 Firebase init (`lib/firebase.ts`) | `getAuth()` installs the popup/redirect resolver, which injects `apis.google.com/js/api.js`; CSP blocked it, logging a console error and dropping mobile Lighthouse Best Practices to 92 | Low | `initializeAuth` with the same persistence and no popup resolver (the app only uses email + password) | Fixed in `630b86a`; production mobile Best Practices 92 → 100 |

### CAP-01 — Mixed TypeScript majors in one workspace
1. **Prompt:** "Scaffold the monorepo: API from Lab 6 HW3, web app from the HW3 client."
2. **Faulty output:** `apps/api` kept `typescript ~7.0.2` (as in HW3), `apps/web` kept `~6.0.3`.
3. **Root cause:** In separate folders each package had its own `node_modules`. In a workspace npm hoists one
   copy to the root; `ts-api-utils` (used by typescript-eslint) resolved the hoisted TypeScript 7, which no
   longer ships the JavaScript compiler API.
4. **Verified fix:** Both workspaces on `~6.0.3`; `npm ls typescript` shows a single 6.0.3; typecheck, lint and
   tests pass from the root.

### CAP-03 — Header breakpoint too narrow
1. **Prompt:** "Build an accessible app shell with a container-query header and a dialog drawer."
2. **Faulty output:** `@container shell (min-width: 760px)` switched to inline navigation while four links,
   the brand and the theme button did not fit on one row.
3. **Root cause:** The breakpoint was chosen without measuring the real label widths; axe checks passed because
   wrapping text is not an accessibility violation, so only a visual check at ~960px caught it.
4. **Verified fix:** Breakpoint `1000px`, `white-space: nowrap` on `.brand`, `.nav-link` and header buttons.
   Resizing the window from narrow to wide shows no wrapped header text; below 1000px the Menu drawer is used.

### CAP-04 — Raw driver error printed on a failed startup connection
1. **Prompt:** "Scaffold the API entry point: connect to MongoDB first, then start Express, with graceful shutdown."
2. **Faulty output:** `server.ts` used a bare top-level `await connectDb();`. When Atlas could not be reached, the
   rejected promise was never caught, so Node printed the full `MongooseServerSelectionError` object.
3. **Root cause:** Rule W11 (log status and message only, never SDK error objects) was applied inside request
   handlers (`middleware/errors.ts`) but not to the startup path, which runs before any middleware exists.
4. **Verified fix:** `connectDb()` wrapped in `try/catch` that logs `[mongo] could not connect: <name>: <message>`
   and exits with code 1.
   - **Before:** ~290 lines of driver internals (three node hostnames, `TopologyDescription`, TLS alert errors,
     stack traces).
   - **After:** one line, `[mongo] could not connect: MongooseServerSelectionError: ...`, then the process stops.
5. **Lesson:** Error-logging rules have to cover every entry point (startup, scripts, background jobs), not only
   HTTP handlers.

### CAP-06 – CAP-11 (M2) in short
- **CAP-06:** a sort key that is not unique is not an order. Every "newest first" query now ends with `_id`.
- **CAP-07:** test commands are part of the deliverable. Commands for this repo assume Windows PowerShell 5.1;
  JSON bodies go through a file, never `\"` escapes.
- **CAP-08:** read a config file before telling anyone to append to it. Only variable *names* are listed, never values.
- **CAP-09:** for evidence media, never crop. The HUD overlays the frame; it must not replace part of it.
- **CAP-10:** "reset state when X changes" is a `key`, not an effect.
- **CAP-11:** a plausible network theory (WARP's shared exit IP) was presented as the cause before it was tested.
  The test (WARP off, same error) disproved it within one step. Diagnose from the service's own settings first.

### CAP-12 – CAP-20 (M3, bonuses, M4) in short
- **CAP-12:** with `scroll-snap`, inserting at the start does not move the viewport; set the scroll position, don't guess at CSS.
- **CAP-13:** a generated client is a build step; every script that imports it needs the generate step.
- **CAP-14:** fake credentials are still credentials to a scanner and to a reviewer. Scan the repo, not one folder.
- **CAP-15:** check the target of a protection rule before saving it.
- **CAP-16:** one value import keeps a lazy chunk eager; use `import type` or duck typing.
- **CAP-17 / CAP-20:** a strict CSP finds code that evaluates or injects scripts; fix the code, never loosen the policy.
- **CAP-18:** tests that drive a browser need the browser installed in CI.
- **CAP-19:** a hostname is known only after the deploy; confirm it before writing it into a policy.

## Environment incidents (not AI-caused)

| ID | Where | Symptom | Cause | Fix |
|---|---|---|---|---|
| CAP-02 | `npm ci` on Windows | `npm test` and `npm run dev:web` failed: `Cannot find native binding` (`@rolldown/binding-win32-x64-msvc`) | Flaky DNS: the tarball fetch failed with `EAI_AGAIN`; npm skips failed optional dependencies silently | Re-ran `npm ci` with fetch retries once the network was stable |
| CAP-05 | `npm run dev:api` → MongoDB Atlas | `MongooseServerSelectionError`; nodes reset the connection during TLS (`ECONNRESET`, `tlsv1 alert internal error`) | Atlas IP Access List held only two old single IPs; the current public IP was not on it | Added `0.0.0.0/0` (permanent, also needed by Render) |
| CAP-21 | Vercel env vars | Production web called `http://localhost:5003` | The `VITE_API_BASE_URL` line pasted from `.env.local` replaced the production value; Vercel had saved it as **Secret**, which cannot be edited for `VITE_*` names or switched to Config | Variable deleted and re-created as **Config** with the Render URL, then redeployed |
| CAP-22 | Branch order (A4 → M4) | `feat/m4` showed 35/58 web tests | `feat/m4` was branched before PR #2 (A4) was merged | Merged PR #2, then `git merge origin/main` into `feat/m4` |
| CAP-23 | First Render deploy | Start-up failed: `GOOGLE_APPLICATION_CREDENTIALS: service-account file not found` | The Firebase service account is a Render **Secret File**, added after the Blueprint was created (expected) | Added `firebase-service-account.json` as a Secret File and redeployed |
| CAP-24 | Render env vars | Production cover upload failed: `Cloudinary rejected the upload (HTTP 401)` | `CLOUDINARY_API_KEY` on Render was pasted without its first digit; Cloudinary's `X-Cld-Error: Invalid api_key …` header named the bad key | Value corrected from `apps/api/.env`, redeployed; upload and live cover update checked in two browsers |

### CAP-02 — Missing Rolldown native binding after `npm ci`
1. **Symptom:** Vitest and Vite stopped at startup with `Cannot find native binding`. `npm audit` failed in the
   same run with `getaddrinfo EAI_AGAIN registry.npmjs.org`.
2. **Evidence:** `package-lock.json` contains `node_modules/@rolldown/binding-win32-x64-msvc@1.5.1`
   (`os: win32`, `cpu: x64`), so the lockfile was correct. `npm ci --loglevel verbose` showed
   `GET .../binding-win32-x64-msvc-1.5.1.tgz attempt 1 failed with EAI_AGAIN`.
   `Test-Path node_modules\@rolldown\binding-win32-x64-msvc` returned `False`.
3. **Root cause:** The binding is an optional dependency. When its download failed, npm skipped it without an
   error and still reported success (417 packages instead of 418).
4. **Fix:** `npm ci --fetch-retries=6 --fetch-retry-mintimeout=15000 --fetch-retry-maxtimeout=120000` →
   418 packages, `Test-Path` returned `True`, `npm test` 12/12, `vite` started.
5. **Lesson:** The error message suggests deleting `package-lock.json` and `node_modules`. That was the wrong move
   here: the lockfile was correct, and deleting it would re-resolve every version. Check the lockfile and the
   install log before following a generic fix.

### CAP-05 — Atlas rejected the dev machine's IP
1. **Symptom:** `npm run dev:api` stopped with `MongooseServerSelectionError`. The driver errors showed
   `read ECONNRESET` and `tlsv1 alert internal error` on the replica-set nodes.
2. **Evidence:**
   - `Test-NetConnection <atlas-node> -Port 27017` → `TcpTestSucceeded : True`, so the port was reachable and
     the rejection happened at the TLS handshake.
   - The Atlas IP Access List contained only two single `/32` entries, both Cloudflare WARP exit IPs from earlier
     sessions, and no `0.0.0.0/0`.
   - With WARP on, the public IP was a third WARP address that was not on the list. With WARP off, the ISP address
     was not on the list either. Both attempts failed the same way.
3. **Root cause:** The access list was set up for one specific IP. WARP changes its exit IP between sessions and
   the ISP address is dynamic, so the dev machine's address drifted off the list.
4. **Fix:** Added `0.0.0.0/0` (permanent) in Atlas → Network Access. `npm run dev:api` then printed
   `[mongo] connected to "s3t_pulse" (Mongoose 9.13.6)` and the API started on port 5003. The same entry is
   needed for the Render deployment, whose outbound IPs are not fixed. The remaining protection is the database
   user's password, kept only in `.env` and the Render dashboard.
5. **Lesson:** Turning WARP off alone did not fix it; checking the access list did. Read the actual Atlas
   settings before guessing at the network.