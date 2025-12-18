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
            // Optimistic progress update
            onProgress?.({ lyrics: 'loading', storyboard: 'loading' });

            const base64Data = extractBase64Data(await fileToBase64(file));

            const apiUrl = getApiUrl('generateVideoAssets');
            const headers = await getAuthHeaders();

            // Call the backend endpoint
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

            const { audioUrl, lrcContent, scenes: rawScenes } = await response.json();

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

            onProgress?.({ lyrics: 'success', storyboard: 'success' });

            stopTimer();
            logger.trackEvent('video_generation_completed', { sceneCount: scenes.length });

            return { audioUrl, lrcContent, parsedLyrics, scenes };

        } catch (error: any) {
            stopTimer();
            onProgress?.({ lyrics: 'error', storyboard: 'error' });
            logger.trackError('Video Asset Generation Failed', { error: error.message });
            throw error;
        }
    }
};
