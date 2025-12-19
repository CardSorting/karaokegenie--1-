import { parseLrc } from '../../utils/lrcParser';
import { logger } from '../../utils/observability';
import { getApiUrl, getAuthHeaders } from '../../utils/api';
import { Scene, LyricLine, ProcessingState, AspectRatio } from '../../types';
import { generateLrcFromAudio, generateStoryboardFromAudio } from './geminiService';
import { fileToBase64, extractBase64Data } from '../../utils/fileUtils';
import { uploadImageFromUrl } from '../storage/storageService';

export interface VideoGenerationResult {
    audioUrl?: string; // Durable URL from backend
    lrcContent: string;
    parsedLyrics: LyricLine[];
    scenes: Scene[];
}

export interface MetadataResult {
    audioUrl: string;
    lyrics: string;
    parsedLyrics: LyricLine[];
    scenes: Scene[];
    audioBase64: string; // Needed for subsequent image generation if we don't want to re-process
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

    async generateMetadata(
        file: File,
        style: string,
        onProgress?: (status: Partial<ProcessingState>) => void
    ): Promise<MetadataResult> {
        const stopTimer = logger.startTimer('Video Metadata Generation');

        try {
            onProgress?.({ status: 'loading', phase: 'uploading', message: 'Uploading audio file...' });
            const extension = file.name.split('.').pop() || 'mp3';
            const { url: uploadUrl, gcsPath } = await this.getUploadUrl(extension, file.type);
            await this.uploadFileToGCS(file, uploadUrl);

            const bucketName = import.meta.env.VITE_FIREBASE_STORAGE_BUCKET || 'dreambeebee.firebasestorage.app';
            const audioUrl = `https://storage.googleapis.com/${bucketName}/${gcsPath}`;

            onProgress?.({ phase: 'generating', message: 'Preparing audio for AI...' });
            const dataUrl = await fileToBase64(file);
            const audioBase64 = extractBase64Data(dataUrl);

            onProgress?.({ phase: 'generating', message: 'AI generating lyrics...' });
            const lyrics = await generateLrcFromAudio(audioBase64, file.type);

            onProgress?.({ phase: 'generating', message: 'AI generating storyboard...' });
            const rawScenes = await generateStoryboardFromAudio(audioBase64, file.type, style);

            const parsedLyrics = parseLrc(lyrics || "");
            const scenes: Scene[] = (rawScenes || []).map((s: any, i: number) => ({
                id: `scene-${i}-${Date.now()}`,
                time: s.time || (i * 15),
                description: s.description || `Scene ${i + 1}`,
                prompt: s.prompt || "Abstract",
                imageUrl: null,
                status: 'pending' as const
            }));

            stopTimer();
            return { audioUrl, lyrics, parsedLyrics, scenes, audioBase64 };
        } catch (error: any) {
            stopTimer();
            throw error;
        }
    },

    async generateScenesImages(
        scenes: Scene[],
        userId: string,
        aspectRatio: AspectRatio = '9:16',
        onSceneComplete?: (index: number, imageUrl: string) => void,
        onSceneError?: (index: number, error: string) => void
    ): Promise<Scene[]> {
        const totalScenes = scenes.length;
        const updatedScenes = [...scenes];

        // Process in small batches or one-by-one for robustness as requested
        for (let i = 0; i < totalScenes; i++) {
            const s = updatedScenes[i];
            s.status = 'generating';

            try {
                let imageUrl: string;
                try {
                    const apiUrl = getApiUrl('generateImage');
                    const headers = await getAuthHeaders();

                    const response = await fetch(apiUrl, {
                        method: 'POST',
                        headers,
                        body: JSON.stringify({
                            prompt: s.prompt,
                            aspectRatio: aspectRatio === '9:16' ? '9:16' : '16:9'
                        })
                    });

                    if (!response.ok) {
                        const errorData = await response.json().catch(() => ({}));
                        throw new Error(errorData.error || `Failed to generate image: ${response.status}`);
                    }

                    const result = await response.json();
                    imageUrl = result.imageUrl;
                } catch (err: any) {
                    console.error(`Failed to generate image for scene ${i}`, err);
                    throw err;
                }

                s.imageUrl = imageUrl;
                s.status = 'completed';
                onSceneComplete?.(i, imageUrl);
            } catch (err: any) {
                console.error(`Failed to generate image for scene ${i}`, err);
                s.status = 'error';
                onSceneError?.(i, err.message);
            }
        }

        return updatedScenes;
    },

    // Legacy method maintained for backward compatibility (refactored to use new methods)
    async generateAssets(
        file: File,
        style: string,
        userId: string,
        aspectRatio: AspectRatio = '9:16',
        onProgress?: (status: Partial<ProcessingState>) => void
    ): Promise<VideoGenerationResult> {
        const metadata = await this.generateMetadata(file, style, onProgress);

        onProgress?.({ phase: 'processing_images', message: `AI generating visuals (1/${metadata.scenes.length})...` });

        const finalScenes = await this.generateScenesImages(
            metadata.scenes,
            userId,
            aspectRatio,
            (index) => {
                onProgress?.({
                    phase: 'processing_images',
                    message: `AI generating visuals (${Math.min(index + 2, metadata.scenes.length)}/${metadata.scenes.length})...`
                });
            }
        );

        onProgress?.({ status: 'success', phase: 'finalizing', message: 'Complete!' });

        return {
            audioUrl: metadata.audioUrl,
            lrcContent: metadata.lyrics,
            parsedLyrics: metadata.parsedLyrics,
            scenes: finalScenes
        };
    }
};
