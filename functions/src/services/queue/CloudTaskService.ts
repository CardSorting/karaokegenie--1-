import { CloudTasksClient } from '@google-cloud/tasks';
import { Logger } from '../../utils/observability';

const client = new CloudTasksClient();

export class CloudTaskService {
    private project = process.env.GCLOUD_PROJECT || process.env.GOOGLE_CLOUD_PROJECT;
    private location = 'us-central1'; // Or from env
    private queue = 'video-processing-queue'; // From env

    constructor() {
        if (!this.project) {
            console.warn('GCLOUD_PROJECT is not set. Cloud Tasks may fail.');
        }
    }

    /**
     * Enqueues a task to the Cloud Tasks queue.
     * @param targetPath The relative path of the worker endpoint (e.g., '/worker/process-assets').
     * @param payload The JSON payload to send to the worker.
     */
    async enqueueTask(targetPath: string, payload: any): Promise<void> {
        // If we're local and don't have Cloud Tasks set up, just trigger the worker directly (simulated async)
        if (process.env.NODE_ENV === 'development' && !process.env.USE_CLOUD_TASKS) {
            Logger.event('local_worker_bypass', { targetPath });
            this.triggerLocalWorker(targetPath, payload);
            return;
        }

        if (!this.project) throw new Error('Project ID is missing');

        const parent = client.queuePath(this.project, this.location, this.queue);

        // Fallback to API_BASE_URL if SERVICE_URL is missing
        const serviceUrl = process.env.SERVICE_URL || process.env.API_BASE_URL;

        if (!serviceUrl) {
            throw new Error('Neither SERVICE_URL nor API_BASE_URL env var is set. Cannot enqueue task.');
        }

        const url = `${serviceUrl.replace(/\/$/, '')}${targetPath}`;

        const task = {
            httpRequest: {
                httpMethod: 'POST' as const,
                url,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: Buffer.from(JSON.stringify(payload)).toString('base64'),
                oidcToken: {
                    serviceAccountEmail: process.env.SERVICE_ACCOUNT_EMAIL ||
                        `${this.project}@appspot.gserviceaccount.com`,
                }
            },
        };

        try {
            const [response] = await client.createTask({ parent, task });
            Logger.event('cloud_task_enqueued', { name: response.name, target: url });
        } catch (error: any) {
            Logger.error('Failed to enqueue Cloud Task', error);
            // In case of failure (e.g. auth), fallback to local trigger if possible
            this.triggerLocalWorker(targetPath, payload);
        }
    }

    /**
     * Helper to trigger worker locally without waiting (fire and forget)
     */
    private triggerLocalWorker(targetPath: string, payload: any) {
        const baseUrl = process.env.API_BASE_URL || 'http://localhost:8080';
        const url = `${baseUrl.replace(/\/$/, '')}${targetPath}`;

        // Fire and forget fetch
        fetch(url, {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
                'Authorization': `Bearer ${process.env.WEBHOOK_SECRET || 'dev-secret'}` // Minimal auth for bypass
            },
            body: JSON.stringify(payload)
        }).catch(err => {
            Logger.error('Local worker trigger failed', err);
        });
    }
}

export const cloudTaskService = new CloudTaskService();
