import { Request, Response } from 'express';
import { videoAssemblyService } from '../services/video/videoAssemblyService';

export const renderVideo = async (req: Request, res: Response) => {
    try {
        const { audioUrl, lyrics, scenes, fps, resolution } = req.body;
        const authenticatedUser = (req as any).user;
        const requestId = `render_${Date.now()}_${Math.random().toString(36).substring(7)}`;

        console.log(JSON.stringify({
            event: 'video_render_request',
            requestId,
            userId: authenticatedUser.uid
        }));

        if (!audioUrl || !lyrics || !scenes) {
            return res.status(400).json({ error: 'Missing required fields: audioUrl, lyrics, scenes' });
        }

        // Note: For a production app, longer running tasks should be offloaded to Cloud Tasks/PubSub.
        // Current implementation keeps the HTTP connection open.

        const videoUrl = await videoAssemblyService.assembleVideo({
            audioUrl,
            lyrics,
            scenes,
            fps,
            resolution
        });

        console.log(JSON.stringify({ event: 'video_render_success', requestId, videoUrl }));

        return res.status(200).json({ videoUrl });
    } catch (error: any) {
        console.error('Render error:', error);
        return res.status(500).json({ error: error.message || 'Rendering failed' });
    }
};
