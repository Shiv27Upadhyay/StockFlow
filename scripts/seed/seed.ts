/**
 * Idempotent StockFlow database seed script.
 * Seeds in strict foreign-key dependency order using the verified Task 3 baseline.
 *
 * Security:
 *   - Never hardcodes passwords or prints secrets/connection strings.
 *   - Initial admin user is only created when SEED_ADMIN_PASSWORD is set in env.
 *
 * Business rule:
 *   - Waste is part of total_used_qty (CONSUMPTION), NOT a separate stock deduction.
 */

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';
import {
  PrismaClient,
  Prisma,
  type InventoryLogStatus,
  type MovementType,
  type WasteReconciliationStatus,
} from '@prisma/client';
import {
  SEED_CATEGORIES,
  SEED_INGREDIENTS,
  SEED_INVENTORY_LOGS,
  SEED_OUTLETS,
  SEED_WASTE_EVENTS,
  SEED_WASTE_REASONS,
} from './baseline-data.js';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);
const projectRoot = path.resolve(__dirname, '../..');

function loadEnvFile(filePath: string): void {
  if (!fs.existsSync(filePath)) return;
  const content = fs.readFileSync(filePath, 'utf8');
  for (const rawLine of content.split(/\r?\n/)) {
    const line = rawLine.trim();
    if (!line || line.startsWith('#')) continue;
    const normalized = line.startsWith('export ') ? line.slice(7).trim() : line;
    const eqIndex = normalized.indexOf('=');
    if (eqIndex <= 0) continue;
    const key = normalized.slice(0, eqIndex).trim();
    if (!key || Object.prototype.hasOwnProperty.call(process.env, key)) continue;
    let value = normalized.slice(eqIndex + 1).trim();
    if (
      (value.startsWith('"') && value.endsWith('"')) ||
      (value.startsWith("'") && value.endsWith("'"))
    ) {
      value = value.slice(1, -1);
    }
    process.env[key] = value;
  }
}

loadEnvFile(path.join(projectRoot, '.env.local'));
loadEnvFile(path.join(projectRoot, '.env'));

const prisma = new PrismaClient();
const D = (v: string | number | Prisma.Decimal) => new Prisma.Decimal(v);
const toUtcDate = (isoDay: string) => new Date(`${isoDay}T00:00:00.000Z`);

function hashPassword(password: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(password, salt, 64).toString('hex');
  return `scrypt$${salt}$${derived}`;
}

const ROLE_DEFS = [
  {
    code: 'CENTRAL_ADMIN',
    name: 'Central Admin',
    description: 'Global administration across all cloud-kitchen outlets.',
    isGlobalScope: true,
    isSystem: true,
  },
  {
    code: 'OUTLET_MANAGER',
    name: 'Outlet Manager',
    description: 'Manages inventory, waste, adjustments, POs, and transfers for assigned outlets.',
    isGlobalScope: false,
    isSystem: true,
  },
  {
    code: 'KITCHEN_STAFF',
    name: 'Kitchen Staff',
    description: 'Records daily stock counts and food waste events for assigned outlets.',
    isGlobalScope: false,
    isSystem: true,
  },
] as const;

