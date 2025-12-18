import React, { useRef, useEffect } from 'react';
import {
    Play, Pause, Loader2, Upload, ArrowLeft, Palette, Rocket, CheckCircle2
} from 'lucide-react';
import VisualizerCanvas, { VisualizerHandle } from './VisualizerCanvas';
import PublishModal from './VideoExportModal';
import { useCreationStudio } from '../hooks/useCreationStudio';
import { ART_STYLES } from '../config/constants';
import { formatTime } from '../utils/lrcParser';
import { useAuth } from '../contexts/AuthContext';
import { generateBackgroundImage } from '../services/geminiService';

interface CreateStudioProps {
    onBack: () => void;
    onPublishSuccess: () => void;
    onAuthRequest: () => void;
}

const CreateStudio: React.FC<CreateStudioProps> = ({ onBack, onPublishSuccess, onAuthRequest }) => {
    const { currentUser } = useAuth();
    const visualizerRef = useRef<VisualizerHandle>(null);
    const [showPublishModal, setShowPublishModal] = React.useState(false);

    const {
        currentStep, setCurrentStep,
        selectedStyle, setSelectedStyle,
        aspectRatio, scenes, setScenes,
        processingStatus, errorMsg,
        audioSrc, audioFile, parsedLyrics,
        handleUpload, resetStudio, tier,

        // Player
        audioRef, analyser, isPlaying, currentTime, duration, seek, togglePlay
    } = useCreationStudio();

    // Image Generation Queue
    useEffect(() => {
        const processQueue = async () => {
            const pendingIndex = scenes.findIndex(s => s.status === 'pending');
            if (pendingIndex === -1) return;

            const scene = scenes[pendingIndex];
            setScenes(prev => {
                const next = [...prev];
                next[pendingIndex] = { ...scene, status: 'generating' };
                return next;
            });

            try {
                const imageUrl = await generateBackgroundImage(scene.prompt, aspectRatio);
                setScenes(prev => {
                    const next = [...prev];
                    next[pendingIndex] = { ...scene, imageUrl, status: 'completed' };
                    return next;
                });
            } catch (err) {
                console.error(`Failed scene ${pendingIndex}`, err);
                setScenes(prev => {
                    const next = [...prev];
                    next[pendingIndex] = { ...scene, status: 'error' };
                    return next;
                });
            }
        };

        const isGenerating = scenes.some(s => s.status === 'generating');
        if (!isGenerating && scenes.length > 0) processQueue();
    }, [scenes, aspectRatio, setScenes]);


    const canvasW = aspectRatio === '16:9' ? 1920 : 1080;
    const canvasH = aspectRatio === '16:9' ? 1080 : 1920;

    return (
        <div className="flex h-full w-full flex-col max-w-[500px] mx-auto bg-slate-950 relative overflow-hidden">
            <audio ref={audioRef} src={audioSrc || undefined} crossOrigin="anonymous" />

            {currentStep === 'upload' && (
                <div className="flex flex-col items-center justify-center flex-1 p-6 animate-fade-in">
                    <div className="text-center mb-8">
                        <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-white to-indigo-200, tracking-tighter mb-2">Create</h1>
                        <p className="text-slate-400">Upload a song to create a karaoke video</p>
                    </div>

                    {errorMsg && (
                        <div className="w-full max-w-sm mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm animate-shake">
                            <p className="font-bold mb-1">Upload Failed</p>
                            <p className="opacity-80 text-xs">{errorMsg}</p>
                        </div>
                    )}

                    <div className="w-full max-w-sm space-y-6">
                        <div>
                            <div className="flex items-center gap-2 mb-3 text-slate-300 font-medium px-1">
                                <Palette className="w-4 h-4" /><span>Visual Style</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {ART_STYLES.slice(0, 6).map(style => (
                                    <button
                                        key={style}
                                        onClick={() => setSelectedStyle(style)}
                                        className={`px-3 py-2 rounded-lg border text-sm font-medium transition-all ${selectedStyle === style ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
                                    >
                                        {style}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <label className="group relative cursor-pointer block">
                            <input
                                type="file"
                                accept="audio/*"
                                onChange={(e) => e.target.files?.[0] && handleUpload(e.target.files[0])}
                                className="hidden"
                            />
                            <div className="bg-slate-900 border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-2xl flex flex-col items-center justify-center gap-3 p-8 transition-all">
                                <Upload className="w-10 h-10 text-indigo-400" />
                                <span className="text-slate-200 font-medium">Upload Song</span>
                                <span className="text-slate-500 text-sm">MP3, WAV, M4A up to 25MB</span>
                            </div>
                        </label>
                    </div>
                </div>
            )}

            {currentStep === 'processing' && (
                <div className="flex flex-col items-center justify-center flex-1 p-6">
                    <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-6" />
                    <h2 className="text-xl font-bold text-white mb-6">Creating Experience...</h2>
                    <div className="w-full max-w-sm space-y-3">
                        <div className="bg-slate-900 border border-slate-800 p-4 rounded-lg flex justify-between text-slate-300">
                            <span>Lyrics</span>
                            {processingStatus.lyrics === 'loading' ? <Loader2 className="animate-spin w-5 h-5" /> : <CheckCircle2 className="text-emerald-500 w-5 h-5" />}
                        </div>
                        <div className="bg-slate-900 border border-slate-800 p-4 rounded-lg flex justify-between text-slate-300">
                            <span>Visuals</span>
                            {processingStatus.storyboard === 'loading' ? <Loader2 className="animate-spin w-5 h-5" /> : <CheckCircle2 className="text-emerald-500 w-5 h-5" />}
                        </div>
                    </div>
                </div>
            )}

            {(currentStep === 'studio' || currentStep === 'export') && (
                <div className="flex flex-col flex-1 overflow-hidden">
                    {/* Header */}
                    <div className="h-14 border-b border-slate-800 flex items-center justify-between px-4 bg-slate-900/50">
                        <button onClick={resetStudio} className="text-sm text-slate-500 hover:text-white flex gap-2">
                            <ArrowLeft className="w-4 h-4" />Back
                        </button>
                        <button
                            onClick={() => {
                                if (!currentUser) {
                                    onAuthRequest();
                                } else {
                                    setShowPublishModal(true);
                                }
                            }}
                            className="bg-indigo-600 text-white px-5 py-1.5 rounded-lg text-sm font-medium flex items-center gap-2 hover:bg-indigo-500 transition-colors"
                        >
                            <Rocket className="w-4 h-4" />
                            Publish
                        </button>
                    </div>

                    {/* Preview */}
                    <div className="flex-1 p-4 bg-black flex items-center justify-center">
                        <div className="relative overflow-hidden shadow-2xl ring-1 ring-slate-800 bg-slate-900 aspect-[9/16] h-full max-h-full rounded-lg">
                            <VisualizerCanvas
                                ref={visualizerRef}
                                lyrics={parsedLyrics}
                                scenes={scenes}
                                currentTime={currentTime}
                                width={canvasW}
                                height={canvasH}
                                isPlaying={isPlaying}
                                analyser={analyser}
                                showWatermark={tier === 'free'}
                                duration={duration}
                            />
                        </div>
                    </div>

                    {/* Controls */}
                    <div className="h-20 bg-slate-900 border-t border-slate-800 flex items-center px-4 gap-4">
                        <button onClick={togglePlay} className="w-12 h-12 bg-white text-black rounded-full flex items-center justify-center shrink-0">
                            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="ml-1 w-5 h-5" />}
                        </button>
                        <div className="flex-1 flex flex-col gap-2">
                            <div className="flex justify-between text-xs font-mono text-slate-400">
                                <span>{formatTime(currentTime)}</span>
                                <span>{formatTime(duration)}</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max={duration || 100}
                                value={currentTime}
                                onChange={(e) => seek(parseFloat(e.target.value))}
                                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                            />
                        </div>
                    </div>
                </div>
            )}

            {showPublishModal && audioSrc && currentUser && (
                <PublishModal
                    audioUrl={audioSrc}
                    title={audioFile?.name.replace(/\.[^/.]+$/, '') || 'Karaoke Video'}
                    lyrics={parsedLyrics}
                    scenes={scenes}
                    duration={duration || 30}
                    currentUser={currentUser}
                    onClose={() => setShowPublishModal(false)}
                    onSuccess={() => {
                        setShowPublishModal(false);
                        resetStudio();
                        onPublishSuccess();
                    }}
                />
            )}
        </div>
    );
};

export default CreateStudio;
