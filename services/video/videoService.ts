import { parseLrc } from '../../utils/lrcParser';
import { logger } from '../../utils/observability';
import { getApiUrl, getAuthHeaders } from '../../utils/api';
import { Scene, LyricLine, ProcessingState, AspectRatio } from '../../types';

export interface VideoGenerationResult {
    audioUrl?: string; // Durable URL from backend
    lrcContent: string;
    parsedLyrics: LyricLine[];
    scenes: Scene[];
}

export const videoService = {
    /**
     * Get a signed Upload URL from the backend
     */
    async getUploadUrl(extension: string, contentType: string): Promise<{ url: string; gcsPath: string }> {
        const apiUrl = getApiUrl('get-upload-url');
        const headers = await getAuthHeaders();

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({ extension, contentType })
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Failed to get upload URL: ${response.statusText}`);
        }

        return response.json();
    },

    /**
     * Upload file directly to GCS via signed URL
     */
    async uploadFileToGCS(file: File, uploadUrl: string, onProgress?: (progress: number) => void): Promise<void> {
        return new Promise((resolve, reject) => {
            const xhr = new XMLHttpRequest();
            xhr.open('PUT', uploadUrl);
            xhr.setRequestHeader('Content-Type', file.type);

            xhr.upload.onprogress = (e) => {
                if (e.lengthComputable && onProgress) {
                    onProgress((e.loaded / e.total) * 100);
                }
            };

            xhr.onload = () => {
                if (xhr.status >= 200 && xhr.status < 300) {
                    resolve();
                } else {
                    console.error('[videoService] Upload failed with status:', xhr.status, xhr.statusText);
                    console.error('[videoService] Response:', xhr.responseText);
                    reject(new Error(`Upload failed with status ${xhr.status}: ${xhr.statusText}`));
                }
            };

            xhr.onerror = () => {
                console.error('[videoService] Network error during upload to:', uploadUrl.split('?')[0]);
                console.error('[videoService] XHR Status:', xhr.status);
                reject(new Error('Network error during upload (likely CORS or disconnected)'));
            };
            xhr.send(file);
        });
    },

    /**
     * Generic job polling helper
     */
    async pollJob(jobId: string, onProgress?: (message: string) => void): Promise<any> {
        const apiUrl = getApiUrl(`jobs/${jobId}`);
        const headers = await getAuthHeaders();

        const startTime = Date.now();
        const timeout = 10 * 60 * 1000; // 10 minutes timeout

        while (Date.now() - startTime < timeout) {
            const response = await fetch(apiUrl, { headers });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `Job status check failed: ${response.statusText}`);
            }

            const job = await response.json();

            if (job.status === 'completed') {
                return job.result;
            }

            if (job.status === 'failed') {
                throw new Error(job.error || 'Job failed on server');
            }

            // Still processing
            if (onProgress) {
                onProgress(`Server processing: ${job.status}...`);
            }

            // Wait before next poll
            await new Promise(resolve => setTimeout(resolve, 3000));
        }

        throw new Error('Job polling timed out');
    },

    async generateAssets(
        file: File,
        style: string,
        aspectRatio: AspectRatio = '9:16',
        onProgress?: (status: Partial<ProcessingState>) => void
    ): Promise<VideoGenerationResult> {
        const stopTimer = logger.startTimer('Video Asset Generation (Backend Async)');
        logger.trackEvent('video_generation_started_async', { fileName: file.name, style, aspectRatio });

        try {
            // Phase 1: Get Upload URL
            onProgress?.({ status: 'loading', phase: 'uploading', message: 'Initiating upload...' });

            const extension = file.name.split('.').pop() || 'mp3';
            const { url: uploadUrl, gcsPath } = await this.getUploadUrl(extension, file.type);

            // Phase 2: Upload File
            onProgress?.({ phase: 'uploading', message: 'Uploading audio file...' });
            await this.uploadFileToGCS(file, uploadUrl);

            // Phase 3: Submit Job
            onProgress?.({ phase: 'generating', message: 'Submitting generation job...' });

            const submitUrl = getApiUrl('jobs/video-assets');
            const headers = await getAuthHeaders();

            const response = await fetch(submitUrl, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    gcsPath,
                    mimeType: file.type,
                    style,
                    aspectRatio
                })
            });

            if (!response.ok) {
                const errorData = await response.json().catch(() => ({}));
                throw new Error(errorData.error || `Server submission failed: ${response.statusText}`);
            }

            const { jobId } = await response.json();

            // Phase 4: Poll for completion
            onProgress?.({ phase: 'generating', message: 'AI generating lyrics and storyboard...' });

            const result = await this.pollJob(jobId, (msg) => {
                onProgress?.({ phase: 'generating', message: msg });
            });

            // Phase 5: Finalizing
            onProgress?.({ phase: 'finalizing', message: 'Complete!' });

            const { audioUrl, lyrics, scenes: rawScenes } = result;

            // Client-side post-processing (parsing LRC if needed, though backend returns structured lyrics usually)
            // Backend job result currently returns 'lyrics' which is the raw LRC string from processVideoAssetsJob
            const parsedLyrics = parseLrc(lyrics || "");

            const scenes: Scene[] = (rawScenes || []).map((s: any, i: number) => ({
                id: `scene-${i}-${Date.now()}`,
                time: s.time || (i * 15),
                description: s.description || `Scene ${i + 1}`,
                prompt: s.prompt || "Abstract",
                imageUrl: s.imageUrl || null,
                status: s.imageUrl ? 'completed' : 'pending' as const
            }));

            onProgress?.({ status: 'success', phase: 'finalizing', message: 'Complete!' });

            stopTimer();
            logger.trackEvent('video_generation_completed_async', { sceneCount: scenes.length });

            return { audioUrl, lrcContent: lyrics, parsedLyrics, scenes };

        } catch (error: any) {
            stopTimer();
            onProgress?.({ status: 'error', message: error.message || 'Generation failed' });
            logger.trackError('Video Asset Generation Failed (Async)', { error: error.message });
            throw error;
        }
    }
};
