import { Prisma } from '@prisma/client';
import type { NextFunction, Request, Response } from 'express';
import { ZodError } from 'zod';
import { AppError } from '../utils/appError.js';

export function notFoundHandler(req: Request, res: Response): void {
  res.status(404).json({
    error: 'Not Found',
    message: `Route ${req.method} ${req.originalUrl} is not defined.`,
  });
}

function handlePrismaKnownError(
  err: Prisma.PrismaClientKnownRequestError,
  res: Response,
): boolean {
  switch (err.code) {
    case 'P2002': {
      const target = err.meta?.target;
      const fields =
        Array.isArray(target) && target.every((item) => typeof item === 'string')
          ? ` (${target.join(', ')})`
          : '';
      res.status(409).json({
        error: 'Conflict',
        message: `A record with the same unique value already exists${fields}.`,
      });
      return true;
    }

    case 'P2025':
      res.status(404).json({
        error: 'Not Found',
        message: 'The requested record was not found.',
      });
      return true;

    case 'P2003':
      res.status(409).json({
        error: 'Conflict',
        message: 'Operation conflicts with a related record constraint.',
      });
      return true;

    case 'P2000':
      res.status(400).json({
        error: 'Validation Error',
        message: 'A provided value exceeds the maximum allowed length.',
      });
      return true;

    case 'P2004':
    case 'P2010': {
      const metaCode = typeof err.meta?.code === 'string' ? err.meta.code : '';
      const rawMessage = err.message ?? '';

      if (metaCode === '23514' || /violates check constraint/i.test(rawMessage)) {
        res.status(400).json({
          error: 'Constraint Violation',
          message: 'The submitted values violate a database integrity rule.',
        });
        return true;
      }

      if (metaCode === '23505' || /duplicate key value/i.test(rawMessage)) {
        res.status(409).json({
          error: 'Conflict',
          message: 'A record with the same unique value already exists.',
        });
        return true;
      }

      if (metaCode === '23503' || /violates foreign key constraint/i.test(rawMessage)) {
        res.status(409).json({
          error: 'Conflict',
          message: 'Operation conflicts with a related record constraint.',
        });
        return true;
      }

      if (metaCode === 'P0001' || /append-only/i.test(rawMessage)) {
        res.status(409).json({
          error: 'Conflict',
          message: 'This record is append-only and cannot be modified or deleted.',
        });
        return true;
      }

      return false;
    }

    default:
      return false;
  }
}

export function errorHandler(
  err: unknown,
  _req: Request,
  res: Response,
  _next: NextFunction,
): void {
  if (err instanceof AppError) {
    res.status(err.statusCode).json({
      error: err.errorCode,
      message: err.message,
    });
    return;
  }

  if (err instanceof ZodError) {
    res.status(400).json({
      error: 'Validation Error',
      message: err.issues
        .map((issue) => `${issue.path.join('.') || 'body'}: ${issue.message}`)
        .join('; '),
    });
    return;
  }

  if (err instanceof SyntaxError && 'body' in err) {
    res.status(400).json({
      error: 'Bad Request',
      message: 'Malformed JSON request body.',
    });
    return;
  }

  if (err instanceof Prisma.PrismaClientKnownRequestError) {
    if (handlePrismaKnownError(err, res)) {
      return;
    }
  }

  if (err instanceof Prisma.PrismaClientValidationError) {
    res.status(400).json({
      error: 'Validation Error',
      message: 'Invalid query or input parameters.',
    });
    return;
  }

  const statusCode = res.statusCode >= 400 ? res.statusCode : 500;
  res.status(statusCode).json({
    error: statusCode >= 500 ? 'Internal Server Error' : 'Request Error',
    message:
      statusCode >= 500
        ? 'An unexpected error occurred.'
        : err instanceof Error
          ? err.message
          : 'Request failed.',
  });
}
