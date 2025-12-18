import { KaraokeVideo, LyricLine, Scene } from '../types';
import { VisualizerRenderer } from '../utils/VisualizerRenderer';
import {
    Output,
    Mp4OutputFormat,
    BufferTarget,
    CanvasSource,
    AudioBufferSource
} from 'mediabunny';

const FPS = 30;
const AUDIO_BITRATE = 128_000; // 128 kbps

// Quality Profiles
const QUALITY_PROFILES = {
    free: { width: 720, height: 1280, bitrate: 3_000_000 },
    pro: { width: 1080, height: 1920, bitrate: 6_000_000 },
    premium: { width: 2160, height: 3840, bitrate: 12_000_000 },
};

export type ProgressCallback = (percent: number) => void;

/**
 * Fetches audio from a URL and decodes it to an AudioBuffer.
 */
const fetchAndDecodeAudio = async (audioUrl: string): Promise<AudioBuffer> => {
    const response = await fetch(audioUrl);
    if (!response.ok) {
        throw new Error(`Failed to fetch audio: ${response.statusText}`);
    }
    const audioBlob = await response.blob();

    const audioCtx = new AudioContext();
    try {
        const arrayBuffer = await audioBlob.arrayBuffer();
        return await audioCtx.decodeAudioData(arrayBuffer);
    } finally {
        await audioCtx.close();
    }
};

/**
 * Preloads all scene images and returns a map of imageUrl -> HTMLImageElement
 */
const preloadImages = async (scenes: Scene[]): Promise<Map<string, HTMLImageElement>> => {
    const imageMap = new Map<string, HTMLImageElement>();

    await Promise.all(scenes.map(scene => {
        if (!scene.imageUrl) return Promise.resolve();

        return new Promise<void>((resolve) => {
            const img = new Image();
            img.crossOrigin = "anonymous";
            img.onload = () => {
                imageMap.set(scene.imageUrl!, img);
                resolve();
            };
            img.onerror = () => resolve(); // Continue even if image fails
            img.src = scene.imageUrl;
        });
    }));

    return imageMap;
};

/**
 * Main entry point to render a karaoke video into an MP4 Blob using Mediabunny.
 */
export const renderKaraokeVideoToMp4 = async (
    video: KaraokeVideo,
    signal: AbortSignal,
    onProgress: ProgressCallback,
    showWatermark: boolean = false,
    qualityTier: 'free' | 'pro' | 'premium' = 'free'
): Promise<Blob> => {

    // 1. Validation & Setup
    await document.fonts.ready;

    if (!video.audioUrl) throw new Error("Audio URL missing.");

    onProgress(2);

    // 2. Fetch and Decode Audio
    const audioBuffer = await fetchAndDecodeAudio(video.audioUrl);

    onProgress(8);

    // 3. Preload all images
    const imageMap = await preloadImages(video.scenes);

    onProgress(12);

    // 4. Setup Quality & Canvas
    const profile = QUALITY_PROFILES[qualityTier] || QUALITY_PROFILES.free;
    const { width: CANVAS_WIDTH, height: CANVAS_HEIGHT, bitrate: VIDEO_BITRATE } = profile;

    const canvas = document.createElement('canvas');
    canvas.width = CANVAS_WIDTH;
    canvas.height = CANVAS_HEIGHT;
    const ctx = canvas.getContext('2d', { alpha: false });
    if (!ctx) throw new Error("Could not create canvas context");

    // Initialize renderer
    const renderer = new VisualizerRenderer(ctx);
    renderer.setDimensions(CANVAS_WIDTH, CANVAS_HEIGHT);
    renderer.preloadImages(video.scenes);

    // Wait for renderer to cache images
    await new Promise(r => setTimeout(r, 100));

    // 5. Setup Mediabunny Output with sources
    const videoSource = new CanvasSource(canvas, {
        codec: 'avc',
        bitrate: VIDEO_BITRATE,
    });

    const audioSource = new AudioBufferSource({
        codec: 'aac',
        bitrate: AUDIO_BITRATE,
    });

    const output = new Output({
        format: new Mp4OutputFormat(),
        target: new BufferTarget(),
    });

    output.addVideoTrack(videoSource, { frameRate: FPS });
    output.addAudioTrack(audioSource);

    onProgress(15);

    try {
        // 6. Start the output
        await output.start();

        if (signal.aborted) throw new Error("Aborted");

        // 7. Add the entire audio buffer
        await audioSource.add(audioBuffer);
        audioSource.close(); // Done with audio

        // 8. Render & Encode Video Track frame by frame
        const duration = audioBuffer.duration;
        const totalFrames = Math.ceil(duration * FPS);
        const frameDuration = 1 / FPS;

        for (let frameIdx = 0; frameIdx < totalFrames; frameIdx++) {
            if (signal.aborted) {
                await output.cancel();
                throw new Error("Aborted");
            }

            const timeInSeconds = frameIdx / FPS;

            // Render frame using the visualizer
            // Note: Pass null for analyser since we're not doing real-time audio analysis during export
            renderer.render(timeInSeconds, video.lyrics, video.scenes, null, showWatermark, duration);

            // Add frame to video source - mediabunny handles encoding internally
            // Force keyframe every 2 seconds
            const isKeyFrame = frameIdx % (FPS * 2) === 0;
            await videoSource.add(timeInSeconds, frameDuration, { keyFrame: isKeyFrame });

            // Report Progress (15% -> 95%)
            if (frameIdx % 30 === 0) {
                onProgress(15 + (frameIdx / totalFrames) * 80);
            }
        }

        // 9. Close video source and finalize
        videoSource.close();
        await output.finalize();

        onProgress(100);

        // 10. Get the buffer and create blob
        const buffer = output.target.buffer;
        if (!buffer) throw new Error("Failed to get output buffer");

        return new Blob([buffer], { type: 'video/mp4' });

    } catch (error) {
        // Ensure cleanup on error
        if (output.state === 'started') {
            await output.cancel();
        }
        throw error;
    }
};
