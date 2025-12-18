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
        if (!this.project) throw new Error('Project ID is missing');

        const parent = client.queuePath(this.project, this.location, this.queue);

        // Construct the full URL for the worker.
        // In Cloud Run, the worker is the same service, but we need its URL.
        // Usually, we can use the service URL env var or a fixed base URL.
        // For now, let's assume we pass the SERVICE_URL env var during deployment.
        const serviceUrl = process.env.SERVICE_URL;

        if (!serviceUrl) {
            throw new Error('SERVICE_URL env var is not set. Cannot enqueue task.');
        }

        const url = `${serviceUrl}${targetPath}`;

        const task = {
            httpRequest: {
                httpMethod: 'POST' as const,
                url,
                headers: {
                    'Content-Type': 'application/json',
                },
                body: Buffer.from(JSON.stringify(payload)).toString('base64'),
                // OIDC Token for authentication
                oidcToken: {
                    serviceAccountEmail: process.env.SERVICE_ACCOUNT_EMAIL ||
                        `${this.project}@appspot.gserviceaccount.com`, // Fallback for GAE/Cloud Run
                }
            },
        };

        try {
            const [response] = await client.createTask({ parent, task });
            Logger.event('cloud_task_enqueued', { name: response.name, target: url });
        } catch (error: any) {
            Logger.error('Failed to enqueue Cloud Task', error);
            throw error;
        }
    }
}

export const cloudTaskService = new CloudTaskService();