const PERMISSION_DEFS = [
  { key: 'outlets:read', module: 'outlets', description: 'View outlets' },
  { key: 'outlets:manage', module: 'outlets', description: 'Create/update/deactivate outlets' },
  { key: 'ingredients:read', module: 'ingredients', description: 'View ingredients and categories' },
  { key: 'ingredients:manage', module: 'ingredients', description: 'Manage ingredients, costs, and reorder levels' },
  { key: 'inventory:read', module: 'inventory', description: 'View daily inventory logs and balances' },
  { key: 'inventory:write', module: 'inventory', description: 'Create and edit recent (<=24h) daily inventory logs' },
  { key: 'inventory:approve_edit', module: 'inventory', description: 'Approve edits to locked (>24h) daily inventory logs' },
  { key: 'adjustments:create', module: 'inventory', description: 'Create manual stock adjustments' },
  { key: 'waste:read', module: 'waste', description: 'View food waste events' },
  { key: 'waste:create', module: 'waste', description: 'Log food waste events' },
  { key: 'waste:void', module: 'waste', description: 'Void food waste events with reason' },
  { key: 'po:read', module: 'purchasing', description: 'View purchase orders and receipts' },
  { key: 'po:create', module: 'purchasing', description: 'Create and amend purchase orders' },
  { key: 'po:approve', module: 'purchasing', description: 'Approve purchase orders' },
  { key: 'po:receive', module: 'purchasing', description: 'Post goods receipts against POs' },
  { key: 'transfer:read', module: 'transfers', description: 'View stock transfers' },
  { key: 'transfer:request', module: 'transfers', description: 'Request inter-outlet stock transfers' },
  { key: 'transfer:approve', module: 'transfers', description: 'Approve or reject stock transfers' },
  { key: 'transfer:dispatch', module: 'transfers', description: 'Dispatch approved stock transfers' },
  { key: 'transfer:receive', module: 'transfers', description: 'Receive dispatched stock transfers' },
  { key: 'users:manage', module: 'access', description: 'Manage users, roles, and outlet assignments' },
  { key: 'audit:read', module: 'audit', description: 'View audit logs' },
  { key: 'notifications:read', module: 'notifications', description: 'View in-app notifications' },
] as const;

const ROLE_PERMISSION_KEYS: Record<string, string[]> = {
  CENTRAL_ADMIN: PERMISSION_DEFS.map((p) => p.key),
  OUTLET_MANAGER: [
    'outlets:read',
    'ingredients:read',
    'inventory:read',
    'inventory:write',
    'adjustments:create',
    'waste:read',
    'waste:create',
    'waste:void',
    'po:read',
    'po:create',
    'po:receive',
    'transfer:read',
    'transfer:request',
    'transfer:dispatch',
    'transfer:receive',
    'audit:read',
    'notifications:read',
  ],
  KITCHEN_STAFF: [
    'outlets:read',
    'ingredients:read',
    'inventory:read',
    'inventory:write',
    'waste:read',
    'waste:create',
    'notifications:read',
  ],
};

function computeInventoryStatus(
  closingStock: Prisma.Decimal,
  totalAvailable: Prisma.Decimal,
  normalConsumption: Prisma.Decimal,
  reorderLevel: Prisma.Decimal,
): InventoryLogStatus {
  if (closingStock.gt(totalAvailable)) return 'CHECK_CLOSING_GT_AVAIL';
  if (normalConsumption.lt(0)) return 'CHECK_WASTE_GT_USED';
  if (closingStock.lte(reorderLevel)) return 'LOW_STOCK';
  return 'OK';
}

