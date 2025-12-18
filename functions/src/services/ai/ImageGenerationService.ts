import Replicate from 'replicate';
import { gcsService } from '../storage/gcsService';

const REPLICATE_MODEL = 'prunaai/z-image-turbo';
const MAX_RETRIES = 3;
const RETRY_DELAY_MS = 2000;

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
 * Sleep utility
 */
function sleep(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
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

        let lastError: Error | null = null;

        for (let attempt = 1; attempt <= MAX_RETRIES; attempt++) {
            try {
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

                // Debug: log the raw output type
                console.log(`[ImageGenerationService] Attempt ${attempt}: output type=${typeof output}, constructor=${output?.constructor?.name}`);

                // Extract URL from the output
                const imageUrl = await this.extractImageUrl(output);

                if (!imageUrl) {
                    throw new Error('No image URL in response');
                }

                console.log(`[ImageGenerationService] Got image URL: ${imageUrl}`);

                // Download and upload to GCS for permanent storage
                const result = await this.downloadAndUpload(imageUrl, userId);

                console.log(`[ImageGenerationService] Generation complete: ${result.imageUrl}`);
                return result;

            } catch (error: any) {
                lastError = error;
                console.warn(`[ImageGenerationService] Attempt ${attempt} failed: ${error.message}`);

                if (attempt < MAX_RETRIES) {
                    console.log(`[ImageGenerationService] Retrying in ${RETRY_DELAY_MS}ms...`);
                    await sleep(RETRY_DELAY_MS);
                }
            }
        }

        console.error('[ImageGenerationService] All attempts failed');
        throw new Error(`Image generation failed after ${MAX_RETRIES} attempts: ${lastError?.message}`);
    }

    /**
     * Extract the image URL from Replicate output.
     * Handles various output formats: FileOutput, string, array, etc.
     */
    private async extractImageUrl(output: any): Promise<string | undefined> {
        if (!output) {
            console.error('[ImageGenerationService] Output is null/undefined');
            return undefined;
        }

        // Direct string URL
        if (typeof output === 'string') {
            return output;
        }

        // FileOutput object with url() method (Replicate SDK v1.0+)
        if (typeof output === 'object' && typeof output.url === 'function') {
            const urlResult = await output.url();
            console.log(`[ImageGenerationService] FileOutput.url() returned: ${typeof urlResult} = ${urlResult}`);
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
                console.log(`[ImageGenerationService] Array[0].url() returned: ${urlResult}`);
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

        console.error('[ImageGenerationService] Could not extract URL. Keys:', Object.keys(output || {}));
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
