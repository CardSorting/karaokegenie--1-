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
        <div className="flex h-full w-full flex-col max-w-[500px] mx-auto bg-slate-950 relative overflow-hidden">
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
                <ProcessingStep status={processingStatus} />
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
