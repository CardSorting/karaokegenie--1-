import { Request, Response, NextFunction } from 'express';
import { Logger } from '../utils/observability';

/**
 * Middleware to ensure the request is coming from Google Cloud Tasks.
 * Checks for the presence of the 'X-CloudTasks-QueueName' header,
 * which is automatically stripped by Google Cloud from external requests.
 */
export const requireCloudTaskAuth = (req: Request, res: Response, next: NextFunction) => {
    const queueName = req.header('X-CloudTasks-QueueName');

    // Check for the Google-stripped header
    if (queueName) {
        return next();
    }

    // Optional: Allow local testing if explicit env var is set
    // if (process.env.FUNCTIONS_EMULATOR === 'true') return next();

    Logger.warn('Unauthorized attempt to access Cloud Task worker endpoint', {
        ip: req.ip,
        headers: req.headers
    });

    return res.status(403).json({ error: 'Unauthorized: Request must originate from Cloud Tasks' });
};
