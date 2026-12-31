import {
  InventoryLogStatus,
  MovementType,
  Prisma,
  type WasteReconciliationStatus,
} from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { getAllowedOutletIds } from '../middleware/auth.js';
import type { AuthenticatedUser, AuthRequestMeta } from '../types/auth.js';
import { AppError, forbiddenError } from '../utils/appError.js';
import { parseUtcDateOnly, toPrismaPagination, type PaginationQuery } from '../utils/validation.js';

const D = (v: string | number | Prisma.Decimal) => new Prisma.Decimal(v);
const TWENTY_FOUR_HOURS_MS = 24 * 60 * 60 * 1000;

export interface InventoryListQuery extends PaginationQuery {
  search?: string;
  outletId?: string;
  ingredientId?: string;
  logDate?: string;
  startDate?: string;
  endDate?: string;
  status?: InventoryLogStatus;
}

export interface CarryoverQuery {
  outletId: string;
  ingredientId: string;
  logDate: string;
}

export interface CreateInventoryInput {
  logDate: string;
  outletId: string;
  ingredientId: string;
  openingStock: string;
  receivedQty?: string;
  closingStock: string;
  notes?: string | null;
}

export interface UpdateInventoryInput {
  openingStock?: string;
  receivedQty?: string;
  closingStock?: string;
  notes?: string | null;
}

const INVENTORY_LOG_SELECT = {
  id: true,
  recordCode: true,
  logDate: true,
  outletId: true,
  ingredientId: true,
  unitSnapshot: true,
  openingStock: true,
  receivedQty: true,
  transferInQty: true,
  transferOutQty: true,
  adjustmentQty: true,
  totalAvailableQty: true,
  closingStock: true,
  totalUsedQty: true,
  wasteQty: true,
  normalConsumptionQty: true,
  reorderLevelSnapshot: true,
  unitCostSnapshot: true,
  status: true,
  notes: true,
  recordedById: true,
  revision: true,
  lockedAt: true,
  editApprovedById: true,
  editApprovedAt: true,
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
      category: {
        select: {
          id: true,
          code: true,
          name: true,
        },
      },
    },
  },
  recordedBy: {
    select: {
      id: true,
      fullName: true,
      email: true,
    },
  },
} as const;

