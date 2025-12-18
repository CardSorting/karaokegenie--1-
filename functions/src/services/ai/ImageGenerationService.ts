// Refactored to use central types and atomic observability
import Replicate from 'replicate';
import { gcsService } from '../storage/gcsService';
import { withRetry } from '../../utils/retries';
import { Logger } from '../../utils/observability';
import { getImageDimensions } from '../../utils/dimensions';
import { GenerationContext } from '../../types';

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
     * Generate an image and upload to GCS.
     * @returns URL of the uploaded image in GCS
     */
    async generate(request: ImageGenerationRequest, context: Partial<GenerationContext> = {}): Promise<ImageGenerationResult> {
        return withRetry(async () => {
            const { prompt, aspectRatio, userId } = request;
            const { width, height } = getImageDimensions(aspectRatio);

            Logger.event('image_gen_start', { ...context, prompt: prompt.substring(0, 50), width, height });

            // Run the model - Replicate handles polling internally
            const output = await this.replicate.run(REPLICATE_MODEL, {
                input: {
                    prompt,
                    width,
                    height,
                    num_inference_steps: 9,
                    guidance_scale: 0.0,
                    negative_prompt: 'low quality, blurry, distorted, low resolution',
                }
            });

            // Extract URL from the output
            const imageUrl = await this.extractImageUrl(output, context);

            if (!imageUrl) {
                throw new Error('No image URL in response');
            }

            Logger.event('image_gen_success', { ...context, imageUrl });

            // Download and upload to GCS for permanent storage
            const result = await this.downloadAndUpload(imageUrl, userId);

            Logger.event('image_gen_uploaded', { ...context, gcsUrl: result.imageUrl });
            return result;
        }, 'generateImage');
    }

    /**
     * Extract the image URL from Replicate output.
     * Handles various output formats: FileOutput, string, array, etc.
     */
    private async extractImageUrl(output: any, context: Partial<GenerationContext>): Promise<string | undefined> {
        if (!output) {
            Logger.error('Replicate output is null/undefined', undefined, context);
            return undefined;
        }

        // Direct string URL
        if (typeof output === 'string') {
            return output;
        }

        // FileOutput object with url() method (Replicate SDK v1.0+)
        if (typeof output === 'object' && typeof output.url === 'function') {
            const urlResult = await output.url();
            if (typeof urlResult === 'string' && urlResult.startsWith('http')) {
                return urlResult;
            }
        }

        // Array of outputs
        if (Array.isArray(output) && output.length > 0) {
            const firstItem = output[0];
            if (typeof firstItem === 'string') {
                return firstItem;
            }
            if (typeof firstItem?.url === 'function') {
                const urlResult = await firstItem.url();
                if (typeof urlResult === 'string' && urlResult.startsWith('http')) {
                    return urlResult;
                }
            }
            if (typeof firstItem?.url === 'string') {
                return firstItem.url;
            }
        }

        // Object with url/output property
        if (typeof output === 'object') {
            if (typeof output.url === 'string') {
                return output.url;
            }
            if (typeof output.output === 'string') {
                return output.output;
            }
        }

        Logger.error('Could not extract URL from Replicate output', { keys: Object.keys(output || {}) }, context);
        return undefined;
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
