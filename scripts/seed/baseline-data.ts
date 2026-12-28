/**
 * Verified Task 3 baseline snapshot extracted directly from:
 *   Final_Submission/Digital_Tracker.xlsx
 *
 * Baseline totals:
 *   - 12 outlets (OUT-01 .. OUT-12)
 *   - 12 ingredients (ING-001 .. ING-012)
 *   - 36 daily inventory logs (INV-0001 .. INV-0036)
 *   - 14 food waste events (WST-0001 .. WST-0014)
 *   - 10 low-stock alerts (closing_stock <= reorder_level)
 *   - ₹1,202.00 total estimated waste cost
 *
 * Do NOT invent or alter baseline values here.
 */

import type { MeasurementUnit } from '@prisma/client';

export interface SeedCategory {
  code: string;
  name: string;
  sortOrder: number;
}

export interface SeedOutlet {
  code: string;
  name: string;
  cityZone: string;
  managerName: string;
  contactInfo: string;
  isActive: boolean;
}

export interface SeedIngredient {
  code: string;
  name: string;
  categoryCode: string;
  baseUnit: MeasurementUnit;
  currentUnitCost: string;
  defaultReorderLevel: string;
  isActive: boolean;
}

export interface SeedWasteReason {
  code: string;
  label: string;
  sortOrder: number;
}

export interface SeedInventoryLog {
  recordCode: string;
  logDate: string; // YYYY-MM-DD
  outletCode: string;
  ingredientCode: string;
  openingStock: string;
  receivedQty: string;
  closingStock: string;
  notes: string;
}

export interface SeedWasteEvent {
  wasteCode: string;
  wasteDate: string; // YYYY-MM-DD
  outletCode: string;
  ingredientCode: string;
  wastedQty: string;
  reasonCode: string;
  reportedByName: string;
  notes: string;
}

export const SEED_CATEGORIES: SeedCategory[] = [
  { code: 'VEGETABLES', name: 'Vegetables', sortOrder: 1 },
  { code: 'DAIRY', name: 'Dairy', sortOrder: 2 },
  { code: 'PROTEINS', name: 'Proteins', sortOrder: 3 },
  { code: 'GRAINS_PULSES', name: 'Grains & Pulses', sortOrder: 4 },
  { code: 'SPICES_OILS', name: 'Spices & Oils', sortOrder: 5 },
  { code: 'PACKAGING', name: 'Packaging', sortOrder: 6 },
  { code: 'OTHER', name: 'Other', sortOrder: 7 },
];

export const SEED_WASTE_REASONS: SeedWasteReason[] = [
  { code: 'SPOILAGE', label: 'Spoilage', sortOrder: 1 },
  { code: 'OVER_PREP', label: 'Over-prep', sortOrder: 2 },
  { code: 'EXPIRED', label: 'Expired', sortOrder: 3 },
  { code: 'DAMAGED_SPILLED', label: 'Damaged / Spilled', sortOrder: 4 },
  { code: 'STORAGE_ISSUE', label: 'Storage Issue', sortOrder: 5 },
  { code: 'OTHER', label: 'Other', sortOrder: 6 },
];

