import { Request, Response } from 'express';
import { geminiService } from '../services/ai/GeminiService';
import { jobService } from '../services/jobs/JobService';
import { cloudTaskService } from '../services/queue/CloudTaskService';
import { Logger } from '../utils/observability';
// AspectRatio removed as it is not used in this file directly
// Actually, earlier error said "../services/ai/types" not found.
// I should check where AspectRatio is defined. It was used in the legacy function I pasted.
// I'll check GeminiService again to see where types are.

// Client-facing: Submit a job
export const submitVideoAssetsJob = async (req: Request, res: Response) => {
    try {
        const { gcsPath, mimeType, style, aspectRatio } = req.body;
        const authenticatedUser = (req as any).user;

        if (!gcsPath || !mimeType) {
            return res.status(400).json({ error: 'Missing required fields: gcsPath, mimeType' });
        }

        const jobId = await jobService.createJob(authenticatedUser.uid, 'video_assets', {
            gcsPath,
            mimeType,
            style,
            aspectRatio
        });

        // Enqueue Cloud Task
        await cloudTaskService.enqueueTask('/worker/process-assets', { jobId });

        return res.status(202).json({ jobId, status: 'pending' });

    } catch (error: any) {
        Logger.error('Failed to submit asset job', error);
        return res.status(500).json({ error: 'Job submission failed' });
    }
};

// Worker: Process the job (Internal/Cloud Task only)
export const processVideoAssetsJob = async (req: Request, res: Response) => {
    const { jobId } = req.body;

    try {
        Logger.event('worker_start_assets', { jobId });

        if (!jobId) {
            Logger.error('Worker received no jobId');
            return res.status(400).send('No jobId');
        }

        const job = await jobService.getJob(jobId);
        if (!job) {
            Logger.error('Worker job not found', { jobId });
            return res.status(404).send('Job not found');
        }

        if (job.status === 'completed' || job.status === 'failed') {
            Logger.event('worker_job_already_done', { jobId, status: job.status });
            return res.status(200).send('Already processed');
        }

        await jobService.startJob(jobId);
        const { gcsPath, mimeType, style, aspectRatio } = job.data;
        const context = { jobId, userId: job.userId };

        // 1. Generate Lyrics
        const lyrics = await geminiService.generateLyrics(gcsPath, mimeType, context);

        // 2. Generate Storyboard
        const scenes = await geminiService.generateStoryboard({ gcsPath }, mimeType, style || 'Cinematic', context);

        // 3. Format result
        const result = {
            lyrics,
            scenes,
            aspectRatio: aspectRatio || '9:16',
            audioUrl: `https://storage.googleapis.com/${process.env.STORAGE_BUCKET_NAME || `${process.env.GCLOUD_PROJECT}.firebasestorage.app`}/${gcsPath}` // Or signed URL if needed
        };

        await jobService.completeJob(jobId, result);
        Logger.event('worker_success_assets', { jobId });

        return res.status(200).send('OK');

    } catch (error: any) {
        Logger.error('Worker failed assets', error, { jobId });
        if (jobId) {
            await jobService.failJob(jobId, error.message);
        }
        // Return 200 to task queue to stop retries if it's a permanent error? 
        // Or 500 to retry? Let's return 500 to allow cloud task retries for transient issues.
        return res.status(500).send(error.message);
    }
};

/**
 * Legacy Synchronous Endpoint (Deprecated but kept for reference or direct calls if needed)
 * Can be removed once frontend fully migrates.
 */
// Re-add required imports for legacy function
import { imageGenerationService } from '../services/ai/ImageGenerationService';
import { pMap } from '../utils/concurrency';

/**
 * Legacy Synchronous Endpoint
 */
export const generateVideoAssets = async (req: Request, res: Response) => {
    try {
        const { gcsPath, mimeType, style, aspectRatio } = req.body;
        const authenticatedUser = (req as any).user;
        const requestId = res.locals.requestId || `req_${Date.now()}`;

        if (!gcsPath || !mimeType) {
            return res.status(400).json({ error: 'Missing required fields: gcsPath, mimeType' });
        }

        Logger.event('video_assets_sync_start', { requestId, userId: authenticatedUser.uid });
        const context = { requestId, userId: authenticatedUser.uid };

        // 1. Generate Lyrics
        const lyrics = await geminiService.generateLyrics(gcsPath, mimeType, context);

        // 2. Generate Storyboard
        const scenes = await geminiService.generateStoryboard({ gcsPath }, mimeType, style || 'Cinematic', context);

        // 3. Generate Images
        const scenesWithImages = await pMap(scenes, 3, async (scene) => {
            try {
                const imageResult = await imageGenerationService.generate({
                    prompt: scene.prompt,
                    aspectRatio: aspectRatio || '9:16',
                    userId: authenticatedUser.uid
                }, { requestId });
                return {
                    ...scene,
                    imageUrl: imageResult.imageUrl,
                    filename: imageResult.filename
                };
            } catch (error: any) {
                Logger.error(`Failed to generate image for scene`, error, { scene });
                return { ...scene, error: error.message };
            }
        });

        return res.status(200).json({
            lrcContent: lyrics,
            scenes: scenesWithImages,
            audioUrl: `https://storage.googleapis.com/${process.env.STORAGE_BUCKET_NAME || `${process.env.GCLOUD_PROJECT}.firebasestorage.app`}/${gcsPath}`
        });

    } catch (error: any) {
        Logger.error('Sync generation failed', error);
        return res.status(500).json({ error: error.message });
    }
};
