import crypto from 'node:crypto';
import { prisma } from '../config/prisma.js';
import type { AuthenticatedUser, AuthRequestMeta } from '../types/auth.js';
import { unauthorizedError } from '../utils/appError.js';
import { verifyDummyPassword, verifyPassword } from '../utils/password.js';
import {
  generateRefreshToken,
  getRefreshTokenExpiry,
  hashRefreshToken,
  signAccessToken,
} from '../utils/token.js';

export interface AuthSessionResult {
  accessToken: string;
  expiresIn: string;
  refreshToken: string;
  refreshExpiresAt: Date;
  user: AuthenticatedUser;
}

const AUTH_USER_SELECT = {
  id: true,
  employeeCode: true,
  fullName: true,
  email: true,
  isActive: true,
  deletedAt: true,
  role: {
    select: {
      id: true,
      code: true,
      name: true,
      isGlobalScope: true,
      rolePermissions: {
        select: {
          permission: {
            select: { key: true },
          },
        },
      },
    },
  },
  outletAssignments: {
    where: {
      isActive: true,
      outlet: {
        isActive: true,
        deletedAt: null,
      },
    },
    select: {
      isPrimary: true,
      outlet: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
    orderBy: [{ isPrimary: 'desc' as const }, { assignedAt: 'asc' as const }],
  },
};

function mapUserToAuthContext(row: {
  id: string;
  employeeCode: string | null;
  fullName: string;
  email: string;
  role: {
    id: string;
    code: string;
    name: string;
    isGlobalScope: boolean;
    rolePermissions: Array<{ permission: { key: string } }>;
  };
  outletAssignments: Array<{
    isPrimary: boolean;
    outlet: { id: string; code: string; name: string };
  }>;
}): AuthenticatedUser {
  const outlets = row.outletAssignments.map((a) => ({
    id: a.outlet.id,
    code: a.outlet.code,
    name: a.outlet.name,
    isPrimary: a.isPrimary,
  }));

  return {
    id: row.id,
    employeeCode: row.employeeCode,
    fullName: row.fullName,
    email: row.email,
    role: {
      id: row.role.id,
      code: row.role.code,
      name: row.role.name,
      isGlobalScope: row.role.isGlobalScope,
    },
    permissions: row.role.rolePermissions.map((rp) => rp.permission.key).sort(),
    outlets,
    assignedOutletIds: outlets.map((o) => o.id),
  };
}

export async function loadUserAuthContext(userId: string): Promise<AuthenticatedUser | null> {
  const row = await prisma.user.findUnique({
    where: { id: userId },
    select: AUTH_USER_SELECT,
  });
  if (!row || !row.isActive || row.deletedAt !== null) {
    return null;
  }
  return mapUserToAuthContext(row);
}

export async function loginUser(
  emailInput: string,
  password: string,
  meta: AuthRequestMeta,
): Promise<AuthSessionResult> {
  const email = emailInput.trim().toLowerCase();
  const userRow = await prisma.user.findUnique({
    where: { email },
    select: {
      ...AUTH_USER_SELECT,
      passwordHash: true,
    },
  });

  if (!userRow || !userRow.isActive || userRow.deletedAt !== null) {
    verifyDummyPassword(password);
    throw unauthorizedError('Invalid email or password.');
  }

  const passwordValid = verifyPassword(password, userRow.passwordHash);
  if (!passwordValid) {
    throw unauthorizedError('Invalid email or password.');
  }

  const user = mapUserToAuthContext(userRow);
  const { token: accessToken, expiresIn } = signAccessToken({
    sub: user.id,
    role: user.role.code,
  });
  const refreshToken = generateRefreshToken();
  const tokenHash = hashRefreshToken(refreshToken);
  const refreshExpiresAt = getRefreshTokenExpiry();
  const familyId = crypto.randomUUID();

  await prisma.$transaction([
    prisma.user.update({
      where: { id: user.id },
      data: { lastLoginAt: new Date() },
    }),
    prisma.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash,
        familyId,
        deviceInfo: meta.userAgent?.slice(0, 255) ?? null,
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        expiresAt: refreshExpiresAt,
      },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: user.id,
        action: 'LOGIN',
        entityType: 'User',
        entityId: user.id,
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
      },
    }),
  ]);

  return { accessToken, expiresIn, refreshToken, refreshExpiresAt, user };
}

