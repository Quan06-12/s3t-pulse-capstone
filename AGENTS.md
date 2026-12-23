# AGENTS.md — S3T Pulse

Rules for AI coding agents (Claude, Copilot, Cursor, the in-repo MCP QA agent) working in this repository.

## Stack (do not change without a decision recorded in TASK_DECOMPOSITION.md)
- Monorepo: npm workspaces (`apps/*`, `packages/*`, `tests/*`), one root `package-lock.json`, Node 24.
- Web: React 19 `createRoot`, TypeScript strict (`tsconfig.base.json`), React Router v7 data router, Zod v4,
  split context + pure `useReducer`, Vite.
- API: Express 5 (async errors), Mongoose 9 (patched MongoDB driver), Firebase Admin Bearer guard, Pusher.
- Polyglot data (Bonus A2): MongoDB keeps content (dossiers, reels, matches, reactions, Change Streams);
  Neon PostgreSQL via Prisma 7 keeps `users`, `roles`, `user_roles` and the append-only `moderation_audit_log`.
  Prisma is pinned to 7.10.x (8.0 shipped on 2026-12-22 with a new toolchain; its driver adapters are still 7.10).
- TypeScript is pinned to one major version across workspaces (`~6.0.3`): typescript-eslint loads the hoisted
  `typescript`, and TypeScript 7 (native) has no compiler API for it.

## Checks before finishing (all must pass)
- `npm run typecheck` · `npm run lint` · `npm test` from the repository root.
- Web UI changes: no axe WCAG 2.2 AA violations in dark AND light theme, keyboard reachable with no trap,
  44 x 44 px targets (standalone links use `.target`), visible `:focus-visible` ring, contrast >= 4.5:1.

## Always
- Validate every network payload and route param with Zod before it reaches state or the database.
- Keep reducers pure; side effects live in effects or event handlers.
- Take the user's uid and name from the verified Firebase token, never from the request body.
- Use semantic HTML first (`<button>`, `<dialog>`, `<nav>`, `<table>`), ARIA only to fill gaps.
- Conventional Commits with a milestone scope (`feat(m1-web): …`), one verified change per commit.

## Never
- Never commit `.env`, `.env.local`, `*service-account*.json` or any key; never put a secret in `VITE_*`.
- Never use `ReactDOM.render`, Firebase compat/v8, `gridfs-stream`, Heroku URLs, MCP v1 `server.tool()`.
- Never print SDK error objects (they can contain credentials); log status and `message` only.
- Never give an agent a mutating tool without human approval, or run an agent loop without `stopWhen`.
- Never edit an applied migration; add a new one. Never UPDATE or DELETE `moderation_audit_log` (a trigger rejects it).
- Never trust a file name or `file.type`: check magic bytes (`checkFileContent` in the browser, `verifyRemoteImage`
  before a cover URL is saved). Every API response carries the headers in `middleware/securityHeaders.ts`.
- Never `setState` once per realtime event or streamed token: buffer with `createFrameBatcher` (one render per frame).
- Never build SQL by string concatenation: use Prisma queries or the `$executeRaw`/`$queryRaw` tagged templates.
- Admin checks read roles from Postgres (`requireAdmin`); `ADMIN_UIDS` only seeds the first admins.

## Agent surfaces (M3)
### In-app WebMCP tools (`apps/web/src/agent`, page `/agent`)
| Tool | Kind | Input (Zod, strict) | Guard |
|---|---|---|---|
| `searchEvidenceReels` | read | `{ query?: string ≤ 80, status?: NOMINAL\|MARGINAL\|DESYNC, limit?: 1–10 }` | sanitized text only |
| `getDossier` | read | `{ slug: /^[a-z0-9-]{1,64}$/ }` | — |
| `getTrackerSummary` | read | `{}` | — |
| `signPetition` | **write** | `{ slug }` | signed-in user + `requestUserInteraction` consent dialog |
| `draftFanReaction` | **write** | `{ matchId, text ≤ 140 }` | prompt-injection filter + signed-in user + consent dialog |
- Every tool result passes `sanitizeText`; text the agent writes passes `checkInjection` before any request.
- The browser exposes tools through `document.modelContext` / `navigator.modelContext`; in dev only, `window.__webmcp` is a shim.
- `/llms.txt` describes the tools for crawlers and agents; it never contains endpoints that need a secret.

### Developer QA MCP server (`packages/mcp-audit`, stdio, MCP SDK v2)
| Tool | Kind | Limits |
|---|---|---|
| `scan_env_secrets` | read | only under `SCAN_ROOT` (default: repo root); secrets are masked; `secret-allowlist.json` holds reviewed fingerprints |
| `audit_wcag_route` | read | only origins in `AUDIT_ALLOWED_ORIGINS`; axe WCAG 2.2 AA tags |
| `propose_a11y_patch` | **write** | only files under `PATCH_ROOT` (default `.sandbox/broken-page`); returns a diff; applied only with a human-approved HMAC token |
- The same tools are served over **Streamable HTTP** (spec 2026-07-28, `npm run mcp:http`) for the PR reviewer:
  stateless `POST /mcp` on 127.0.0.1 only; Origin and Host must be on the allowlist (else 403), `MCP-Protocol-Version`
  must be `2026-07-28` and `Mcp-Method` one of discover/list/call/ping. This endpoint is **read-only**:
  `propose_a11y_patch` is not registered there.
- `.github/workflows/pr-review.yml` runs it on every PR to `main`: axe + LCP/CLS on a preview build, secret scan,
  optional Gemini summary (Interactions API, at most 6 steps, read-only tools only), one Markdown review comment.
  The workflow cannot push, approve or merge; a human maintainer approves every merge.
- The agent (`npm run agent -w @s3t-pulse/mcp-audit`) is a `ToolLoopAgent` with `stopWhen: isStepCount(15)` and
  `toolApproval: { propose_a11y_patch: 'user-approval' }`. The Gemini key lives only in `packages/mcp-audit/.env`.
