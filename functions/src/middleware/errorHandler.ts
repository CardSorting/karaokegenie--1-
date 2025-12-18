import { Request, Response, NextFunction } from 'express';
import { Logger } from '../utils/observability';

export interface ApiError extends Error {
    statusCode?: number;
    code?: string;
}

/**
 * Centralized error handler for Express.
 * Must be the last middleware added to the app.
 */
export function errorHandler(err: ApiError, req: Request, res: Response, next: NextFunction) {
    const statusCode = err.statusCode || 500;
    const requestId = res.locals.requestId || 'unknown';

    Logger.error('Unhandled API Error', err, {
        requestId,
        path: req.path,
        statusCode
    });

    res.status(statusCode).json({
        error: err.message || 'Internal Server Error',
        code: err.code || 'INTERNAL_ERROR',
        requestId // Return requestId to client for support
    });
}
