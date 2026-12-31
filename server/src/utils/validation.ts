import { z } from 'zod';

// -----------------------------------------------------------------------------
// Pagination helpers
// -----------------------------------------------------------------------------

export const DEFAULT_PAGE_SIZE = 20;
export const MAX_PAGE_SIZE = 100;

export const paginationQuerySchema = z.object({
  page: z.coerce.number().int().min(1, 'Page must be at least 1.').default(1),
  limit: z.coerce
    .number()
    .int()
    .min(1, 'Limit must be at least 1.')
    .max(MAX_PAGE_SIZE, `Limit cannot exceed ${MAX_PAGE_SIZE}.`)
    .default(DEFAULT_PAGE_SIZE),
});

export type PaginationQuery = z.infer<typeof paginationQuerySchema>;

export function toPrismaPagination({ page, limit }: PaginationQuery): {
  skip: number;
  take: number;
} {
  return {
    skip: (page - 1) * limit,
    take: limit,
  };
}

// -----------------------------------------------------------------------------
// Common identifier & date-only helpers
// -----------------------------------------------------------------------------

export const uuidSchema = z.string().uuid('Must be a valid UUID.');

const ISO_DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

function isValidCalendarDate(isoDay: string): boolean {
  if (!ISO_DATE_RE.test(isoDay)) return false;
  const [y, m, d] = isoDay.split('-').map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d));
  return (
    dt.getUTCFullYear() === y &&
    dt.getUTCMonth() === m - 1 &&
    dt.getUTCDate() === d
  );
}

/** Validates a strict YYYY-MM-DD calendar date string (rejects invalid dates like 2026-02-30). */
export const isoDateSchema = z
  .string()
  .trim()
  .refine(isValidCalendarDate, 'Date must be a valid YYYY-MM-DD calendar date.');

/** Converts a validated YYYY-MM-DD string to a UTC midnight Date for PostgreSQL @db.Date columns. */
export function parseUtcDateOnly(isoDay: string): Date {
  return new Date(`${isoDay}T00:00:00.000Z`);
}

export const dateRangeQuerySchema = z
  .object({
    startDate: isoDateSchema.optional(),
    endDate: isoDateSchema.optional(),
  })
  .refine(
    (data) => !data.startDate || !data.endDate || data.endDate >= data.startDate,
    {
      message: 'endDate cannot be earlier than startDate.',
      path: ['endDate'],
    },
  );

// -----------------------------------------------------------------------------
// Exact decimal / monetary string validation (avoids unsafe floating-point math)
// -----------------------------------------------------------------------------

interface DecimalOptions {
  maxDecimals: number;
  allowNegative?: boolean;
  allowZero?: boolean;
}

function createDecimalStringSchema({
  maxDecimals,
  allowNegative = false,
  allowZero = true,
}: DecimalOptions) {
  const pattern = allowNegative
    ? new RegExp(`^-?\\d+(?:\\.\\d{1,${maxDecimals}})?$`)
    : new RegExp(`^\\d+(?:\\.\\d{1,${maxDecimals}})?$`);

  return z
    .union([z.string(), z.number()])
    .transform((val) => {
      if (typeof val === 'number') {
        if (!Number.isFinite(val)) return 'NaN';
        return String(val);
      }
      return val.trim();
    })
    .refine((str) => pattern.test(str), {
      message: `Must be a valid decimal with at most ${maxDecimals} decimal places${
        allowNegative ? '' : ' and cannot be negative'
      }.`,
    })
    .refine(
      (str) => {
        if (allowZero) return true;
        const normalized = str.replace('-', '').replace('.', '');
        return /[1-9]/.test(normalized);
      },
      { message: 'Value must be greater than zero.' },
    );
}

/** Non-negative INR monetary string with up to 2 decimal places (matches Decimal(12, 2)). */
export const moneySchema = createDecimalStringSchema({
  maxDecimals: 2,
  allowNegative: false,
  allowZero: true,
});

/** Non-negative quantity string with up to 3 decimal places (matches Decimal(12, 3)). */
export const quantitySchema = createDecimalStringSchema({
  maxDecimals: 3,
  allowNegative: false,
  allowZero: true,
});

/** Strictly positive quantity string (> 0) with up to 3 decimal places. */
export const positiveQuantitySchema = createDecimalStringSchema({
  maxDecimals: 3,
  allowNegative: false,
  allowZero: false,
});

/** Signed non-zero delta string (+/-) with up to 3 decimal places (for adjustments). */
export const signedNonZeroQuantitySchema = createDecimalStringSchema({
  maxDecimals: 3,
  allowNegative: true,
  allowZero: false,
});
