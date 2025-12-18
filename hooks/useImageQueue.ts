import React, { useEffect, useCallback } from 'react';
import { Scene, AspectRatio } from '../types';
import { generateBackgroundImage } from '../services/ai/geminiService';
import { logger } from '../utils/observability';

interface ImageQueueProps {
    scenes: Scene[];
    setScenes: React.Dispatch<React.SetStateAction<Scene[]>>;
    aspectRatio: AspectRatio;
    maxConcurrent?: number;
}

/**
 * Hook to manage a parallel image generation queue.
 */
export const useImageQueue = ({ scenes, setScenes, aspectRatio, maxConcurrent = 3 }: ImageQueueProps) => {
    useEffect(() => {
        const processQueue = async () => {
            const isGeneratingCount = scenes.filter(s => s.status === 'generating').length;
            if (isGeneratingCount >= maxConcurrent) return;

            const pendingIndices = scenes
                .map((s, i) => s.status === 'pending' ? i : -1)
                .filter(i => i !== -1);

            if (pendingIndices.length === 0) return;

            const toProcess = pendingIndices.slice(0, maxConcurrent - isGeneratingCount);

            toProcess.forEach(async (index) => {
                const scene = scenes[index];

                // Mark as generating
                setScenes(prev => {
                    const next = [...prev];
                    next[index] = { ...scene, status: 'generating' };
                    return next;
                });

                logger.trackEvent('image_generation_started', { sceneId: scene.id, prompt: scene.prompt });

                try {
                    const imageUrl = await generateBackgroundImage(scene.prompt, aspectRatio);
                    setScenes(prev => {
                        const next = [...prev];
                        next[index] = { ...scene, imageUrl, status: 'completed' };
                        return next;
                    });
                    logger.trackEvent('image_generation_completed', { sceneId: scene.id });
                } catch (err: any) {
                    logger.trackError('image_generation_failed', { sceneId: scene.id, error: err.message });
                    setScenes(prev => {
                        const next = [...prev];
                        next[index] = { ...scene, status: 'error' };
                        return next;
                    });
                }
            });
        };

        if (scenes.length > 0) processQueue();
    }, [scenes, aspectRatio, setScenes, maxConcurrent]);
};
