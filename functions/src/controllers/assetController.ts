import { Request, Response } from 'express';
import { geminiService } from '../services/ai/GeminiService';

export const generateVideoAssets = async (req: Request, res: Response) => {
    const { audioBase64, mimeType, style } = req.body;
    const authenticatedUser = (req as any).user;
    const requestId = `req_${Date.now()}_${Math.random().toString(36).substring(7)}`;

    console.log(JSON.stringify({
        event: 'video_assets_request_started',
        requestId,
        userId: authenticatedUser.uid,
        style
    }));

    if (!audioBase64 || !mimeType) {
        return res.status(400).json({ error: 'Missing audio data' });
    }

    try {
        // Parallel execution for atomic efficiency
        const lyricsTask = geminiService.generateLyrics(audioBase64, mimeType)
            .then(res => {
                console.log(JSON.stringify({ event: 'lyrics_generated', requestId }));
                return res;
            });

        const storyboardTask = geminiService.generateStoryboard(audioBase64, mimeType, style)
            .then(res => {
                console.log(JSON.stringify({ event: 'storyboard_generated', requestId }));
                return res;
            });

        const [lrcContent, scenes] = await Promise.all([lyricsTask, storyboardTask]);

        // Observability
        console.log(JSON.stringify({
            event: 'video_assets_request_completed',
            requestId,
            lrcLength: lrcContent.length,
            sceneCount: scenes.length
        }));

        return res.status(200).json({ lrcContent, scenes });

    } catch (error: any) {
        console.error('Error generating video assets:', error);
        console.log(JSON.stringify({ event: 'video_assets_failed', requestId, error: error.message }));
        return res.status(500).json({ error: error.message || 'Failed to generate assets' });
    }
};
