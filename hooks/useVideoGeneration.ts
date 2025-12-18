import { useState, useCallback } from 'react';
import { videoService, VideoGenerationResult } from '../services/video/videoService';
import { ProcessingState, AspectRatio } from '../types';

interface UseVideoGenerationReturn {
    generate: (file: File, style: string, aspectRatio?: AspectRatio) => Promise<VideoGenerationResult | null>;
    isGenerating: boolean;
    progress: ProcessingState;
    error: string | null;
    reset: () => void;
}

export const useVideoGeneration = (): UseVideoGenerationReturn => {
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState<ProcessingState>({
        lyrics: 'idle',
        storyboard: 'idle',
    });

    const reset = useCallback(() => {
        setIsGenerating(false);
        setError(null);
        setProgress({ lyrics: 'idle', storyboard: 'idle' });
    }, []);

    const generate = useCallback(async (file: File, style: string, aspectRatio: AspectRatio = '9:16') => {
        setIsGenerating(true);
        setError(null);
        setProgress({ lyrics: 'loading', storyboard: 'loading' });

        try {
            const result = await videoService.generateAssets(file, style, aspectRatio, (status) => {
                setProgress(prev => ({ ...prev, ...status }));
            });
            return result;
        } catch (err: any) {
            setError(err.message || 'Generation failed');
            return null;
        } finally {
            setIsGenerating(false);
        }
    }, []);

    return { generate, isGenerating, progress, error, reset };
};
