import { LRUCache } from '../cache/LRUCache';
import { Scene } from '../../types';

const DEFAULT_MAX_IMAGES = 20;

/**
 * Manages image loading and caching for the visualizer.
 * Uses LRU eviction to prevent memory leaks.
 */
export class ImageCache {
    private cache: LRUCache<HTMLImageElement>;

    constructor(maxSize: number = DEFAULT_MAX_IMAGES) {
        this.cache = new LRUCache<HTMLImageElement>(maxSize);
    }

    /**
     * Preload images for scenes that aren't already cached.
     */
    preload(scenes: Scene[]): void {
        scenes.forEach(scene => {
            if (scene.imageUrl && !this.cache.has(scene.imageUrl)) {
                const img = new Image();
                img.crossOrigin = 'anonymous';
                img.src = scene.imageUrl;
                this.cache.set(scene.imageUrl, img);
            }
        });
    }

    /**
     * Get a cached image by URL.
     */
    get(url: string): HTMLImageElement | undefined {
        return this.cache.get(url);
    }

    /**
     * Check if a scene's image is loaded and ready to render.
     */
    isReady(scene: Scene): boolean {
        if (!scene.imageUrl) return false;
        const img = this.cache.get(scene.imageUrl);
        if (!img) return false;
        return img.complete && img.naturalWidth > 0;
    }

    /**
     * Clear all cached images.
     */
    clear(): void {
        this.cache.clear();
        console.log('[ImageCache] Cache cleared');
    }

    /**
     * Get current cache size.
     */
    get size(): number {
        return this.cache.size;
    }
}
