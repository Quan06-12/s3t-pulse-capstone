import { prisma } from './prisma.js';
import type { AuditAction } from '../generated/prisma/enums.js';

export interface AuditEntry {
  actorId: string;
  action: AuditAction;
  targetType: 'match' | 'dossier' | 'user';
  /** MongoDB ObjectId or dossier slug: the link from the Postgres ledger back to the MongoDB document. */
  targetId: string;
  details?: Record<string, unknown>;
}

// Parameterized INSERT (slide 37): every value is sent as a bind parameter ($1..$5) by the tagged
// template, never concatenated into the SQL text. The table only accepts INSERTs (trigger).
export async function recordAudit(entry: AuditEntry): Promise<void> {
  await prisma.$executeRaw`
    INSERT INTO "moderation_audit_log" ("actor_id", "action", "target_type", "target_id", "details")
    VALUES (${entry.actorId}, ${entry.action}::"audit_action", ${entry.targetType}, ${entry.targetId}, ${JSON.stringify(entry.details ?? {})}::jsonb)`;
}

const MAX_ROWS = 50;

// "What happened to target X?" newest first: served by the (target_id, action_timestamp DESC) index.
export async function auditTrail(targetId: string, limit = 20) {
  const rows = await prisma.moderationAuditLog.findMany({
    where: { targetId },
    orderBy: { actionTimestamp: 'desc' },
    take: Math.min(Math.max(limit, 1), MAX_ROWS),
    include: { actor: { select: { displayName: true } } },
  });
  return rows.map((r) => ({
    id: r.id.toString(), // BigInt is not JSON-serialisable
    action: r.action,
    targetType: r.targetType,
    targetId: r.targetId,
    actor: r.actor.displayName,
    actionTimestamp: r.actionTimestamp.toISOString(),
    details: r.details,
  }));
}
