import { Request, Response } from 'express';
import { videoAssemblyService } from '../services/video/videoAssemblyService';
import { Logger } from '../utils/observability';

export const renderVideo = async (req: Request, res: Response) => {
    try {
        const { audioUrl, lyrics, scenes, fps, resolution } = req.body;
        const authenticatedUser = (req as any).user;
        const requestId = res.locals.requestId || `render_${Date.now()}`;

        Logger.event('video_render_request', {
            requestId,
            userId: authenticatedUser.uid
        });

        if (!audioUrl || !lyrics || !scenes) {
            return res.status(400).json({ error: 'Missing required fields: audioUrl, lyrics, scenes' });
        }

        const videoUrl = await videoAssemblyService.assembleVideo({
            audioUrl,
            lyrics,
            scenes,
            fps,
            resolution
        });

        Logger.event('video_render_success', { requestId, videoUrl });

        return res.status(200).json({ videoUrl });
    } catch (error: any) {
        Logger.error('Render error', error);
        return res.status(500).json({ error: error.message || 'Rendering failed' });
    }
};
