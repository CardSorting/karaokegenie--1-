/**
 * Sleep utility for delaying execution.
 * @param ms Duration in milliseconds to sleep
 */
export const sleep = (ms: number): Promise<void> =>
    new Promise(resolve => setTimeout(resolve, ms));
