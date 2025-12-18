export interface RetryOptions {
    maxRetries?: number;
    initialDelay?: number;
    maxDelay?: number;
    factor?: number;
}

export const retry = async <T>(
    fn: () => Promise<T>,
    options: RetryOptions = {}
): Promise<T> => {
    const {
        maxRetries = 3,
        initialDelay = 1000,
        maxDelay = 10000,
        factor = 2
    } = options;

    let retries = 0;
    let delay = initialDelay;

    while (true) {
        try {
            return await fn();
        } catch (error: any) {
            retries++;
            if (retries > maxRetries) {
                throw error;
            }

            // Check for rate limits or transient errors if possible
            // For now, retry on any error up to maxRetries
            console.warn(`Retry attempt ${retries} after error:`, error.message);

            await new Promise(resolve => setTimeout(resolve, delay));
            delay = Math.min(delay * factor, maxDelay);
        }
    }
};
