import { generateLrcFromAudio, generateStoryboardFromAudio } from './geminiService';
import { extractBase64Data, fileToBase64 } from '../utils/fileUtils';
import { parseLrc } from '../utils/lrcParser';
import { logger } from '../utils/observability';
import { Scene, LyricLine, ProcessingState } from '../types';

export interface VideoGenerationResult {
    lrcContent: string;
    parsedLyrics: LyricLine[];
    scenes: Scene[];
}

/**
 * Service to orchestrate the generation of video assets (lyrics and storyboards).
 */
export const videoService = {
    async generateAssets(
        file: File,
        style: string,
        onProgress?: (status: Partial<ProcessingState>) => void
    ): Promise<VideoGenerationResult> {
        const stopTimer = logger.startTimer('Video Asset Generation');
        logger.trackEvent('video_generation_started', { fileName: file.name, style });

        try {
            const base64Data = extractBase64Data(await fileToBase64(file));

            const lyricsTask = generateLrcFromAudio(base64Data, file.type)
                .then(res => {
                    onProgress?.({ lyrics: 'success' });
                    return { status: 'fulfilled' as const, value: res };
                })
                .catch(err => {
                    onProgress?.({ lyrics: 'error' });
                    return { status: 'rejected' as const, reason: err };
                });

            const storyboardTask = generateStoryboardFromAudio(base64Data, file.type, style)
                .then(res => {
                    onProgress?.({ storyboard: 'success' });
                    return { status: 'fulfilled' as const, value: res };
                })
                .catch(err => {
                    onProgress?.({ storyboard: 'error' });
                    return { status: 'rejected' as const, reason: err };
                });

            const [lyricsRes, storyboardRes] = await Promise.all([lyricsTask, storyboardTask]);

            let lrcContent = "";
            let parsedLyrics: LyricLine[] = [];
            if (lyricsRes.status === 'fulfilled') {
                lrcContent = lyricsRes.value;
                parsedLyrics = parseLrc(lyricsRes.value);
            } else {
                logger.trackError('Lyrics generation failed', { error: lyricsRes.reason });
                lrcContent = "[00:00.00] (Transcription unavailable)";
            }

            let scenes: Scene[] = [];
            if (storyboardRes.status === 'fulfilled') {
                const raw = storyboardRes.value;
                const validScenes = (Array.isArray(raw) && raw.length) ? raw : [{ time: 0, description: "Start", prompt: `Abstract ${style}` }];

                scenes = validScenes.map((s: any, i: number) => ({
                    id: `scene-${i}`,
                    time: s.time || (i * 15),
                    description: s.description || `Scene ${i + 1}`,
                    prompt: s.prompt || "Abstract",
                    imageUrl: null,
                    status: 'pending' as const
                }));
            } else {
                const errorStr = storyboardRes.reason?.message || String(storyboardRes.reason);
                logger.trackError('Storyboard generation failed', { error: errorStr });
                throw new Error(`Visual generation failed: ${errorStr}`);
            }

            stopTimer();
            logger.trackEvent('video_generation_completed', { sceneCount: scenes.length });

            return { lrcContent, parsedLyrics, scenes };
        } catch (error: any) {
            stopTimer();
            logger.trackError('Video Asset Generation Failed', { error: error.message });
            throw error;
        }
    }
};
