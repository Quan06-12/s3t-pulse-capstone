# AGENTS.md — S3T Pulse

Rules for AI coding agents (Claude, Copilot, Cursor, the in-repo MCP QA agent) working in this repository.

## Stack (do not change without a decision recorded in TASK_DECOMPOSITION.md)
- Monorepo: npm workspaces (`apps/*`, `packages/*`, `tests/*`), one root `package-lock.json`, Node 24.
- Web: React 19 `createRoot`, TypeScript strict (`tsconfig.base.json`), React Router v7 data router, Zod v4,
  split context + pure `useReducer`, Vite.
- API: Express 5 (async errors), Mongoose 9 (patched MongoDB driver), Firebase Admin Bearer guard, Pusher.
- TypeScript is pinned to one major version across workspaces (`~6.0.3`): typescript-eslint loads the hoisted
  `typescript`, and TypeScript 7 (native) has no compiler API for it.

## Checks before finishing (all must pass)
- `npm run typecheck` · `npm run lint` · `npm test` from the repository root.
- Web UI changes: no axe WCAG 2.2 AA violations, keyboard reachable, 44 px targets, visible focus.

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
