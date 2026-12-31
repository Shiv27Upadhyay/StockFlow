import {
  InventoryLogStatus,
  Prisma,
  type WasteReconciliationStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { getAllowedOutletIds } from '../middleware/auth.js';
import type { AuthenticatedUser, AuthRequestMeta } from '../types/auth.js';
import { AppError, forbiddenError } from '../utils/appError.js';
import { parseUtcDateOnly, toPrismaPagination, type PaginationQuery } from '../utils/validation.js';

const D = (v: string | number | Prisma.Decimal) => new Prisma.Decimal(v);

export interface WasteFilterQuery {
  search?: string;
  outletId?: string;
  ingredientId?: string;
  wasteReasonId?: string;
  startDate?: string;
  endDate?: string;
  includeVoided?: boolean;
  reconciliationStatus?: WasteReconciliationStatus;
}

export interface WasteListQuery extends PaginationQuery, WasteFilterQuery {}

export interface CreateWasteInput {
  wasteDate: string;
  outletId: string;
  ingredientId: string;
  wasteReasonId: string;
  wastedQty: string;
  notes?: string | null;
}

export interface UpdateWasteInput {
  wasteReasonId?: string;
  wastedQty?: string;
  notes?: string | null;
}

export interface VoidWasteInput {
  voidReason: string;
}

const WASTE_EVENT_SELECT = {
  id: true,
  wasteCode: true,
  wasteDate: true,
  outletId: true,
  ingredientId: true,
  wasteReasonId: true,
  dailyInventoryLogId: true,
  wastedQty: true,
  unitSnapshot: true,
  unitCostSnapshot: true,
  estimatedCost: true,
  reconciliationStatus: true,
  reportedById: true,
  reportedByName: true,
  notes: true,
  isVoided: true,
  voidReason: true,
  voidedById: true,
  voidedAt: true,
  createdAt: true,
  updatedAt: true,
  outlet: {
    select: {
      id: true,
      code: true,
      name: true,
      cityZone: true,
    },
  },
  ingredient: {
    select: {
      id: true,
      code: true,
      name: true,
      baseUnit: true,
    },
  },
  wasteReason: {
    select: {
      id: true,
      code: true,
      label: true,
    },
  },
  dailyInventoryLog: {
    select: {
      id: true,
      recordCode: true,
      totalUsedQty: true,
      status: true,
    },
  },
  voidedBy: {
    select: {
      id: true,
      fullName: true,
    },
  },
} as const;

type RawWasteEvent = Prisma.FoodWasteEventGetPayload<{
  select: typeof WASTE_EVENT_SELECT;
}>;

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function serializeWasteEvent(ev: RawWasteEvent) {
  return {
    id: ev.id,
    wasteCode: ev.wasteCode,
    wasteDate: formatDateOnly(ev.wasteDate),
    outletId: ev.outletId,
    ingredientId: ev.ingredientId,
    wasteReasonId: ev.wasteReasonId,
    dailyInventoryLogId: ev.dailyInventoryLogId,
    wastedQty: ev.wastedQty.toFixed(3),
    unitSnapshot: ev.unitSnapshot,
    unitCostSnapshot: ev.unitCostSnapshot.toFixed(2),
    estimatedCost: ev.estimatedCost.toFixed(2),
    reconciliationStatus: ev.reconciliationStatus,
    reportedById: ev.reportedById,
    reportedByName: ev.reportedByName,
    notes: ev.notes,
    isVoided: ev.isVoided,
    voidReason: ev.voidReason,
    voidedById: ev.voidedById,
    voidedAt: ev.voidedAt,
    createdAt: ev.createdAt,
    updatedAt: ev.updatedAt,
    outlet: ev.outlet,
    ingredient: ev.ingredient,
    wasteReason: ev.wasteReason,
    dailyInventoryLog: ev.dailyInventoryLog
      ? {
          id: ev.dailyInventoryLog.id,
          recordCode: ev.dailyInventoryLog.recordCode,
          totalUsedQty: ev.dailyInventoryLog.totalUsedQty.toFixed(3),
          status: ev.dailyInventoryLog.status,
        }
      : null,
    voidedBy: ev.voidedBy,
  };
}

function computeInventoryStatus(
  closing: Prisma.Decimal,
  totalAvailable: Prisma.Decimal,
  normalConsumption: Prisma.Decimal,
  reorderLevel: Prisma.Decimal,
): InventoryLogStatus {
  if (closing.gt(totalAvailable)) return 'CHECK_CLOSING_GT_AVAIL';
  if (normalConsumption.lt(0)) return 'CHECK_WASTE_GT_USED';
  if (closing.lte(reorderLevel)) return 'LOW_STOCK';
  return 'OK';
}

function toAuditMeta(meta: AuthRequestMeta) {
  return {
    ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
    userAgent: meta.userAgent?.slice(0, 255) ?? null,
  };
}

function assertOutletScope(auth: AuthenticatedUser, outletId: string): void {
  const allowedIds = getAllowedOutletIds(auth);
  if (allowedIds !== 'ALL' && !allowedIds.includes(outletId)) {
    throw forbiddenError('You do not have access to this outlet.');
  }
}

function buildWasteWhere(
  auth: AuthenticatedUser,
  query: WasteFilterQuery,
  forceNonVoided = false,
): Prisma.FoodWasteEventWhereInput | null {
  const allowedIds = getAllowedOutletIds(auth);
  if (query.outletId) {
    assertOutletScope(auth, query.outletId);
  }
  if (allowedIds !== 'ALL' && allowedIds.length === 0) {
    return null;
  }

  const dateFilter: Prisma.DateTimeFilter | undefined =
    query.startDate || query.endDate
      ? {
          ...(query.startDate ? { gte: parseUtcDateOnly(query.startDate) } : {}),
          ...(query.endDate ? { lte: parseUtcDateOnly(query.endDate) } : {}),
        }
      : undefined;

  return {
    ...(query.outletId
      ? { outletId: query.outletId }
      : allowedIds !== 'ALL'
        ? { outletId: { in: allowedIds } }
        : {}),
    ...(query.ingredientId ? { ingredientId: query.ingredientId } : {}),
    ...(query.wasteReasonId ? { wasteReasonId: query.wasteReasonId } : {}),
    ...(dateFilter ? { wasteDate: dateFilter } : {}),
    ...(forceNonVoided || !query.includeVoided ? { isVoided: false } : {}),
    ...(query.reconciliationStatus ? { reconciliationStatus: query.reconciliationStatus } : {}),
    ...(query.search
      ? {
          OR: [
            { wasteCode: { contains: query.search, mode: 'insensitive' } },
            { ingredient: { name: { contains: query.search, mode: 'insensitive' } } },
            { ingredient: { code: { contains: query.search, mode: 'insensitive' } } },
            { outlet: { name: { contains: query.search, mode: 'insensitive' } } },
            { outlet: { code: { contains: query.search, mode: 'insensitive' } } },
            { wasteReason: { label: { contains: query.search, mode: 'insensitive' } } },
            { reportedByName: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };
}

async function generateNextWasteCode(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ max_num: number | null }>>`
    SELECT MAX(CAST(SUBSTRING("waste_code" FROM 5) AS INTEGER)) AS max_num
    FROM "food_waste_events"
    WHERE "waste_code" ~ '^WST-[0-9]+$'
  `;
  const next = (rows[0]?.max_num ?? 0) + 1;
  return `WST-${String(next).padStart(4, '0')}`;
}

/**
 * Resolves the effective unit cost following existing ingredient cost-history conventions:
 * 1. Active outlet-specific cost override (effectiveTo IS NULL)
 * 2. Active global cost (outletId IS NULL, effectiveTo IS NULL)
 * 3. Ingredient.currentUnitCost fallback
 */
async function resolveUnitCost(
  tx: Prisma.TransactionClient,
  ingredientId: string,
  outletId: string,
  fallbackCost: Prisma.Decimal,
): Promise<Prisma.Decimal> {
  const outletOverride = await tx.ingredientCostHistory.findFirst({
    where: { ingredientId, outletId, effectiveTo: null },
    orderBy: { effectiveFrom: 'desc' },
    select: { unitCost: true },
  });
  if (outletOverride) return outletOverride.unitCost;

  const globalCost = await tx.ingredientCostHistory.findFirst({
    where: { ingredientId, outletId: null, effectiveTo: null },
    orderBy: { effectiveFrom: 'desc' },
    select: { unitCost: true },
  });
  if (globalCost) return globalCost.unitCost;

  return fallbackCost;
}

/**
 * Reconciles DailyInventoryLog.wasteQty, normalConsumptionQty, and status against
 * all non-voided FoodWasteEvent rows for the given (logDate, outletId, ingredientId).
 *
 * CRITICAL: Does NOT modify OutletStockBalance or create StockMovement rows because
 * waste is already included inside DailyInventoryLog.totalUsedQty.
 */
async function reconcileDailyLogWaste(
  tx: Prisma.TransactionClient,
  wasteDate: Date,
  outletId: string,
  ingredientId: string,
): Promise<void> {
  const [dailyLog, wasteAgg] = await Promise.all([
    tx.dailyInventoryLog.findUnique({
      where: {
        logDate_outletId_ingredientId: {
          logDate: wasteDate,
          outletId,
          ingredientId,
        },
      },
      select: {
        id: true,
        closingStock: true,
        totalAvailableQty: true,
        totalUsedQty: true,
        reorderLevelSnapshot: true,
      },
    }),
    tx.foodWasteEvent.aggregate({
      where: {
        wasteDate,
        outletId,
        ingredientId,
        isVoided: false,
      },
      _sum: { wastedQty: true },
    }),
  ]);

  const totalWaste = wasteAgg._sum.wastedQty ?? D(0);

  if (!dailyLog) {
    await tx.foodWasteEvent.updateMany({
      where: {
        wasteDate,
        outletId,
        ingredientId,
        isVoided: false,
      },
      data: {
        dailyInventoryLogId: null,
        reconciliationStatus: 'NO_INVENTORY_ROW',
      },
    });
    return;
  }

  const normalConsumption = dailyLog.totalUsedQty.minus(totalWaste);
  const nextStatus = computeInventoryStatus(
    dailyLog.closingStock,
    dailyLog.totalAvailableQty,
    normalConsumption,
    dailyLog.reorderLevelSnapshot,
  );

  await tx.dailyInventoryLog.update({
    where: { id: dailyLog.id },
    data: {
      wasteQty: totalWaste,
      normalConsumptionQty: normalConsumption,
      status: nextStatus,
    },
  });

  const reconStatus: WasteReconciliationStatus =
    nextStatus === 'CHECK_WASTE_GT_USED' ? 'CHECK_WASTE_GT_USED' : 'MATCHED';

  await tx.foodWasteEvent.updateMany({
    where: {
      wasteDate,
      outletId,
      ingredientId,
      isVoided: false,
    },
    data: {
      dailyInventoryLogId: dailyLog.id,
      reconciliationStatus: reconStatus,
    },
  });
}

// -----------------------------------------------------------------------------
// Queries
// -----------------------------------------------------------------------------

export async function listWasteReasons() {
  const reasons = await prisma.wasteReason.findMany({
    where: { isActive: true },
    orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    select: {
      id: true,
      code: true,
      label: true,
      description: true,
      sortOrder: true,
      isActive: true,
    },
  });
  return { data: reasons };
}

export async function listWasteEvents(auth: AuthenticatedUser, query: WasteListQuery) {
  const where = buildWasteWhere(auth, query, false);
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

  const [total, data] = await prisma.$transaction([
    prisma.foodWasteEvent.count({ where }),
    prisma.foodWasteEvent.findMany({
      where,
      select: WASTE_EVENT_SELECT,
      orderBy: [{ wasteDate: 'desc' }, { wasteCode: 'desc' }],
      skip,
      take,
    }),
  ]);

  return {
    data: data.map(serializeWasteEvent),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function getWasteEventById(auth: AuthenticatedUser, id: string) {
  const event = await prisma.foodWasteEvent.findUnique({
    where: { id },
    select: WASTE_EVENT_SELECT,
  });
  if (!event) {
    throw new AppError(404, 'Not Found', 'Food waste event not found.');
  }
  assertOutletScope(auth, event.outletId);
  return serializeWasteEvent(event);
}

export async function getWasteSummary(auth: AuthenticatedUser, query: WasteFilterQuery) {
  // Summary strictly aggregates non-voided records.
  const where = buildWasteWhere(auth, query, true);
  if (!where) {
    return {
      data: {
        totalRecords: 0,
        totalWastedQty: '0.000',
        totalEstimatedCost: '0.00',
        byReason: [],
        byIngredient: [],
        byOutlet: [],
      },
    };
  }

  const events = await prisma.foodWasteEvent.findMany({
    where,
    select: {
      wastedQty: true,
      estimatedCost: true,
      wasteReason: { select: { id: true, code: true, label: true } },
      ingredient: { select: { id: true, code: true, name: true, baseUnit: true } },
      outlet: { select: { id: true, code: true, name: true } },
    },
  });

  let totalWastedQty = D(0);
  let totalEstimatedCost = D(0);

  const reasonMap = new Map<
    string,
    { id: string; code: string; label: string; count: number; qty: Prisma.Decimal; cost: Prisma.Decimal }
  >();
  const ingredientMap = new Map<
    string,
    {
      id: string;
      code: string;
      name: string;
      baseUnit: string;
      count: number;
      qty: Prisma.Decimal;
      cost: Prisma.Decimal;
    }
  >();
  const outletMap = new Map<
    string,
    { id: string; code: string; name: string; count: number; qty: Prisma.Decimal; cost: Prisma.Decimal }
  >();

  for (const ev of events) {
    totalWastedQty = totalWastedQty.plus(ev.wastedQty);
    totalEstimatedCost = totalEstimatedCost.plus(ev.estimatedCost);

    const r = reasonMap.get(ev.wasteReason.id) ?? {
      id: ev.wasteReason.id,
      code: ev.wasteReason.code,
      label: ev.wasteReason.label,
      count: 0,
      qty: D(0),
      cost: D(0),
    };
    r.count += 1;
    r.qty = r.qty.plus(ev.wastedQty);
    r.cost = r.cost.plus(ev.estimatedCost);
    reasonMap.set(ev.wasteReason.id, r);

    const i = ingredientMap.get(ev.ingredient.id) ?? {
      id: ev.ingredient.id,
      code: ev.ingredient.code,
      name: ev.ingredient.name,
      baseUnit: ev.ingredient.baseUnit,
      count: 0,
      qty: D(0),
      cost: D(0),
    };
    i.count += 1;
    i.qty = i.qty.plus(ev.wastedQty);
    i.cost = i.cost.plus(ev.estimatedCost);
    ingredientMap.set(ev.ingredient.id, i);

    const o = outletMap.get(ev.outlet.id) ?? {
      id: ev.outlet.id,
      code: ev.outlet.code,
      name: ev.outlet.name,
      count: 0,
      qty: D(0),
      cost: D(0),
    };
    o.count += 1;
    o.qty = o.qty.plus(ev.wastedQty);
    o.cost = o.cost.plus(ev.estimatedCost);
    outletMap.set(ev.outlet.id, o);
  }

  return {
    data: {
      totalRecords: events.length,
      totalWastedQty: totalWastedQty.toFixed(3),
      totalEstimatedCost: totalEstimatedCost.toFixed(2),
      byReason: Array.from(reasonMap.values())
        .sort((a, b) => b.cost.cmp(a.cost))
        .map((r) => ({
          id: r.id,
          code: r.code,
          label: r.label,
          count: r.count,
          totalQty: r.qty.toFixed(3),
          totalCost: r.cost.toFixed(2),
        })),
      byIngredient: Array.from(ingredientMap.values())
        .sort((a, b) => b.cost.cmp(a.cost))
        .map((i) => ({
          id: i.id,
          code: i.code,
          name: i.name,
          baseUnit: i.baseUnit,
          count: i.count,
          totalQty: i.qty.toFixed(3),
          totalCost: i.cost.toFixed(2),
        })),
      byOutlet: Array.from(outletMap.values())
        .sort((a, b) => b.cost.cmp(a.cost))
        .map((o) => ({
          id: o.id,
          code: o.code,
          name: o.name,
          count: o.count,
          totalQty: o.qty.toFixed(3),
          totalCost: o.cost.toFixed(2),
        })),
    },
  };
}

// -----------------------------------------------------------------------------
// Mutations (NEVER deduct from OutletStockBalance or create StockMovement)
// -----------------------------------------------------------------------------

export async function createWasteEvent(
  auth: AuthenticatedUser,
  input: CreateWasteInput,
  meta: AuthRequestMeta,
) {
  assertOutletScope(auth, input.outletId);
  const wasteDate = parseUtcDateOnly(input.wasteDate);
  const qty = D(input.wastedQty);

  return prisma.$transaction(
    async (tx) => {
      const [outlet, ingredient, reason, dailyLog, existingWasteAgg] = await Promise.all([
        tx.outlet.findFirst({
          where: { id: input.outletId, deletedAt: null },
          select: { id: true, code: true, isActive: true },
        }),
        tx.ingredient.findFirst({
          where: { id: input.ingredientId, deletedAt: null },
          select: { id: true, code: true, baseUnit: true, currentUnitCost: true, isActive: true },
        }),
        tx.wasteReason.findUnique({
          where: { id: input.wasteReasonId },
          select: { id: true, code: true, label: true, isActive: true },
        }),
        tx.dailyInventoryLog.findUnique({
          where: {
            logDate_outletId_ingredientId: {
              logDate: wasteDate,
              outletId: input.outletId,
              ingredientId: input.ingredientId,
            },
          },
          select: { id: true, recordCode: true, totalUsedQty: true },
        }),
        tx.foodWasteEvent.aggregate({
          where: {
            wasteDate,
            outletId: input.outletId,
            ingredientId: input.ingredientId,
            isVoided: false,
          },
          _sum: { wastedQty: true },
        }),
      ]);

      if (!outlet) throw new AppError(404, 'Not Found', 'Outlet not found.');
      if (!outlet.isActive) {
        throw new AppError(400, 'Bad Request', 'Cannot log waste for an inactive outlet.');
      }
      if (!ingredient) throw new AppError(404, 'Not Found', 'Ingredient not found.');
      if (!ingredient.isActive) {
        throw new AppError(400, 'Bad Request', 'Cannot log waste for an inactive ingredient.');
      }
      if (!reason || !reason.isActive) {
        throw new AppError(400, 'Bad Request', 'Selected waste reason is invalid or inactive.');
      }

      // Enforce waste <= totalUsedQty when a daily inventory log already exists
      if (dailyLog) {
        const existingWaste = existingWasteAgg._sum.wastedQty ?? D(0);
        const projectedWaste = existingWaste.plus(qty);
        if (projectedWaste.gt(dailyLog.totalUsedQty)) {
          throw new AppError(
            400,
            'Validation Error',
            `Total waste (${projectedWaste.toFixed(3)}) cannot exceed total used quantity (${dailyLog.totalUsedQty.toFixed(3)}) in daily inventory log ${dailyLog.recordCode}.`,
          );
        }
      }

      const unitCostSnapshot = await resolveUnitCost(
        tx,
        ingredient.id,
        outlet.id,
        ingredient.currentUnitCost,
      );
      const estimatedCost = qty.mul(unitCostSnapshot).toDecimalPlaces(2);
      const wasteCode = await generateNextWasteCode(tx);

      const created = await tx.foodWasteEvent.create({
        data: {
          wasteCode,
          wasteDate,
          outletId: outlet.id,
          ingredientId: ingredient.id,
          wasteReasonId: reason.id,
          dailyInventoryLogId: dailyLog?.id ?? null,
          wastedQty: qty,
          unitSnapshot: ingredient.baseUnit,
          unitCostSnapshot,
          estimatedCost,
          reconciliationStatus: dailyLog ? 'MATCHED' : 'NO_INVENTORY_ROW',
          reportedById: auth.id,
          reportedByName: auth.fullName,
          notes: input.notes?.trim() || null,
        },
        select: { id: true },
      });

      await reconcileDailyLogWaste(tx, wasteDate, outlet.id, ingredient.id);

      const refreshed = await tx.foodWasteEvent.findUniqueOrThrow({
        where: { id: created.id },
        select: WASTE_EVENT_SELECT,
      });

      await tx.auditLog.create({
        data: {
          actorUserId: auth.id,
          outletId: outlet.id,
          action: 'CREATE',
          entityType: 'FoodWasteEvent',
          entityId: refreshed.id,
          newValues: {
            wasteCode: refreshed.wasteCode,
            wasteDate: formatDateOnly(refreshed.wasteDate),
            outletId: refreshed.outletId,
            ingredientId: refreshed.ingredientId,
            wasteReasonId: refreshed.wasteReasonId,
            wastedQty: refreshed.wastedQty.toFixed(3),
            unitCostSnapshot: refreshed.unitCostSnapshot.toFixed(2),
            estimatedCost: refreshed.estimatedCost.toFixed(2),
            reconciliationStatus: refreshed.reconciliationStatus,
          },
          ...toAuditMeta(meta),
        },
      });

      return serializeWasteEvent(refreshed);
    },
    { maxWait: 10000, timeout: 30000 },
  );
}

export async function updateWasteEvent(
  auth: AuthenticatedUser,
  id: string,
  input: UpdateWasteInput,
  meta: AuthRequestMeta,
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.foodWasteEvent.findUnique({
        where: { id },
        select: WASTE_EVENT_SELECT,
      });
      if (!existing) {
        throw new AppError(404, 'Not Found', 'Food waste event not found.');
      }
      assertOutletScope(auth, existing.outletId);

      if (existing.isVoided) {
        throw new AppError(409, 'Conflict', 'Voided food waste events cannot be edited.');
      }

      if (input.wasteReasonId !== undefined) {
        const reason = await tx.wasteReason.findUnique({
          where: { id: input.wasteReasonId },
          select: { id: true, isActive: true },
        });
        if (!reason || !reason.isActive) {
          throw new AppError(400, 'Bad Request', 'Selected waste reason is invalid or inactive.');
        }
      }

      const nextQty = input.wastedQty !== undefined ? D(input.wastedQty) : existing.wastedQty;

      // Enforce waste <= totalUsedQty when a daily inventory log exists
      const dailyLog = await tx.dailyInventoryLog.findUnique({
        where: {
          logDate_outletId_ingredientId: {
            logDate: existing.wasteDate,
            outletId: existing.outletId,
            ingredientId: existing.ingredientId,
          },
        },
        select: { id: true, recordCode: true, totalUsedQty: true },
      });

      if (dailyLog) {
        const otherWasteAgg = await tx.foodWasteEvent.aggregate({
          where: {
            wasteDate: existing.wasteDate,
            outletId: existing.outletId,
            ingredientId: existing.ingredientId,
            isVoided: false,
            id: { not: existing.id },
          },
          _sum: { wastedQty: true },
        });
        const projectedWaste = (otherWasteAgg._sum.wastedQty ?? D(0)).plus(nextQty);
        if (projectedWaste.gt(dailyLog.totalUsedQty)) {
          throw new AppError(
            400,
            'Validation Error',
            `Total waste (${projectedWaste.toFixed(3)}) cannot exceed total used quantity (${dailyLog.totalUsedQty.toFixed(3)}) in daily inventory log ${dailyLog.recordCode}.`,
          );
        }
      }

      // Always keep the frozen unitCostSnapshot for historical cost integrity
      const nextEstimatedCost = nextQty.mul(existing.unitCostSnapshot).toDecimalPlaces(2);

      await tx.foodWasteEvent.update({
        where: { id },
        data: {
          ...(input.wasteReasonId !== undefined ? { wasteReasonId: input.wasteReasonId } : {}),
          wastedQty: nextQty,
          estimatedCost: nextEstimatedCost,
          ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
        },
      });

      await reconcileDailyLogWaste(
        tx,
        existing.wasteDate,
        existing.outletId,
        existing.ingredientId,
      );

      const refreshed = await tx.foodWasteEvent.findUniqueOrThrow({
        where: { id },
        select: WASTE_EVENT_SELECT,
      });

      await tx.auditLog.create({
        data: {
          actorUserId: auth.id,
          outletId: refreshed.outletId,
          action: 'UPDATE',
          entityType: 'FoodWasteEvent',
          entityId: refreshed.id,
          oldValues: {
            wasteCode: existing.wasteCode,
            wasteReasonId: existing.wasteReasonId,
            wastedQty: existing.wastedQty.toFixed(3),
            estimatedCost: existing.estimatedCost.toFixed(2),
            notes: existing.notes,
          },
          newValues: {
            wasteCode: refreshed.wasteCode,
            wasteReasonId: refreshed.wasteReasonId,
            wastedQty: refreshed.wastedQty.toFixed(3),
            estimatedCost: refreshed.estimatedCost.toFixed(2),
            notes: refreshed.notes,
          },
          ...toAuditMeta(meta),
        },
      });

      return serializeWasteEvent(refreshed);
    },
    { maxWait: 10000, timeout: 30000 },
  );
}

export async function voidWasteEvent(
  auth: AuthenticatedUser,
  id: string,
  input: VoidWasteInput,
  meta: AuthRequestMeta,
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.foodWasteEvent.findUnique({
        where: { id },
        select: WASTE_EVENT_SELECT,
      });
      if (!existing) {
        throw new AppError(404, 'Not Found', 'Food waste event not found.');
      }
      assertOutletScope(auth, existing.outletId);

      if (existing.isVoided) {
        throw new AppError(409, 'Conflict', 'This food waste event is already voided.');
      }

      const voidReason = input.voidReason.trim();
      await tx.foodWasteEvent.update({
        where: { id },
        data: {
          isVoided: true,
          voidReason,
          voidedById: auth.id,
          voidedAt: new Date(),
        },
      });

      await reconcileDailyLogWaste(
        tx,
        existing.wasteDate,
        existing.outletId,
        existing.ingredientId,
      );

      const refreshed = await tx.foodWasteEvent.findUniqueOrThrow({
        where: { id },
        select: WASTE_EVENT_SELECT,
      });

      await tx.auditLog.create({
        data: {
          actorUserId: auth.id,
          outletId: refreshed.outletId,
          action: 'VOID',
          entityType: 'FoodWasteEvent',
          entityId: refreshed.id,
          oldValues: {
            wasteCode: existing.wasteCode,
            isVoided: false,
            wastedQty: existing.wastedQty.toFixed(3),
          },
          newValues: {
            wasteCode: refreshed.wasteCode,
            isVoided: true,
            voidReason,
            wastedQty: refreshed.wastedQty.toFixed(3),
          },
          ...toAuditMeta(meta),
        },
      });

      return serializeWasteEvent(refreshed);
    },
    { maxWait: 10000, timeout: 30000 },
  );
}
