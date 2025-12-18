import { Request, Response } from 'express';
import { imageGenerationService } from '../services/ai/ImageGenerationService';
import { Logger } from '../utils/observability';

/**
 * Handle image generation requests.
 * POST /generateImage
 */
export async function generateImage(req: Request, res: Response) {
    try {
        const { prompt, aspectRatio } = req.body;
        const authenticatedUser = req.user;
        if (!authenticatedUser) {
            return res.status(401).json({ error: 'Unauthorized' });
        }
        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }
        const result = await imageGenerationService.generate({
            prompt,
            aspectRatio: aspectRatio || '1:1',
            userId: authenticatedUser.uid
        });
        return res.status(200).json({
            imageUrl: result.imageUrl,
            filename: result.filename
        });
    } catch (error: any) {
        Logger.error('[generateImage] Error', error);
        return res.status(500).json({
            error: error.message || 'Internal server error'
        });
    }
}

