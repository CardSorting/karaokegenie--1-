/**
 * Get image dimensions for a given aspect ratio.
 */
export function getImageDimensions(aspectRatio: string): { width: number; height: number } {
    switch (aspectRatio) {
        case '9:16':
            return { width: 768, height: 1344 };
        case '16:9':
            return { width: 1344, height: 768 };
        case '1:1':
            return { width: 1024, height: 1024 };
        case 'square':
            return { width: 1024, height: 1024 };
        case 'portrait':
            return { width: 768, height: 1344 };
        case 'landscape':
            return { width: 1344, height: 768 };
        default:
            return { width: 1024, height: 1024 };
    }
}

/**
 * Get video dimensions for a given resolution standard.
 */
export function getVideoDimensions(resolution: '720p' | '1080p'): { width: number; height: number } {
    if (resolution === '1080p') {
        return { width: 1920, height: 1080 };
    }
    // Default to 720p
    return { width: 1280, height: 720 };
}
