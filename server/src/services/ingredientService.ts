import { MeasurementUnit, Prisma } from '@prisma/client';
import { prisma } from '../config/prisma.js';
import type { AuthRequestMeta } from '../types/auth.js';
import { AppError } from '../utils/appError.js';
import { toPrismaPagination, type PaginationQuery } from '../utils/validation.js';

export interface CategoryListQuery {
  search?: string;
  isActive?: boolean;
}

export interface CreateCategoryInput {
  code: string;
  name: string;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface UpdateCategoryInput {
  code?: string;
  name?: string;
  description?: string | null;
  sortOrder?: number;
  isActive?: boolean;
}

export interface IngredientListQuery extends PaginationQuery {
  search?: string;
  categoryId?: string;
  isActive?: boolean;
}

export interface CreateIngredientInput {
  code: string;
  name: string;
  categoryId: string;
  baseUnit: MeasurementUnit;
  currentUnitCost?: string;
  defaultReorderLevel?: string;
  shelfLifeDays?: number | null;
  isActive?: boolean;
}

export interface UpdateIngredientInput {
  code?: string;
  name?: string;
  categoryId?: string;
  baseUnit?: MeasurementUnit;
  currentUnitCost?: string;
  defaultReorderLevel?: string;
  shelfLifeDays?: number | null;
  isActive?: boolean;
}

const CATEGORY_SELECT = {
  id: true,
  code: true,
  name: true,
  description: true,
  sortOrder: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  _count: {
    select: {
      ingredients: {
        where: { deletedAt: null },
      },
    },
  },
} as const;

const INGREDIENT_SELECT = {
  id: true,
  code: true,
  name: true,
  categoryId: true,
  baseUnit: true,
  currentUnitCost: true,
  defaultReorderLevel: true,
  shelfLifeDays: true,
  isActive: true,
  createdAt: true,
  updatedAt: true,
  category: {
    select: {
      id: true,
      code: true,
      name: true,
      isActive: true,
    },
  },
} as const;

type RawCategory = Prisma.IngredientCategoryGetPayload<{ select: typeof CATEGORY_SELECT }>;
type RawIngredient = Prisma.IngredientGetPayload<{ select: typeof INGREDIENT_SELECT }>;

function serializeCategory(cat: RawCategory) {
  return {
    id: cat.id,
    code: cat.code,
    name: cat.name,
    description: cat.description,
    sortOrder: cat.sortOrder,
    isActive: cat.isActive,
    ingredientCount: cat._count.ingredients,
    createdAt: cat.createdAt,
    updatedAt: cat.updatedAt,
  };
}

function serializeIngredient(ing: RawIngredient) {
  return {
    id: ing.id,
    code: ing.code,
    name: ing.name,
    categoryId: ing.categoryId,
    category: ing.category,
    baseUnit: ing.baseUnit,
    currentUnitCost: ing.currentUnitCost.toFixed(2),
    defaultReorderLevel: ing.defaultReorderLevel.toFixed(3),
    shelfLifeDays: ing.shelfLifeDays,
    isActive: ing.isActive,
    createdAt: ing.createdAt,
    updatedAt: ing.updatedAt,
  };
}

function toAuditMeta(meta: AuthRequestMeta) {
  return {
    ipAddress: meta.ipAddress?.slice(0, 64) ?? null,
    userAgent: meta.userAgent?.slice(0, 255) ?? null,
  };
}

// -----------------------------------------------------------------------------
// Categories
// -----------------------------------------------------------------------------

export async function listCategories(query: CategoryListQuery) {
  const where: Prisma.IngredientCategoryWhereInput = {
    deletedAt: null,
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.search
      ? {
          OR: [
            { code: { contains: query.search, mode: 'insensitive' } },
            { name: { contains: query.search, mode: 'insensitive' } },
            { description: { contains: query.search, mode: 'insensitive' } },
          ],
        }
      : {}),
  };

