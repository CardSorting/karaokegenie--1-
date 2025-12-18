import React, { useRef, useState } from 'react';
import {
    Play, Pause, ArrowLeft, Rocket
} from 'lucide-react';
import VisualizerCanvas, { VisualizerHandle } from './VisualizerCanvas';
import PublishModal from './VideoExportModal';
import { useCreationStudio } from '../hooks/useCreationStudio';
import { useImageQueue } from '../hooks/useImageQueue';
import { formatTime } from '../utils/lrcParser';
import { useAuth } from '../contexts/AuthContext';

// Atomic Components
import { UploadStep } from './studio/UploadStep';
import { ProcessingStep } from './studio/ProcessingStep';
import { Storyboard } from './studio/Storyboard';

interface CreateStudioProps {
    onBack: () => void;
    onPublishSuccess: () => void;
    onAuthRequest: () => void;
}

const CreateStudio: React.FC<CreateStudioProps> = ({ onBack, onPublishSuccess, onAuthRequest }) => {
    const { currentUser } = useAuth();
    const visualizerRef = useRef<VisualizerHandle>(null);
    const [showPublishModal, setShowPublishModal] = useState(false);

    const {
        currentStep,
        selectedStyle, setSelectedStyle,
        aspectRatio, scenes, setScenes,
        processingStatus, errorMsg, setErrorMsg,
        audioSrc, audioFile, parsedLyrics,
        handleUpload, resetStudio, tier,

        // Player
        audioRef, analyser, isPlaying, currentTime, duration, seek, togglePlay
    } = useCreationStudio();

    // Image Generation Queue (Extracted to hook)
    useImageQueue({
        scenes,
        setScenes,
        aspectRatio,
        maxConcurrent: 3
    });

    const canvasW = aspectRatio === '16:9' ? 1920 : 1080;
    const canvasH = aspectRatio === '16:9' ? 1080 : 1920;

    return (
        <div className="flex h-full w-full flex-col bg-slate-950 relative overflow-x-hidden overflow-y-auto">
            <audio ref={audioRef} src={audioSrc || undefined} crossOrigin="anonymous" />

            {currentStep === 'upload' && (
                <UploadStep
                    onUpload={handleUpload}
                    onError={setErrorMsg}
                    errorMsg={errorMsg}
                    selectedStyle={selectedStyle}
                    onStyleSelect={setSelectedStyle}
                />
            )}

            {currentStep === 'processing' && (
                <div className="max-w-[500px] mx-auto w-full flex-1 flex flex-col justify-center">
                    <ProcessingStep status={processingStatus} errorMsg={errorMsg} />
                    {(processingStatus.lyrics === 'error' || processingStatus.storyboard === 'error') && (
                        <div className="flex flex-col items-center gap-4 mt-8">
                            <button
                                onClick={resetStudio}
                                className="px-8 py-3 bg-indigo-600 text-white rounded-xl font-bold hover:bg-indigo-500 transition-all shadow-lg shadow-indigo-500/20"
                            >
                                Try Again
                            </button>
                            <button
                                onClick={onBack}
                                className="text-slate-500 hover:text-white text-sm font-medium transition-colors"
                            >
                                Back to Dashboard
                            </button>
                        </div>
                    )}
                </div>
            )}

            {(currentStep === 'studio' || currentStep === 'export') && (
                <div className="flex flex-col lg:flex-row flex-1 overflow-hidden h-full">
                    {/* Main Workspace */}
                    <div className="flex flex-col flex-1 min-w-0 bg-black/20">
                        {/* Header */}
                        <div className="h-16 border-b border-white/5 flex items-center justify-between px-6 bg-slate-900/40 backdrop-blur-md">
                            <div className="flex items-center gap-4">
                                <button onClick={resetStudio} className="text-xs font-bold text-slate-500 hover:text-white flex items-center gap-2 uppercase tracking-widest transition-colors">
                                    <ArrowLeft className="w-4 h-4" />
                                    Studio
                                </button>
                                <div className="w-px h-4 bg-white/10" />
                                <span className="text-xs font-black text-white uppercase tracking-[0.2em]">Session Editor</span>
                            </div>
                            <button
                                onClick={() => {
                                    if (!currentUser) {
                                        onAuthRequest();
                                    } else {
                                        setShowPublishModal(true);
                                    }
                                }}
                                className="bg-indigo-600 text-white px-6 py-2 rounded-xl text-xs font-black uppercase tracking-widest flex items-center gap-2 hover:bg-indigo-500 transition-all hover:shadow-[0_0_20px_rgba(99,102,241,0.3)] group"
                            >
                                <Rocket className="w-4 h-4 group-hover:animate-bounce" />
                                Review & Publish
                            </button>
                        </div>

                        {/* Preview Area */}
                        <div className="flex-1 p-8 flex items-center justify-center relative bg-[#050505]">
                            <div className="absolute inset-0 bg-indigo-500/5 blur-[120px] pointer-events-none" />
                            <div className="relative h-full max-h-[800px] aspect-[9/16] shadow-[0_0_100px_rgba(0,0,0,0.5)] ring-1 ring-white/10 bg-slate-950 rounded-[2rem] overflow-hidden group">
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

                                {/* Overlay Controls Hints */}
                                <div className="absolute inset-0 bg-black/40 opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center pointer-events-none">
                                    <div className="px-4 py-2 rounded-full bg-white/10 backdrop-blur-md border border-white/20 text-white text-[10px] font-bold uppercase tracking-widest">
                                        Canvas Preview
                                    </div>
                                </div>
                            </div>
                        </div>

                        {/* Player Controls */}
                        <div className="h-28 bg-slate-900/60 border-t border-white/5 backdrop-blur-xl flex items-center px-8 gap-8">
                            <button
                                onClick={togglePlay}
                                className="w-14 h-14 bg-white text-black hover:bg-indigo-50 transition-all rounded-2xl flex items-center justify-center shrink-0 shadow-lg group active:scale-95"
                            >
                                {isPlaying ? <Pause className="w-6 h-6" /> : <Play className="ml-1 w-6 h-6 group-hover:scale-110 transition-transform" />}
                            </button>

                            <div className="flex-1 flex flex-col gap-3">
                                <div className="flex justify-between items-center">
                                    <div className="flex gap-4">
                                        <span className="text-[10px] font-black text-indigo-400 font-mono tracking-widest bg-indigo-500/10 px-2 py-0.5 rounded">
                                            {formatTime(currentTime)}
                                        </span>
                                        <span className="text-[10px] font-bold text-slate-500 font-mono tracking-widest uppercase">
                                            LIVE WORKSPACE
                                        </span>
                                    </div>
                                    <span className="text-[10px] font-bold text-slate-500 font-mono tracking-widest">
                                        {formatTime(duration)}
                                    </span>
                                </div>

                                <div className="relative group">
                                    <div className="absolute inset-0 bg-indigo-500/20 blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                                    <input
                                        type="range"
                                        min="0"
                                        max={duration || 100}
                                        value={currentTime}
                                        onChange={(e) => seek(parseFloat(e.target.value))}
                                        className="w-full h-1.5 bg-slate-800 rounded-full appearance-none cursor-pointer accent-indigo-500 hover:accent-indigo-400 transition-all mb-1"
                                    />
                                </div>
                                <div className="flex gap-1">
                                    {scenes.map((s, i) => (
                                        <div
                                            key={i}
                                            className="h-1 rounded-full bg-white/20 flex-1 relative overflow-hidden focus-within:bg-indigo-500"
                                            style={{ flexGrow: i === scenes.length - 1 ? (duration - s.time) : (scenes[i + 1].time - s.time) }}
                                        >
                                            <div className={`absolute inset-0 bg-indigo-500/40 transition-opacity ${currentTime >= s.time ? 'opacity-100' : 'opacity-0'}`} />
                                        </div>
                                    ))}
                                </div>
                            </div>
                        </div>
                    </div>

                    {/* Storyboard Sidebar (Visible only on LG+) */}
                    <div className="hidden lg:block w-96 border-l border-white/5">
                        <Storyboard scenes={scenes} currentTime={currentTime} onSeek={seek} />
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
