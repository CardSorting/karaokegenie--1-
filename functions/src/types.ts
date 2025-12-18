/**
 * Shared types for backend services
 */

export interface LyricLine {
    time: number;
    text: string;
}

export interface Scene {
    time: number;
    description: string;
    prompt: string;
    imageUrl?: string | null;
    filename?: string | null;
    error?: string;
}

export interface VideoAssetResponse {
    audioUrl: string;
    lrcContent: string;
    scenes: Scene[];
}

export interface GenerationContext extends Record<string, any> {
    requestId: string;
    userId?: string;
}