export const SEED_OUTLETS: SeedOutlet[] = [
  { code: 'OUT-01', name: 'CK-01 Indiranagar [Demo]', cityZone: 'East Bengaluru', managerName: 'Arjun Rao [Demo]', contactInfo: '+91-90000-00101', isActive: true },
  { code: 'OUT-02', name: 'CK-02 Koramangala [Demo]', cityZone: 'South Bengaluru', managerName: 'Priya Menon [Demo]', contactInfo: '+91-90000-00102', isActive: true },
  { code: 'OUT-03', name: 'CK-03 HSR Layout [Demo]', cityZone: 'South-East Bengaluru', managerName: 'Karthik Nair [Demo]', contactInfo: '+91-90000-00103', isActive: true },
  { code: 'OUT-04', name: 'CK-04 Whitefield [Demo]', cityZone: 'East Bengaluru', managerName: 'Sneha Kulkarni [Demo]', contactInfo: '+91-90000-00104', isActive: true },
  { code: 'OUT-05', name: 'CK-05 Jayanagar [Demo]', cityZone: 'South Bengaluru', managerName: 'Vikram Joshi [Demo]', contactInfo: '+91-90000-00105', isActive: true },
  { code: 'OUT-06', name: 'CK-06 Malleswaram [Demo]', cityZone: 'North-West Bengaluru', managerName: 'Ananya Iyer [Demo]', contactInfo: '+91-90000-00106', isActive: true },
  { code: 'OUT-07', name: 'CK-07 Hebbal [Demo]', cityZone: 'North Bengaluru', managerName: 'Rohan Verma [Demo]', contactInfo: '+91-90000-00107', isActive: true },
  { code: 'OUT-08', name: 'CK-08 Electronic City [Demo]', cityZone: 'South Bengaluru', managerName: 'Divya Sharma [Demo]', contactInfo: '+91-90000-00108', isActive: true },
  { code: 'OUT-09', name: 'CK-09 Marathahalli [Demo]', cityZone: 'East Bengaluru', managerName: 'Suresh Babu [Demo]', contactInfo: '+91-90000-00109', isActive: true },
  { code: 'OUT-10', name: 'CK-10 Yelahanka [Demo]', cityZone: 'North Bengaluru', managerName: 'Meera Patel [Demo]', contactInfo: '+91-90000-00110', isActive: true },
  { code: 'OUT-11', name: 'CK-11 Banashankari [Demo]', cityZone: 'South-West Bengaluru', managerName: 'Nikhil Deshmukh [Demo]', contactInfo: '+91-90000-00111', isActive: true },
  { code: 'OUT-12', name: 'CK-12 Rajajinagar [Demo]', cityZone: 'West Bengaluru', managerName: 'Kavita Hegde [Demo]', contactInfo: '+91-90000-00112', isActive: true },
];

export const SEED_INGREDIENTS: SeedIngredient[] = [
  { code: 'ING-001', name: 'Basmati Rice [Demo]', categoryCode: 'GRAINS_PULSES', baseUnit: 'KG', currentUnitCost: '110.00', defaultReorderLevel: '15.000', isActive: true },
  { code: 'ING-002', name: 'Chicken Breast [Demo]', categoryCode: 'PROTEINS', baseUnit: 'KG', currentUnitCost: '260.00', defaultReorderLevel: '10.000', isActive: true },
  { code: 'ING-003', name: 'Paneer Cubes [Demo]', categoryCode: 'DAIRY', baseUnit: 'KG', currentUnitCost: '340.00', defaultReorderLevel: '8.000', isActive: true },
  { code: 'ING-004', name: 'Fresh Tomatoes [Demo]', categoryCode: 'VEGETABLES', baseUnit: 'KG', currentUnitCost: '45.00', defaultReorderLevel: '12.000', isActive: true },
  { code: 'ING-005', name: 'Red Onions [Demo]', categoryCode: 'VEGETABLES', baseUnit: 'KG', currentUnitCost: '40.00', defaultReorderLevel: '15.000', isActive: true },
  { code: 'ING-006', name: 'Cooking Oil [Demo]', categoryCode: 'SPICES_OILS', baseUnit: 'L', currentUnitCost: '150.00', defaultReorderLevel: '10.000', isActive: true },
  { code: 'ING-007', name: 'Fresh Cream [Demo]', categoryCode: 'DAIRY', baseUnit: 'L', currentUnitCost: '220.00', defaultReorderLevel: '5.000', isActive: true },
  { code: 'ING-008', name: 'Whole Wheat Flour [Demo]', categoryCode: 'GRAINS_PULSES', baseUnit: 'KG', currentUnitCost: '55.00', defaultReorderLevel: '12.000', isActive: true },
  { code: 'ING-009', name: 'Burger Buns [Demo]', categoryCode: 'GRAINS_PULSES', baseUnit: 'PCS', currentUnitCost: '12.00', defaultReorderLevel: '40.000', isActive: true },
  { code: 'ING-010', name: 'Takeaway Meal Box [Demo]', categoryCode: 'PACKAGING', baseUnit: 'PCS', currentUnitCost: '9.00', defaultReorderLevel: '100.000', isActive: true },
  { code: 'ING-011', name: 'Coriander Leaves [Demo]', categoryCode: 'VEGETABLES', baseUnit: 'KG', currentUnitCost: '80.00', defaultReorderLevel: '3.000', isActive: true },
  { code: 'ING-012', name: 'Spice Mix Pack [Demo]', categoryCode: 'SPICES_OILS', baseUnit: 'PACK', currentUnitCost: '95.00', defaultReorderLevel: '6.000', isActive: true },
];

