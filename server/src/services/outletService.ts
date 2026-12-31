import type { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { getAllowedOutletIds } from '../middleware/auth.js';
import type { AuthenticatedUser, AuthRequestMeta } from '../types/auth.js';
import { AppError } from '../utils/appError.js';
import { toPrismaPagination, type PaginationQuery } from '../utils/validation.js';

export interface OutletListQuery extends PaginationQuery {
  search?: string;
  cityZone?: string;
  isActive?: boolean;
}

export interface CreateOutletInput {
  code: string;
  name: string;
  cityZone: string;
  address?: string | null;
  managerName?: string | null;
  contactInfo?: string | null;
  timezone?: string;
  isActive?: boolean;
}

export interface UpdateOutletInput {
  code?: string;
  name?: string;
  cityZone?: string;
  address?: string | null;
  managerName?: string | null;
  contactInfo?: string | null;
  timezone?: string;
  isActive?: boolean;
}

const OUTLET_SELECT = {
  id: true,
  code: true,
  name: true,
  cityZone: true,
  address: true,
  managerName: true,
  contactInfo: true,
  timezone: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
} as const;

export async function listOutlets(auth: AuthenticatedUser, query: OutletListQuery) {
  const allowedIds = getAllowedOutletIds(auth);
  if (allowedIds !== 'ALL' && allowedIds.length === 0) {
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

  const where: Prisma.OutletWhereInput = {
    deletedAt: null,
    ...(allowedIds !== 'ALL' ? { id: { in: allowedIds } } : {}),
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.cityZone ? { cityZone: { equals: query.cityZone, mode: 'insensitive' } } : {}),
    ...(query.search
      ? {
          OR: [
            { code: { contains: query.search, mode: 'insensitive' } },
            { name: { contains: query.search, mode: 'insensitive' } },
            { cityZone: { contains: query.search, mode: 'insensitive' } },
            { managerName: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const { skip, take } = toPrismaPagination(query);

  const [total, data] = await prisma.$transaction([
    prisma.outlet.count({ where }),
    prisma.outlet.findMany({
      where,
      select: OUTLET_SELECT,
      orderBy: { code: 'asc' },
      skip,
      take,
    }),
  ]);

  return {
    data,
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function createOutlet(
  input: CreateOutletInput,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  const normalizedCode = input.code.trim().toUpperCase();

  return prisma.$transaction(async (tx) => {
    const created = await tx.outlet.create({
      data: {
        code: normalizedCode,
        name: input.name.trim(),
        cityZone: input.cityZone.trim(),
        address: input.address?.trim() || null,
        managerName: input.managerName?.trim() || null,
        contactInfo: input.contactInfo?.trim() || null,
        timezone: input.timezone?.trim() || 'Asia/Kolkata',
        isActive: input.isActive ?? true,
      },
      select: OUTLET_SELECT,
    });

    await tx.auditLog.create({
      data: {
        actorUserId,
        outletId: created.id,
        action: 'CREATE',
        entityType: 'Outlet',
        entityId: created.id,
        newValues: {
          code: created.code,
          name: created.name,
          cityZone: created.cityZone,
          isActive: created.isActive,
        },
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
      },
    });

    return created;
  });
}

export async function updateOutlet(
  id: string,
  input: UpdateOutletInput,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.outlet.findFirst({
      where: { id, deletedAt: null },
      select: OUTLET_SELECT,
    });
    if (!existing) {
      throw new AppError(404, 'Not Found', 'Outlet not found.');
    }

    const updateData: Prisma.OutletUpdateInput = {};
    if (input.code !== undefined) updateData.code = input.code.trim().toUpperCase();
    if (input.name !== undefined) updateData.name = input.name.trim();
    if (input.cityZone !== undefined) updateData.cityZone = input.cityZone.trim();
    if (input.address !== undefined) updateData.address = input.address?.trim() || null;
    if (input.managerName !== undefined) updateData.managerName = input.managerName?.trim() || null;
    if (input.contactInfo !== undefined) updateData.contactInfo = input.contactInfo?.trim() || null;
    if (input.timezone !== undefined) updateData.timezone = input.timezone.trim();
    if (input.isActive !== undefined) updateData.isActive = input.isActive;

    const updated = await tx.outlet.update({
      where: { id },
      data: updateData,
      select: OUTLET_SELECT,
    });

    const isDeactivation = existing.isActive && updated.isActive === false;

    await tx.auditLog.create({
      data: {
        actorUserId,
        outletId: updated.id,
        action: isDeactivation ? 'DEACTIVATE' : 'UPDATE',
        entityType: 'Outlet',
        entityId: updated.id,
        oldValues: {
          code: existing.code,
          name: existing.name,
          cityZone: existing.cityZone,
          isActive: existing.isActive,
        },
        newValues: {
          code: updated.code,
          name: updated.name,
          cityZone: updated.cityZone,
          isActive: updated.isActive,
        },
        ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
        userAgent: meta.userAgent?.slice(0, 255) ?? null,
      },
    });

    return updated;
  });
}
