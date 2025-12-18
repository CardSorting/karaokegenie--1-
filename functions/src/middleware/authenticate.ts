import { Request, Response, NextFunction } from 'express';
import * as admin from 'firebase-admin';
import { Logger } from '../utils/observability';

// Extend Express Request type to include user
declare global {
    namespace Express {
        interface Request {
            user?: admin.auth.DecodedIdToken;
        }
    }
}

/**
 * Middleware to authenticate requests using Firebase ID Token.
 * Populates req.user with decoded token.
 */
export async function authenticate(req: Request, res: Response, next: NextFunction) {
    const authHeader = req.headers.authorization;

    if (!authHeader?.startsWith('Bearer ')) {
        Logger.event('auth_failed', { reason: 'missing_header', path: req.path });
        res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
        return;
    }

    const idToken = authHeader.split('Bearer ')[1];

    try {
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        req.user = decodedToken;
        next();
    } catch (error: any) {
        Logger.error('Auth verification failed', error, { path: req.path });
        res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
}