export const SEED_INVENTORY_LOGS: SeedInventoryLog[] = [
  { recordCode: 'INV-0001', logDate: '2026-12-01', outletCode: 'OUT-01', ingredientCode: 'ING-001', openingStock: '30.000', receivedQty: '10.000', closingStock: '22.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0002', logDate: '2026-12-01', outletCode: 'OUT-01', ingredientCode: 'ING-003', openingStock: '12.000', receivedQty: '5.000', closingStock: '9.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0003', logDate: '2026-12-01', outletCode: 'OUT-02', ingredientCode: 'ING-002', openingStock: '18.000', receivedQty: '10.000', closingStock: '14.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0004', logDate: '2026-12-01', outletCode: 'OUT-02', ingredientCode: 'ING-004', openingStock: '20.000', receivedQty: '5.000', closingStock: '14.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0005', logDate: '2026-12-01', outletCode: 'OUT-03', ingredientCode: 'ING-002', openingStock: '15.000', receivedQty: '5.000', closingStock: '11.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0006', logDate: '2026-12-01', outletCode: 'OUT-04', ingredientCode: 'ING-006', openingStock: '20.000', receivedQty: '0.000', closingStock: '12.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0007', logDate: '2026-12-01', outletCode: 'OUT-05', ingredientCode: 'ING-010', openingStock: '220.000', receivedQty: '0.000', closingStock: '135.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0008', logDate: '2026-12-01', outletCode: 'OUT-06', ingredientCode: 'ING-005', openingStock: '25.000', receivedQty: '10.000', closingStock: '19.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0009', logDate: '2026-12-01', outletCode: 'OUT-07', ingredientCode: 'ING-008', openingStock: '24.000', receivedQty: '0.000', closingStock: '16.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0010', logDate: '2026-12-01', outletCode: 'OUT-08', ingredientCode: 'ING-007', openingStock: '9.000', receivedQty: '2.000', closingStock: '6.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0011', logDate: '2026-12-01', outletCode: 'OUT-09', ingredientCode: 'ING-009', openingStock: '90.000', receivedQty: '20.000', closingStock: '55.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0012', logDate: '2026-12-01', outletCode: 'OUT-10', ingredientCode: 'ING-012', openingStock: '12.000', receivedQty: '4.000', closingStock: '9.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0013', logDate: '2026-12-01', outletCode: 'OUT-11', ingredientCode: 'ING-004', openingStock: '18.000', receivedQty: '4.000', closingStock: '13.000', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0014', logDate: '2026-12-01', outletCode: 'OUT-12', ingredientCode: 'ING-011', openingStock: '6.000', receivedQty: '2.000', closingStock: '4.500', notes: '[Demo] Day 1 opening manual' },
  { recordCode: 'INV-0015', logDate: '2026-12-02', outletCode: 'OUT-01', ingredientCode: 'ING-001', openingStock: '22.000', receivedQty: '0.000', closingStock: '16.000', notes: '[Demo] Opening matches 12-01 closing' },
  { recordCode: 'INV-0016', logDate: '2026-12-02', outletCode: 'OUT-01', ingredientCode: 'ING-003', openingStock: '9.000', receivedQty: '0.000', closingStock: '6.000', notes: '[Demo] Below reorder level (8)' },
  { recordCode: 'INV-0017', logDate: '2026-12-02', outletCode: 'OUT-02', ingredientCode: 'ING-002', openingStock: '14.000', receivedQty: '6.000', closingStock: '12.000', notes: '[Demo] Opening matches 12-01 closing' },
  { recordCode: 'INV-0018', logDate: '2026-12-02', outletCode: 'OUT-02', ingredientCode: 'ING-004', openingStock: '14.000', receivedQty: '10.000', closingStock: '13.000', notes: '[Demo] Multi-reason waste test day' },
  { recordCode: 'INV-0019', logDate: '2026-12-02', outletCode: 'OUT-03', ingredientCode: 'ING-002', openingStock: '11.000', receivedQty: '0.000', closingStock: '8.000', notes: '[Demo] Below reorder level (10)' },
  { recordCode: 'INV-0020', logDate: '2026-12-02', outletCode: 'OUT-04', ingredientCode: 'ING-006', openingStock: '12.000', receivedQty: '10.000', closingStock: '14.000', notes: '[Demo] Opening matches 12-01 closing' },
  { recordCode: 'INV-0021', logDate: '2026-12-02', outletCode: 'OUT-05', ingredientCode: 'ING-010', openingStock: '135.000', receivedQty: '0.000', closingStock: '80.000', notes: '[Demo] Below reorder level (100)' },
  { recordCode: 'INV-0022', logDate: '2026-12-02', outletCode: 'OUT-06', ingredientCode: 'ING-005', openingStock: '19.000', receivedQty: '0.000', closingStock: '14.000', notes: '[Demo] Below reorder level (15)' },
  { recordCode: 'INV-0023', logDate: '2026-12-02', outletCode: 'OUT-07', ingredientCode: 'ING-008', openingStock: '16.000', receivedQty: '10.000', closingStock: '15.000', notes: '[Demo] Opening matches 12-01 closing' },
  { recordCode: 'INV-0024', logDate: '2026-12-02', outletCode: 'OUT-08', ingredientCode: 'ING-007', openingStock: '6.000', receivedQty: '0.000', closingStock: '4.000', notes: '[Demo] Below reorder level (5)' },
  { recordCode: 'INV-0025', logDate: '2026-12-02', outletCode: 'OUT-09', ingredientCode: 'ING-009', openingStock: '55.000', receivedQty: '40.000', closingStock: '48.000', notes: '[Demo] Opening matches 12-01 closing' },
  { recordCode: 'INV-0026', logDate: '2026-12-02', outletCode: 'OUT-10', ingredientCode: 'ING-012', openingStock: '9.000', receivedQty: '0.000', closingStock: '5.000', notes: '[Demo] Below reorder level (6)' },
  { recordCode: 'INV-0027', logDate: '2026-12-02', outletCode: 'OUT-11', ingredientCode: 'ING-004', openingStock: '13.000', receivedQty: '5.000', closingStock: '10.000', notes: '[Demo] Below reorder level (12)' },
  { recordCode: 'INV-0028', logDate: '2026-12-02', outletCode: 'OUT-12', ingredientCode: 'ING-011', openingStock: '4.500', receivedQty: '0.000', closingStock: '2.500', notes: '[Demo] Below reorder level (3)' },
  { recordCode: 'INV-0029', logDate: '2026-12-03', outletCode: 'OUT-01', ingredientCode: 'ING-003', openingStock: '6.000', receivedQty: '10.000', closingStock: '11.000', notes: '[Demo] Restocked morning' },
  { recordCode: 'INV-0030', logDate: '2026-12-03', outletCode: 'OUT-03', ingredientCode: 'ING-002', openingStock: '8.000', receivedQty: '12.000', closingStock: '13.000', notes: '[Demo] Restocked morning' },
  { recordCode: 'INV-0031', logDate: '2026-12-03', outletCode: 'OUT-04', ingredientCode: 'ING-006', openingStock: '14.000', receivedQty: '0.000', closingStock: '9.000', notes: '[Demo] Below reorder level (10)' },
  { recordCode: 'INV-0032', logDate: '2026-12-03', outletCode: 'OUT-05', ingredientCode: 'ING-010', openingStock: '80.000', receivedQty: '150.000', closingStock: '165.000', notes: '[Demo] Restocked boxes' },
  { recordCode: 'INV-0033', logDate: '2026-12-03', outletCode: 'OUT-07', ingredientCode: 'ING-001', openingStock: '20.000', receivedQty: '10.000', closingStock: '18.000', notes: '[Demo] Day 1 opening manual for Rice' },
  { recordCode: 'INV-0034', logDate: '2026-12-03', outletCode: 'OUT-09', ingredientCode: 'ING-009', openingStock: '48.000', receivedQty: '0.000', closingStock: '32.000', notes: '[Demo] Below reorder level (40)' },
  { recordCode: 'INV-0035', logDate: '2026-12-03', outletCode: 'OUT-11', ingredientCode: 'ING-004', openingStock: '10.000', receivedQty: '15.000', closingStock: '17.000', notes: '[Demo] Restocked tomatoes' },
  { recordCode: 'INV-0036', logDate: '2026-12-03', outletCode: 'OUT-12', ingredientCode: 'ING-005', openingStock: '22.000', receivedQty: '0.000', closingStock: '16.000', notes: '[Demo] Day 1 opening manual for Onions' },
];

export const SEED_WASTE_EVENTS: SeedWasteEvent[] = [
  { wasteCode: 'WST-0001', wasteDate: '2026-12-01', outletCode: 'OUT-01', ingredientCode: 'ING-003', wastedQty: '0.500', reasonCode: 'STORAGE_ISSUE', reportedByName: 'Arjun Rao [Demo]', notes: '[Demo] Chiller seal loose' },
  { wasteCode: 'WST-0002', wasteDate: '2026-12-01', outletCode: 'OUT-03', ingredientCode: 'ING-002', wastedQty: '1.000', reasonCode: 'EXPIRED', reportedByName: 'Karthik Nair [Demo]', notes: '[Demo] Past use-by batch' },
  { wasteCode: 'WST-0003', wasteDate: '2026-12-01', outletCode: 'OUT-05', ingredientCode: 'ING-010', wastedQty: '5.000', reasonCode: 'DAMAGED_SPILLED', reportedByName: 'Vikram Joshi [Demo]', notes: '[Demo] Crushed carton' },
  { wasteCode: 'WST-0004', wasteDate: '2026-12-01', outletCode: 'OUT-08', ingredientCode: 'ING-007', wastedQty: '0.500', reasonCode: 'SPOILAGE', reportedByName: 'Divya Sharma [Demo]', notes: '[Demo] Curdled pack' },
  { wasteCode: 'WST-0005', wasteDate: '2026-12-01', outletCode: 'OUT-12', ingredientCode: 'ING-011', wastedQty: '0.400', reasonCode: 'SPOILAGE', reportedByName: 'Kavita Hegde [Demo]', notes: '[Demo] Wilted bunch' },
  { wasteCode: 'WST-0006', wasteDate: '2026-12-02', outletCode: 'OUT-02', ingredientCode: 'ING-004', wastedQty: '1.500', reasonCode: 'SPOILAGE', reportedByName: 'Priya Menon [Demo]', notes: '[Demo] Bruised crate' },
  { wasteCode: 'WST-0007', wasteDate: '2026-12-02', outletCode: 'OUT-02', ingredientCode: 'ING-004', wastedQty: '0.500', reasonCode: 'OVER_PREP', reportedByName: 'Priya Menon [Demo]', notes: '[Demo] Excess salsa prep (2nd reason same day)' },
  { wasteCode: 'WST-0008', wasteDate: '2026-12-02', outletCode: 'OUT-04', ingredientCode: 'ING-006', wastedQty: '0.500', reasonCode: 'DAMAGED_SPILLED', reportedByName: 'Sneha Kulkarni [Demo]', notes: '[Demo] Fryer transfer spill' },
  { wasteCode: 'WST-0009', wasteDate: '2026-12-02', outletCode: 'OUT-06', ingredientCode: 'ING-005', wastedQty: '1.000', reasonCode: 'SPOILAGE', reportedByName: 'Ananya Iyer [Demo]', notes: '[Demo] Moisture spoilage' },
  { wasteCode: 'WST-0010', wasteDate: '2026-12-02', outletCode: 'OUT-09', ingredientCode: 'ING-009', wastedQty: '6.000', reasonCode: 'EXPIRED', reportedByName: 'Suresh Babu [Demo]', notes: '[Demo] Stale buns discarded' },
  { wasteCode: 'WST-0011', wasteDate: '2026-12-02', outletCode: 'OUT-10', ingredientCode: 'ING-012', wastedQty: '1.000', reasonCode: 'OTHER', reportedByName: 'Meera Patel [Demo]', notes: '[Demo] Torn sachet' },
  { wasteCode: 'WST-0012', wasteDate: '2026-12-03', outletCode: 'OUT-04', ingredientCode: 'ING-006', wastedQty: '0.300', reasonCode: 'OVER_PREP', reportedByName: 'Sneha Kulkarni [Demo]', notes: '[Demo] Unused marinade oil' },
  { wasteCode: 'WST-0013', wasteDate: '2026-12-03', outletCode: 'OUT-07', ingredientCode: 'ING-001', wastedQty: '1.200', reasonCode: 'OVER_PREP', reportedByName: 'Rohan Verma [Demo]', notes: '[Demo] Excess biryani rice cooked' },
  { wasteCode: 'WST-0014', wasteDate: '2026-12-03', outletCode: 'OUT-11', ingredientCode: 'ING-004', wastedQty: '0.800', reasonCode: 'SPOILAGE', reportedByName: 'Nikhil Deshmukh [Demo]', notes: '[Demo] Soft stock culled' },
];
