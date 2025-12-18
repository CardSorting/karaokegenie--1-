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

    async generateAssets(
        file: File,
        style: string,
        aspectRatio: AspectRatio = '9:16',
        onProgress?: (status: Partial<ProcessingState>) => void
    ): Promise<VideoGenerationResult> {
        const stopTimer = logger.startTimer('Video Asset Generation (Backend)');
        logger.trackEvent('video_generation_started', { fileName: file.name, style, aspectRatio });

        try {
            // Phase 1: Get Upload URL
            onProgress?.({ status: 'loading', phase: 'uploading', message: 'Initiating upload...' });

            const extension = file.name.split('.').pop() || 'mp3';
            const { url: uploadUrl, gcsPath } = await this.getUploadUrl(extension, file.type);

            // Phase 2: Upload File
            onProgress?.({ phase: 'uploading', message: 'Uploading audio file...' });
            await this.uploadFileToGCS(file, uploadUrl, (percent) => {
                // Optional: Granular progress update if the UI supports it
                // e.g. onProgress({ message: `Uploading ${Math.round(percent)}%...` });
            });

            // Phase 3: Generating Assets (Processing)
            onProgress?.({ phase: 'generating', message: 'AI generating lyrics and storyboard...' });

            const apiUrl = getApiUrl('generateVideoAssets');
            const headers = await getAuthHeaders();

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    gcsPath, // Send path instead of base64
                    mimeType: file.type,
                    style,
                    aspectRatio
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `Server error: ${response.statusText}`);
            }

            // Phase 4: Processing images (returned from backend)
            onProgress?.({ phase: 'processing_images', message: 'Processing scene images...' });

            const { audioUrl, lrcContent, scenes: rawScenes } = await response.json();

            // Phase 5: Finalizing
            onProgress?.({ phase: 'finalizing', message: 'Assembling final output...' });

            // Client-side post-processing
            const parsedLyrics = parseLrc(lrcContent || "");

            const validScenes = (Array.isArray(rawScenes) && rawScenes.length)
                ? rawScenes
                : [{ time: 0, description: "Start", prompt: `Abstract ${style}` }];

            const scenes: Scene[] = validScenes.map((s: any, i: number) => ({
                id: `scene-${i}-${Date.now()}`,
                time: s.time || (i * 15),
                description: s.description || `Scene ${i + 1}`,
                prompt: s.prompt || "Abstract",
                imageUrl: s.imageUrl || null,
                status: s.imageUrl ? 'completed' : 'pending' as const
            }));

            onProgress?.({ status: 'success', phase: 'finalizing', message: 'Complete!' });

            stopTimer();
            logger.trackEvent('video_generation_completed', { sceneCount: scenes.length });

            return { audioUrl, lrcContent, parsedLyrics, scenes };

        } catch (error: any) {
            stopTimer();
            onProgress?.({ status: 'error', message: error.message || 'Generation failed' });
            logger.trackError('Video Asset Generation Failed', { error: error.message });
            throw error;
        }
    }
};

