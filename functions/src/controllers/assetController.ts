import { Request, Response } from 'express';
import { geminiService } from '../services/ai/GeminiService';
import { imageGenerationService } from '../services/ai/ImageGenerationService';
import { gcsService } from '../services/storage/gcsService';
import { Logger } from '../utils/observability';

export const generateVideoAssets = async (req: Request, res: Response) => {
    const { audioBase64, mimeType, style, aspectRatio } = req.body;
    const authenticatedUser = (req as any).user;
    const requestId = res.locals.requestId || `req_${Date.now()}`;

    Logger.event('video_assets_request_started', {
        requestId,
        userId: authenticatedUser.uid,
        style,
        aspectRatio
    });

    if (!audioBase64 || !mimeType) {
        return res.status(400).json({ error: 'Missing audio data' });
    }

    try {
        const audioBuffer = Buffer.from(audioBase64, 'base64');

        // Step 1: Upload audio and Generate Lyrics/Storyboard in parallel
        const audioUploadTask = gcsService.uploadAudioBuffer(audioBuffer, authenticatedUser.uid, mimeType)
            .then(url => {
                Logger.event('audio_uploaded', { requestId, audioUrl: url });
                return url;
            });

        const lyricsTask = geminiService.generateLyrics(audioBase64, mimeType, { requestId })
            .then(res => {
                Logger.event('lyrics_generated', { requestId });
                return res;
            });

        const storyboardTask = geminiService.generateStoryboard(audioBase64, mimeType, style, { requestId })
            .then(res => {
                Logger.event('storyboard_generated', { requestId });
                return res;
            });

        const [audioUrl, lrcContent, rawScenes] = await Promise.all([audioUploadTask, lyricsTask, storyboardTask]);

        // Step 2: Generate images for all scenes in parallel
        Logger.event('image_generation_started', {
            requestId,
            sceneCount: rawScenes.length
        });

        const scenesWithImages = await Promise.all(rawScenes.map(async (scene) => {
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
                return {
                    ...scene,
                    imageUrl: null,
                    filename: null,
                    error: error.message
                };
            }
        }));

        Logger.event('video_assets_request_completed', {
            requestId,
            lrcLength: lrcContent.length,
            sceneCount: scenesWithImages.length
        });

        return res.status(200).json({
            audioUrl,
            lrcContent,
            scenes: scenesWithImages
        });

    } catch (error: any) {
        Logger.error('Error generating video assets', error, { requestId });
        return res.status(500).json({ error: error.message || 'Failed to generate assets' });
    }
};
