import { db } from '../../firebase';
import { Logger } from '../../utils/observability';
import * as admin from 'firebase-admin';

export type JobStatus = 'pending' | 'processing' | 'completed' | 'failed';

export interface Job<T = any> {
    id: string;
    type: string;
    status: JobStatus;
    data: T;
    result?: any;
    error?: string;
    userId: string;
    createdAt: admin.firestore.Timestamp;
    updatedAt: admin.firestore.Timestamp;
    metadata?: Record<string, any>; // For storing external job IDs, debug info, etc.
}

export class JobService {
    private collection = db.collection('jobs');

    /**
     * Creates a new job in Firestore.
     */
    async createJob<T>(userId: string, type: string, data: T): Promise<string> {
        const docRef = this.collection.doc();
        const job: Job<T> = {
            id: docRef.id,
            type,
            status: 'pending',
            data,
            userId,
            createdAt: admin.firestore.Timestamp.now(),
            updatedAt: admin.firestore.Timestamp.now()
        };
        await docRef.set(job);
        Logger.event('job_created', { jobId: job.id, type, userId });
        return job.id;
    }

    /**
     * Updates job status to processing.
     */
    async startJob(jobId: string): Promise<void> {
        await this.collection.doc(jobId).update({
            status: 'processing',
            updatedAt: admin.firestore.Timestamp.now()
        });
        Logger.event('job_started', { jobId });
    }

    /**
     * Completes a job with a result.
     */
    async completeJob(jobId: string, result: any): Promise<void> {
        await this.collection.doc(jobId).update({
            status: 'completed',
            result,
            updatedAt: admin.firestore.Timestamp.now()
        });
        Logger.event('job_completed', { jobId });
    }

    /**
     * Fails a job with an error message.
     */
    async failJob(jobId: string, error: string): Promise<void> {
        await this.collection.doc(jobId).update({
            status: 'failed',
            error,
            updatedAt: admin.firestore.Timestamp.now()
        });
        Logger.error('job_failed', { message: error }, { jobId });
    }

    /**
     * Retrieves a job by ID.
     */
    async getJob(jobId: string): Promise<Job | null> {
        const doc = await this.collection.doc(jobId).get();
        if (!doc.exists) return null;
        return doc.data() as Job;
    }
}

export const jobService = new JobService();
