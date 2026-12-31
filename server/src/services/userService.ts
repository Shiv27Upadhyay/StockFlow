import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { AuthRequestMeta } from '../types/auth.js';
import { AppError } from '../utils/appError.js';
import { hashPassword } from '../utils/password.js';
import { toPrismaPagination, type PaginationQuery } from '../utils/validation.js';

export interface UserListQuery extends PaginationQuery {
  search?: string;
  roleId?: string;
  isActive?: boolean;
}

export interface CreateUserInput {
  fullName: string;
  email: string;
  password: string;
  employeeCode?: string | null;
  phone?: string | null;
  roleId: string;
  outletIds?: string[];
  primaryOutletId?: string | null;
  isActive?: boolean;
}

export interface UpdateUserInput {
  fullName?: string;
  email?: string;
  employeeCode?: string | null;
  phone?: string | null;
  roleId?: string;
  outletIds?: string[];
  primaryOutletId?: string | null;
}

// Explicitly exclude passwordHash and refreshTokens from every query.
const USER_SELECT = {
  id: true,
  employeeCode: true,
  fullName: true,
  email: true,
  phone: true,
  roleId: true,
  isActive: true,
  lastLoginAt: true,
  createdAt: true,
  updatedAt: true,
  role: {
    select: {
      id: true,
      code: true,
      name: true,
      isGlobalScope: true,
    },
  },
  outletAssignments: {
    where: { isActive: true },
    select: {
      outletId: true,
      isPrimary: true,
      outlet: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  },
} as const;

type RawUser = Prisma.UserGetPayload<{ select: typeof USER_SELECT }>;

function serializeUser(u: RawUser) {
  return {
    id: u.id,
    employeeCode: u.employeeCode,
    fullName: u.fullName,
    email: u.email,
    phone: u.phone,
    roleId: u.roleId,
    isActive: u.isActive,
    lastLoginAt: u.lastLoginAt,
    createdAt: u.createdAt,
    updatedAt: u.updatedAt,
    role: u.role,
    outlets: u.outletAssignments.map((a) => ({
      id: a.outlet.id,
      code: a.outlet.code,
      name: a.outlet.name,
      isPrimary: a.isPrimary,
    })),
  };
}

function toAuditMeta(meta: AuthRequestMeta) {
  return {
    ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
    userAgent: meta.userAgent?.slice(0, 255) ?? null,
  };
}

async function countOtherActiveCentralAdmins(
  tx: Prisma.TransactionClient,
  excludeUserId: string,
): Promise<number> {
  return tx.user.count({
    where: {
      id: { not: excludeUserId },
      deletedAt: null,
      isActive: true,
      role: { code: 'CENTRAL_ADMIN' },
    },
  });
}

async function validateOutlets(tx: Prisma.TransactionClient, outletIds: string[]): Promise<void> {
  if (outletIds.length === 0) return;
  const uniqueIds = Array.from(new Set(outletIds));
  const found = await tx.outlet.findMany({
    where: { id: { in: uniqueIds }, deletedAt: null },
    select: { id: true },
  });
  if (found.length !== uniqueIds.length) {
    throw new AppError(400, 'Bad Request', 'One or more selected outlets do not exist.');
  }
}

export async function listRoles() {
  const roles = await prisma.role.findMany({
    orderBy: [{ isGlobalScope: 'desc' }, { name: 'asc' }],
    select: {
      id: true,
      code: true,
      name: true,
      description: true,
      isGlobalScope: true,
      _count: { select: { rolePermissions: true } },
    },
  });
  return {
    data: roles.map((r) => ({
      id: r.id,
      code: r.code,
      name: r.name,
      description: r.description,
      isGlobalScope: r.isGlobalScope,
      permissionCount: r._count.rolePermissions,
    })),
  };
}

export async function listUsers(query: UserListQuery) {
  const where: Prisma.UserWhereInput = {
    deletedAt: null,
    ...(query.roleId ? { roleId: query.roleId } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search
      ? {
          OR: [
            { fullName: { contains: query.search, mode: 'insensitive' } },
            { email: { contains: query.search, mode: 'insensitive' } },
            { employeeCode: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const { skip, take } = toPrismaPagination(query);

  const [total, rows] = await prisma.$transaction([
    prisma.user.count({ where }),
    prisma.user.findMany({
      where,
      select: USER_SELECT,
      orderBy: [{ isActive: 'desc' }, { fullName: 'asc' }],
      skip,
      take,
    }),
  ]);

  return {
    data: rows.map(serializeUser),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function getUserById(id: string) {
  const user = await prisma.user.findFirst({
    where: { id, deletedAt: null },
    select: USER_SELECT,
  });
  if (!user) {
    throw new AppError(404, 'Not Found', 'User not found.');
  }
  return serializeUser(user);
}

export async function createUser(
  input: CreateUserInput,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  const normalizedEmail = input.email.trim().toLowerCase();
  const normalizedCode = input.employeeCode?.trim().toUpperCase() || null;
  const outletIds = Array.from(new Set(input.outletIds ?? []));

  return prisma.$transaction(async (tx) => {
    const [existingEmail, role] = await Promise.all([
      tx.user.findFirst({
        where: { email: { equals: normalizedEmail, mode: 'insensitive' } },
        select: { id: true },
      }),
      tx.role.findUnique({
        where: { id: input.roleId },
        select: { id: true, code: true, name: true },
      }),
    ]);

    if (existingEmail) {
      throw new AppError(409, 'Conflict', `A user with email "${normalizedEmail}" already exists.`);
    }
    if (!role) {
      throw new AppError(404, 'Not Found', 'Selected role was not found.');
    }

    if (normalizedCode) {
      const existingCode = await tx.user.findFirst({
        where: { employeeCode: { equals: normalizedCode, mode: 'insensitive' } },
        select: { id: true },
      });
      if (existingCode) {
        throw new AppError(
          409,
          'Conflict',
          `A user with employee code "${normalizedCode}" already exists.`,
        );
      }
    }

    await validateOutlets(tx, outletIds);

    const primaryOutletId =
      input.primaryOutletId && outletIds.includes(input.primaryOutletId)
        ? input.primaryOutletId
        : (outletIds[0] ?? null);

    const created = await tx.user.create({
      data: {
        fullName: input.fullName.trim(),
        email: normalizedEmail,
        passwordHash: hashPassword(input.password),
        employeeCode: normalizedCode,
        phone: input.phone?.trim() || null,
        roleId: role.id,
        isActive: input.isActive ?? true,
        outletAssignments:
          outletIds.length > 0
            ? {
                create: outletIds.map((outletId) => ({
                  outletId,
                  isPrimary: outletId === primaryOutletId,
                  assignedById: actorUserId,
                  isActive: true,
                })),
              }
            : undefined,
      },
      select: USER_SELECT,
    });

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: 'CREATE',
        entityType: 'User',
        entityId: created.id,
        newValues: {
          fullName: created.fullName,
          email: created.email,
          employeeCode: created.employeeCode,
          roleCode: created.role.code,
          isActive: created.isActive,
          outletIds,
        },
        ...toAuditMeta(meta),
      },
    });

    return serializeUser(created);
  });
}

export async function updateUser(
  id: string,
  input: UpdateUserInput,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findFirst({
      where: { id, deletedAt: null },
      select: USER_SELECT,
    });
    if (!existing) {
      throw new AppError(404, 'Not Found', 'User not found.');
    }

    if (input.email !== undefined) {
      const normalizedEmail = input.email.trim().toLowerCase();
      const dup = await tx.user.findFirst({
        where: {
          id: { not: id },
          email: { equals: normalizedEmail, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (dup) {
        throw new AppError(409, 'Conflict', `A user with email "${normalizedEmail}" already exists.`);
      }
    }

    if (input.employeeCode !== undefined && input.employeeCode !== null && input.employeeCode.trim() !== '') {
      const normalizedCode = input.employeeCode.trim().toUpperCase();
      const dup = await tx.user.findFirst({
        where: {
          id: { not: id },
          employeeCode: { equals: normalizedCode, mode: 'insensitive' },
        },
        select: { id: true },
      });
      if (dup) {
        throw new AppError(
          409,
          'Conflict',
          `A user with employee code "${normalizedCode}" already exists.`,
        );
      }
    }

    let nextRoleCode = existing.role.code;
    if (input.roleId !== undefined && input.roleId !== existing.roleId) {
      const role = await tx.role.findUnique({
        where: { id: input.roleId },
        select: { id: true, code: true },
      });
      if (!role) {
        throw new AppError(404, 'Not Found', 'Selected role was not found.');
      }
      nextRoleCode = role.code;

      // Prevent self-demotion from CENTRAL_ADMIN
      if (id === actorUserId && existing.role.code === 'CENTRAL_ADMIN' && role.code !== 'CENTRAL_ADMIN') {
        throw new AppError(
          400,
          'Bad Request',
          'You cannot remove the Central Admin role from your own account.',
        );
      }

      // Prevent removing the last active CENTRAL_ADMIN
      if (existing.role.code === 'CENTRAL_ADMIN' && existing.isActive && role.code !== 'CENTRAL_ADMIN') {
        const remaining = await countOtherActiveCentralAdmins(tx, id);
        if (remaining === 0) {
          throw new AppError(
            409,
            'Conflict',
            'Cannot change the role of the last active Central Admin.',
          );
        }
      }
    }

    const updateData: Prisma.UserUpdateInput = {};
    if (input.fullName !== undefined) updateData.fullName = input.fullName.trim();
    if (input.email !== undefined) updateData.email = input.email.trim().toLowerCase();
    if (input.employeeCode !== undefined) {
      updateData.employeeCode = input.employeeCode?.trim().toUpperCase() || null;
    }
    if (input.phone !== undefined) updateData.phone = input.phone?.trim() || null;
    if (input.roleId !== undefined) updateData.role = { connect: { id: input.roleId } };

    if (Object.keys(updateData).length > 0) {
      await tx.user.update({
        where: { id },
        data: updateData,
      });
    }

    if (input.outletIds !== undefined) {
      const nextOutletIds = Array.from(new Set(input.outletIds));
      await validateOutlets(tx, nextOutletIds);

      const primaryOutletId =
        input.primaryOutletId && nextOutletIds.includes(input.primaryOutletId)
          ? input.primaryOutletId
          : (nextOutletIds[0] ?? null);

      const now = new Date();
      // Deactivate assignments no longer selected
      await tx.userOutletAssignment.updateMany({
        where: {
          userId: id,
          isActive: true,
          ...(nextOutletIds.length > 0 ? { outletId: { notIn: nextOutletIds } } : {}),
        },
        data: { isActive: false, isPrimary: false, revokedAt: now },
      });

      // Upsert selected assignments
      for (const outletId of nextOutletIds) {
        await tx.userOutletAssignment.upsert({
          where: { userId_outletId: { userId: id, outletId } },
          update: {
            isActive: true,
            isPrimary: outletId === primaryOutletId,
            revokedAt: null,
            assignedById: actorUserId,
          },
          create: {
            userId: id,
            outletId,
            isPrimary: outletId === primaryOutletId,
            assignedById: actorUserId,
            isActive: true,
          },
        });
      }
    }

    const refreshed = await tx.user.findUniqueOrThrow({
      where: { id },
      select: USER_SELECT,
    });

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: 'UPDATE',
        entityType: 'User',
        entityId: refreshed.id,
        oldValues: {
          fullName: existing.fullName,
          email: existing.email,
          employeeCode: existing.employeeCode,
          roleCode: existing.role.code,
          outletIds: existing.outletAssignments.map((a) => a.outletId),
        },
        newValues: {
          fullName: refreshed.fullName,
          email: refreshed.email,
          employeeCode: refreshed.employeeCode,
          roleCode: nextRoleCode,
          outletIds: refreshed.outletAssignments.map((a) => a.outletId),
        },
        ...toAuditMeta(meta),
      },
    });

    return serializeUser(refreshed);
  });
}

export async function updateUserStatus(
  id: string,
  isActive: boolean,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.user.findFirst({
      where: { id, deletedAt: null },
      select: USER_SELECT,
    });
    if (!existing) {
      throw new AppError(404, 'Not Found', 'User not found.');
    }

    if (!isActive && id === actorUserId) {
      throw new AppError(400, 'Bad Request', 'You cannot deactivate your own account.');
    }

    if (!isActive && existing.role.code === 'CENTRAL_ADMIN' && existing.isActive) {
      const remaining = await countOtherActiveCentralAdmins(tx, id);
      if (remaining === 0) {
        throw new AppError(
          409,
          'Conflict',
          'Cannot deactivate the last active Central Admin.',
        );
      }
    }

    const updated = await tx.user.update({
      where: { id },
      data: { isActive },
      select: USER_SELECT,
    });

    // Revoke active refresh tokens immediately on deactivation
    if (!isActive) {
      await tx.refreshToken.updateMany({
        where: { userId: id, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: 'USER_DEACTIVATED' },
      });
    }

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: !isActive && existing.isActive ? 'DEACTIVATE' : 'UPDATE',
        entityType: 'User',
        entityId: updated.id,
        oldValues: { email: existing.email, isActive: existing.isActive },
        newValues: { email: updated.email, isActive: updated.isActive },
        ...toAuditMeta(meta),
      },
    });

    return serializeUser(updated);
  });
}
