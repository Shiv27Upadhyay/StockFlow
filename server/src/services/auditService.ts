import { type AuditAction, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { getAllowedOutletIds } from '../middleware/auth.js';
import type { AuthenticatedUser } from '../types/auth.js';
import { AppError, forbiddenError } from '../utils/appError.js';
import { parseUtcDateOnly, toPrismaPagination, type PaginationQuery } from '../utils/validation.js';

export interface AuditFilterQuery {
  actorUserId?: string;
  action?: AuditAction;
  entityType?: string;
  entityId?: string;
  outletId?: string;
  startDate?: string;
  endDate?: string;
  search?: string;
}

export interface AuditListQuery extends PaginationQuery, AuditFilterQuery {}

const SENSITIVE_KEY_PATTERN =
  /password|token|secret|hash|authorization|cookie|credential/i;

function sanitizeJsonValue(value: unknown): unknown {
  if (value === null || value === undefined) return value;
  if (Array.isArray(value)) return value.map(sanitizeJsonValue);
  if (typeof value === 'object') {
    const out: Record<string, unknown> = {};
    for (const [k, v] of Object.entries(value as Record<string, unknown>)) {
      if (SENSITIVE_KEY_PATTERN.test(k)) {
        out[k] = '[REDACTED]';
      } else {
        out[k] = sanitizeJsonValue(v);
      }
    }
    return out;
  }
  return value;
}

const AUDIT_SELECT = {
  id: true,
  actorUserId: true,
  outletId: true,
  action: true,
  entityType: true,
  entityId: true,
  oldValues: true,
  newValues: true,
  ipAddress: true,
  userAgent: true,
  requestId: true,
  createdAt: true,
  actor: {
    select: {
      id: true,
      fullName: true,
      email: true,
      role: { select: { code: true, name: true } },
    },
  },
  outlet: {
    select: {
      id: true,
      code: true,
      name: true,
    },
  },
} as const;

type RawAuditLog = Prisma.AuditLogGetPayload<{ select: typeof AUDIT_SELECT }>;

function serializeAuditLog(row: RawAuditLog) {
  return {
    id: row.id,
    actorUserId: row.actorUserId,
    outletId: row.outletId,
    action: row.action,
    entityType: row.entityType,
    entityId: row.entityId,
    oldValues: sanitizeJsonValue(row.oldValues),
    newValues: sanitizeJsonValue(row.newValues),
    ipAddress: row.ipAddress,
    userAgent: row.userAgent,
    requestId: row.requestId,
    createdAt: row.createdAt,
    actor: row.actor,
    outlet: row.outlet,
  };
}

function assertOutletScope(auth: AuthenticatedUser, outletId: string | null): void {
  const allowedIds = getAllowedOutletIds(auth);
  if (allowedIds === 'ALL') return;
  if (!outletId || !allowedIds.includes(outletId)) {
    throw forbiddenError('You do not have access to audit logs for this outlet.');
  }
}

function buildAuditWhere(
  auth: AuthenticatedUser,
  query: AuditFilterQuery,
): Prisma.AuditLogWhereInput | null {
  const allowedIds = getAllowedOutletIds(auth);
  if (query.outletId) {
    assertOutletScope(auth, query.outletId);
  }
  if (allowedIds !== 'ALL' && allowedIds.length === 0) {
    return null;
  }

  let createdAt: Prisma.DateTimeFilter | undefined;
  if (query.startDate || query.endDate) {
    createdAt = {};
    if (query.startDate) {
      createdAt.gte = parseUtcDateOnly(query.startDate);
    }
    if (query.endDate) {
      const end = parseUtcDateOnly(query.endDate);
      end.setUTCHours(23, 59, 59, 999);
      createdAt.lte = end;
    }
  }

  return {
    ...(query.outletId
      ? { outletId: query.outletId }
      : allowedIds !== 'ALL'
        ? { outletId: { in: allowedIds } }
        : {}),
    ...(query.actorUserId ? { actorUserId: query.actorUserId } : {}),
    ...(query.action ? { action: query.action } : {}),
    ...(query.entityType ? { entityType: { equals: query.entityType, mode: 'insensitive' } } : {}),
    ...(query.entityId ? { entityId: query.entityId } : {}),
    ...(createdAt ? { createdAt } : {}),
    ...(query.search
      ? {
          OR: [
            { entityType: { contains: query.search, mode: 'insensitive' } },
            { actor: { fullName: { contains: query.search, mode: 'insensitive' } } },
            { actor: { email: { contains: query.search, mode: 'insensitive' } } },
            { outlet: { code: { contains: query.search, mode: 'insensitive' } } },
            { outlet: { name: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };
}

export async function listAuditLogs(auth: AuthenticatedUser, query: AuditListQuery) {
  const where = buildAuditWhere(auth, query);
  if (!where) {
    return {
      data: [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
      },
    };
  }

  const { skip, take } = toPrismaPagination(query);

  const [total, rows] = await prisma.$transaction([
    prisma.auditLog.count({ where }),
    prisma.auditLog.findMany({
      where,
      select: AUDIT_SELECT,
      orderBy: { createdAt: 'desc' },
      skip,
      take,
    }),
  ]);

  return {
    data: rows.map(serializeAuditLog),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function getAuditLogById(auth: AuthenticatedUser, id: string) {
  const row = await prisma.auditLog.findUnique({
    where: { id },
    select: AUDIT_SELECT,
  });
  if (!row) {
    throw new AppError(404, 'Not Found', 'Audit log entry not found.');
  }
  assertOutletScope(auth, row.outletId);
  return serializeAuditLog(row);
}

export async function getAuditSummary(auth: AuthenticatedUser, query: AuditFilterQuery) {
  const where = buildAuditWhere(auth, query);
  if (!where) {
    return {
      data: {
        totalEvents: 0,
        uniqueActors: 0,
        byAction: [],
        byEntityType: [],
      },
    };
  }

  const [totalEvents, byActionRows, byEntityRows, actorGroups] = await Promise.all([
    prisma.auditLog.count({ where }),
    prisma.auditLog.groupBy({
      by: ['action'],
      where,
      _count: { _all: true },
    }),
    prisma.auditLog.groupBy({
      by: ['entityType'],
      where,
      _count: { _all: true },
    }),
    prisma.auditLog.groupBy({
      by: ['actorUserId'],
      where: { ...where, actorUserId: { not: null } },
      _count: { _all: true },
    }),
  ]);

  return {
    data: {
      totalEvents,
      uniqueActors: actorGroups.length,
      byAction: byActionRows
        .map((r) => ({ action: r.action, count: r._count._all }))
        .sort((a, b) => b.count - a.count),
      byEntityType: byEntityRows
        .map((r) => ({ entityType: r.entityType, count: r._count._all }))
        .sort((a, b) => b.count - a.count),
    },
  };
}
