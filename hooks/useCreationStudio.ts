import { useState, useRef, useEffect } from 'react';
import { LyricLine, RecorderState, Scene, AppStep, ProcessingState, AspectRatio } from '../types';
import { parseLrc } from '../utils/lrcParser';
import { fileToBase64, extractBase64Data } from '../utils/fileUtils';
import { generateBackgroundImage } from '../services/geminiService';
import { videoService } from '../services/videoService';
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
    const [processingStatus, setProcessingStatus] = useState<ProcessingState>({ lyrics: 'idle', storyboard: 'idle' });
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Asset State
    const [audioSrc, setAudioSrc] = useState<string | null>(null);
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [lrcContent, setLrcContent] = useState<string>("");
    const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([]);

    // ENFORCE DURATION LIMITS
    const maxDuration = 500;
    const tierName = tier === 'premium' ? 'Superstar' : tier === 'pro' ? 'Artist' : 'Starter';

    useEffect(() => {
        if (currentStep === 'processing' && audioPlayer.duration > maxDuration) {
            setErrorMsg(`Song is too long (${Math.round(audioPlayer.duration)}s). As a ${tierName}, your limit is ${maxDuration}s. Please upgrade or use a shorter clip.`);
            resetStudio();
        }
    }, [audioPlayer.duration, currentStep, maxDuration, tierName]);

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
            setProcessingStatus({ lyrics: 'loading', storyboard: 'loading' });

            const result = await videoService.generateAssets(file, selectedStyle, (progress) => {
                setProcessingStatus(prev => ({ ...prev, ...progress }));
            });

            setLrcContent(result.lrcContent);
            setParsedLyrics(result.parsedLyrics);
            setScenes(result.scenes);

            // Final check to ensure all are success (in case they finished but callback didn't run last)
            setProcessingStatus({ lyrics: 'success', storyboard: 'success' });
            setTimeout(() => setCurrentStep('studio'), 800);
        } catch (err: any) {
            setErrorMsg(err.message);
            setProcessingStatus({ lyrics: 'error', storyboard: 'error' });
            // Don't immediately redirect, let the user see the error in ProcessingStep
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
