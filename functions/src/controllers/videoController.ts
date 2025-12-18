import { Request, Response } from 'express';
import { jobService } from '../services/jobs/JobService';
import { Logger } from '../utils/observability';

// Client-facing: Submit render job (Keep for bookkeeping/legacy if needed, but remove orchestration)
export async function submitVideoRenderJob(req: Request, res: Response) {
    try {
        const { audioUrl, lyrics, scenes, fps, resolution, title } = req.body;
        const authenticatedUser = req.user;
        if (!authenticatedUser) {
            return res.status(401).json({ error: 'Unauthorized' });
        }

        const jobId = await jobService.createJob(authenticatedUser.uid, 'video_render', {
            audioUrl,
            lyrics,
            scenes,
            fps,
            resolution,
            title
        });

        // Orchestration removed as per frontend strategy mirror
        Logger.event('video_render_submitted_legacy', { jobId });

        return res.status(202).json({ jobId, status: 'pending', message: 'Backend rendering disabled. Mirroring frontend strategy.' });
    } catch (error: any) {
        Logger.error('Failed to submit render job', error);
        return res.status(500).json({ error: 'Job submission failed' });
    }
}


