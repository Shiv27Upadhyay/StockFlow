import { Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import { getAllowedOutletIds } from '../middleware/auth.js';
import type { AuthenticatedUser } from '../types/auth.js';
import { forbiddenError } from '../utils/appError.js';
import { parseUtcDateOnly } from '../utils/validation.js';

const D = (v: string | number | Prisma.Decimal) => new Prisma.Decimal(v);

export interface DashboardQuery {
  outletId?: string;
  startDate?: string;
  endDate?: string;
}

function formatDateOnly(date: Date): string {
  return date.toISOString().slice(0, 10);
}

function getDefaultDateRange(): { startDate: string; endDate: string } {
  const end = new Date();
  const start = new Date(Date.UTC(end.getUTCFullYear(), end.getUTCMonth(), end.getUTCDate() - 30));
  return {
    startDate: formatDateOnly(start),
    endDate: formatDateOnly(end),
  };
}

function assertOutletScope(auth: AuthenticatedUser, outletId: string): void {
  const allowedIds = getAllowedOutletIds(auth);
  if (allowedIds !== 'ALL' && !allowedIds.includes(outletId)) {
    throw forbiddenError('You do not have access to this outlet.');
  }
}

export async function getDashboardAnalytics(auth: AuthenticatedUser, query: DashboardQuery) {
  const allowedIds = getAllowedOutletIds(auth);
  if (query.outletId) {
    assertOutletScope(auth, query.outletId);
  }

  const defaults = getDefaultDateRange();
  const startDateStr = query.startDate ?? defaults.startDate;
  const endDateStr = query.endDate ?? defaults.endDate;
  const startDate = parseUtcDateOnly(startDateStr);
  const endDate = parseUtcDateOnly(endDateStr);

  // If scoped user has zero assigned outlets, return safe empty dashboard payload
  if (allowedIds !== 'ALL' && allowedIds.length === 0) {
    return {
      filters: {
        outletId: query.outletId ?? null,
        startDate: startDateStr,
        endDate: endDateStr,
      },
      overview: {
        activeOutlets: 0,
        activeIngredients: 0,
        totalInventoryValue: '0.00',
        lowStockCount: 0,
        outOfStockCount: 0,
        totalLogsInPeriod: 0,
        dataAlertCount: 0,
      },
      inventory: {
        totalOpeningQty: '0.000',
        totalReceivedQty: '0.000',
        totalUsedQty: '0.000',
        totalNormalConsumptionQty: '0.000',
        totalWasteQty: '0.000',
        totalClosingQty: '0.000',
        dailyTrend: [],
      },
      waste: {
        totalRecords: 0,
        totalWastedQty: '0.000',
        totalEstimatedCost: '0.00',
        byReason: [],
        wasteTrend: [],
      },
      byOutlet: [],
      alerts: {
        lowStock: [],
        outOfStock: [],
      },
      recentActivity: {
        movements: [],
        inventoryLogs: [],
        wasteEvents: [],
      },
    };
  }

  const outletWhere: Prisma.OutletWhereInput = {
    deletedAt: null,
    isActive: true,
    ...(query.outletId
      ? { id: query.outletId }
      : allowedIds !== 'ALL'
        ? { id: { in: allowedIds } }
        : {}),
  };

  const outletScopeFilter = query.outletId
    ? { outletId: query.outletId }
    : allowedIds !== 'ALL'
      ? { outletId: { in: allowedIds } }
      : {};

  const [
    activeOutlets,
    activeIngredients,
    stockBalances,
    outletSettings,
    activeCosts,
    periodLogs,
    periodWasteEvents,
    recentMovements,
    recentInventoryLogs,
    recentWasteEvents,
  ] = await Promise.all([
    prisma.outlet.count({ where: outletWhere }),
    prisma.ingredient.count({ where: { deletedAt: null, isActive: true } }),
    prisma.outletStockBalance.findMany({
      where: {
        ...outletScopeFilter,
        outlet: { deletedAt: null, isActive: true },
        ingredient: { deletedAt: null, isActive: true },
      },
      select: {
        outletId: true,
        ingredientId: true,
        onHandQty: true,
        reservedQty: true,
        lastLogDate: true,
        outlet: { select: { id: true, code: true, name: true } },
        ingredient: {
          select: {
            id: true,
            code: true,
            name: true,
            baseUnit: true,
            currentUnitCost: true,
            defaultReorderLevel: true,
          },
        },
      },
    }),
    prisma.outletIngredientSetting.findMany({
      where: outletScopeFilter,
      select: { outletId: true, ingredientId: true, reorderLevel: true },
    }),
    prisma.ingredientCostHistory.findMany({
      where: { effectiveTo: null },
      select: { ingredientId: true, outletId: true, unitCost: true },
    }),
    prisma.dailyInventoryLog.findMany({
      where: {
        ...outletScopeFilter,
        logDate: { gte: startDate, lte: endDate },
      },
      select: {
        logDate: true,
        outletId: true,
        openingStock: true,
        receivedQty: true,
        totalUsedQty: true,
        normalConsumptionQty: true,
        wasteQty: true,
        closingStock: true,
        status: true,
        outlet: { select: { id: true, code: true, name: true } },
      },
      orderBy: { logDate: 'asc' },
    }),
    prisma.foodWasteEvent.findMany({
      where: {
        ...outletScopeFilter,
        isVoided: false,
        wasteDate: { gte: startDate, lte: endDate },
      },
      select: {
        wasteDate: true,
        outletId: true,
        wastedQty: true,
        estimatedCost: true,
        wasteReason: { select: { id: true, code: true, label: true } },
        outlet: { select: { id: true, code: true, name: true } },
      },
      orderBy: { wasteDate: 'asc' },
    }),
    prisma.stockMovement.findMany({
      where: outletScopeFilter,
      orderBy: { createdAt: 'desc' },
      take: 8,
      select: {
        id: true,
        movementCode: true,
        movementType: true,
        movementDate: true,
        quantityDelta: true,
        unitSnapshot: true,
        balanceAfter: true,
        outlet: { select: { code: true, name: true } },
        ingredient: { select: { code: true, name: true } },
      },
    }),
    prisma.dailyInventoryLog.findMany({
      where: outletScopeFilter,
      orderBy: [{ logDate: 'desc' }, { createdAt: 'desc' }],
      take: 8,
      select: {
        id: true,
        recordCode: true,
        logDate: true,
        totalUsedQty: true,
        closingStock: true,
        unitSnapshot: true,
        status: true,
        outlet: { select: { code: true, name: true } },
        ingredient: { select: { code: true, name: true } },
      },
    }),
    prisma.foodWasteEvent.findMany({
      where: {
        ...outletScopeFilter,
        isVoided: false,
      },
      orderBy: [{ wasteDate: 'desc' }, { createdAt: 'desc' }],
      take: 8,
      select: {
        id: true,
        wasteCode: true,
        wasteDate: true,
        wastedQty: true,
        unitSnapshot: true,
        estimatedCost: true,
        reconciliationStatus: true,
        outlet: { select: { code: true, name: true } },
        ingredient: { select: { code: true, name: true } },
        wasteReason: { select: { label: true } },
      },
    }),
  ]);

  // Build lookup maps for effective reorder level and effective unit cost
  const reorderMap = new Map<string, Prisma.Decimal>();
  for (const s of outletSettings) {
    reorderMap.set(`${s.outletId}|${s.ingredientId}`, s.reorderLevel);
  }

  const globalCostMap = new Map<string, Prisma.Decimal>();
  const outletCostMap = new Map<string, Prisma.Decimal>();
  for (const c of activeCosts) {
    if (c.outletId === null) {
      globalCostMap.set(c.ingredientId, c.unitCost);
    } else {
      outletCostMap.set(`${c.outletId}|${c.ingredientId}`, c.unitCost);
    }
  }

  // Evaluate inventory value and current stock alerts from OutletStockBalance
  let totalInventoryValue = D(0);
  const lowStockAlerts: Array<{
    outletId: string;
    outletCode: string;
    outletName: string;
    ingredientId: string;
    ingredientCode: string;
    ingredientName: string;
    baseUnit: string;
    onHandQty: string;
    reorderLevel: string;
    ratio: number;
  }> = [];
  const outOfStockAlerts: Array<{
    outletId: string;
    outletCode: string;
    outletName: string;
    ingredientId: string;
    ingredientCode: string;
    ingredientName: string;
    baseUnit: string;
    onHandQty: string;
    reorderLevel: string;
  }> = [];

  for (const bal of stockBalances) {
    const pairKey = `${bal.outletId}|${bal.ingredientId}`;
    const effectiveCost =
      outletCostMap.get(pairKey) ??
      globalCostMap.get(bal.ingredientId) ??
      bal.ingredient.currentUnitCost;
    const effectiveReorder = reorderMap.get(pairKey) ?? bal.ingredient.defaultReorderLevel;

    if (bal.onHandQty.gt(0) && effectiveCost.gt(0)) {
      totalInventoryValue = totalInventoryValue.plus(bal.onHandQty.mul(effectiveCost));
    }

    if (bal.onHandQty.lte(0)) {
      outOfStockAlerts.push({
        outletId: bal.outlet.id,
        outletCode: bal.outlet.code,
        outletName: bal.outlet.name,
        ingredientId: bal.ingredient.id,
        ingredientCode: bal.ingredient.code,
        ingredientName: bal.ingredient.name,
        baseUnit: bal.ingredient.baseUnit,
        onHandQty: bal.onHandQty.toFixed(3),
        reorderLevel: effectiveReorder.toFixed(3),
      });
    } else if (bal.onHandQty.lte(effectiveReorder)) {
      const ratio = effectiveReorder.gt(0)
        ? bal.onHandQty.div(effectiveReorder).toNumber()
        : 1;
      lowStockAlerts.push({
        outletId: bal.outlet.id,
        outletCode: bal.outlet.code,
        outletName: bal.outlet.name,
        ingredientId: bal.ingredient.id,
        ingredientCode: bal.ingredient.code,
        ingredientName: bal.ingredient.name,
        baseUnit: bal.ingredient.baseUnit,
        onHandQty: bal.onHandQty.toFixed(3),
        reorderLevel: effectiveReorder.toFixed(3),
        ratio,
      });
    }
  }

  lowStockAlerts.sort((a, b) => a.ratio - b.ratio);

  // Aggregate daily inventory logs & daily trends (Excel parity — no waste double-count)
  let totalOpeningQty = D(0);
  let totalReceivedQty = D(0);
  let totalUsedQty = D(0);
  let totalNormalConsumptionQty = D(0);
  let totalWasteQtyFromLogs = D(0);
  let totalClosingQty = D(0);
  let dataAlertCount = 0;

  const dailyTrendMap = new Map<
    string,
    {
      date: string;
      totalUsedQty: Prisma.Decimal;
      normalConsumptionQty: Prisma.Decimal;
      wasteQty: Prisma.Decimal;
      totalReceivedQty: Prisma.Decimal;
      logCount: number;
    }
  >();

  const outletMetricsMap = new Map<
    string,
    {
      id: string;
      code: string;
      name: string;
      wasteCost: Prisma.Decimal;
      wasteQty: Prisma.Decimal;
      wasteCount: number;
      usedQty: Prisma.Decimal;
      logCount: number;
    }
  >();

  for (const log of periodLogs) {
    totalOpeningQty = totalOpeningQty.plus(log.openingStock);
    totalReceivedQty = totalReceivedQty.plus(log.receivedQty);
    totalUsedQty = totalUsedQty.plus(log.totalUsedQty);
    totalNormalConsumptionQty = totalNormalConsumptionQty.plus(log.normalConsumptionQty);
    totalWasteQtyFromLogs = totalWasteQtyFromLogs.plus(log.wasteQty);
    totalClosingQty = totalClosingQty.plus(log.closingStock);

    if (
      log.status === 'CHECK_CLOSING_GT_AVAIL' ||
      log.status === 'CHECK_WASTE_GT_USED' ||
      log.status === 'NEEDS_REVIEW'
    ) {
      dataAlertCount += 1;
    }

    const dayKey = formatDateOnly(log.logDate);
    const day = dailyTrendMap.get(dayKey) ?? {
      date: dayKey,
      totalUsedQty: D(0),
      normalConsumptionQty: D(0),
      wasteQty: D(0),
      totalReceivedQty: D(0),
      logCount: 0,
    };
    day.totalUsedQty = day.totalUsedQty.plus(log.totalUsedQty);
    day.normalConsumptionQty = day.normalConsumptionQty.plus(log.normalConsumptionQty);
    day.wasteQty = day.wasteQty.plus(log.wasteQty);
    day.totalReceivedQty = day.totalReceivedQty.plus(log.receivedQty);
    day.logCount += 1;
    dailyTrendMap.set(dayKey, day);

    const out = outletMetricsMap.get(log.outlet.id) ?? {
      id: log.outlet.id,
      code: log.outlet.code,
      name: log.outlet.name,
      wasteCost: D(0),
      wasteQty: D(0),
      wasteCount: 0,
      usedQty: D(0),
      logCount: 0,
    };
    out.usedQty = out.usedQty.plus(log.totalUsedQty);
    out.logCount += 1;
    outletMetricsMap.set(log.outlet.id, out);
  }

  // Aggregate non-voided food waste events & trends
  let totalWastedQty = D(0);
  let totalWasteCost = D(0);

  const reasonMap = new Map<
    string,
    { id: string; code: string; label: string; count: number; totalQty: Prisma.Decimal; totalCost: Prisma.Decimal }
  >();
  const wasteTrendMap = new Map<
    string,
    { date: string; totalCost: Prisma.Decimal; totalQty: Prisma.Decimal; count: number }
  >();

  for (const ev of periodWasteEvents) {
    totalWastedQty = totalWastedQty.plus(ev.wastedQty);
    totalWasteCost = totalWasteCost.plus(ev.estimatedCost);

    const r = reasonMap.get(ev.wasteReason.id) ?? {
      id: ev.wasteReason.id,
      code: ev.wasteReason.code,
      label: ev.wasteReason.label,
      count: 0,
      totalQty: D(0),
      totalCost: D(0),
    };
    r.count += 1;
    r.totalQty = r.totalQty.plus(ev.wastedQty);
    r.totalCost = r.totalCost.plus(ev.estimatedCost);
    reasonMap.set(ev.wasteReason.id, r);

    const dayKey = formatDateOnly(ev.wasteDate);
    const day = wasteTrendMap.get(dayKey) ?? {
      date: dayKey,
      totalCost: D(0),
      totalQty: D(0),
      count: 0,
    };
    day.totalCost = day.totalCost.plus(ev.estimatedCost);
    day.totalQty = day.totalQty.plus(ev.wastedQty);
    day.count += 1;
    wasteTrendMap.set(dayKey, day);

    const out = outletMetricsMap.get(ev.outlet.id) ?? {
      id: ev.outlet.id,
      code: ev.outlet.code,
      name: ev.outlet.name,
      wasteCost: D(0),
      wasteQty: D(0),
      wasteCount: 0,
      usedQty: D(0),
      logCount: 0,
    };
    out.wasteCost = out.wasteCost.plus(ev.estimatedCost);
    out.wasteQty = out.wasteQty.plus(ev.wastedQty);
    out.wasteCount += 1;
    outletMetricsMap.set(ev.outlet.id, out);
  }

  return {
    filters: {
      outletId: query.outletId ?? null,
      startDate: startDateStr,
      endDate: endDateStr,
    },
    overview: {
      activeOutlets,
      activeIngredients,
      totalInventoryValue: totalInventoryValue.toFixed(2),
      lowStockCount: lowStockAlerts.length,
      outOfStockCount: outOfStockAlerts.length,
      totalLogsInPeriod: periodLogs.length,
      dataAlertCount,
    },
    inventory: {
      totalOpeningQty: totalOpeningQty.toFixed(3),
      totalReceivedQty: totalReceivedQty.toFixed(3),
      totalUsedQty: totalUsedQty.toFixed(3),
      totalNormalConsumptionQty: totalNormalConsumptionQty.toFixed(3),
      totalWasteQty: totalWasteQtyFromLogs.toFixed(3),
      totalClosingQty: totalClosingQty.toFixed(3),
      dailyTrend: Array.from(dailyTrendMap.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
          date: d.date,
          totalUsedQty: Number(d.totalUsedQty.toFixed(3)),
          normalConsumptionQty: Number(d.normalConsumptionQty.toFixed(3)),
          wasteQty: Number(d.wasteQty.toFixed(3)),
          totalReceivedQty: Number(d.totalReceivedQty.toFixed(3)),
          logCount: d.logCount,
        })),
    },
    waste: {
      totalRecords: periodWasteEvents.length,
      totalWastedQty: totalWastedQty.toFixed(3),
      totalEstimatedCost: totalWasteCost.toFixed(2),
      byReason: Array.from(reasonMap.values())
        .sort((a, b) => b.totalCost.cmp(a.totalCost))
        .map((r) => ({
          id: r.id,
          code: r.code,
          label: r.label,
          count: r.count,
          totalQty: Number(r.totalQty.toFixed(3)),
          totalCost: Number(r.totalCost.toFixed(2)),
        })),
      wasteTrend: Array.from(wasteTrendMap.values())
        .sort((a, b) => a.date.localeCompare(b.date))
        .map((d) => ({
          date: d.date,
          totalCost: Number(d.totalCost.toFixed(2)),
          totalQty: Number(d.totalQty.toFixed(3)),
          count: d.count,
        })),
    },
    byOutlet: Array.from(outletMetricsMap.values())
      .sort((a, b) => b.wasteCost.cmp(a.wasteCost))
      .map((o) => ({
        id: o.id,
        code: o.code,
        name: o.name,
        wasteCost: Number(o.wasteCost.toFixed(2)),
        wasteQty: Number(o.wasteQty.toFixed(3)),
        wasteCount: o.wasteCount,
        usedQty: Number(o.usedQty.toFixed(3)),
        logCount: o.logCount,
      })),
    alerts: {
      lowStock: lowStockAlerts.slice(0, 20).map(({ ratio: _ratio, ...rest }) => rest),
      outOfStock: outOfStockAlerts.slice(0, 20),
    },
    recentActivity: {
      movements: recentMovements.map((m) => ({
        id: m.id,
        movementCode: m.movementCode,
        movementType: m.movementType,
        movementDate: formatDateOnly(m.movementDate),
        quantityDelta: m.quantityDelta.toFixed(3),
        unitSnapshot: m.unitSnapshot,
        balanceAfter: m.balanceAfter.toFixed(3),
        outletCode: m.outlet.code,
        ingredientName: m.ingredient.name,
      })),
      inventoryLogs: recentInventoryLogs.map((l) => ({
        id: l.id,
        recordCode: l.recordCode,
        logDate: formatDateOnly(l.logDate),
        totalUsedQty: l.totalUsedQty.toFixed(3),
        closingStock: l.closingStock.toFixed(3),
        unitSnapshot: l.unitSnapshot,
        status: l.status,
        outletCode: l.outlet.code,
        ingredientName: l.ingredient.name,
      })),
      wasteEvents: recentWasteEvents.map((w) => ({
        id: w.id,
        wasteCode: w.wasteCode,
        wasteDate: formatDateOnly(w.wasteDate),
        wastedQty: w.wastedQty.toFixed(3),
        unitSnapshot: w.unitSnapshot,
        estimatedCost: w.estimatedCost.toFixed(2),
        reconciliationStatus: w.reconciliationStatus,
        outletCode: w.outlet.code,
        ingredientName: w.ingredient.name,
        reasonLabel: w.wasteReason.label,
      })),
    },
  };
}
