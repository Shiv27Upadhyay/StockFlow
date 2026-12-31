import type { MeasurementUnit } from './ingredient';
import type { PaginationMeta } from './outlet';

export type WasteReconciliationStatus =
  | 'PENDING'
  | 'MATCHED'
  | 'NO_INVENTORY_ROW'
  | 'CHECK_WASTE_GT_USED';

export interface WasteReason {
  id: string;
  code: string;
  label: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
}

export interface FoodWasteEvent {
  id: string;
  wasteCode: string;
  wasteDate: string;
  outletId: string;
  ingredientId: string;
  wasteReasonId: string;
  dailyInventoryLogId: string | null;
  wastedQty: string;
  unitSnapshot: MeasurementUnit;
  unitCostSnapshot: string;
  estimatedCost: string;
  reconciliationStatus: WasteReconciliationStatus;
  reportedById: string | null;
  reportedByName: string;
  notes: string | null;
  isVoided: boolean;
  voidReason: string | null;
  voidedById: string | null;
  voidedAt: string | null;
  createdAt: string;
  updatedAt: string;
  outlet: {
    id: string;
    code: string;
    name: string;
    cityZone: string;
  };
  ingredient: {
    id: string;
    code: string;
    name: string;
    baseUnit: MeasurementUnit;
  };
  wasteReason: {
    id: string;
    code: string;
    label: string;
  };
  dailyInventoryLog: {
    id: string;
    recordCode: string;
    totalUsedQty: string;
    status: string;
  } | null;
  voidedBy: {
    id: string;
    fullName: string;
  } | null;
}

export interface WasteSummaryBreakdownReason {
  id: string;
  code: string;
  label: string;
  count: number;
  totalQty: string;
  totalCost: string;
}

export interface WasteSummaryBreakdownIngredient {
  id: string;
  code: string;
  name: string;
  baseUnit: string;
  count: number;
  totalQty: string;
  totalCost: string;
}

export interface WasteSummaryBreakdownOutlet {
  id: string;
  code: string;
  name: string;
  count: number;
  totalQty: string;
  totalCost: string;
}

export interface WasteSummary {
  totalRecords: number;
  totalWastedQty: string;
  totalEstimatedCost: string;
  byReason: WasteSummaryBreakdownReason[];
  byIngredient: WasteSummaryBreakdownIngredient[];
  byOutlet: WasteSummaryBreakdownOutlet[];
}

export interface WasteReasonListResponse {
  data: WasteReason[];
}

export interface WasteListResponse {
  data: FoodWasteEvent[];
  pagination: PaginationMeta;
}

export interface WasteEventResponse {
  data: FoodWasteEvent;
}

export interface WasteSummaryResponse {
  data: WasteSummary;
}

export interface WasteQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  outletId?: string;
  ingredientId?: string;
  wasteReasonId?: string;
  startDate?: string;
  endDate?: string;
  includeVoided?: boolean;
  reconciliationStatus?: WasteReconciliationStatus;
}

export interface CreateWastePayload {
  wasteDate: string;
  outletId: string;
  ingredientId: string;
  wasteReasonId: string;
  wastedQty: string;
  notes?: string | null;
}

export interface UpdateWastePayload {
  wasteReasonId?: string;
  wastedQty?: string;
  notes?: string | null;
}

export interface VoidWastePayload {
  voidReason: string;
}
