import React, { useRef, useState } from 'react';
import {
    Play, Pause, ArrowLeft
} from 'lucide-react';
import VisualizerCanvas, { VisualizerHandle } from './VisualizerCanvas';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { formatTime } from '../utils/lrcParser';
import { useAuth } from '../contexts/AuthContext';
import { KaraokeVideo } from '../types';

// Atomic Components
import { Storyboard } from './studio/Storyboard';

interface CreateStudioProps {
    onBack: () => void;
    video?: KaraokeVideo;
}

const CreateStudio: React.FC<CreateStudioProps> = ({ onBack, video }) => {
    const { currentUser } = useAuth();
    const visualizerRef = useRef<VisualizerHandle>(null);

    const {
        audioRef,
        analyser,
        isPlaying,
        currentTime,
        duration,
        seek,
        togglePlay
    } = useAudioPlayer();

    // Derived state from props or defaults
    const scenes = video?.scenes || [];
    const parsedLyrics = video?.lyrics || [];
    const audioSrc = video?.audioUrl || null;
    const title = video?.title || 'Karaoke Session';
    const durationTotal = video?.duration || duration || 0;

    const aspectRatio = '9:16' as const; // Default or derive if added to video type later
    const canvasW = (aspectRatio as string) === '16:9' ? 1920 : 1080;
    const canvasH = (aspectRatio as string) === '16:9' ? 1080 : 1920;

    return (
        <div className="flex h-full w-full flex-col bg-slate-950 relative overflow-x-hidden overflow-y-auto">
            <audio ref={audioRef} src={audioSrc || undefined} crossOrigin="anonymous" />

            <div className="flex flex-col lg:flex-row flex-1 overflow-hidden h-full">
                {/* Main Workspace */}
                <div className="flex flex-col flex-1 min-w-0 bg-black/20">
                    {/* Header */}
                    <div className="h-16 border-b border-white/5 flex items-center justify-between px-6 bg-slate-900/40 backdrop-blur-md">
                        <div className="flex items-center gap-4">
                            <button onClick={onBack} className="text-xs font-bold text-slate-500 hover:text-white flex items-center gap-2 uppercase tracking-widest transition-colors">
                                <ArrowLeft className="w-4 h-4" />
                                Back
                            </button>
                            <div className="w-px h-4 bg-white/10" />
                            <span className="text-xs font-black text-white uppercase tracking-[0.2em]">{title}</span>
                        </div>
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
                                showWatermark={false}
                                duration={durationTotal}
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
                                        PLAYING
                                    </span>
                                </div>
                                <span className="text-[10px] font-bold text-slate-500 font-mono tracking-widest">
                                    {formatTime(durationTotal)}
                                </span>
                            </div>

                            <div className="relative group">
                                <div className="absolute inset-0 bg-indigo-500/20 blur-sm rounded-full opacity-0 group-hover:opacity-100 transition-opacity pointer-events-none" />
                                <input
                                    type="range"
                                    min="0"
                                    max={durationTotal || 100}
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
                                        style={{ flexGrow: i === scenes.length - 1 ? (durationTotal - s.time) : (scenes[i + 1].time - s.time) }}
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
        </div>
    );
};

export default CreateStudio;

