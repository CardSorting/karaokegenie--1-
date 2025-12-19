import React, { useState } from 'react';
import { ArrowRight, Loader2, Sparkles, ChevronLeft } from 'lucide-react';
import { UploadAudioStep } from './studio/UploadAudioStep';
import { StyleSelector } from './studio/StyleSelector';
import CreateStudio from './CreateStudio';
import { videoService } from '../services/video/videoService';
import { KaraokeVideo, ProcessingState } from '../types';
import { ART_STYLES } from '../config/constants';
import { useAuth } from '../contexts/AuthContext';

interface CreationWizardProps {
    onBack: () => void;
}

type WizardStep = 'upload' | 'style' | 'processing' | 'editor';

const CreationWizard: React.FC<CreationWizardProps> = ({ onBack }) => {
    const { currentUser } = useAuth();
    const [step, setStep] = useState<WizardStep>('upload');
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [selectedStyle, setSelectedStyle] = useState<string>(ART_STYLES[0]);
    const [processingState, setProcessingState] = useState<Partial<ProcessingState>>({ status: 'idle' });
    const [generatedVideo, setGeneratedVideo] = useState<KaraokeVideo | null>(null);

    const handleNext = async () => {
        if (step === 'upload' && audioFile) {
            setStep('style');
        } else if (step === 'style') {
            await startGeneration();
        }
    };

    const handleBack = () => {
        if (step === 'editor') setStep('style');
        else if (step === 'style') setStep('upload');
        else if (step === 'upload') onBack();
    };

    const startGeneration = async () => {
        if (!audioFile || !currentUser) return;

        setStep('processing');
        try {
            // Stage 1: Quick Metadata Generation (transcription, storyboard)
            const metadata = await videoService.generateMetadata(
                audioFile,
                selectedStyle,
                (status) => setProcessingState(status)
            );

            // Construct the initial video object (with pending images)
            const initialVideo: KaraokeVideo = {
                id: `video-${Date.now()}`,
                userId: currentUser.id,
                user: currentUser,
                title: audioFile.name.replace(/\.[^/.]+$/, ""),
                audioUrl: metadata.audioUrl,
                lyrics: metadata.parsedLyrics,
                scenes: metadata.scenes,
                duration: 0,
                thumbnailUrl: '', // Will update once first image arrives
                viewCount: 0,
                createdAt: Date.now(),
                genre: 'Pop',
            };

            // Transition to Editor IMMEDIATELY
            setGeneratedVideo(initialVideo);
            setStep('editor');
            setProcessingState({ status: 'success', phase: 'finalizing', message: 'Storyboard ready!' });

            // Stage 2: Background Image Hydration
            videoService.generateScenesImages(
                metadata.scenes,
                currentUser.id,
                '9:16',
                (index, imageUrl) => {
                    // Update scenes in real-time as they materialize
                    setGeneratedVideo(prev => {
                        if (!prev) return prev;
                        const newScenes = [...prev.scenes];
                        newScenes[index] = { ...newScenes[index], imageUrl, status: 'completed' };

                        // Update thumbnail from first scene if needed
                        const thumbnailUrl = index === 0 ? imageUrl : prev.thumbnailUrl;
                        return { ...prev, scenes: newScenes, thumbnailUrl };
                    });
                }
            ).catch(err => {
                console.error("Background image hydration failed", err);
            });

        } catch (error: any) {
            console.error("Generation failed:", error);
            setProcessingState({ status: 'error', message: error.message || 'Generation failed' });
        }
    };

    if (step === 'editor' && generatedVideo) {
        return <CreateStudio onBack={handleBack} video={generatedVideo} />;
    }

    return (
        <div className="h-full w-full bg-slate-950 flex flex-col relative overflow-hidden">
            {/* Background Ambience */}
            <div className="absolute inset-0 overflow-hidden pointer-events-none">
                <div className="absolute top-[-10%] left-[-10%] w-[50%] h-[50%] bg-indigo-500/10 blur-[120px] rounded-full" />
                <div className="absolute bottom-[-10%] right-[-10%] w-[50%] h-[50%] bg-purple-500/10 blur-[120px] rounded-full" />
            </div>

            {/* Header */}
            <div className="relative z-10 h-16 border-b border-white/5 flex items-center justify-between px-6 bg-slate-900/40 backdrop-blur-md">
                <button
                    onClick={handleBack}
                    className="flex items-center gap-2 text-slate-400 hover:text-white transition-colors"
                >
                    <ChevronLeft className="w-5 h-5" />
                    <span className="text-sm font-semibold">Back</span>
                </button>

                <div className="flex items-center gap-2">
                    <span className={`w-2 h-2 rounded-full ${step === 'upload' ? 'bg-indigo-500' : 'bg-slate-700'}`} />
                    <span className={`w-2 h-2 rounded-full ${step === 'style' ? 'bg-indigo-500' : 'bg-slate-700'}`} />
                    <span className={`w-2 h-2 rounded-full ${step === 'processing' ? 'bg-indigo-500' : 'bg-slate-700'}`} />
                </div>
            </div>

            {/* Content */}
            <div className="flex-1 relative z-10 flex flex-col items-center justify-center p-6 animate-in fade-in slide-in-from-bottom-4 duration-500">
                <div className="w-full max-w-2xl">
                    {step === 'upload' && (
                        <div className="space-y-6">
                            <div className="text-center space-y-2">
                                <h1 className="text-3xl font-bold text-white">Upload your Audio</h1>
                                <p className="text-slate-400">Start by adding your track. We'll generate a video to match.</p>
                            </div>
                            <div className="h-64">
                                <UploadAudioStep
                                    onFileSelect={setAudioFile}
                                    selectedFile={audioFile}
                                    onClear={() => setAudioFile(null)}
                                />
                            </div>
                            {audioFile && (
                                <div className="flex justify-center pt-8">
                                    <button
                                        onClick={handleNext}
                                        className="flex items-center gap-2 px-8 py-3 bg-indigo-600 hover:bg-indigo-500 text-white rounded-xl font-bold transition-all shadow-lg hover:shadow-indigo-500/25 hover:scale-105"
                                    >
                                        Next Step <ArrowRight className="w-4 h-4" />
                                    </button>
                                </div>
                            )}
                        </div>
                    )}

                    {step === 'style' && (
                        <div className="space-y-8">
                            <div className="text-center space-y-2">
                                <h1 className="text-3xl font-bold text-white">Choose a Vibe</h1>
                                <p className="text-slate-400">Select an art style for your video generation.</p>
                            </div>

                            <div className="bg-slate-900/50 p-6 rounded-3xl border border-white/5">
                                <StyleSelector
                                    selectedStyle={selectedStyle}
                                    onStyleSelect={setSelectedStyle}
                                />
                            </div>

                            <div className="flex justify-center pt-4">
                                <button
                                    onClick={handleNext}
                                    className="group relative flex items-center justify-center gap-2 px-10 py-4 bg-white text-black rounded-xl font-black uppercase tracking-widest transition-all hover:scale-105 hover:shadow-[0_0_40px_-10px_rgba(255,255,255,0.3)]"
                                >
                                    <Sparkles className="w-5 h-5 text-indigo-600" />
                                    Generate Video
                                </button>
                            </div>
                        </div>
                    )}

                    {step === 'processing' && (
                        <div className="text-center flex flex-col items-center justify-center space-y-8">
                            <div className="relative">
                                <div className="absolute inset-0 bg-indigo-500 blur-2xl opacity-20 animate-pulse" />
                                <div className="w-24 h-24 bg-slate-900 rounded-2xl border border-white/10 flex items-center justify-center relative z-10">
                                    <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
                                </div>
                            </div>

                            <div className="space-y-3">
                                <h2 className="text-2xl font-bold text-white">Creating Magic...</h2>
                                <p className="text-slate-400 text-lg">{processingState.message || 'Initializing...'}</p>
                            </div>

                            {processingState.status === 'error' && (
                                <div className="p-4 bg-red-500/10 border border-red-500/20 rounded-xl text-red-400">
                                    {processingState.message}
                                    <button onClick={() => setStep('style')} className="block mt-2 text-sm underline hover:text-white">Try Again</button>
                                </div>
                            )}
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default CreationWizard;
