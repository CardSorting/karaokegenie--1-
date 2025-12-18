import { Request, Response } from 'express';
import { videoDataService } from '../services/VideoDataService';
import { userService } from '../services/UserService';
import { Logger } from '../utils/observability';

export async function createVideo(req: Request, res: Response) {
    try {
        const authenticatedUser = req.user;
        if (!authenticatedUser) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        const userId = authenticatedUser.uid;
        const videoData = req.body;
        if (!videoData) {
            return res.status(400).json({ error: 'Missing video data' });
        }
        if (videoData.userId !== userId) {
            return res.status(403).json({ error: 'Forbidden: Cannot create video for another user' });
        }
        // Logic Check: Enforce upload limits
        const canUpload = await userService.checkDailyUploadLimit(userId);
        if (!canUpload) {
            return res.status(403).json({
                error: "You have reached your daily limit of 3 songs. Come back tomorrow for more, or upgrade to Pro for unlimited uploads!",
                code: 'LIMIT_REACHED'
            });
        }
        const savedVideo = await videoDataService.saveVideoMetadata(userId, videoData);
        return res.status(200).json(savedVideo);
    } catch (error: any) {
        Logger.error('Error creating video', error);
        return res.status(500).json({ error: error.message || 'Failed to create video' });
    }
}

export async function incrementViewCount(req: Request, res: Response) {
    try {
        const { videoId } = req.body;
        if (!videoId) {
            return res.status(400).json({ error: 'Missing videoId' });
        }
        await videoDataService.incrementViewCount(videoId);
        return res.status(200).json({ success: true });
    } catch (error: any) {
        Logger.error('Error incrementing view count', error);
        return res.status(500).json({ error: error.message || 'Failed to increment view count' });
    }
}

