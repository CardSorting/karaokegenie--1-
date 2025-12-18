/**
 * Shared aspect ratio utilities for both frontend and backend.
 * Centralizes dimension calculations for image/video generation.
 */

export type AspectRatio = '1:1' | '9:16' | '16:9';

export interface Dimensions {
    width: number;
    height: number;
}

/**
 * Get image dimensions for a given aspect ratio.
 * Used by both frontend visualization and backend image generation.
 */
export function getImageDimensions(aspectRatio: AspectRatio | string): Dimensions {
    switch (aspectRatio) {
        case '9:16':
            return { width: 768, height: 1344 };
        case '16:9':
            return { width: 1344, height: 768 };
        case '1:1':
        default:
            return { width: 1024, height: 1024 };
    }
}

/**
 * Get video dimensions for a given aspect ratio.
 * Used for video rendering resolution.
 */
export function getVideoDimensions(
    aspectRatio: AspectRatio | string,
    resolution: '720p' | '1080p' = '1080p'
): Dimensions {
    const baseHeight = resolution === '1080p' ? 1080 : 720;
    const baseWidth = resolution === '1080p' ? 1920 : 1280;

    switch (aspectRatio) {
        case '9:16':
            // Portrait video
            return {
                width: Math.round(baseHeight * (9 / 16)),
                height: baseHeight
            };
        case '16:9':
            // Landscape video
            return {
                width: baseWidth,
                height: Math.round(baseWidth * (9 / 16))
            };
        case '1:1':
        default:
            // Square video
            return {
                width: baseHeight,
                height: baseHeight
            };
    }
}

/**
 * Get the CSS aspect ratio string for a given aspect ratio.
 */
export function getCssAspectRatio(aspectRatio: AspectRatio | string): string {
    switch (aspectRatio) {
        case '9:16':
            return '9/16';
        case '16:9':
            return '16/9';
        case '1:1':
        default:
            return '1/1';
    }
}

/**
 * Check if an aspect ratio is portrait orientation.
 */
export function isPortrait(aspectRatio: AspectRatio | string): boolean {
    return aspectRatio === '9:16';
}

/**
 * Check if an aspect ratio is landscape orientation.
 */
export function isLandscape(aspectRatio: AspectRatio | string): boolean {
    return aspectRatio === '16:9';
}
