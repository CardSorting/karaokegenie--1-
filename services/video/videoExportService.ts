import { KaraokeVideo } from '../../types';
import { getApiUrl, getAuthHeaders } from '../../utils/api';

export type ProgressCallback = (percent: number) => void;

/**
 * Requests the backend to render the karaoke video using FFmpeg.
 * Returns the URL of the rendered video on Google Cloud Storage.
 */
export const renderKaraokeVideoServerSide = async (
    video: KaraokeVideo,
    onProgress?: ProgressCallback,
    fps: number = 30,
    resolution: '720p' | '1080p' = '1080p'
): Promise<string> => {

    // Optimistic progress to show activity
    let p = 0;
    const interval = setInterval(() => {
        p = Math.min(p + 5, 90);
        onProgress?.(p);
    }, 2000);

    try {
        const apiUrl = getApiUrl('/renderVideo');
        const headers = await getAuthHeaders();

        const response = await fetch(apiUrl, {
            method: 'POST',
            headers,
            body: JSON.stringify({
                audioUrl: video.audioUrl,
                lyrics: video.lyrics,
                scenes: video.scenes,
                fps,
                resolution
            })
        });

        if (!response.ok) {
            const error = await response.json().catch(() => ({}));
            throw new Error(error.error || `Server render failed: ${response.status}`);
        }

        const data = await response.json();

        clearInterval(interval);
        onProgress?.(100);

        return data.videoUrl;
    } catch (error) {
        clearInterval(interval);
        throw error;
    }
};

/**
 * Legacy/Client-side renderer (Deprecated)
 * Can be re-enabled if client-side fallback is needed.
 */
export const renderKaraokeVideoToMp4 = async (): Promise<Blob> => {
    throw new Error("Client-side rendering is deprecated. Use server-side rendering.");
};
