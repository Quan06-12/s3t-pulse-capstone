import type { NextFunction, Request, Response } from 'express';
import { beforeEach, describe, expect, it, vi } from 'vitest';

// The role lookup is mocked: these tests check the middleware's decisions, not Postgres.
const rbac = vi.hoisted(() => ({ ensureUser: vi.fn(), hasRole: vi.fn() }));
vi.mock('../lib/rbac.js', () => rbac);

const { requireAdmin } = await import('../middleware/auth.js');

function call(user: unknown) {
  const res = { statusCode: 200, body: undefined as unknown, status: vi.fn(), json: vi.fn() };
  res.status.mockImplementation((code: number) => ((res.statusCode = code), res));
  res.json.mockImplementation((b: unknown) => ((res.body = b), res));
  const next = vi.fn();
  const req = { user } as unknown as Request;
  return requireAdmin(req, res as unknown as Response, next as unknown as NextFunction).then(() => ({ res, next }));
}

const fan = { uid: 'u-fan', email: 'fan@example.com', name: 'Fan' };

describe('requireAdmin (roles from Postgres)', () => {
  beforeEach(() => {
    rbac.ensureUser.mockReset().mockResolvedValue(undefined);
    rbac.hasRole.mockReset();
  });

  it('401 when verifyFirebaseToken did not run', async () => {
    const { res, next } = await call(undefined);
    expect(res.statusCode).toBe(401);
    expect(next).not.toHaveBeenCalled();
  });

  it('403 for a signed-in user without the admin role, after upserting the users row', async () => {
    rbac.hasRole.mockResolvedValue(false);
    const { res, next } = await call(fan);
    expect(rbac.ensureUser).toHaveBeenCalledWith('u-fan', 'fan@example.com', 'Fan');
    expect(rbac.hasRole).toHaveBeenCalledWith('u-fan', 'admin');
    expect(res.statusCode).toBe(403);
    expect(next).not.toHaveBeenCalled();
  });

  it('passes an admin through', async () => {
    rbac.hasRole.mockResolvedValue(true);
    const { res, next } = await call({ ...fan, uid: 'u-admin' });
    expect(next).toHaveBeenCalledOnce();
    expect(res.status).not.toHaveBeenCalled();
  });

  it('503 (not 403, not a crash) when Postgres is unreachable, and logs no connection details', async () => {
    const err = Object.assign(new Error('connect ECONNREFUSED'), { name: 'DriverAdapterError', connectionString: 'postgresql://secret' });
    rbac.ensureUser.mockRejectedValue(err);
    const log = vi.spyOn(console, 'error').mockImplementation(() => {});
    const { res, next } = await call(fan);
    expect(res.statusCode).toBe(503);
    expect(next).not.toHaveBeenCalled();
    expect(log.mock.calls.flat().join(' ')).not.toContain('postgresql://');
    log.mockRestore();
  });
});
