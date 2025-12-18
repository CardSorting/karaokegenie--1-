import { KaraokeVideo } from '../../types';
import { getApiUrl, getAuthHeaders } from '../../utils/api';
import { logger } from '../../utils/observability';
import { videoService } from './videoService';

export type ProgressCallback = (percent: number) => void;

/**
 * Handles client-side video recording using MediaRecorder API.
 * This mirrors the karaokegenie strategy of capturing the visualizer canvas.
 */
export const recordVideoClientSide = async (
    canvas: HTMLCanvasElement,
    audioElement: HTMLAudioElement,
    audioContext: AudioContext | null,
    onProgress?: (percent: number) => void
): Promise<Blob> => {
    return new Promise((resolve, reject) => {
        try {
            if (!canvas) throw new Error("Canvas missing");
            if (!audioElement) throw new Error("Audio element missing");

            const stream = canvas.captureStream(30); // 30 FPS

            // Handle Audio
            if (audioContext) {
                const dest = audioContext.createMediaStreamDestination();
                const source = audioContext.createMediaElementSource(audioElement);
                source.connect(dest);
                source.connect(audioContext.destination); // Still hear the audio

                const audioTrack = dest.stream.getAudioTracks()[0];
                if (audioTrack) stream.addTrack(audioTrack);
            }

            const recorder = new MediaRecorder(stream, {
                mimeType: 'video/webm;codecs=vp9',
                videoBitsPerSecond: 5000000 // 5Mbps for high quality
            });

            const chunks: Blob[] = [];
            recorder.ondataavailable = (e) => {
                if (e.data.size > 0) chunks.push(e.data);
            };

            recorder.onstop = () => {
                const blob = new Blob(chunks, { type: 'video/webm' });
                resolve(blob);
            };

            recorder.onerror = (err) => {
                reject(err);
            };

            // Start
            audioElement.currentTime = 0;
            recorder.start();
            audioElement.play();

            // Monitor progress (optional, since it's real-time)
            const duration = audioElement.duration || 0;
            const progressInterval = setInterval(() => {
                if (duration > 0) {
                    const percent = audioElement.currentTime / duration;
                    onProgress?.(percent);
                    if (percent >= 1) clearInterval(progressInterval);
                }
            }, 500);

            audioElement.onended = () => {
                recorder.stop();
                clearInterval(progressInterval);
                onProgress?.(1.0);
            };

        } catch (err) {
            reject(err);
        }
    });
};

/**
 * Legacy export kept for backward compatibility but disabled.
 */
export const renderKaraokeVideoServerSide = async (): Promise<string> => {
    throw new Error("Server-side rendering is disabled. Please use client-side recording strategy.");
};

