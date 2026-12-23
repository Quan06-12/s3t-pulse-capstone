import { prisma } from './prisma.js';

export const ROLES = ['admin', 'moderator', 'fan'] as const;
export type RoleName = (typeof ROLES)[number];

// Keeps the users row in step with the verified Firebase token (uid, email, name).
// Only called on admin routes, so ordinary reads never wait for Postgres.
export async function ensureUser(uid: string, email: string | null, name: string): Promise<void> {
  const data = { email, displayName: name };
  await prisma.user.upsert({ where: { id: uid }, create: { id: uid, ...data }, update: data });
}

// One indexed lookup through the user_roles primary key (user_id, role_id) joined to roles.name.
export async function hasRole(uid: string, role: RoleName): Promise<boolean> {
  const row = await prisma.userRole.findFirst({ where: { userId: uid, role: { name: role } }, select: { roleId: true } });
  return row !== null;
}
