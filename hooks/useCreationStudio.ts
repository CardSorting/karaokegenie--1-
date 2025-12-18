import { useState, useRef, useEffect } from 'react';
import { LyricLine, RecorderState, Scene, AppStep, ProcessingState, AspectRatio } from '../types';
import { parseLrc } from '../utils/lrcParser';
import { fileToBase64, extractBase64Data } from '../utils/fileUtils';
import { generateBackgroundImage, generateLrcFromAudio, generateStoryboardFromAudio } from '../services/geminiService';
import { useAudioPlayer } from './useAudioPlayer';
import { useSubscription } from './useSubscription';
import { PRICING_TIERS } from '../config/pricing';

export const useCreationStudio = () => {
    // Audio Player Hook
    const audioPlayer = useAudioPlayer();
    const { subscription } = useSubscription();
    const tier = subscription?.tier || 'free';

    // Config State
    const [selectedStyle, setSelectedStyle] = useState<string>("Cinematic");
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
    const maxDuration = tier === 'premium' ? 300 : tier === 'pro' ? 180 : 60;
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
            await startProcessing(file);
        } catch (err: any) {
            setErrorMsg(err.message);
            setProcessingStatus({ lyrics: 'error', storyboard: 'error' });
            setCurrentStep('upload');
        }
    };

    const startProcessing = async (file: File) => {
        // We'll check duration once the audio element loads in handleMetadata
        // but we can do a quick check here if we want.
        // For now, let's proceed to metadata loading.

        const base64Data = extractBase64Data(await fileToBase64(file));

        setProcessingStatus({ lyrics: 'loading', storyboard: 'loading' });

        const [lyricsRes, storyboardRes] = await Promise.allSettled([
            generateLrcFromAudio(base64Data, file.type),
            generateStoryboardFromAudio(base64Data, file.type, selectedStyle)
        ]);

        if (lyricsRes.status === 'fulfilled') {
            setLrcContent(lyricsRes.value);
            setParsedLyrics(parseLrc(lyricsRes.value)); // Sync parsing
            setProcessingStatus(p => ({ ...p, lyrics: 'success' }));
        } else {
            setLrcContent("[00:00.00] (Generation failed)");
            setProcessingStatus(p => ({ ...p, lyrics: 'error' }));
        }

        if (storyboardRes.status === 'fulfilled') {
            const raw = storyboardRes.value;
            const validScenes = (Array.isArray(raw) && raw.length) ? raw : [{ time: 0, description: "Start", prompt: `Abstract ${selectedStyle}` }];

            setScenes(validScenes.map((s: any, i: number) => ({
                id: `scene-${i}`,
                time: s.time || (i * 15),
                description: s.description || `Scene ${i + 1}`,
                prompt: s.prompt || "Abstract",
                imageUrl: null,
                status: 'pending'
            })));
            setProcessingStatus(p => ({ ...p, storyboard: 'success' }));
            setTimeout(() => setCurrentStep('studio'), 800);
        } else {
            throw new Error("Storyboard generation failed");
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