  const categories = await prisma.ingredientCategory.findMany({
    where,
    select: CATEGORY_SELECT,
    orderBy: [{ sortOrder: 'asc' }, { name: 'asc' }],
  });

  return {
    data: categories.map(serializeCategory),
  };
}

export async function createCategory(
  input: CreateCategoryInput,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  const normalizedCode = input.code.trim().toUpperCase();
  const normalizedName = input.name.trim();

  return prisma.$transaction(async (tx) => {
    const existingDuplicate = await tx.ingredientCategory.findFirst({
      where: {
        OR: [
          { code: { equals: normalizedCode, mode: 'insensitive' } },
          { name: { equals: normalizedName, mode: 'insensitive' } },
        ],
      },
      select: { id: true, code: true, name: true },
    });

    if (existingDuplicate) {
      if (existingDuplicate.code.toUpperCase() === normalizedCode) {
        throw new AppError(
          409,
          'Conflict',
          `A category with code "${normalizedCode}" already exists.`,
        );
      }
      throw new AppError(
        409,
        'Conflict',
        `A category with name "${normalizedName}" already exists.`,
      );
    }

    const created = await tx.ingredientCategory.create({
      data: {
        code: normalizedCode,
        name: normalizedName,
        description: input.description?.trim() || null,
        sortOrder: input.sortOrder ?? 0,
        isActive: input.isActive ?? true,
      },
      select: CATEGORY_SELECT,
    });

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: 'CREATE',
        entityType: 'IngredientCategory',
        entityId: created.id,
        newValues: {
          code: created.code,
          name: created.name,
          description: created.description,
          sortOrder: created.sortOrder,
          isActive: created.isActive,
        },
        ...toAuditMeta(meta),
      },
    });

    return serializeCategory(created);
  });
}

export async function updateCategory(
  id: string,
  input: UpdateCategoryInput,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.ingredientCategory.findFirst({
      where: { id, deletedAt: null },
      select: CATEGORY_SELECT,
    });
    if (!existing) {
      throw new AppError(404, 'Not Found', 'Ingredient category not found.');
    }

    const nextCode = input.code !== undefined ? input.code.trim().toUpperCase() : undefined;
    const nextName = input.name !== undefined ? input.name.trim() : undefined;

    if (nextCode !== undefined || nextName !== undefined) {
      const orConditions: Prisma.IngredientCategoryWhereInput[] = [];
      if (nextCode !== undefined) {
        orConditions.push({ code: { equals: nextCode, mode: 'insensitive' } });
      }
      if (nextName !== undefined) {
        orConditions.push({ name: { equals: nextName, mode: 'insensitive' } });
      }

      const duplicate = await tx.ingredientCategory.findFirst({
        where: {
          id: { not: id },
          OR: orConditions,
        },
        select: { id: true, code: true, name: true },
      });

      if (duplicate) {
        if (nextCode !== undefined && duplicate.code.toUpperCase() === nextCode) {
          throw new AppError(409, 'Conflict', `A category with code "${nextCode}" already exists.`);
        }
        throw new AppError(409, 'Conflict', `A category with name "${nextName}" already exists.`);
      }
    }

    const updateData: Prisma.IngredientCategoryUpdateInput = {};
    if (nextCode !== undefined) updateData.code = nextCode;
    if (nextName !== undefined) updateData.name = nextName;
    if (input.description !== undefined) updateData.description = input.description?.trim() || null;
    if (input.sortOrder !== undefined) updateData.sortOrder = input.sortOrder;
    if (input.isActive !== undefined) updateData.isActive = input.isActive;

    const updated = await tx.ingredientCategory.update({
      where: { id },
      data: updateData,
      select: CATEGORY_SELECT,
    });

    const isDeactivation = existing.isActive && updated.isActive === false;

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: isDeactivation ? 'DEACTIVATE' : 'UPDATE',
        entityType: 'IngredientCategory',
        entityId: updated.id,
        oldValues: {
          code: existing.code,
          name: existing.name,
          description: existing.description,
          sortOrder: existing.sortOrder,
          isActive: existing.isActive,
        },
        newValues: {
          code: updated.code,
          name: updated.name,
          description: updated.description,
          sortOrder: updated.sortOrder,
          isActive: updated.isActive,
        },
        ...toAuditMeta(meta),
      },
    });

    return serializeCategory(updated);
  });
}

