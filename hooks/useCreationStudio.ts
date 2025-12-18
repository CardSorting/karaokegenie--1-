import { useState, useRef, useEffect } from 'react';
import { LyricLine, RecorderState, Scene, AppStep, ProcessingState, AspectRatio } from '../types';
import { parseLrc } from '../utils/lrcParser';
import { fileToBase64, extractBase64Data } from '../utils/fileUtils';
import { useVideoGeneration } from './useVideoGeneration';
import { useAudioPlayer } from './useAudioPlayer';
import { useSubscription } from './useSubscription';
import { PRICING_TIERS } from '../config/pricing';

export const useCreationStudio = () => {
    // Audio Player Hook
    const audioPlayer = useAudioPlayer();
    const { subscription } = useSubscription();
    const tier = subscription?.tier || 'free';

    // Config State
    const [selectedStyle, setSelectedStyle] = useState<string>("MEOWACC");
    const [aspectRatio] = useState<AspectRatio>('9:16');
    const [scenes, setScenes] = useState<Scene[]>([]);

    // Flow State
    const [currentStep, setCurrentStep] = useState<AppStep>('upload');
    // Video Generation Hook
    const { generate, progress: generationProgress, error: generationError } = useVideoGeneration();
    const [manualError, setManualError] = useState<string | null>(null);
    const setErrorMsg = setManualError;
    const errorMsg = manualError || generationError;

    // Sync hook progress to local state exposure or just use hook's progress
    // But since this hook exposes processingStatus, we can just return a computed property or sync it.
    // For simplicity, we'll derive processingStatus from the hook during generation.
    const processingStatus = generationProgress;

    // Asset State
    const [audioSrc, setAudioSrc] = useState<string | null>(null);
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [lrcContent, setLrcContent] = useState<string>("");
    const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([]);

    const handleUpload = async (file: File) => {
        setAudioFile(file);
        setAudioSrc(URL.createObjectURL(file));
        audioPlayer.seek(0);
        setLrcContent("");
        setScenes([]);
        setErrorMsg(null);

        // Preliminary check for file size
        if (file.size > 25 * 1024 * 1024) {
            setErrorMsg("File too large (>25MB)");
            return;
        }

        setCurrentStep('processing');

        try {
            const result = await generate(file, selectedStyle, aspectRatio); // Use the hook

            if (!result) {
                // Hook handles error state
                return;
            }

            if (result.audioUrl) {
                setAudioSrc(result.audioUrl);
            }
            setLrcContent(result.lrcContent);
            setParsedLyrics(result.parsedLyrics);
            setScenes(result.scenes);

            // Transition
            setTimeout(() => setCurrentStep('studio'), 500);
        } catch (err: any) {
            setErrorMsg(err.message);
        }
    };

    const resetStudio = () => {
        setCurrentStep('upload');
        setAudioSrc(null);
        setAudioFile(null);
        setLrcContent('');
        setScenes([]);
        setParsedLyrics([]);
    };

    return {
        // State
        currentStep,
        setCurrentStep,
        selectedStyle,
        setSelectedStyle,
        aspectRatio,
        scenes,
        setScenes,
        processingStatus,
        errorMsg,
        setErrorMsg,
        audioSrc,
        audioFile,
        parsedLyrics,
        tier,

        // Actions
        handleUpload,
        resetStudio,

        // Player (exposed for UI)
        ...audioPlayer
    };
};