export async function refreshSession(
  rawRefreshToken: string,
  meta: AuthRequestMeta,
): Promise<AuthSessionResult> {
  if (!rawRefreshToken) {
    throw unauthorizedError('Refresh token is missing.');
  }

  const tokenHash = hashRefreshToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    select: {
      id: true,
      userId: true,
      familyId: true,
      expiresAt: true,
      revokedAt: true,
    },
  });

  if (!existing) {
    throw unauthorizedError('Invalid refresh token.');
  }

  // Reuse detection: if an already-revoked token is presented, revoke the entire token family
  // and commit before throwing 401.
  if (existing.revokedAt !== null) {
    await prisma.$transaction([
      prisma.refreshToken.updateMany({
        where: { familyId: existing.familyId, revokedAt: null },
        data: { revokedAt: new Date(), revokedReason: 'TOKEN_REUSE_DETECTED' },
      }),
      prisma.auditLog.create({
        data: {
          actorUserId: existing.userId,
          action: 'TOKEN_REVOKE',
          entityType: 'RefreshToken',
          entityId: existing.id,
          newValues: { reason: 'TOKEN_REUSE_DETECTED', familyId: existing.familyId },
          ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
          userAgent: meta.userAgent?.slice(0, 255) ?? null,
        },
      }),
    ]);
    throw unauthorizedError('Refresh token has been revoked.');
  }

  if (existing.expiresAt.getTime() <= Date.now()) {
    await prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), revokedReason: 'EXPIRED' },
    });
    throw unauthorizedError('Refresh token has expired.');
  }

  const user = await loadUserAuthContext(existing.userId);
  if (!user) {
    await prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), revokedReason: 'USER_INACTIVE' },
    });
    throw unauthorizedError('Account is inactive or unavailable.');
  }

  const { token: accessToken, expiresIn } = signAccessToken({
    sub: user.id,
    role: user.role.code,
  });
  const newRefreshToken = generateRefreshToken();
  const newTokenHash = hashRefreshToken(newRefreshToken);
  const newExpiresAt = getRefreshTokenExpiry();

  await prisma.$transaction(async (tx) => {
    const created = await tx.refreshToken.create({
      data: {
        userId: user.id,
        tokenHash: newTokenHash,
        familyId: existing.familyId,
        deviceInfo: meta.userAgent?.slice(0, 255) ?? null,
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        expiresAt: newExpiresAt,
      },
      select: { id: true },
    });

    await tx.refreshToken.update({
      where: { id: existing.id },
      data: {
        revokedAt: new Date(),
        revokedReason: 'ROTATED',
        replacedByTokenId: created.id,
      },
    });

    await tx.auditLog.create({
      data: {
        actorUserId: user.id,
        action: 'TOKEN_REFRESH',
        entityType: 'RefreshToken',
        entityId: created.id,
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
      },
    });
  });

  return {
    accessToken,
    expiresIn,
    refreshToken: newRefreshToken,
    refreshExpiresAt: newExpiresAt,
    user,
  };
}

export async function logoutSession(
  rawRefreshToken: string | undefined,
  meta: AuthRequestMeta,
): Promise<void> {
  if (!rawRefreshToken) return;
  const tokenHash = hashRefreshToken(rawRefreshToken);
  const existing = await prisma.refreshToken.findUnique({
    where: { tokenHash },
    select: { id: true, userId: true, revokedAt: true },
  });
  if (!existing || existing.revokedAt !== null) return;

  await prisma.$transaction([
    prisma.refreshToken.update({
      where: { id: existing.id },
      data: { revokedAt: new Date(), revokedReason: 'LOGOUT' },
    }),
    prisma.auditLog.create({
      data: {
        actorUserId: existing.userId,
        action: 'LOGOUT',
        entityType: 'User',
        entityId: existing.userId,
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
      },
    }),
  ]);
}

export async function logoutAllSessions(
  userId: string,
  meta: AuthRequestMeta,
): Promise<number> {
  const result = await prisma.$transaction(async (tx) => {
    const updated = await tx.refreshToken.updateMany({
      where: { userId, revokedAt: null },
      data: { revokedAt: new Date(), revokedReason: 'LOGOUT_ALL' },
    });
    await tx.auditLog.create({
      data: {
        actorUserId: userId,
        action: 'TOKEN_REVOKE',
        entityType: 'User',
        entityId: userId,
        newValues: { reason: 'LOGOUT_ALL', revokedCount: updated.count },
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
      },
    });
    return updated.count;
  });

  return result;
}