// -----------------------------------------------------------------------------
// Ingredients
// -----------------------------------------------------------------------------

export async function listIngredients(query: IngredientListQuery) {
  const where: Prisma.IngredientWhereInput = {
    deletedAt: null,
    ...(query.isActive !== undefined ? { isActive: query.isActive } : {}),
    ...(query.categoryId ? { categoryId: query.categoryId } : {}),
    ...(query.search
      ? {
          OR: [
            { code: { contains: query.search, mode: 'insensitive' } },
            { name: { contains: query.search, mode: 'insensitive' } },
            { category: { name: { contains: query.search, mode: 'insensitive' } } },
          ],
        }
      : {}),
  };

  const { skip, take } = toPrismaPagination(query);

  const [total, data] = await prisma.$transaction([
    prisma.ingredient.count({ where }),
    prisma.ingredient.findMany({
      where,
      select: INGREDIENT_SELECT,
      orderBy: { code: 'asc' },
      skip,
      take,
    }),
  ]);

  return {
    data: data.map(serializeIngredient),
    pagination: {
      page: query.page,
      limit: query.limit,
      total,
      totalPages: total === 0 ? 0 : Math.ceil(total / query.limit),
    },
  };
}

export async function getIngredientById(id: string) {
  const ingredient = await prisma.ingredient.findFirst({
    where: { id, deletedAt: null },
    select: INGREDIENT_SELECT,
  });
  if (!ingredient) {
    throw new AppError(404, 'Not Found', 'Ingredient not found.');
  }
  return serializeIngredient(ingredient);
}

export async function createIngredient(
  input: CreateIngredientInput,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  const normalizedCode = input.code.trim().toUpperCase();
  const normalizedName = input.name.trim();

  return prisma.$transaction(async (tx) => {
    const category = await tx.ingredientCategory.findFirst({
      where: { id: input.categoryId, deletedAt: null },
      select: { id: true, name: true, isActive: true },
    });
    if (!category) {
      throw new AppError(404, 'Not Found', 'Selected ingredient category was not found.');
    }
    if (!category.isActive) {
      throw new AppError(
        400,
        'Bad Request',
        `Cannot assign a new ingredient to inactive category "${category.name}".`,
      );
    }

    const existingDuplicate = await tx.ingredient.findFirst({
      where: { code: { equals: normalizedCode, mode: 'insensitive' } },
      select: { id: true, code: true },
    });
    if (existingDuplicate) {
      throw new AppError(
        409,
        'Conflict',
        `An ingredient with code "${normalizedCode}" already exists.`,
      );
    }

    const created = await tx.ingredient.create({
      data: {
        code: normalizedCode,
        name: normalizedName,
        categoryId: input.categoryId,
        baseUnit: input.baseUnit,
        currentUnitCost: new Prisma.Decimal(input.currentUnitCost ?? '0'),
        defaultReorderLevel: new Prisma.Decimal(input.defaultReorderLevel ?? '0'),
        shelfLifeDays: input.shelfLifeDays ?? null,
        isActive: input.isActive ?? true,
      },
      select: INGREDIENT_SELECT,
    });

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: 'CREATE',
        entityType: 'Ingredient',
        entityId: created.id,
        newValues: {
          code: created.code,
          name: created.name,
          categoryId: created.categoryId,
          baseUnit: created.baseUnit,
          currentUnitCost: created.currentUnitCost.toFixed(2),
          defaultReorderLevel: created.defaultReorderLevel.toFixed(3),
          shelfLifeDays: created.shelfLifeDays,
          isActive: created.isActive,
        },
        ...toAuditMeta(meta),
      },
    });

    return serializeIngredient(created);
  });
}

