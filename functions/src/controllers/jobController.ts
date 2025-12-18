import { Request, Response } from 'express';
import { jobService } from '../services/jobs/JobService';
import { Logger } from '../utils/observability';

export const getJobStatus = async (req: Request, res: Response) => {
    try {
        const { jobId } = req.params;
        const authenticatedUser = (req as any).user;

        if (!jobId) {
            return res.status(400).json({ error: 'Missing jobId' });
        }

        const job = await jobService.getJob(jobId);

        if (!job) {
            return res.status(404).json({ error: 'Job not found' });
        }

        // Security check: ensure the job belongs to the authenticated user
        if (job.userId !== authenticatedUser.uid) {
            Logger.warn('Unauthorized job status check', { jobId, userId: authenticatedUser.uid });
            return res.status(403).json({ error: 'Unauthorized' });
        }

        return res.status(200).json({
            id: job.id,
            status: job.status,
            result: job.result,
            error: job.error
        });

    } catch (error: any) {
        Logger.error('Failed to get job status', error);
        return res.status(500).json({ error: 'Internal server error' });
    }
};
