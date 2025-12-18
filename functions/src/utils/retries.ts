import { sleep } from './sleep';
import { Logger } from './observability';

/**
 * Configuration options for the retry utility
 */
export interface RetryOptions {
    maxRetries?: number;
    initialDelayMs?: number;
    maxDelayMs?: number;
    retryableErrors?: string[]; // Substrings to match against error messages
}

const DEFAULT_OPTIONS: RetryOptions = {
    maxRetries: 3,
    initialDelayMs: 1000,
    maxDelayMs: 10000,
    retryableErrors: [
        'fetch failed',
        'ECONNRESET',
        'timeout',
        '503',
        '429',
        'network',
        'socket'
    ]
};

/**
 * Retry wrapper with exponential backoff and jitter
 */
export async function withRetry<T>(
    operation: () => Promise<T>,
    operationName: string,
    options: RetryOptions = {}
): Promise<T> {
    const config = { ...DEFAULT_OPTIONS, ...options };
    let lastError: Error | null = null;

    for (let attempt = 1; attempt <= (config.maxRetries || 3); attempt++) {
        try {
            return await operation();
        } catch (error: any) {
            lastError = error;

            // Check if error is retryable
            const errorMessage = error.message || error.toString();
            const isRetryable = config.retryableErrors?.some(errStr =>
                errorMessage.includes(errStr)
            );

            // If not retryable or max retries reached, throw
            if ((!isRetryable && attempt === 1) || attempt === config.maxRetries) {
                if (attempt === config.maxRetries) {
                    // Log if needed
                }
                throw error;
            }

            // Calculate delay with exponential backoff
            const backoff = (config.initialDelayMs || 1000) * Math.pow(2, attempt - 1);
            // Add slight jitter
            const jitter = Math.random() * 200;
            const delay = Math.min(backoff + jitter, config.maxDelayMs || 10000);

            // Use Logger for observability
            Logger.event('retry_attempt', {
                operation: operationName,
                attempt,
                error: errorMessage,
                delayMs: Math.round(delay)
            });
            await sleep(delay);
        }
    }

    throw lastError;
}
