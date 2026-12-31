export interface DashboardFilters {
  outletId?: string;
  startDate?: string;
  endDate?: string;
}

export interface DashboardDailyTrendPoint {
  date: string;
  totalUsedQty: number;
  normalConsumptionQty: number;
  wasteQty: number;
  totalReceivedQty: number;
  logCount: number;
}

export interface DashboardWasteReasonPoint {
  id: string;
  code: string;
  label: string;
  count: number;
  totalQty: number;
  totalCost: number;
}

export interface DashboardWasteTrendPoint {
  date: string;
  totalCost: number;
  totalQty: number;
  count: number;
}

export interface DashboardOutletMetric {
  id: string;
  code: string;
  name: string;
  wasteCost: number;
  wasteQty: number;
  wasteCount: number;
  usedQty: number;
  logCount: number;
}

export interface DashboardStockAlert {
  outletId: string;
  outletCode: string;
  outletName: string;
  ingredientId: string;
  ingredientCode: string;
  ingredientName: string;
  baseUnit: string;
  onHandQty: string;
  reorderLevel: string;
}

export interface DashboardRecentMovement {
  id: string;
  movementCode: string;
  movementType: string;
  movementDate: string;
  quantityDelta: string;
  unitSnapshot: string;
  balanceAfter: string;
  outletCode: string;
  ingredientName: string;
}

export interface DashboardRecentInventoryLog {
  id: string;
  recordCode: string;
  logDate: string;
  totalUsedQty: string;
  closingStock: string;
  unitSnapshot: string;
  status: string;
  outletCode: string;
  ingredientName: string;
}

export interface DashboardRecentWasteEvent {
  id: string;
  wasteCode: string;
  wasteDate: string;
  wastedQty: string;
  unitSnapshot: string;
  estimatedCost: string;
  reconciliationStatus: string;
  outletCode: string;
  ingredientName: string;
  reasonLabel: string;
}

export interface DashboardAnalytics {
  filters: {
    outletId: string | null;
    startDate: string;
    endDate: string;
  };
  overview: {
    activeOutlets: number;
    activeIngredients: number;
    totalInventoryValue: string;
    lowStockCount: number;
    outOfStockCount: number;
    totalLogsInPeriod: number;
    dataAlertCount: number;
  };
  inventory: {
    totalOpeningQty: string;
    totalReceivedQty: string;
    totalUsedQty: string;
    totalNormalConsumptionQty: string;
    totalWasteQty: string;
    totalClosingQty: string;
    dailyTrend: DashboardDailyTrendPoint[];
  };
  waste: {
    totalRecords: number;
    totalWastedQty: string;
    totalEstimatedCost: string;
    byReason: DashboardWasteReasonPoint[];
    wasteTrend: DashboardWasteTrendPoint[];
  };
  byOutlet: DashboardOutletMetric[];
  alerts: {
    lowStock: DashboardStockAlert[];
    outOfStock: DashboardStockAlert[];
  };
  recentActivity: {
    movements: DashboardRecentMovement[];
    inventoryLogs: DashboardRecentInventoryLog[];
    wasteEvents: DashboardRecentWasteEvent[];
  };
}

export interface DashboardResponse {
  data: DashboardAnalytics;
}
