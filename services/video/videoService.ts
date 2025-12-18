import { extractBase64Data, fileToBase64 } from '../../utils/fileUtils';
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
    async generateAssets(
        file: File,
        style: string,
        aspectRatio: AspectRatio = '9:16',
        onProgress?: (status: Partial<ProcessingState>) => void
    ): Promise<VideoGenerationResult> {
        const stopTimer = logger.startTimer('Video Asset Generation (Backend)');
        logger.trackEvent('video_generation_started', { fileName: file.name, style, aspectRatio });

        try {
            // Phase 1: Uploading
            onProgress?.({ status: 'loading', phase: 'uploading', message: 'Preparing audio file...' });

            const base64Data = extractBase64Data(await fileToBase64(file));

            // Phase 2: Generating
            onProgress?.({ phase: 'generating', message: 'AI generating lyrics and storyboard...' });

            const apiUrl = getApiUrl('generateVideoAssets');
            const headers = await getAuthHeaders();

            const response = await fetch(apiUrl, {
                method: 'POST',
                headers,
                body: JSON.stringify({
                    audioBase64: base64Data,
                    mimeType: file.type,
                    style,
                    aspectRatio
                })
            });

            if (!response.ok) {
                const errorData = await response.json();
                throw new Error(errorData.error || `Server error: ${response.statusText}`);
            }

            // Phase 3: Processing images (returned from backend)
            onProgress?.({ phase: 'processing_images', message: 'Processing scene images...' });

            const { audioUrl, lrcContent, scenes: rawScenes } = await response.json();

            // Phase 4: Finalizing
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

