import Replicate from 'replicate';
import { gcsService } from '../storage/gcsService';

const REPLICATE_MODEL = 'prunaai/z-image-turbo';

export interface ImageGenerationRequest {
    prompt: string;
    aspectRatio: string;
    userId: string;
}

export interface ImageGenerationResult {
    imageUrl: string;
    filename: string;
}

/**
 * Get image dimensions for a given aspect ratio.
 */
function getImageDimensions(aspectRatio: string): { width: number; height: number } {
    switch (aspectRatio) {
        case '9:16':
            return { width: 768, height: 1344 };
        case '16:9':
            return { width: 1344, height: 768 };
        default:
            return { width: 1024, height: 1024 };
    }
}

/**
 * Service for generating images via Replicate z-image-turbo API.
 * Handles image generation, downloading, and uploading to GCS.
 */
export class ImageGenerationService {
    private replicate: Replicate;

    constructor() {
        this.replicate = new Replicate({
            auth: process.env.REPLICATE_API_TOKEN,
        });
    }

    /**
     * Generate an image and upload it to GCS.
     * @returns URL of the uploaded image in GCS
     */
    async generate(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
        const { prompt, aspectRatio, userId } = request;
        const { width, height } = getImageDimensions(aspectRatio);

        console.log(`[ImageGenerationService] Generating image with Replicate z-image-turbo`);
        console.log(`[ImageGenerationService] Prompt: ${prompt.substring(0, 100)}...`);
        console.log(`[ImageGenerationService] Dimensions: ${width}x${height}`);

        try {
            // Run the model - Replicate handles polling internally
            // z-image-turbo optimal settings: 9 steps, guidance_scale 0.0
            const output = await this.replicate.run(REPLICATE_MODEL, {
                input: {
                    prompt,
                    width,
                    height,
                    num_inference_steps: 9, // z-image-turbo optimal setting (8 forward passes)
                    guidance_scale: 0.0, // CFG-free for turbo models
                    negative_prompt: 'low quality, blurry, distorted, low resolution',
                }
            }) as string | string[];

            // Output is usually a URL or array of URLs
            const imageUrl = Array.isArray(output) ? output[0] : output;

            if (!imageUrl || typeof imageUrl !== 'string') {
                throw new Error('No image URL returned from Replicate');
            }

            console.log(`[ImageGenerationService] Replicate returned: ${imageUrl}`);

            // Download and upload to GCS for permanent storage
            const result = await this.downloadAndUpload(imageUrl, userId);

            console.log(`[ImageGenerationService] Generation complete: ${result.imageUrl}`);
            return result;

        } catch (error: any) {
            console.error('[ImageGenerationService] Generation failed:', error);
            throw new Error(`Image generation failed: ${error.message}`);
        }
    }

    /**
     * Download image from Replicate and upload to GCS.
     */
    private async downloadAndUpload(replicateUrl: string, userId: string): Promise<ImageGenerationResult> {
        const response = await fetch(replicateUrl);

        if (!response.ok) {
            throw new Error(`Failed to download image from Replicate: ${response.status}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // Generate unique GCS path
        const timestamp = Date.now();
        const randomId = Math.random().toString(36).substring(7);
        const gcsFilename = `generated_images/${userId}/${timestamp}_${randomId}.webp`;

        // Upload to GCS
        const imageUrl = await gcsService.uploadFromBuffer(buffer, gcsFilename, 'image/webp');

        return { imageUrl, filename: gcsFilename };
    }
}

// Singleton instance
export const imageGenerationService = new ImageGenerationService();
