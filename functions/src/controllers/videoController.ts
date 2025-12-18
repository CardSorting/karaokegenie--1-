import { Request, Response } from 'express';
// import { videoAssemblyService } from '../services/video/videoAssemblyService';
import { jobService } from '../services/jobs/JobService';
import { cloudTaskService } from '../services/queue/CloudTaskService';
import { videoDataService } from '../services/VideoDataService';
import { Logger } from '../utils/observability';
import { gcsService } from '../services/storage/gcsService';
import { modalService } from '../services/queue/ModalService';

// Client-facing: Submit render job
export const submitVideoRenderJob = async (req: Request, res: Response) => {
    try {
        const { audioUrl, lyrics, scenes, fps, resolution, title } = req.body;
        const authenticatedUser = (req as any).user;

        if (!audioUrl || !lyrics || !scenes) {
            return res.status(400).json({ error: 'Missing required fields' });
        }

        const jobId = await jobService.createJob(authenticatedUser.uid, 'video_render', {
            audioUrl,
            lyrics,
            scenes,
            fps,
            resolution,
            title
        });

        // Enqueue Cloud Task
        await cloudTaskService.enqueueTask('/worker/process-render', { jobId });

        return res.status(202).json({ jobId, status: 'pending' });

    } catch (error: any) {
        Logger.error('Failed to submit render job', error);
        return res.status(500).json({ error: 'Job submission failed' });
    }
};

// Worker: Process render job
export const processVideoRenderJob = async (req: Request, res: Response) => {
    const { jobId } = req.body;

    try {
        Logger.event('worker_start_render', { jobId });

        if (!jobId) return res.status(400).send('No jobId');

        const job = await jobService.getJob(jobId);
        if (!job) return res.status(404).send('Job not found');

        if (job.status === 'completed' || job.status === 'failed') {
            return res.status(200).send('Already processed');
        }

        await jobService.startJob(jobId);

        const { audioUrl, lyrics, scenes, fps, resolution } = job.data;

        const webhookSecret = process.env.WEBHOOK_SECRET || 'dev-secret';
        const callbackUrl = `${process.env.API_BASE_URL}/webhooks/video-completed`;

        // Use Modal Service for Heavy Rendering (Async GPU Offload)
        await modalService.triggerRender(jobId, {
            audioUrl,
            lyrics,
            scenes,
            fps,
            resolution,
            webhookSecret,
            callbackUrl
        });

        // We do NOT complete the job here. We wait for the webhook.
        // We can optionally update status to 'rendering' if jobService supports it, 
        // essentially keeping it in 'in_progress' state.
        Logger.event('worker_dispatched_modal', { jobId });

        return res.status(200).send('Dispatched to Modal');

    } catch (error: any) {
        Logger.error('Worker failed dispatch', error, { jobId });
        // Only fail job if dispatch fails. If Modal fails later, webhook handles it.
        if (jobId) await jobService.failJob(jobId, error.message);
        return res.status(500).send(error.message);
    }
};

// Webhook: Handle completion from Modal
export const handleVideoCompletion = async (req: Request, res: Response) => {
    try {
        const { jobId, status, duration, error, secret } = req.body;

        // Validate Secret
        if (secret !== (process.env.WEBHOOK_SECRET || 'dev-secret')) {
            Logger.warn('Invalid webhook secret', { jobId });
            return res.status(403).send('Forbidden');
        }

        const job = await jobService.getJob(jobId);
        if (!job) {
            Logger.warn('Job not found in webhook', { jobId });
            return res.status(404).send('Job not found');
        }

        if (status === 'success') {
            // Save Metadata
            const { audioUrl, lyrics, scenes, title } = job.data;
            const thumbnailUrl = scenes.length > 0 ? scenes[0].imageUrl : null;

            // Generate View URL (Signed GET)
            const destination = `rendered_videos/${jobId}.mp4`;
            const finalVideoUrl = await gcsService.getSignedUrl(destination);

            const videoMetadata = {
                audioUrl,
                lyrics,
                scenes,
                thumbnailUrl,
                title: title || 'Karaoke Video',
                duration: duration || 0,
                genre: 'Pop' // TODO: Get from job data if available
            };

            const savedVideo = await videoDataService.saveVideoMetadata(job.userId, videoMetadata);
            await jobService.completeJob(jobId, { videoUrl: finalVideoUrl, videoId: savedVideo.id, duration });
            Logger.event('worker_success_render_async', { jobId, videoUrl: finalVideoUrl });
        } else {
            await jobService.failJob(jobId, error || 'Unknown Modal Error');
            Logger.error('worker_failed_render_async', new Error(error), { jobId });
        }

        return res.status(200).send('Webhook Received');

    } catch (err: any) {
        Logger.error('Webhook processing error', err);
        return res.status(500).send('Internal Error');
    }
};

// Legacy Sync Endpoint (Deprecated)
export const renderVideo = async (req: Request, res: Response) => {
    // For backward compatibility or testing, we could keep it, 
    // but we really want to push users to the async flow.
    // Let's wrap the submitJob.
    return submitVideoRenderJob(req, res);
};
