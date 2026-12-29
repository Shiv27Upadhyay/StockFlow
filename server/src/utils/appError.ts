export class AppError extends Error {
  public readonly statusCode: number;
  public readonly errorCode: string;

  constructor(statusCode: number, errorCode: string, message: string) {
    super(message);
    this.name = 'AppError';
    this.statusCode = statusCode;
    this.errorCode = errorCode;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export const unauthorizedError = (message = 'Authentication required.') =>
  new AppError(401, 'Unauthorized', message);

export const forbiddenError = (message = 'You do not have permission to perform this action.') =>
  new AppError(403, 'Forbidden', message);

export const badRequestError = (message = 'Invalid request.') =>
  new AppError(400, 'Bad Request', message);
