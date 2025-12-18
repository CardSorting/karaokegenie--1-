import { Request, Response } from 'express';
import { jobService, Job } from '../services/jobs/JobService';
import { Logger } from './observability';

/**
 * Shared utilities for job processing workers.
 * Provides consistent error handling, idempotency checks, and status management.
 */

export interface WorkerContext {
    jobId: string;
    userId: string;
}

/**
 * Validates and prepares job for processing with idempotency protection.
 * Returns null if job should be skipped (already processed, not found, etc.)
 */
export async function prepareJobForProcessing(jobId: string): Promise<Job | null> {
    if (!jobId) {
        Logger.error('Worker received no jobId');
        return null;
    }

    const job = await jobService.getJob(jobId);
    if (!job) {
        Logger.error('Worker job not found', { jobId });
        return null;
    }

    // Check if already processed (idempotency)
    if (job.status === 'completed' || job.status === 'failed') {
        Logger.event('worker_job_already_done', { jobId, status: job.status });
        return null;
    }

    // Attempt to start job (this provides atomic status update)
    // Note: This could still have race conditions, but reduces window
    try {
        await jobService.startJob(jobId);
    } catch (error: any) {
        // If job was updated concurrently, get fresh state
        const updatedJob = await jobService.getJob(jobId);
        if (updatedJob && (updatedJob.status === 'completed' || updatedJob.status === 'failed')) {
            Logger.event('worker_job_completed_concurrently', { jobId, status: updatedJob.status });
            return null;
        }
        throw error; // Re-throw if it's a different error
    }

    return job;
}

/**
 * Standardized worker response handler.
 * Always returns appropriate HTTP status for Cloud Tasks retry logic.
 */
export function sendWorkerResponse(
    res: Response,
    success: boolean,
    message: string,
    shouldRetry: boolean = false
): void {
    if (success) {
        res.status(200).json({ success: true, message });
    } else {
        // Return 500 for retryable errors, 200 for permanent failures
        // Cloud Tasks will retry 500s but not 200s
        res.status(shouldRetry ? 500 : 200).json({ 
            success: false, 
            message,
            retryable: shouldRetry 
        });
    }
}

/**
 * Wraps worker logic with consistent error handling and job lifecycle management.
 */
export async function executeWorker<T>(
    req: Request,
    res: Response,
    jobId: string,
    processor: (job: Job) => Promise<T>
): Promise<void> {
    try {
        const job = await prepareJobForProcessing(jobId);
        
        if (!job) {
            // Job was already processed or doesn't exist
            sendWorkerResponse(res, true, 'Job already processed or not found', false);
            return;
        }

        // Execute the actual processing logic
        const result = await processor(job);
        
        // Mark job as completed
        await jobService.completeJob(jobId, result);
        
        Logger.event('worker_success', { jobId, type: job.type });
        sendWorkerResponse(res, true, 'OK', false);
        
    } catch (error: any) {
        const errorMessage = error.message || 'Unknown error';
        Logger.error('Worker processing failed', error, { jobId });
        
        // Mark job as failed
        if (jobId) {
            await jobService.failJob(jobId, errorMessage);
        }
        
        // Determine if error is retryable
        const isRetryable = isRetryableError(error);
        sendWorkerResponse(res, false, errorMessage, isRetryable);
    }
}

/**
 * Determines if an error is retryable.
 * Transient errors (network, timeouts, 5xx) should be retried.
 * Permanent errors (validation, auth, 4xx) should not.
 */
function isRetryableError(error: any): boolean {
    const message = (error.message || error.toString()).toLowerCase();
    
    // Permanent errors (don't retry)
    if (message.includes('validation') || 
        message.includes('unauthorized') || 
        message.includes('forbidden') ||
        message.includes('not found') ||
        message.includes('invalid')) {
        return false;
    }
    
    // HTTP status codes
    if (error.status || error.response?.status) {
        const status = error.status || error.response.status;
        // Retry on 5xx and 429 (rate limit), don't retry on 4xx (except 429)
        return status >= 500 || status === 429;
    }
    
    // Network/transient errors (retry)
    const retryablePatterns = [
        'timeout',
        'econnreset',
        'enotfound',
        'econnrefused',
        'network',
        'socket',
        'eai_again'
    ];
    
    return retryablePatterns.some(pattern => message.includes(pattern));
}

