import { Request, Response } from 'express';
import { jobService } from '../services/jobs/JobService';
import { Logger } from '../utils/observability';

/**
 * Get job status by ID.
 * Allows clients to poll for job completion.
 */
export async function getJobStatus(req: Request, res: Response) {
    try {
        const { jobId } = req.params;
        const authenticatedUser = req.user;
        
        if (!authenticatedUser) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        
        if (!jobId) {
            return res.status(400).json({ error: 'Missing jobId' });
        }
        
        const job = await jobService.getJob(jobId);
        
        if (!job) {
            return res.status(404).json({ error: 'Job not found' });
        }
        
        // Verify ownership
        if (job.userId !== authenticatedUser.uid) {
            return res.status(403).json({ error: 'Forbidden: Job belongs to another user' });
        }
        
        return res.status(200).json({
            id: job.id,
            type: job.type,
            status: job.status,
            result: job.result,
            error: job.error,
            createdAt: job.createdAt,
            updatedAt: job.updatedAt
        });
    } catch (error: any) {
        Logger.error('Error getting job status', error);
        return res.status(500).json({ error: error.message || 'Failed to get job status' });
    }
}

