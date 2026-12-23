import { env } from '../config/env.js';
import { adminAuth } from '../lib/firebaseAdmin.js';
import { prisma } from '../lib/prisma.js';
import { recordAudit } from '../lib/audit.js';

// Bootstraps RBAC in Postgres: every uid in ADMIN_UIDS gets a users row (name and email from
// Firebase) and the admin role. Safe to run again: existing grants are left alone and only new
// grants are written to the audit log. Run after `npm run db:migrate`.
async function main() {
  const admin = await prisma.role.findUnique({ where: { name: 'admin' } });
  if (!admin) throw new Error('Role "admin" is missing: run npm run db:migrate first');

  for (const uid of env.ADMIN_UIDS) {
    const fb = await adminAuth.getUser(uid);
    const displayName = (fb.displayName ?? fb.email?.split('@')[0] ?? 'admin').slice(0, 60);
    await prisma.user.upsert({
      where: { id: uid },
      create: { id: uid, email: fb.email ?? null, displayName },
      update: { email: fb.email ?? null, displayName },
    });

    const existing = await prisma.userRole.findUnique({ where: { userId_roleId: { userId: uid, roleId: admin.id } } });
    if (existing) {
      console.log(`[rbac] ${displayName}: already admin`);
      continue;
    }
    await prisma.userRole.create({ data: { userId: uid, roleId: admin.id, grantedBy: 'seed' } });
    await recordAudit({ actorId: uid, action: 'ROLE_GRANTED', targetType: 'user', targetId: uid, details: { role: 'admin', via: 'seed' } });
    console.log(`[rbac] ${displayName}: admin granted`);
  }

  const counts = await prisma.role.findMany({ select: { name: true, _count: { select: { users: true } } }, orderBy: { id: 'asc' } });
  console.log(`[rbac] roles: ${counts.map((r) => `${r.name}=${r._count.users}`).join(', ')}`);
}

try {
  await main();
} catch (err) {
  const e = err instanceof Error ? err : new Error(String(err));
  console.error(`[rbac] seed failed: ${e.name}: ${e.message}`);
  process.exitCode = 1;
} finally {
  await prisma.$disconnect();
}
