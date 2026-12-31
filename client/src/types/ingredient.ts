import type { PaginationMeta } from './outlet';

export type MeasurementUnit = 'KG' | 'G' | 'L' | 'ML' | 'PCS' | 'PACK';

export const MEASUREMENT_UNITS: MeasurementUnit[] = ['KG', 'G', 'L', 'ML', 'PCS', 'PACK'];

export interface IngredientCategory {
  id: string;
  code: string;
  name: string;
  description: string | null;
  sortOrder: number;
  isActive: boolean;
  ingredientCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface IngredientCategorySummary {
  id: string;
  code: string;
  name: string;
  isActive: boolean;
}

export interface Ingredient {
  id: string;
  code: string;
  name: string;
  categoryId: string;
  category: IngredientCategorySummary;
  baseUnit: MeasurementUnit;
  currentUnitCost: string;
  defaultReorderLevel: string;
  shelfLifeDays: number | null;
  isActive: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface IngredientCategoryListResponse {
  data: IngredientCategory[];
}

export interface IngredientCategoryResponse {
  data: IngredientCategory;
}

export interface IngredientListResponse {
  data: Ingredient[];
  pagination: PaginationMeta;
}

export interface IngredientResponse {
  data: Ingredient;
}

export interface CategoryQueryParams {
  search?: string;
  isActive?: boolean;
}

export interface IngredientQueryParams {
  page?: number;
  limit?: number;
  search?: string;
  categoryId?: string;
  isActive?: boolean;
}

export interface CreateCategoryPayload {
  code: string;
  name: string;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export type UpdateCategoryPayload = Partial<CreateCategoryPayload>;

export interface CreateIngredientPayload {
  code: string;
  name: string;
  categoryId: string;
  baseUnit: MeasurementUnit;
  currentUnitCost?: string;
  defaultReorderLevel?: string;
  shelfLifeDays?: number | null;
  isActive?: boolean;
}

export type UpdateIngredientPayload = Partial<CreateIngredientPayload>;