export async function updateIngredient(
  id: string,
  input: UpdateIngredientInput,
  actorUserId: string,
  meta: AuthRequestMeta,
) {
  return prisma.$transaction(async (tx) => {
    const existing = await tx.ingredient.findFirst({
      where: { id, deletedAt: null },
      select: INGREDIENT_SELECT,
    });
    if (!existing) {
      throw new AppError(404, 'Not Found', 'Ingredient not found.');
    }

    const nextCode = input.code !== undefined ? input.code.trim().toUpperCase() : undefined;
    if (nextCode !== undefined) {
      const duplicate = await tx.ingredient.findFirst({
        where: {
          id: { not: id },
          code: { equals: nextCode, mode: 'insensitive' },
        },
        select: { id: true, code: true },
      });
      if (duplicate) {
        throw new AppError(409, 'Conflict', `An ingredient with code "${nextCode}" already exists.`);
      }
    }

    if (input.categoryId !== undefined && input.categoryId !== existing.categoryId) {
      const targetCategory = await tx.ingredientCategory.findFirst({
        where: { id: input.categoryId, deletedAt: null },
        select: { id: true, name: true, isActive: true },
      });
      if (!targetCategory) {
        throw new AppError(404, 'Not Found', 'Selected ingredient category was not found.');
      }
      if (!targetCategory.isActive) {
        throw new AppError(
          400,
          'Bad Request',
          `Cannot move ingredient to inactive category "${targetCategory.name}".`,
        );
      }
    }

    const updateData: Prisma.IngredientUpdateInput = {};
    if (nextCode !== undefined) updateData.code = nextCode;
    if (input.name !== undefined) updateData.name = input.name.trim();
    if (input.categoryId !== undefined) {
      updateData.category = { connect: { id: input.categoryId } };
    }
    if (input.baseUnit !== undefined) updateData.baseUnit = input.baseUnit;
    if (input.currentUnitCost !== undefined) {
      updateData.currentUnitCost = new Prisma.Decimal(input.currentUnitCost);
    }
    if (input.defaultReorderLevel !== undefined) {
      updateData.defaultReorderLevel = new Prisma.Decimal(input.defaultReorderLevel);
    }
    if (input.shelfLifeDays !== undefined) {
      updateData.shelfLifeDays = input.shelfLifeDays;
    }
    if (input.isActive !== undefined) updateData.isActive = input.isActive;

    const updated = await tx.ingredient.update({
      where: { id },
      data: updateData,
      select: INGREDIENT_SELECT,
    });

    const isDeactivation = existing.isActive && updated.isActive === false;

    await tx.auditLog.create({
      data: {
        actorUserId,
        action: isDeactivation ? 'DEACTIVATE' : 'UPDATE',
        entityType: 'Ingredient',
        entityId: updated.id,
        oldValues: {
          code: existing.code,
          name: existing.name,
          categoryId: existing.categoryId,
          baseUnit: existing.baseUnit,
          currentUnitCost: existing.currentUnitCost.toFixed(2),
          defaultReorderLevel: existing.defaultReorderLevel.toFixed(3),
          shelfLifeDays: existing.shelfLifeDays,
          isActive: existing.isActive,
        },
        newValues: {
          code: updated.code,
          name: updated.name,
          categoryId: updated.categoryId,
          baseUnit: updated.baseUnit,
          currentUnitCost: updated.currentUnitCost.toFixed(2),
          defaultReorderLevel: updated.defaultReorderLevel.toFixed(3),
          shelfLifeDays: updated.shelfLifeDays,
          isActive: updated.isActive,
        },
        ...toAuditMeta(meta),
      },
    });

    return serializeIngredient(updated);
  });
}
