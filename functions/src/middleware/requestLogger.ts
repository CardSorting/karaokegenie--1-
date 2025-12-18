import { Request, Response, NextFunction } from 'express';
import { Logger } from '../utils/observability';

/**
 * Middleware to log incoming requests and execution time.
 * Adds a request ID to the current logger context if integrated.
 */
export function requestLogger(req: Request, res: Response, next: NextFunction) {
    const start = process.hrtime();
    const requestId = (req.headers['x-request-id'] as string) || `req_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    // Attach query/body length for debugging (be careful with PII in body)
    Logger.event('request_started', {
        requestId,
        method: req.method,
        path: req.path,
        query: req.query,
        ip: req.ip
    });

    // Capture response finish
    res.on('finish', () => {
        const [seconds, nanoseconds] = process.hrtime(start);
        const durationMs = (seconds * 1000) + (nanoseconds / 1e6);

        Logger.event('request_completed', {
            requestId,
            method: req.method,
            path: req.path,
            statusCode: res.statusCode,
            durationMs: Math.round(durationMs * 100) / 100
        });
    });

    // Provide requestId to downstream controllers via res.locals or strictly context
    res.locals.requestId = requestId;

    next();
}
