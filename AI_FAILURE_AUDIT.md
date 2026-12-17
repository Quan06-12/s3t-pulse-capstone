# AI Failure Audit — S3T Pulse

Only mistakes an AI tool actually produced are logged (prompt → faulty output → root cause → verified fix).
Earlier lab audits (Lab 6 `AI_FAILURE_AUDIT.md`) cover the modules this project reuses.
Problems that were not caused by an AI tool are kept separately under **Environment incidents**.

## Incident log

| ID | Where | Mistake | Severity | Fix | Status |
|---|---|---|---|---|---|
| CAP-01 | M1 workspace setup | API pinned TypeScript 7 while the web app used TypeScript 6; npm hoisted TS 7 to the root and `eslint .` crashed (`Cannot read properties of undefined (reading 'Intrinsic')`) | Medium | One TypeScript major (`~6.0.3`) in every workspace; rule added to AGENTS.md | Fixed before delivery |
| CAP-03 | M1 app shell (`shell.css`) | Inline-nav breakpoint set at `760px`; at ~960px the brand, nav links and theme button wrapped onto two lines | Low | Breakpoint raised to `1000px`; `white-space: nowrap` on brand, nav links and header buttons | Fixed, checked by resizing the window |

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

## Environment incidents (not AI-caused)

| ID | Where | Symptom | Cause | Fix |
|---|---|---|---|---|
| CAP-02 | `npm ci` on Windows | `npm test` and `npm run dev:web` failed: `Cannot find native binding` (`@rolldown/binding-win32-x64-msvc`) | Flaky DNS: the tarball fetch failed with `EAI_AGAIN`; npm skips failed optional dependencies silently | Re-ran `npm ci` with fetch retries once the network was stable |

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