import { Request, Response, NextFunction } from 'express';
import { logger } from '../utils/logger';
import { CorrelatedRequest } from './correlationId.middleware';

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly details?: unknown;

  constructor(message: string, statusCode = 500, details?: unknown) {
    super(message);
    this.statusCode = statusCode;
    this.details = details;
    Object.setPrototypeOf(this, AppError.prototype);
  }
}

export function notFoundHandler(req: Request, res: Response): void {
  const correlationId = (req as CorrelatedRequest).correlationId;
  res.status(404).json({
    success: false,
    correlationId,
    message: `Route not found: ${req.method} ${req.originalUrl}`,
  });
}

export function errorHandler(
  err: Error,
  req: Request,
  res: Response,
  _next: NextFunction
): void {
  const correlationId = (req as CorrelatedRequest).correlationId;
  const statusCode = err instanceof AppError ? err.statusCode : 500;
  const message = err instanceof AppError ? err.message : 'Internal server error';

  logger.error('Request processing error', {
    correlationId,
    method: req.method,
    path: req.originalUrl,
    statusCode,
    error: err.message,
  });

  res.status(statusCode).json({
    success: false,
    correlationId,
    message,
    ...(err instanceof AppError && err.details ? { details: err.details } : {}),
  });
}