async function seed(): Promise<void> {
  // 1. Roles
  const roleByCode = new Map<string, string>();
  for (const r of ROLE_DEFS) {
    const row = await prisma.role.upsert({
      where: { code: r.code },
      update: { name: r.name, description: r.description, isGlobalScope: r.isGlobalScope },
      create: { ...r },
    });
    roleByCode.set(r.code, row.id);
  }

  // 2. Permissions & Role-Permission mappings
  const permByKey = new Map<string, string>();
  for (const p of PERMISSION_DEFS) {
    const row = await prisma.permission.upsert({
      where: { key: p.key },
      update: { module: p.module, description: p.description },
      create: { ...p },
    });
    permByKey.set(p.key, row.id);
  }

  for (const [roleCode, keys] of Object.entries(ROLE_PERMISSION_KEYS)) {
    const roleId = roleByCode.get(roleCode)!;
    for (const key of keys) {
      const permissionId = permByKey.get(key)!;
      await prisma.rolePermission.upsert({
        where: { roleId_permissionId: { roleId, permissionId } },
        update: {},
        create: { roleId, permissionId },
      });
    }
  }

  // 3. Ingredient categories
  const categoryByCode = new Map<string, string>();
  for (const c of SEED_CATEGORIES) {
    const row = await prisma.ingredientCategory.upsert({
      where: { code: c.code },
      update: { name: c.name, sortOrder: c.sortOrder, isActive: true },
      create: { code: c.code, name: c.name, sortOrder: c.sortOrder, isActive: true },
    });
    categoryByCode.set(c.code, row.id);
  }

  // 4. Outlets
  const outletByCode = new Map<string, string>();
  for (const o of SEED_OUTLETS) {
    const row = await prisma.outlet.upsert({
      where: { code: o.code },
      update: {
        name: o.name,
        cityZone: o.cityZone,
        managerName: o.managerName,
        contactInfo: o.contactInfo,
        isActive: o.isActive,
      },
      create: { ...o },
    });
    outletByCode.set(o.code, row.id);
  }

  // 5. Ingredients & initial global cost history
  const ingredientByCode = new Map<
    string,
    { id: string; baseUnit: (typeof SEED_INGREDIENTS)[number]['baseUnit']; cost: Prisma.Decimal; reorder: Prisma.Decimal }
  >();
  for (const ing of SEED_INGREDIENTS) {
    const categoryId = categoryByCode.get(ing.categoryCode)!;
    const row = await prisma.ingredient.upsert({
      where: { code: ing.code },
      update: {
        name: ing.name,
        categoryId,
        currentUnitCost: D(ing.currentUnitCost),
        defaultReorderLevel: D(ing.defaultReorderLevel),
        isActive: ing.isActive,
      },
      create: {
        code: ing.code,
        name: ing.name,
        categoryId,
        baseUnit: ing.baseUnit,
        currentUnitCost: D(ing.currentUnitCost),
        defaultReorderLevel: D(ing.defaultReorderLevel),
        isActive: ing.isActive,
      },
    });
    ingredientByCode.set(ing.code, {
      id: row.id,
      baseUnit: row.baseUnit,
      cost: D(ing.currentUnitCost),
      reorder: D(ing.defaultReorderLevel),
    });

    const existingActiveCost = await prisma.ingredientCostHistory.findFirst({
      where: { ingredientId: row.id, outletId: null, effectiveTo: null },
    });
    if (!existingActiveCost) {
      await prisma.ingredientCostHistory.create({
        data: {
          ingredientId: row.id,
          outletId: null,
          unitCost: D(ing.currentUnitCost),
          currency: 'INR',
          effectiveFrom: toUtcDate('2026-12-01'),
          source: 'SEED',
          reason: 'Initial verified Task 3 baseline cost',
        },
      });
    }
  }

  // 6. Optional initial admin user (env-provided password only; never hardcoded)
  const adminEmail = (process.env.SEED_ADMIN_EMAIL ?? '').trim().toLowerCase();
  const adminName = (process.env.SEED_ADMIN_NAME ?? 'StockFlow Central Admin').trim();
  const adminPassword = process.env.SEED_ADMIN_PASSWORD ?? '';
  let adminUserId: string | null = null;

  if (adminEmail && adminPassword) {
    const existingAdmin = await prisma.user.findUnique({ where: { email: adminEmail } });
    if (existingAdmin) {
      adminUserId = existingAdmin.id;
    } else {
      const created = await prisma.user.create({
        data: {
          employeeCode: 'EMP-001',
          fullName: adminName,
          email: adminEmail,
          passwordHash: hashPassword(adminPassword),
          roleId: roleByCode.get('CENTRAL_ADMIN')!,
          isActive: true,
        },
      });
      adminUserId = created.id;
      console.log('Seeded initial CENTRAL_ADMIN user from environment variables.');
    }
  } else {
    console.log('Skipped initial admin user creation (SEED_ADMIN_EMAIL / SEED_ADMIN_PASSWORD not set).');
  }

  // 7. Waste reasons
  const reasonByCode = new Map<string, string>();
  for (const r of SEED_WASTE_REASONS) {
    const row = await prisma.wasteReason.upsert({
      where: { code: r.code },
      update: { label: r.label, sortOrder: r.sortOrder, isActive: true },
      create: { code: r.code, label: r.label, sortOrder: r.sortOrder, isActive: true },
    });
    reasonByCode.set(r.code, row.id);
  }

  // Pre-aggregate waste qty by (date | outlet | ingredient)
  const wasteSumByKey = new Map<string, Prisma.Decimal>();
  for (const w of SEED_WASTE_EVENTS) {
    const key = `${w.wasteDate}|${w.outletCode}|${w.ingredientCode}`;
    const prev = wasteSumByKey.get(key) ?? D(0);
    wasteSumByKey.set(key, prev.plus(D(w.wastedQty)));
  }

  // 8–11. Settings, daily inventory logs, balances, movements & waste events in a transaction
  await prisma.$transaction(
    async (tx) => {
      // 8. Outlet ingredient settings (only for pairs tracked in the baseline)
      const seenPairs = new Set<string>();
      for (const log of SEED_INVENTORY_LOGS) {
        const pairKey = `${log.outletCode}|${log.ingredientCode}`;
        if (seenPairs.has(pairKey)) continue;
        seenPairs.add(pairKey);
        const outletId = outletByCode.get(log.outletCode)!;
        const ing = ingredientByCode.get(log.ingredientCode)!;
        await tx.outletIngredientSetting.upsert({
          where: { outletId_ingredientId: { outletId, ingredientId: ing.id } },
          update: {},
          create: {
            outletId,
            ingredientId: ing.id,
            reorderLevel: ing.reorder,
            isTracked: true,
            updatedById: adminUserId,
          },
        });
      }

      // 9. Daily inventory logs
      const logIdByKey = new Map<string, { id: string; status: InventoryLogStatus }>();
      for (const log of SEED_INVENTORY_LOGS) {
        const outletId = outletByCode.get(log.outletCode)!;
        const ing = ingredientByCode.get(log.ingredientCode)!;
        const key = `${log.logDate}|${log.outletCode}|${log.ingredientCode}`;
        const opening = D(log.openingStock);
        const received = D(log.receivedQty);
        const closing = D(log.closingStock);
        const totalAvailable = opening.plus(received);
        const totalUsed = totalAvailable.minus(closing);
        const wasteQty = wasteSumByKey.get(key) ?? D(0);
        const normalConsumption = totalUsed.minus(wasteQty);
        const status = computeInventoryStatus(closing, totalAvailable, normalConsumption, ing.reorder);

        const row = await tx.dailyInventoryLog.upsert({
          where: {
            logDate_outletId_ingredientId: {
              logDate: toUtcDate(log.logDate),
              outletId,
              ingredientId: ing.id,
            },
          },
          update: {},
          create: {
            recordCode: log.recordCode,
            logDate: toUtcDate(log.logDate),
            outletId,
            ingredientId: ing.id,
            unitSnapshot: ing.baseUnit,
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
            reorderLevelSnapshot: ing.reorder,
            unitCostSnapshot: ing.cost,
            status,
            notes: log.notes,
            recordedById: adminUserId,
          },
        });
        logIdByKey.set(key, { id: row.id, status: row.status });
      }

      // 10. Stock movements & outlet stock balances (idempotent by deterministic movementCode)
      // Group logs by (outletCode|ingredientCode) ordered by logDate ASC.
      // IMPORTANT: Waste is ALREADY inside totalUsedQty (CONSUMPTION) — never deduct waste separately.
      const logsByPair = new Map<string, typeof SEED_INVENTORY_LOGS>();
      for (const log of SEED_INVENTORY_LOGS) {
        const pairKey = `${log.outletCode}|${log.ingredientCode}`;
        const list = logsByPair.get(pairKey) ?? [];
        list.push(log);
        logsByPair.set(pairKey, list);
      }

      let movementSeq = 1;
      for (const [pairKey, logs] of Array.from(logsByPair.entries()).sort(([a], [b]) => a.localeCompare(b))) {
        logs.sort((a, b) => a.logDate.localeCompare(b.logDate));
        const [outletCode, ingredientCode] = pairKey.split('|');
        const outletId = outletByCode.get(outletCode)!;
        const ing = ingredientByCode.get(ingredientCode)!;

        let balance = D(0);
        let lastDate = toUtcDate(logs[0].logDate);

        for (let i = 0; i < logs.length; i++) {
          const log = logs[i];
          const logDate = toUtcDate(log.logDate);
          const logRef = logIdByKey.get(`${log.logDate}|${log.outletCode}|${log.ingredientCode}`)!;
          const opening = D(log.openingStock);
          const received = D(log.receivedQty);
          const closing = D(log.closingStock);
          const totalUsed = opening.plus(received).minus(closing);

          const postMovement = async (type: MovementType, delta: Prisma.Decimal, note: string) => {
            if (delta.isZero()) return;
            const movementCode = `MOV-${String(movementSeq++).padStart(6, '0')}`;
            const before = balance;
            const after = before.plus(delta);
            const totalCost = delta.abs().mul(ing.cost).toDecimalPlaces(2);

            const exists = await tx.stockMovement.findUnique({ where: { movementCode } });
            if (!exists) {
              await tx.stockMovement.create({
                data: {
                  movementCode,
                  outletId,
                  ingredientId: ing.id,
                  movementType: type,
                  movementDate: logDate,
                  quantityDelta: delta,
                  unitSnapshot: ing.baseUnit,
                  unitCostSnapshot: ing.cost,
                  totalCostSnapshot: totalCost,
                  balanceBefore: before,
                  balanceAfter: after,
                  dailyInventoryLogId: logRef.id,
                  notes: note,
                  createdById: adminUserId,
                },
              });
            }
            balance = after;
          };

          if (i === 0 && opening.gt(0)) {
            await postMovement('OPENING', opening, `Seed opening balance (${log.recordCode})`);
          }
          if (received.gt(0)) {
            await postMovement('PURCHASE_RECEIPT', received, `Seed receipt (${log.recordCode})`);
          }
          if (totalUsed.gt(0)) {
            await postMovement(
              'CONSUMPTION',
              totalUsed.neg(),
              `Seed total daily usage incl. waste (${log.recordCode})`,
            );
          }
          lastDate = logDate;
        }

        await tx.outletStockBalance.upsert({
          where: { outletId_ingredientId: { outletId, ingredientId: ing.id } },
          update: {},
          create: {
            outletId,
            ingredientId: ing.id,
            onHandQty: balance,
            reservedQty: D(0),
            lastMovementAt: new Date(`${logs[logs.length - 1].logDate}T23:59:59.000Z`),
            lastLogDate: lastDate,
            version: 1,
          },
        });
      }

      // 11. Food waste events (linked to daily inventory log; no separate stock movement)
      for (const w of SEED_WASTE_EVENTS) {
        const outletId = outletByCode.get(w.outletCode)!;
        const ing = ingredientByCode.get(w.ingredientCode)!;
        const wasteReasonId = reasonByCode.get(w.reasonCode)!;
        const key = `${w.wasteDate}|${w.outletCode}|${w.ingredientCode}`;
        const logInfo = logIdByKey.get(key);
        const qty = D(w.wastedQty);
        const estimatedCost = qty.mul(ing.cost).toDecimalPlaces(2);

        let reconStatus: WasteReconciliationStatus = 'NO_INVENTORY_ROW';
        if (logInfo) {
          reconStatus =
            logInfo.status === 'CHECK_WASTE_GT_USED' ? 'CHECK_WASTE_GT_USED' : 'MATCHED';
        }

        await tx.foodWasteEvent.upsert({
          where: { wasteCode: w.wasteCode },
          update: {},
          create: {
            wasteCode: w.wasteCode,
            wasteDate: toUtcDate(w.wasteDate),
            outletId,
            ingredientId: ing.id,
            wasteReasonId,
            dailyInventoryLogId: logInfo?.id ?? null,
            wastedQty: qty,
            unitSnapshot: ing.baseUnit,
            unitCostSnapshot: ing.cost,
            estimatedCost,
            reconciliationStatus: reconStatus,
            reportedById: adminUserId,
            reportedByName: w.reportedByName,
            notes: w.notes,
          },
        });
      }
    },
    { maxWait: 15000, timeout: 60000 },
  );

  console.log('StockFlow baseline seed completed successfully.');
}

seed()
  .catch((err: unknown) => {
    console.error('Seed failed:', err instanceof Error ? err.message : String(err));
    process.exitCode = 1;
  })
  .finally(async () => {
    await prisma.$disconnect();
  });
