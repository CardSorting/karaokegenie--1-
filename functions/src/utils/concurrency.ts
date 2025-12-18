
/**
 * Maps over an array with a concurrency limit.
 * @param items Array of items to process
 * @param concurrency Maximum number of concurrent operations
 * @param fn Async function to run for each item
 * @returns Array of results
 */
export async function pMap<T, R>(
    items: T[],
    concurrency: number,
    fn: (item: T, index: number) => Promise<R>
): Promise<R[]> {
    const results: R[] = new Array(items.length);

    // Actually, a simpler implementation:
    const iterator = items.entries();
    const workers = new Array(Math.min(concurrency, items.length)).fill(iterator).map(async (iter) => {
        for (const [i, item] of iter) {
            results[i] = await fn(item, i);
        }
    });

    await Promise.all(workers);
    return results;
}
