import { Request, Response } from 'express';
import { gcsService } from '../services/storage/gcsService';
import { Logger } from '../utils/observability';

export async function getUploadUrl(req: Request, res: Response) {
    const authenticatedUser = req.user;
    if (!authenticatedUser) {
        return res.status(401).json({ error: 'Unauthorized' });
    }
    const { extension, contentType } = req.body;
    if (!extension || !contentType) {
        return res.status(400).json({ error: 'Missing file metadata (extension, contentType)' });
    }
    try {
        const { url, gcsPath } = await gcsService.getUploadSignedUrl(authenticatedUser.uid, extension, contentType);
        Logger.event('upload_url_generated', {
            userId: authenticatedUser.uid,
            contentType,
            gcsPath
        });
        return res.status(200).json({ url, gcsPath });
    } catch (error: any) {
        Logger.error('Failed to generate upload URL', error);
        return res.status(500).json({ error: `Failed to generate upload URL: ${error.message}` });
    }
}