type RawInventoryLog = Prisma.DailyInventoryLogGetPayload<{
  select: typeof INVENTORY_LOG_SELECT;
}>;

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function serializeInventoryLog(log: RawInventoryLog) {
  return {
    id: log.id,
    recordCode: log.recordCode,
    logDate: formatDateOnly(log.logDate),
    outletId: log.outletId,
    ingredientId: log.ingredientId,
    unitSnapshot: log.unitSnapshot,
    openingStock: log.openingStock.toFixed(3),
    receivedQty: log.receivedQty.toFixed(3),
    transferInQty: log.transferInQty.toFixed(3),
    transferOutQty: log.transferOutQty.toFixed(3),
    adjustmentQty: log.adjustmentQty.toFixed(3),
    totalAvailableQty: log.totalAvailableQty.toFixed(3),
    closingStock: log.closingStock.toFixed(3),
    totalUsedQty: log.totalUsedQty.toFixed(3),
    wasteQty: log.wasteQty.toFixed(3),
    normalConsumptionQty: log.normalConsumptionQty.toFixed(3),
    reorderLevelSnapshot: log.reorderLevelSnapshot.toFixed(3),
    unitCostSnapshot: log.unitCostSnapshot.toFixed(2),
    status: log.status,
    notes: log.notes,
    revision: log.revision,
    lockedAt: log.lockedAt,
    editApprovedById: log.editApprovedById,
    editApprovedAt: log.editApprovedAt,
    createdAt: log.createdAt,
    updatedAt: log.updatedAt,
    outlet: log.outlet,
    ingredient: log.ingredient,
    recordedBy: log.recordedBy,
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

async function generateNextRecordCode(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ max_num: number | null }>>`
    SELECT MAX(CAST(SUBSTRING("record_code" FROM 5) AS INTEGER)) AS max_num
    FROM "daily_inventory_logs"
    WHERE "record_code" ~ '^INV-[0-9]+$'
  `;
  const next = (rows[0]?.max_num ?? 0) + 1;
  return `INV-${String(next).padStart(4, '0')}`;
}

async function generateNextMovementCode(tx: Prisma.TransactionClient): Promise<string> {
  const rows = await tx.$queryRaw<Array<{ max_num: number | null }>>`
    SELECT MAX(CAST(SUBSTRING("movement_code" FROM 5) AS INTEGER)) AS max_num
    FROM "stock_movements"
    WHERE "movement_code" ~ '^MOV-[0-9]+$'
  `;
  const next = (rows[0]?.max_num ?? 0) + 1;
  return `MOV-${String(next).padStart(6, '0')}`;
}

interface LockedBalance {
  id: string;
  on_hand_qty: Prisma.Decimal;
  reserved_qty: Prisma.Decimal;
  version: number;
}

async function lockStockBalance(
  tx: Prisma.TransactionClient,
  outletId: string,
  ingredientId: string,
): Promise<LockedBalance | null> {
  const rows = await tx.$queryRaw<LockedBalance[]>`
    SELECT "id", "on_hand_qty", "reserved_qty", "version"
    FROM "outlet_stock_balances"
    WHERE "outlet_id" = ${outletId}::uuid
      AND "ingredient_id" = ${ingredientId}::uuid
    FOR UPDATE
  `;
  return rows[0] ?? null;
}

// -----------------------------------------------------------------------------
// Queries
// -----------------------------------------------------------------------------

export async function listInventoryLogs(auth: AuthenticatedUser, query: InventoryListQuery) {
  const allowedIds = getAllowedOutletIds(auth);

  if (query.outletId) {
    assertOutletScope(auth, query.outletId);
  }

  if (allowedIds !== 'ALL' && allowedIds.length === 0) {
    return {
      data: [],
      pagination: {
        page: query.page,
        limit: query.limit,
        total: 0,
        totalPages: 0,
      },
      summary: {
        totalRecords: 0,
        lowStockCount: 0,
        alertCount: 0,
        totalOpeningQty: '0.000',
        totalReceivedQty: '0.000',
        totalUsedQty: '0.000',
        totalWasteQty: '0.000',
        totalClosingQty: '0.000',
      },
    };
  }

  const dateFilter: Prisma.DateTimeFilter | undefined = query.logDate
    ? { equals: parseUtcDateOnly(query.logDate) }
    : query.startDate || query.endDate
      ? {
          ...(query.startDate ? { gte: parseUtcDateOnly(query.startDate) } : {}),
          ...(query.endDate ? { lte: parseUtcDateOnly(query.endDate) } : {}),
        }
      : undefined;

  const where: Prisma.DailyInventoryLogWhereInput = {
    ...(query.outletId
      ? { outletId: query.outletId }
      : allowedIds !== 'ALL'
        ? { outletId: { in: allowedIds } }
        : {}),
    ...(query.ingredientId ? { ingredientId: query.ingredientId } : {}),
    ...(dateFilter ? { logDate: dateFilter } : {}),
    ...(query.status ? { status: query.status } : {}),
    ...(query.search
      ? {
          OR: [
            { recordCode: { contains: query.search, mode: 'insensitive' } },
            { ingredient: { name: { contains: query.search, mode: 'insensitive' } } },
            { ingredient: { code: { contains: query.search, mode: 'insensitive' } } },
            { outlet: { name: { contains: query.search, mode: 'insensitive' } } },
            { outlet: { code: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const { skip, take } = toPrismaPagination(query);

  const [total, data, aggregates, lowStockCount, alertCount] = await prisma.$transaction([
    prisma.dailyInventoryLog.count({ where }),
    prisma.dailyInventoryLog.findMany({
      where,
      select: INVENTORY_LOG_SELECT,
      orderBy: [{ logDate: 'desc' }, { recordCode: 'desc' }],
      skip,
      take,
    }),
    prisma.dailyInventoryLog.aggregate({
      where,
      _sum: {
        openingStock: true,
        receivedQty: true,
        totalUsedQty: true,
        wasteQty: true,
        closingStock: true,
      },
    }),
    prisma.dailyInventoryLog.count({
      where: { ...where, status: 'LOW_STOCK' },
    }),
    prisma.dailyInventoryLog.count({
      where: {
        ...where,
        status: {
          in: ['CHECK_CLOSING_GT_AVAIL', 'CHECK_WASTE_GT_USED', 'NEEDS_REVIEW'],
        },
      },
    }),
  ]);

  return {
    data: data.map(serializeInventoryLog),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
    summary: {
      totalRecords: total,
      lowStockCount,
      alertCount,
      totalOpeningQty: (aggregates._sum.openingStock ?? D(0)).toFixed(3),
      totalReceivedQty: (aggregates._sum.receivedQty ?? D(0)).toFixed(3),
      totalUsedQty: (aggregates._sum.totalUsedQty ?? D(0)).toFixed(3),
      totalWasteQty: (aggregates._sum.wasteQty ?? D(0)).toFixed(3),
      totalClosingQty: (aggregates._sum.closingStock ?? D(0)).toFixed(3),
    },
  };
}

export async function getInventoryLogById(auth: AuthenticatedUser, id: string) {
  const log = await prisma.dailyInventoryLog.findUnique({
    where: { id },
    select: {
      ...INVENTORY_LOG_SELECT,
      stockMovements: {
        orderBy: { createdAt: 'asc' },
        select: {
          id: true,
          movementCode: true,
          movementType: true,
          movementDate: true,
          quantityDelta: true,
          balanceBefore: true,
          balanceAfter: true,
          notes: true,
          createdAt: true,
        },
      },
    },
  });

  if (!log) {
    throw new AppError(404, 'Not Found', 'Daily inventory log not found.');
  }

  assertOutletScope(auth, log.outletId);

  return {
    ...serializeInventoryLog(log),
    stockMovements: log.stockMovements.map((m) => ({
      id: m.id,
      movementCode: m.movementCode,
      movementType: m.movementType,
      movementDate: formatDateOnly(m.movementDate),
      quantityDelta: m.quantityDelta.toFixed(3),
      balanceBefore: m.balanceBefore.toFixed(3),
      balanceAfter: m.balanceAfter.toFixed(3),
      notes: m.notes,
      createdAt: m.createdAt,
    })),
  };
}

export async function getInventoryCarryover(auth: AuthenticatedUser, query: CarryoverQuery) {
  assertOutletScope(auth, query.outletId);
  const logDate = parseUtcDateOnly(query.logDate);

  const [outlet, ingredient, setting, balance, previousLog, existingLog, wasteAgg] =
    await Promise.all([
      prisma.outlet.findFirst({
        where: { id: query.outletId, deletedAt: null },
        select: { id: true, code: true, name: true, isActive: true },
      }),
      prisma.ingredient.findFirst({
        where: { id: query.ingredientId, deletedAt: null },
        select: {
          id: true,
          code: true,
          name: true,
          baseUnit: true,
          currentUnitCost: true,
          defaultReorderLevel: true,
          isActive: true,
        },
      }),
      prisma.outletIngredientSetting.findUnique({
        where: {
          outletId_ingredientId: {
            outletId: query.outletId,
            ingredientId: query.ingredientId,
          },
        },
        select: { reorderLevel: true },
      }),
      prisma.outletStockBalance.findUnique({
        where: {
          outletId_ingredientId: {
            outletId: query.outletId,
            ingredientId: query.ingredientId,
          },
        },
        select: { onHandQty: true, reservedQty: true },
      }),
      prisma.dailyInventoryLog.findFirst({
        where: {
          outletId: query.outletId,
          ingredientId: query.ingredientId,
          logDate: { lt: logDate },
        },
        orderBy: { logDate: 'desc' },
        select: { logDate: true, closingStock: true },
      }),
      prisma.dailyInventoryLog.findUnique({
        where: {
          logDate_outletId_ingredientId: {
            logDate,
            outletId: query.outletId,
            ingredientId: query.ingredientId,
          },
        },
        select: { id: true, recordCode: true },
      }),
      prisma.foodWasteEvent.aggregate({
        where: {
          wasteDate: logDate,
          outletId: query.outletId,
          ingredientId: query.ingredientId,
          isVoided: false,
        },
        _sum: { wastedQty: true },
      }),
    ]);

  if (!outlet) {
    throw new AppError(404, 'Not Found', 'Outlet not found.');
  }
  if (!ingredient) {
    throw new AppError(404, 'Not Found', 'Ingredient not found.');
  }

  const effectiveReorderLevel = setting?.reorderLevel ?? ingredient.defaultReorderLevel;
  const suggestedOpeningStock = previousLog?.closingStock ?? balance?.onHandQty ?? D(0);

  return {
    outletId: query.outletId,
    ingredientId: query.ingredientId,
    logDate: query.logDate,
    baseUnit: ingredient.baseUnit,
    unitCost: ingredient.currentUnitCost.toFixed(2),
    effectiveReorderLevel: effectiveReorderLevel.toFixed(3),
    suggestedOpeningStock: suggestedOpeningStock.toFixed(3),
    previousLogDate: previousLog ? formatDateOnly(previousLog.logDate) : null,
    previousClosingStock: previousLog ? previousLog.closingStock.toFixed(3) : null,
    currentOnHandQty: (balance?.onHandQty ?? D(0)).toFixed(3),
    pendingWasteQty: (wasteAgg._sum.wastedQty ?? D(0)).toFixed(3),
    hasExistingLog: Boolean(existingLog),
    existingRecordCode: existingLog?.recordCode ?? null,
  };
}

// -----------------------------------------------------------------------------
// Mutations
// -----------------------------------------------------------------------------

export async function createInventoryLog(
  auth: AuthenticatedUser,
  input: CreateInventoryInput,
  meta: AuthRequestMeta,
) {
  assertOutletScope(auth, input.outletId);
  const logDate = parseUtcDateOnly(input.logDate);
  const opening = D(input.openingStock);
  const received = D(input.receivedQty ?? '0');
  const closing = D(input.closingStock);

  const totalAvailable = opening.plus(received);
  if (closing.gt(totalAvailable)) {
    throw new AppError(
      400,
      'Validation Error',
      `Closing stock (${closing.toFixed(3)}) cannot exceed total available stock (${totalAvailable.toFixed(3)}).`,
    );
  }
  const totalUsed = totalAvailable.minus(closing);

  return prisma.$transaction(
    async (tx) => {
      const [outlet, ingredient, existing] = await Promise.all([
        tx.outlet.findFirst({
          where: { id: input.outletId, deletedAt: null },
          select: { id: true, code: true, isActive: true },
        }),
        tx.ingredient.findFirst({
          where: { id: input.ingredientId, deletedAt: null },
          select: {
            id: true,
            code: true,
            baseUnit: true,
            currentUnitCost: true,
            defaultReorderLevel: true,
            isActive: true,
          },
        }),
        tx.dailyInventoryLog.findUnique({
          where: {
            logDate_outletId_ingredientId: {
              logDate,
              outletId: input.outletId,
              ingredientId: input.ingredientId,
            },
          },
          select: { id: true, recordCode: true },
        }),
      ]);

      if (!outlet) {
        throw new AppError(404, 'Not Found', 'Outlet not found.');
      }
      if (!outlet.isActive) {
        throw new AppError(400, 'Bad Request', 'Cannot record inventory for an inactive outlet.');
      }
      if (!ingredient) {
        throw new AppError(404, 'Not Found', 'Ingredient not found.');
      }
      if (!ingredient.isActive) {
        throw new AppError(
          400,
          'Bad Request',
          'Cannot record inventory for an inactive ingredient.',
        );
      }
      if (existing) {
        throw new AppError(
          409,
          'Conflict',
          `A daily inventory log (${existing.recordCode}) already exists for this outlet, ingredient, and date.`,
        );
      }

      // Lock existing balance row if present to avoid race conditions
      const lockedBalance = await lockStockBalance(tx, input.outletId, input.ingredientId);
      const isInitialPair = lockedBalance === null;
      const balanceBefore = lockedBalance ? D(lockedBalance.on_hand_qty) : D(0);
      const reservedQty = lockedBalance ? D(lockedBalance.reserved_qty) : D(0);

      // Compute expected final balance:
      // - Initial pair: balance starts at 0, so OPENING (+opening) + PURCHASE_RECEIPT (+received) - CONSUMPTION (-totalUsed) = closing
      // - Existing pair: do NOT re-post OPENING; balance changes by (+received - totalUsed)
      const openingDelta = isInitialPair ? opening : D(0);
      const projectedBalance = balanceBefore.plus(openingDelta).plus(received).minus(totalUsed);

      if (projectedBalance.lt(0)) {
        throw new AppError(
          400,
          'Insufficient Stock',
          `Recorded usage (${totalUsed.toFixed(3)}) would make on-hand stock negative (current balance: ${balanceBefore.toFixed(3)}, received: ${received.toFixed(3)}).`,
        );
      }
      if (projectedBalance.lt(reservedQty)) {
        throw new AppError(
          400,
          'Insufficient Stock',
          `Projected on-hand stock (${projectedBalance.toFixed(3)}) cannot be below reserved stock (${reservedQty.toFixed(3)}).`,
        );
      }

      // Effective reorder level
      const setting = await tx.outletIngredientSetting.findUnique({
        where: {
          outletId_ingredientId: {
            outletId: input.outletId,
            ingredientId: input.ingredientId,
          },
        },
        select: { reorderLevel: true },
      });
      const reorderLevel = setting?.reorderLevel ?? ingredient.defaultReorderLevel;

      // Aggregate any existing non-voided food waste events for the same (date, outlet, ingredient)
      const wasteAgg = await tx.foodWasteEvent.aggregate({
        where: {
          wasteDate: logDate,
          outletId: input.outletId,
          ingredientId: input.ingredientId,
          isVoided: false,
        },
        _sum: { wastedQty: true },
      });
      const wasteQty = wasteAgg._sum.wastedQty ?? D(0);
      const normalConsumption = totalUsed.minus(wasteQty);
      const status = computeInventoryStatus(closing, totalAvailable, normalConsumption, reorderLevel);

      const recordCode = await generateNextRecordCode(tx);

      const created = await tx.dailyInventoryLog.create({
        data: {
          recordCode,
          logDate,
          outletId: input.outletId,
          ingredientId: input.ingredientId,
          unitSnapshot: ingredient.baseUnit,
          openingStock: opening,
          receivedQty: received,
          transferInQty: D(0),
          transferOutQty: D(0),
          adjustmentQty: D(0),
          totalAvailableQty: totalAvailable,
          closingStock: closing,
          totalUsedQty: totalUsed,
          wasteQty,
          normalConsumptionQty: normalConsumption,
          reorderLevelSnapshot: reorderLevel,
          unitCostSnapshot: ingredient.currentUnitCost,
          status,
          notes: input.notes?.trim() || null,
          recordedById: auth.id,
        },
        select: INVENTORY_LOG_SELECT,
      });

      // Reconcile any existing waste events for this day/outlet/ingredient (no double deduction)
      const reconStatus: WasteReconciliationStatus =
        status === 'CHECK_WASTE_GT_USED' ? 'CHECK_WASTE_GT_USED' : 'MATCHED';
      await tx.foodWasteEvent.updateMany({
        where: {
          wasteDate: logDate,
          outletId: input.outletId,
          ingredientId: input.ingredientId,
          isVoided: false,
        },
        data: {
          dailyInventoryLogId: created.id,
          reconciliationStatus: reconStatus,
        },
      });

      // Append stock movements sequentially (OPENING -> PURCHASE_RECEIPT -> CONSUMPTION)
      let runningBalance = balanceBefore;
      const postMovement = async (type: MovementType, delta: Prisma.Decimal, note: string) => {
        if (delta.isZero()) return;
        const movementCode = await generateNextMovementCode(tx);
        const before = runningBalance;
        const after = before.plus(delta);
        const totalCost = delta.abs().mul(ingredient.currentUnitCost).toDecimalPlaces(2);

        await tx.stockMovement.create({
          data: {
            movementCode,
            outletId: input.outletId,
            ingredientId: input.ingredientId,
            movementType: type,
            movementDate: logDate,
            quantityDelta: delta,
            unitSnapshot: ingredient.baseUnit,
            unitCostSnapshot: ingredient.currentUnitCost,
            totalCostSnapshot: totalCost,
            balanceBefore: before,
            balanceAfter: after,
            dailyInventoryLogId: created.id,
            notes: note,
            createdById: auth.id,
          },
        });
        runningBalance = after;
      };

      if (isInitialPair && opening.gt(0)) {
        await postMovement('OPENING', opening, `Opening balance (${recordCode})`);
      }
      if (received.gt(0)) {
        await postMovement('PURCHASE_RECEIPT', received, `Daily receipt (${recordCode})`);
      }
      if (totalUsed.gt(0)) {
        await postMovement(
          'CONSUMPTION',
          totalUsed.neg(),
          `Total daily usage incl. waste (${recordCode})`,
        );
      }

      // Upsert OutletStockBalance
      const now = new Date();
      if (lockedBalance) {
        await tx.outletStockBalance.update({
          where: { id: lockedBalance.id },
          data: {
            onHandQty: runningBalance,
            lastMovementAt: runningBalance.equals(balanceBefore) ? undefined : now,
            lastLogDate: logDate,
            version: { increment: 1 },
          },
        });
      } else {
        await tx.outletStockBalance.create({
          data: {
            outletId: input.outletId,
            ingredientId: input.ingredientId,
            onHandQty: runningBalance,
            reservedQty: D(0),
            lastMovementAt: runningBalance.gt(0) ? now : null,
            lastLogDate: logDate,
            version: 1,
          },
        });
      }

      // Record audit event
      await tx.auditLog.create({
        data: {
          actorUserId: auth.id,
          outletId: input.outletId,
          action: 'CREATE',
          entityType: 'DailyInventoryLog',
          entityId: created.id,
          newValues: {
            recordCode: created.recordCode,
            logDate: formatDateOnly(created.logDate),
            outletId: created.outletId,
            ingredientId: created.ingredientId,
            openingStock: created.openingStock.toFixed(3),
            receivedQty: created.receivedQty.toFixed(3),
            closingStock: created.closingStock.toFixed(3),
            totalUsedQty: created.totalUsedQty.toFixed(3),
            wasteQty: created.wasteQty.toFixed(3),
            normalConsumptionQty: created.normalConsumptionQty.toFixed(3),
            status: created.status,
            onHandAfter: runningBalance.toFixed(3),
          },
          ...toAuditMeta(meta),
        },
      });

      return serializeInventoryLog(created);
    },
    { maxWait: 10000, timeout: 30000 },
  );
}

export async function updateInventoryLog(
  auth: AuthenticatedUser,
  id: string,
  input: UpdateInventoryInput,
  meta: AuthRequestMeta,
) {
  return prisma.$transaction(
    async (tx) => {
      const existing = await tx.dailyInventoryLog.findUnique({
        where: { id },
        select: INVENTORY_LOG_SELECT,
      });

      if (!existing) {
        throw new AppError(404, 'Not Found', 'Daily inventory log not found.');
      }

      assertOutletScope(auth, existing.outletId);

      // Enforce confirmed V1 24-hour edit policy inside transaction
      const ageMs = Date.now() - existing.createdAt.getTime();
      const requiresApproval = existing.lockedAt !== null || ageMs > TWENTY_FOUR_HOURS_MS;
      const canApproveEdit = auth.permissions.includes('inventory:approve_edit');

      if (requiresApproval && !canApproveEdit) {
        throw forbiddenError(
          existing.lockedAt !== null
            ? 'This inventory log is locked and requires Central Admin approval to edit.'
            : 'Inventory logs older than 24 hours require Central Admin approval to edit.',
        );
      }

      const opening =
        input.openingStock !== undefined ? D(input.openingStock) : existing.openingStock;
      const received =
        input.receivedQty !== undefined ? D(input.receivedQty) : existing.receivedQty;
      const closing =
        input.closingStock !== undefined ? D(input.closingStock) : existing.closingStock;

      const totalAvailable = opening
        .plus(received)
        .plus(existing.transferInQty)
        .minus(existing.transferOutQty)
        .plus(existing.adjustmentQty);

      if (closing.gt(totalAvailable)) {
        throw new AppError(
          400,
          'Validation Error',
          `Closing stock (${closing.toFixed(3)}) cannot exceed total available stock (${totalAvailable.toFixed(3)}).`,
        );
      }

      const totalUsed = totalAvailable.minus(closing);

      // Check waste events for current (date, outlet, ingredient)
      const wasteAgg = await tx.foodWasteEvent.aggregate({
        where: {
          wasteDate: existing.logDate,
          outletId: existing.outletId,
          ingredientId: existing.ingredientId,
          isVoided: false,
        },
        _sum: { wastedQty: true },
      });
      const wasteQty = wasteAgg._sum.wastedQty ?? D(0);
      const normalConsumption = totalUsed.minus(wasteQty);
      const status = computeInventoryStatus(
        closing,
        totalAvailable,
        normalConsumption,
        existing.reorderLevelSnapshot,
      );

      // Compute exact signed balance delta based on whether this log originally posted an OPENING movement
      const openingMovement = await tx.stockMovement.findFirst({
        where: { dailyInventoryLogId: id, movementType: 'OPENING' },
        select: { id: true },
      });
      const deltaOpening = openingMovement ? opening.minus(existing.openingStock) : D(0);
      const deltaReceived = received.minus(existing.receivedQty);
      const deltaUsed = totalUsed.minus(existing.totalUsedQty);
      const netDelta = deltaOpening.plus(deltaReceived).minus(deltaUsed);

      const lockedBalance = await lockStockBalance(tx, existing.outletId, existing.ingredientId);
      const balanceBefore = lockedBalance ? D(lockedBalance.on_hand_qty) : D(0);
      const reservedQty = lockedBalance ? D(lockedBalance.reserved_qty) : D(0);
      const balanceAfter = balanceBefore.plus(netDelta);

      if (balanceAfter.lt(0)) {
        throw new AppError(
          400,
          'Insufficient Stock',
          `This update would make on-hand stock negative (current balance: ${balanceBefore.toFixed(3)}, adjustment: ${netDelta.toFixed(3)}).`,
        );
      }
      if (balanceAfter.lt(reservedQty)) {
        throw new AppError(
          400,
          'Insufficient Stock',
          `Updated on-hand stock (${balanceAfter.toFixed(3)}) cannot be below reserved stock (${reservedQty.toFixed(3)}).`,
        );
      }

      const now = new Date();
      const updated = await tx.dailyInventoryLog.update({
        where: { id },
        data: {
          openingStock: opening,
          receivedQty: received,
          totalAvailableQty: totalAvailable,
          closingStock: closing,
          totalUsedQty: totalUsed,
          wasteQty,
          normalConsumptionQty: normalConsumption,
          status,
          ...(input.notes !== undefined ? { notes: input.notes?.trim() || null } : {}),
          revision: { increment: 1 },
          ...(requiresApproval && canApproveEdit
            ? { editApprovedById: auth.id, editApprovedAt: now }
            : {}),
        },
        select: INVENTORY_LOG_SELECT,
      });

      // Keep waste reconciliation statuses in sync
      const reconStatus: WasteReconciliationStatus =
        status === 'CHECK_WASTE_GT_USED' ? 'CHECK_WASTE_GT_USED' : 'MATCHED';
      await tx.foodWasteEvent.updateMany({
        where: {
          wasteDate: existing.logDate,
          outletId: existing.outletId,
          ingredientId: existing.ingredientId,
          isVoided: false,
        },
        data: {
          dailyInventoryLogId: updated.id,
          reconciliationStatus: reconStatus,
        },
      });

      // Append single CORRECTION_REVERSAL movement if balance changed
      if (!netDelta.isZero()) {
        const movementCode = await generateNextMovementCode(tx);
        const totalCost = netDelta.abs().mul(existing.unitCostSnapshot).toDecimalPlaces(2);

        await tx.stockMovement.create({
          data: {
            movementCode,
            outletId: existing.outletId,
            ingredientId: existing.ingredientId,
            movementType: 'CORRECTION_REVERSAL',
            movementDate: existing.logDate,
            quantityDelta: netDelta,
            unitSnapshot: existing.unitSnapshot,
            unitCostSnapshot: existing.unitCostSnapshot,
            totalCostSnapshot: totalCost,
            balanceBefore,
            balanceAfter,
            dailyInventoryLogId: updated.id,
            notes: `Edit revision #${updated.revision} (${updated.recordCode})`,
            createdById: auth.id,
          },
        });

        if (lockedBalance) {
          await tx.outletStockBalance.update({
            where: { id: lockedBalance.id },
            data: {
              onHandQty: balanceAfter,
              lastMovementAt: now,
              version: { increment: 1 },
            },
          });
        } else {
          await tx.outletStockBalance.create({
            data: {
              outletId: existing.outletId,
              ingredientId: existing.ingredientId,
              onHandQty: balanceAfter,
              reservedQty: D(0),
              lastMovementAt: now,
              lastLogDate: existing.logDate,
              version: 1,
            },
          });
        }
      }

      await tx.auditLog.create({
        data: {
          actorUserId: auth.id,
          outletId: updated.outletId,
          action: 'UPDATE',
          entityType: 'DailyInventoryLog',
          entityId: updated.id,
          oldValues: {
            recordCode: existing.recordCode,
            openingStock: existing.openingStock.toFixed(3),
            receivedQty: existing.receivedQty.toFixed(3),
            closingStock: existing.closingStock.toFixed(3),
            totalUsedQty: existing.totalUsedQty.toFixed(3),
            wasteQty: existing.wasteQty.toFixed(3),
            normalConsumptionQty: existing.normalConsumptionQty.toFixed(3),
            status: existing.status,
            revision: existing.revision,
            notes: existing.notes,
          },
          newValues: {
            recordCode: updated.recordCode,
            openingStock: updated.openingStock.toFixed(3),
            receivedQty: updated.receivedQty.toFixed(3),
            closingStock: updated.closingStock.toFixed(3),
            totalUsedQty: updated.totalUsedQty.toFixed(3),
            wasteQty: updated.wasteQty.toFixed(3),
            normalConsumptionQty: updated.normalConsumptionQty.toFixed(3),
            status: updated.status,
            revision: updated.revision,
            notes: updated.notes,
            balanceDelta: netDelta.toFixed(3),
            onHandAfter: balanceAfter.toFixed(3),
          },
          ...toAuditMeta(meta),
        },
      });

      return serializeInventoryLog(updated);
    },
    { maxWait: 10000, timeout: 30000 },
  );
}
