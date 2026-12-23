import type { NextFunction, Request, Response } from 'express';
import type { DecodedIdToken } from 'firebase-admin/auth';
import { adminAuth } from '../lib/firebaseAdmin.js';
import { ensureUser, hasRole } from '../lib/rbac.js';

const BEARER = /^Bearer\s+(.+)$/i;

// Every mutation needs "Authorization: Bearer <Firebase ID token>".
// Missing, malformed, expired or revoked tokens all get HTTP 401 before any handler runs.
export async function verifyFirebaseToken(req: Request, res: Response, next: NextFunction) {
  const match = BEARER.exec(req.headers.authorization ?? '');
  if (!match?.[1]) {
    res.status(401).json({ error: 'Missing bearer token' });
    return;
  }

  try {
    // Checks signature, expiry, issuer and audience (= our Firebase project id).
    req.user = await adminAuth.verifyIdToken(match[1], true);
    next();
  } catch {
    res.status(401).json({ error: 'Invalid or expired token' });
  }
}

// Admin-only writes (Bonus A2): the role comes from Postgres (users -> user_roles -> roles), not from
// an env list. ADMIN_UIDS only bootstraps the first admins (npm run db:seed). Runs after
// verifyFirebaseToken. If Postgres is unreachable the request stops with 503 BEFORE any MongoDB
// write, so no admin change can happen without its audit row being possible.
export async function requireAdmin(req: Request, res: Response, next: NextFunction) {
  const user = req.user;
  if (!user) {
    res.status(401).json({ error: 'Missing bearer token' });
    return;
  }
  try {
    await ensureUser(user.uid, user.email ?? null, displayName(user));
    if (!(await hasRole(user.uid, 'admin'))) {
      res.status(403).json({ error: 'Only admins can do this' });
      return;
    }
  } catch (err) {
    const e = err instanceof Error ? err : new Error(String(err));
    console.error(`[rbac] role check failed: ${e.name}: ${e.message}`);
    res.status(503).json({ error: 'Role check unavailable, try again shortly' });
    return;
  }
  next();
}

// Typed accessor for handlers mounted after verifyFirebaseToken.
export function currentUser(req: Request): DecodedIdToken {
  if (!req.user) throw new Error('verifyFirebaseToken must run before this handler');
  return req.user;
}

// Display name from the verified token, never from the request body.
export function displayName(user: DecodedIdToken): string {
  const name: unknown = user['name'];
  if (typeof name === 'string' && name.trim()) return name.trim().slice(0, 60);
  return user.email?.split('@')[0] ?? 'anonymous';
}