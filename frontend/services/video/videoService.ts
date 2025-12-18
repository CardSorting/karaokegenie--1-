import { parseLrc } from '../../utils/lrcParser';
import { logger } from '../../utils/observability';
import { getApiUrl, getAuthHeaders } from '../../utils/api';
import { Scene, LyricLine, ProcessingState, AspectRatio } from '../../types';
import { generateLrcFromAudio, generateStoryboardFromAudio, generateBackgroundImage } from './geminiService';
import { fileToBase64, extractBase64Data } from '../../utils/fileUtils';
import { uploadImageFromUrl } from '../storage/storageService';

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
        userId: string,
        aspectRatio: AspectRatio = '9:16',
        onProgress?: (status: Partial<ProcessingState>) => void
    ): Promise<VideoGenerationResult> {
        const stopTimer = logger.startTimer('Video Asset Generation (Frontend Gemini)');
        logger.trackEvent('video_generation_started_frontend', { fileName: file.name, style, aspectRatio });

        try {
            // Phase 1: Upload File (Still needed for storage/background use)
            onProgress?.({ status: 'loading', phase: 'uploading', message: 'Uploading audio file...' });

            const extension = file.name.split('.').pop() || 'mp3';
            const { url: uploadUrl, gcsPath } = await this.getUploadUrl(extension, file.type);
            await this.uploadFileToGCS(file, uploadUrl);

            // Construct audio URL
            const bucketName = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'dreambeebee.firebasestorage.app';
            const audioUrl = `https://storage.googleapis.com/${bucketName}/${gcsPath}`;

            // Phase 2: Convert to Base64 for Gemini
            onProgress?.({ phase: 'generating', message: 'Preparing audio for AI...' });
            const dataUrl = await fileToBase64(file);
            const audioBase64 = extractBase64Data(dataUrl);

            // Phase 3: Generate Lyrics
            onProgress?.({ phase: 'generating', message: 'AI generating lyrics...' });
            const lyrics = await generateLrcFromAudio(audioBase64, file.type);

            // Phase 4: Generate Storyboard
            onProgress?.({ phase: 'generating', message: 'AI generating storyboard...' });
            const rawScenes = await generateStoryboardFromAudio(audioBase64, file.type, style);

            // Phase 5: Generate Images for Scenes
            const totalScenes = rawScenes.length;
            const scenesWithImages: Scene[] = [];

            for (let i = 0; i < totalScenes; i++) {
                const s = rawScenes[i];
                onProgress?.({
                    phase: 'processing_images',
                    message: `AI generating visuals (${i + 1}/${totalScenes})...`
                });

                try {
                    let imageUrl: string;
                    try {
                        const base64Image = await generateBackgroundImage(s.prompt, aspectRatio);
                        // Save to Firebase Storage
                        imageUrl = await uploadImageFromUrl(base64Image, userId);
                    } catch (err: any) {
                        if (err.message === "IMAGE_SAFETY_FILTERED") {
                            console.warn(`Safety filter hit for scene ${i}, retrying with safe prompt`);
                            const fallbackBase64 = await generateBackgroundImage(`Artistic cinematic visualization of ${s.description}`, aspectRatio);
                            imageUrl = await uploadImageFromUrl(fallbackBase64, userId);
                        } else {
                            throw err;
                        }
                    }

                    scenesWithImages.push({
                        id: `scene-${i}-${Date.now()}`,
                        time: s.time || (i * 15),
                        description: s.description || `Scene ${i + 1}`,
                        prompt: s.prompt || "Abstract",
                        imageUrl: imageUrl,
                        status: 'completed' as const
                    });
                } catch (err) {
                    console.error(`Failed to generate image for scene ${i}`, err);
                    scenesWithImages.push({
                        id: `scene-${i}-${Date.now()}`,
                        time: s.time || (i * 15),
                        description: s.description || `Scene ${i + 1}`,
                        prompt: s.prompt || "Abstract",
                        imageUrl: null,
                        status: 'error' as const
                    });
                }
            }

            // Phase 6: Finalizing
            onProgress?.({ phase: 'finalizing', message: 'Complete!' });

            const parsedLyrics = parseLrc(lyrics || "");
            const scenes: Scene[] = scenesWithImages;

            onProgress?.({ status: 'success', phase: 'finalizing', message: 'Complete!' });

            stopTimer();
            logger.trackEvent('video_generation_completed_frontend', { sceneCount: scenes.length });

            return { audioUrl, lrcContent: lyrics, parsedLyrics, scenes };

        } catch (error: any) {
            stopTimer();
            onProgress?.({ status: 'error', message: error.message || 'Generation failed' });
            logger.trackError('Video Asset Generation Failed (Frontend Gemini)', { error: error.message });
            throw error;
        }
    }
};
