import { gcsService } from '../storage/gcsService';
import { createImageWorkflow, getImageDimensions } from './ModalWorkflowBuilder';

const MODAL_API_URL = process.env.MODAL_API_URL || 'https://cardsorting--comfyui-api-v4-web.modal.run';
const MAX_POLL_ATTEMPTS = 60;
const POLL_INTERVAL_MS = 5000;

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
 * Service for generating images via Modal ComfyUI API.
 * Handles queueing, polling, downloading, and uploading to GCS.
 */
export class ImageGenerationService {
    /**
     * Generate an image and upload it to GCS.
     * @returns URL of the uploaded image in GCS
     */
    async generate(request: ImageGenerationRequest): Promise<ImageGenerationResult> {
        const { prompt, aspectRatio, userId } = request;
        const { width, height } = getImageDimensions(aspectRatio);

        // 1. Queue to Modal
        const promptId = await this.queueWorkflow(prompt, width, height);

        // 2. Poll for completion
        const modalFilename = await this.pollForCompletion(promptId);

        // 3. Download and upload to GCS
        const result = await this.downloadAndUpload(modalFilename, userId);

        console.log(`[ImageGenerationService] Generation complete: ${result.imageUrl}`);
        return result;
    }

    /**
     * Queue a workflow to Modal API.
     * @returns The prompt ID for polling
     */
    private async queueWorkflow(prompt: string, width: number, height: number): Promise<string> {
        const workflow = createImageWorkflow({ prompt, width, height });

        const response = await fetch(`${MODAL_API_URL}/prompt`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: workflow })
        });

        if (!response.ok) {
            const errorText = await response.text();
            throw new Error(`Failed to queue to Modal: ${errorText}`);
        }

        const { prompt_id } = await response.json() as { prompt_id: string };
        return prompt_id;
    }

    /**
     * Poll Modal API until the image is ready.
     * @returns The filename of the generated image
     */
    private async pollForCompletion(promptId: string): Promise<string> {
        let attempts = 0;

        while (attempts < MAX_POLL_ATTEMPTS) {
            attempts++;

            const response = await fetch(`${MODAL_API_URL}/history/${promptId}`);
            if (!response.ok) {
                console.error(`[ImageGenerationService] Poll attempt ${attempts} failed`);
                await this.sleep(POLL_INTERVAL_MS);
                continue;
            }

            const history = await response.json() as any;
            if (history[promptId]) {
                const outputs = history[promptId].outputs;
                for (const nodeId in outputs) {
                    if (outputs[nodeId].images?.length > 0) {
                        return outputs[nodeId].images[0].filename;
                    }
                }
            }

            await this.sleep(POLL_INTERVAL_MS);
        }

        throw new Error('Image generation timed out');
    }

    /**
     * Download image from Modal and upload to GCS.
     */
    private async downloadAndUpload(modalFilename: string, userId: string): Promise<ImageGenerationResult> {
        const modalUrl = `${MODAL_API_URL}/outputs/${modalFilename}`;
        const response = await fetch(modalUrl);

        if (!response.ok) {
            throw new Error(`Failed to download image from Modal: ${response.status}`);
        }

        const arrayBuffer = await response.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // Generate unique GCS path
        const timestamp = Date.now();
        const gcsFilename = `generated_images/${userId}/${timestamp}_${modalFilename}`;

        // Upload to GCS
        const imageUrl = await gcsService.uploadFromBuffer(buffer, gcsFilename, 'image/png');

        return { imageUrl, filename: gcsFilename };
    }

    private sleep(ms: number): Promise<void> {
        return new Promise(resolve => setTimeout(resolve, ms));
    }
}

// Singleton instance
export const imageGenerationService = new ImageGenerationService();
