import type { Request, Response, NextFunction } from 'express';
import CustomError from '../errors/CustomError.ts';

function isCustomError(error: unknown): error is CustomError<string> {
  return error instanceof CustomError;
}

/**
 * Global error handling middleware.
 *
 * @param {Object} req - The Express request object.
 * @param {Object} res - The Express response object.
 * @param {Function} next - The next middleware function in the stack.
 */
export const globalErrorHandler = (
  err: unknown,
  req: Request,
  res: Response,
  next: NextFunction,
) => {
  /**
   * If the response has already been sent, prevent double rendering. This can happen if the
   * process of rendering an error triggers an error itself.
   */
  if (res.headersSent) {
    next(err instanceof Error ? err : new Error('Unhandled error after response was sent'));
    return;
  }
  if (isCustomError(err)) {
    res.status(err.statusCode).json({
      error: {
        message: err.message,
        statusCode: err.statusCode,
        code: err.code,
      },
    });
    return;
  }

  const message = `Unhandled API error for ${req.method} ${req.originalUrl}`;
  if (err instanceof Error) {
    console.error(message, err.stack ?? err.message);
  } else {
    console.error(message, 'A non-Error value was thrown');
  }
  res.status(500).json({ error: { message: 'An unexpected error occurred' } });
};
