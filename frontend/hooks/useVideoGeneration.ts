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

const initialProgress: ProcessingState = {
    status: 'idle',
    phase: 'uploading',
    message: ''
};

export const useVideoGeneration = (): UseVideoGenerationReturn => {
    const [isGenerating, setIsGenerating] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [progress, setProgress] = useState<ProcessingState>(initialProgress);

    const reset = useCallback(() => {
        setIsGenerating(false);
        setError(null);
        setProgress(initialProgress);
    }, []);

    const generate = useCallback(async (file: File, style: string, aspectRatio: AspectRatio = '9:16') => {
        setIsGenerating(true);
        setError(null);
        setProgress({ status: 'loading', phase: 'uploading', message: 'Uploading audio...' });

        try {
            const result = await videoService.generateAssets(file, style, aspectRatio, (update) => {
                setProgress(prev => ({ ...prev, ...update }));
            });
            setProgress({ status: 'success', phase: 'finalizing', message: 'Complete!' });
            return result;
        } catch (err: any) {
            setError(err.message || 'Generation failed');
            setProgress({ status: 'error', phase: 'generating', message: err.message || 'Generation failed' });
            return null;
        } finally {
            setIsGenerating(false);
        }
    }, []);

    return { generate, isGenerating, progress, error, reset };
};

