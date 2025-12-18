/**
 * Generic LRU (Least Recently Used) Cache implementation.
 * Automatically evicts oldest entries when capacity is reached.
 */
export class LRUCache<T> {
    private cache: Map<string, T> = new Map();
    private accessOrder: string[] = [];
    private readonly maxSize: number;

    constructor(maxSize: number = 20) {
        this.maxSize = maxSize;
    }

    /**
     * Get an item from the cache.
     * Marks the item as recently used.
     */
    get(key: string): T | undefined {
        const value = this.cache.get(key);
        if (value !== undefined) {
            this.touch(key);
        }
        return value;
    }

    /**
     * Set an item in the cache.
     * Evicts oldest entries if capacity is exceeded.
     */
    set(key: string, value: T): void {
        if (this.cache.has(key)) {
            this.cache.set(key, value);
            this.touch(key);
        } else {
            this.cache.set(key, value);
            this.accessOrder.push(key);
            this.evictIfNeeded();
        }
    }

    /**
     * Check if key exists in cache.
     */
    has(key: string): boolean {
        return this.cache.has(key);
    }

    /**
     * Delete an item from the cache.
     */
    delete(key: string): boolean {
        const idx = this.accessOrder.indexOf(key);
        if (idx > -1) {
            this.accessOrder.splice(idx, 1);
        }
        return this.cache.delete(key);
    }

    /**
     * Clear all items from the cache.
     */
    clear(): void {
        this.cache.clear();
        this.accessOrder = [];
    }

    /**
     * Get current cache size.
     */
    get size(): number {
        return this.cache.size;
    }

    /**
     * Get all keys in the cache.
     */
    keys(): string[] {
        return Array.from(this.cache.keys());
    }

    /**
     * Update access order for LRU tracking.
     */
    private touch(key: string): void {
        const idx = this.accessOrder.indexOf(key);
        if (idx > -1) {
            this.accessOrder.splice(idx, 1);
        }
        this.accessOrder.push(key);
    }

    /**
     * Evict oldest entries when cache exceeds capacity.
     */
    private evictIfNeeded(): void {
        while (this.accessOrder.length > this.maxSize) {
            const oldestKey = this.accessOrder.shift();
            if (oldestKey) {
                this.cache.delete(oldestKey);
            }
        }
    }
}
