import { Request, Response } from 'express';
import { jobService } from '../services/jobs/JobService';
import { Logger } from '../utils/observability';

// Client-facing: Submit a job (Keep for legacy/bookkeeping, but remove orchestration)
export async function submitVideoAssetsJob(req: Request, res: Response) {
    try {
        const { gcsPath, mimeType, style, aspectRatio } = req.body;
        const authenticatedUser = req.user;
        if (!authenticatedUser) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const jobId = await jobService.createJob(authenticatedUser.uid, 'video_assets', {
            gcsPath,
            mimeType,
            style,
            aspectRatio
        });

        // Orchestration removed as per frontend strategy mirror
        Logger.event('video_assets_submitted_legacy', { jobId });

        return res.status(202).json({ jobId, status: 'pending', message: 'Backend asset generation disabled. Mirroring frontend strategy.' });
    } catch (error: any) {
        Logger.error('Failed to submit asset job', error);
        return res.status(500).json({ error: 'Job submission failed' });
    }
}


