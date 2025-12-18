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
        if (!audioFile) return;

        setStep('processing');
        try {
            const result = await videoService.generateAssets(
                audioFile,
                selectedStyle,
                currentUser!.id,
                '9:16', // Default aspect ratio
                (status) => setProcessingState(status)
            );

            // Construct the video object
            if (currentUser) {
                const newVideo: KaraokeVideo = {
                    id: 'temp-id', // Will be saved properly later if needed
                    userId: currentUser.id,
                    user: currentUser,
                    title: audioFile.name.replace(/\.[^/.]+$/, ""),
                    audioUrl: result.audioUrl || '',
                    lyrics: result.parsedLyrics,
                    scenes: result.scenes,
                    duration: 0, // Should be updated once audio is loaded
                    thumbnailUrl: result.scenes[0]?.imageUrl || '',
                    viewCount: 0,
                    createdAt: Date.now(),
                    genre: 'Pop', // Default
                    // style is not on KaraokeVideo interface but might be useful to track
                };
                setGeneratedVideo(newVideo);
                setStep('editor');
            } else {
                console.error("User not logged in during creation");
                // Handle error
            }
        } catch (error) {
            console.error(error);
            // Stay on processing step but show error? Or go back?
            // For now, let's keep error state visible in processing view or alert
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
