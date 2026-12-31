import type { MeasurementUnit } from './ingredient';
import type { PaginationMeta } from './outlet';

export type InventoryLogStatus =
  | 'OK'
  | 'LOW_STOCK'
  | 'CHECK_CLOSING_GT_AVAIL'
  | 'CHECK_WASTE_GT_USED'
  | 'NEEDS_REVIEW';

export interface InventoryLogOutlet {
  id: string;
  code: string;
  name: string;
  cityZone: string;
}

export interface InventoryLogIngredient {
  id: string;
  code: string;
  name: string;
  baseUnit: MeasurementUnit;
  category: {
    id: string;
    code: string;
    name: string;
  };
}

export interface InventoryLogRecorder {
  id: string;
  fullName: string;
  email: string;
}

export interface DailyInventoryLog {
  id: string;
  recordCode: string;
  logDate: string;
  outletId: string;
  ingredientId: string;
  unitSnapshot: MeasurementUnit;
  openingStock: string;
  receivedQty: string;
  transferInQty: string;
  transferOutQty: string;
  adjustmentQty: string;
  totalAvailableQty: string;
  closingStock: string;
  totalUsedQty: string;
  wasteQty: string;
  normalConsumptionQty: string;
  reorderLevelSnapshot: string;
  unitCostSnapshot: string;
  status: InventoryLogStatus;
  notes: string | null;
  revision: number;
  lockedAt: string | null;
  editApprovedById: string | null;
  editApprovedAt: string | null;
  createdAt: string;
  updatedAt: string;
  outlet: InventoryLogOutlet;
  ingredient: InventoryLogIngredient;
  recordedBy: InventoryLogRecorder | null;
}

export interface InventorySummary {
  totalRecords: number;
  lowStockCount: number;
  alertCount: number;
  totalOpeningQty: string;
  totalReceivedQty: string;
  totalUsedQty: string;
  totalWasteQty: string;
  totalClosingQty: string;
}

export interface InventoryListResponse {
  data: DailyInventoryLog[];
  pagination: PaginationMeta;
  summary: InventorySummary;
}

export interface InventoryResponse {
  data: DailyInventoryLog;
}

export interface InventoryCarryover {
  outletId: string;
  ingredientId: string;
  logDate: string;
  baseUnit: MeasurementUnit;
  unitCost: string;
  effectiveReorderLevel: string;
  suggestedOpeningStock: string;
  previousLogDate: string | null;
  previousClosingStock: string | null;
  currentOnHandQty: string;
  pendingWasteQty: string;
  hasExistingLog: boolean;
  existingRecordCode: string | null;
}

export interface InventoryCarryoverResponse {
  data: InventoryCarryover;
}

export interface InventoryQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  outletId?: string;
  ingredientId?: string;
  logDate?: string;
  startDate?: string;
  endDate?: string;
  status?: InventoryLogStatus;
}

export interface CreateInventoryPayload {
  logDate: string;
  outletId: string;
  ingredientId: string;
  openingStock: string;
  receivedQty?: string;
  closingStock: string;
  notes?: string | null;
}

export interface UpdateInventoryPayload {
  openingStock?: string;
  receivedQty?: string;
  closingStock?: string;
  notes?: string | null;
}
