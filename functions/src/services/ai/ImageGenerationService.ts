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
     * Uses streaming to avoid loading the entire image into memory.
     */
    private async downloadAndUpload(replicateUrl: string, userId: string): Promise<ImageGenerationResult> {
        const response = await fetch(replicateUrl);

        if (!response.ok || !response.body) {
            throw new Error(`Failed to download image from Replicate: ${response.status}`);
        }

        // Generate unique GCS path
        const timestamp = Date.now();
        const randomId = Math.random().toString(36).substring(7);
        const gcsFilename = `generated_images/${userId}/${timestamp}_${randomId}.webp`;

        // Create upload stream to GCS
        const uploadStream = gcsService.uploadFromStream(gcsFilename, 'image/webp');

        // Pipe the download stream to the upload stream
        // @ts-ignore - ReadableStream/Node stream mismatch, but usually works in Node env or requires conversion
        // In Node 18+ native fetch, body is a ReadableStream. GCS expects a Node Stream.
        // We'll use a utility to pipe or just buffer if stream is complex, but for images (1-2MB) buffering is tolerable if piping fails.
        // However, to be robust & OOM-safe for concurrency, we prefer streaming.

        // Convert web stream to node stream
        const { Readable } = require('stream');
        // @ts-ignore
        const nodeStream = Readable.fromWeb(response.body);

        await new Promise((resolve, reject) => {
            nodeStream.pipe(uploadStream)
                .on('finish', resolve)
                .on('error', reject);
        });

        // The file is private by default, we can make it public or use signed URLs. 
        // For now, let's keep it simple and assume standard public access or we handle auth.
        // If we need public simple URL:
        // const file = gcsService.getGcsFile(gcsFilename);
        // await file.makePublic();

        return {
            imageUrl: `https://storage.googleapis.com/${process.env.STORAGE_BUCKET_NAME || `${process.env.GCLOUD_PROJECT}.firebasestorage.app`}/${gcsFilename}`,
            filename: gcsFilename
        };
    }
}

// Singleton instance
export const imageGenerationService = new ImageGenerationService();
