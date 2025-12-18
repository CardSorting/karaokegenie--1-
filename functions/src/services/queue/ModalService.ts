import axios from 'axios';
import { gcsService } from '../storage/gcsService';
import { Logger } from '../../utils/observability';

export interface ModalRenderRequest {
    audioUrl: string;
    lyrics: { time: number; text: string }[];
    scenes: { time: number; imageUrl: string; }[];
    fps?: number;
    resolution?: '720p' | '1080p';
    webhookSecret: string;
    callbackUrl: string;
}

export class ModalService {
    // This URL should be an env var.
    private modalWebhookUrl = process.env.MODAL_RENDER_WEBHOOK_URL || '';

    // Returns immediately after dispatching
    async triggerRender(jobId: string, request: ModalRenderRequest): Promise<void> {
        Logger.event('modal_render_trigger', { jobId });

        if (!this.modalWebhookUrl) {
            throw new Error('MODAL_RENDER_WEBHOOK_URL is not set');
        }

        // 1. Prepare Output Destination
        const destination = `rendered_videos/${jobId}.mp4`;

        // 2. Generate PUT Signed URL for Modal to upload output
        const outputUploadUrl = await gcsService.getPutSignedUrl(destination, 'video/mp4');

        // 3. Prepare Payload
        const payload = {
            job_id: jobId,
            audio_url: request.audioUrl,
            lyrics: request.lyrics,
            scenes: request.scenes,
            output_url: outputUploadUrl,
            fps: request.fps || 30,
            resolution: request.resolution || '1080p',
            callback_url: request.callbackUrl,
            webhook_secret: request.webhookSecret
        };

        try {
            // 4. Call Modal Webhook (Fire and Forget)
            await this.requestWithRetry(payload, jobId);
            Logger.event('modal_dispatched', { jobId });

            // We return void, as the result will come via webhook

        } catch (error: any) {
            Logger.error('modal_dispatch_failed', error, { jobId });
            throw new Error(`Modal dispatch failed: ${error.message}`);
        }
    }

    private async requestWithRetry(payload: any, jobId: string, retries = 3, initialDelay = 1000): Promise<any> {
        let attempt = 0;
        let lastError: any;

        while (attempt < retries) {
            try {
                return await axios.post(this.modalWebhookUrl, payload, {
                    timeout: 900000 // 15 minutes client timeout
                });
            } catch (error: any) {
                lastError = error;
                attempt++;
                const isRetryable = this.isRetryableError(error);

                if (!isRetryable || attempt >= retries) {
                    throw error;
                }

                const delay = initialDelay * Math.pow(2, attempt - 1);
                Logger.warn(`[ModalService] Retry attempt ${attempt}/${retries} after ${delay}ms`, { jobId, error: error.message });
                await new Promise(resolve => setTimeout(resolve, delay));
            }
        }
        throw lastError;
    }

    private isRetryableError(error: any): boolean {
        if (axios.isAxiosError(error) && error.response) {
            // Retry on 500, 502, 503, 504
            return [500, 502, 503, 504].includes(error.response.status);
        }
        // Retry on network errors (no response)
        if (axios.isAxiosError(error) && !error.response) {
            return true;
        }
        return false;
    }
}

export const modalService = new ModalService();
