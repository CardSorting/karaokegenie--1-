import { KaraokeVideo } from '../../types';
import { getApiUrl, getAuthHeaders } from '../../utils/api';
import { logger } from '../../utils/observability';
import { videoService } from './videoService';

export type ProgressCallback = (percent: number) => void;

/**
 * Renders the karaoke video on the server using the async job pipeline.
 */
export const renderKaraokeVideoServerSide = async (
    video: KaraokeVideo,
    onProgress?: ProgressCallback,
    fps: number = 30,
    resolution: '720p' | '1080p' = '1080p'
): Promise<string> => {
    const stopTimer = logger.startTimer('Video Render (Backend Async)');
    logger.trackEvent('video_render_started_async', {
        videoId: video.id,
        resolution,
        sceneCount: video.scenes.length
    });

    try {
        const apiUrl = getApiUrl('jobs/render-video');
        const headers = await getAuthHeaders();

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                audioUrl: video.audioUrl,
                lyrics: video.lyrics,
                scenes: video.scenes,
                fps,
                resolution,
                title: video.title
            })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Render submission failed: ${response.statusText}`);
        }

        const { jobId } = await response.json();

        // Use the polling helper from videoService
        // We'll wrap it to handle the progress callback
        const result = await videoService.pollJob(jobId, (msg) => {
            // Since we don't have a granular percent from the backend yet, 
            // we'll just simulate some progress or just stay at a placeholder.
            // In a real scenario, the backend might update 'metadata.progress' in the job.
            onProgress?.(0.5); // 50% arbitrary progress while waiting
        });

        const { videoUrl } = result;

        if (!videoUrl) {
            throw new Error('Render completed but no video URL returned');
        }

        onProgress?.(1.0);
        stopTimer();
        logger.trackEvent('video_render_completed_async', { jobId, videoUrl });

        return videoUrl;

    } catch (error: any) {
        stopTimer();
        logger.trackError('Video Render Failed (Async)', { error: error.message });
        throw error;
    }
};
