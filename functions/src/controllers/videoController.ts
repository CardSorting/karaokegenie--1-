import { Request, Response } from 'express';
import { videoAssemblyService } from '../services/video/videoAssemblyService';
import { Logger } from '../utils/observability';

import { saveVideoMetadata } from './dataController';

export const renderVideo = async (req: Request, res: Response) => {
    try {
        const { audioUrl, lyrics, scenes, fps, resolution, title } = req.body;
        const authenticatedUser = (req as any).user;
        const requestId = res.locals.requestId || `render_${Date.now()}`;

        Logger.event('video_render_request', {
            requestId,
            userId: authenticatedUser.uid
        });

        if (!audioUrl || !lyrics || !scenes) {
            return res.status(400).json({ error: 'Missing required fields: audioUrl, lyrics, scenes' });
        }

        const { url: videoUrl, duration } = await videoAssemblyService.assembleVideo({
            audioUrl,
            lyrics,
            scenes,
            fps,
            resolution
        });

        Logger.event('video_render_success', { requestId, videoUrl });

        // Auto-save to profile
        // Infer Thumbnail from first scene or default
        const thumbnailUrl = scenes.length > 0 ? scenes[0].imageUrl : null;

        const videoMetadata = {
            audioUrl,
            lyrics,
            scenes,
            thumbnailUrl,
            title: title || 'Karaoke Video',
            duration: duration // Use exact duration from service
            // Actually assembly service didn't return duration. 
            // Let's just use a rough estimate or 0 for now, OR refactor assembly to return metadata.
            // For now, let's assume client passed duration or we just set it to 0 and fix later if critical.
            // Wait, req.body doesn't have duration? The frontend usually knew it. 
            // Ideally assembly returns it. 
            // Let's double check if we can pass it in req.body.
            // If not, we'll default 0.
        };

        // Note: We need payload to match KaraokeVideo interface roughly
        // The saveVideoMetadata expects "videoData".

        const savedVideo = await saveVideoMetadata(authenticatedUser.uid, {
            ...videoMetadata,
            // Add any other required fields for KaraokeVideo if strictly typed, 
            // but Firestore is flexible.
            // genre?
            genre: 'Pop', // Default
        });

        // Return the saved video object which has the ID
        return res.status(200).json({
            success: true,
            video: savedVideo,
            videoUrl // Keep explicit URL just in case
        });
    } catch (error: any) {
        Logger.error('Render error', error);
        return res.status(500).json({ error: error.message || 'Rendering failed' });
    }
};
