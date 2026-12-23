import { afterAll, beforeAll, describe, expect, it } from 'vitest';

// Integration test against a REAL, migrated, throwaway Postgres. Skipped unless TEST_DATABASE_URL is
// set (never point it at Neon production: the test inserts rows). Example with Docker:
//   docker run -d -p 54329:5432 -e POSTGRES_HOST_AUTH_METHOD=trust postgres:18
//   psql -h 127.0.0.1 -p 54329 -U postgres -f prisma/migrations/<id>/migration.sql
//   $env:TEST_DATABASE_URL="postgresql://postgres@127.0.0.1:54329/postgres"; npm test
const url = process.env['TEST_DATABASE_URL'];

describe.skipIf(!url)('Postgres RBAC + append-only audit log', async () => {
  const { prisma } = await import('../lib/prisma.js');
  const { ensureUser, hasRole } = await import('../lib/rbac.js');
  const { auditTrail, recordAudit } = await import('../lib/audit.js');
  const run = Date.now().toString(36);
  const admin = `it-admin-${run}`;
  const fan = `it-fan-${run}`;
  const target = `case-it-${run}`;

  beforeAll(async () => {
    await ensureUser(admin, `${admin}@example.com`, 'IT Admin');
    await ensureUser(fan, null, 'IT Fan');
    const role = await prisma.role.findUniqueOrThrow({ where: { name: 'admin' } });
    await prisma.userRole.create({ data: { userId: admin, roleId: role.id, grantedBy: 'test' } });
  });

  afterAll(async () => {
    await prisma.$disconnect();
  });

  it('finds roles through users -> user_roles -> roles', async () => {
    expect(await hasRole(admin, 'admin')).toBe(true);
    expect(await hasRole(fan, 'admin')).toBe(false);
  });

  it('enforces foreign keys: a role for an unknown user is rejected', async () => {
    await expect(prisma.userRole.create({ data: { userId: `ghost-${run}`, roleId: 1 } })).rejects.toThrow();
  });

  it('stores hostile input as data (parameterized insert) and returns the trail newest first', async () => {
    const evil = `x'); DROP TABLE users; --`;
    await recordAudit({ actorId: admin, action: 'DOSSIER_COVER_UPDATED', targetType: 'dossier', targetId: target, details: { note: evil } });
    await recordAudit({ actorId: admin, action: 'MATCH_RECORDED', targetType: 'dossier', targetId: target });
    const trail = await auditTrail(target);
    expect(trail.map((t) => t.action)).toEqual(['MATCH_RECORDED', 'DOSSIER_COVER_UPDATED']);
    expect(trail[1]?.details).toEqual({ note: evil });
    expect(trail[0]?.actor).toBe('IT Admin');
    expect(await prisma.user.count({ where: { id: admin } })).toBe(1); // users table still there
  });

  it('rejects UPDATE and DELETE on the ledger (append-only trigger)', async () => {
    await expect(prisma.$executeRaw`UPDATE "moderation_audit_log" SET "target_id" = 'tampered' WHERE "target_id" = ${target}`).rejects.toThrow(
      /append-only/,
    );
    await expect(prisma.$executeRaw`DELETE FROM "moderation_audit_log" WHERE "target_id" = ${target}`).rejects.toThrow(/append-only/);
    expect(await prisma.moderationAuditLog.count({ where: { targetId: target } })).toBe(2);
  });

  it('a user with audit rows cannot be deleted (ON DELETE RESTRICT keeps the actor)', async () => {
    await expect(prisma.user.delete({ where: { id: admin } })).rejects.toThrow();
  });

  it('answers the compliance query from the (target_id, action_timestamp) index', async () => {
    // Tiny test table: SET LOCAL (same transaction, same connection) makes the planner show its index choice.
    const plan = await prisma.$transaction(async (tx) => {
      await tx.$executeRaw`SET LOCAL enable_seqscan = off`;
      return tx.$queryRaw<{ 'QUERY PLAN': string }[]>`
        EXPLAIN SELECT * FROM "moderation_audit_log" WHERE "target_id" = ${target} ORDER BY "action_timestamp" DESC LIMIT 20`;
    });
    expect(plan.map((r) => r['QUERY PLAN']).join('\n')).toContain('moderation_audit_log_target_id_action_timestamp_idx');
  });
});
