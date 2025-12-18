import React, { useRef, useState } from 'react';
import {
    Play, Pause, ArrowLeft, Upload, Loader2, CheckCircle, AlertCircle
} from 'lucide-react';
import VisualizerCanvas, { VisualizerHandle } from './VisualizerCanvas';
import { useAudioPlayer } from '../hooks/useAudioPlayer';
import { formatTime } from '../utils/lrcParser';
import { useAuth } from '../contexts/AuthContext';
import { KaraokeVideo } from '../types';
import { useVideoPublish } from '../hooks/useVideoPublish';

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
        togglePlay,
        setPlaying,
        audioContext
    } = useAudioPlayer();

    const { publishState, progress, errorMsg, publish, cancel } = useVideoPublish({
        currentUser: currentUser!,
        onSuccess: () => {
            // Success logic if needed, e.g. redirect to feed
        }
    });

    const handlePublish = async () => {
        if (!video) return;

        const canvas = visualizerRef.current?.getCanvas();
        if (!canvas || !audioRef.current) {
            console.error("Missing canvas or audio for recording");
            return;
        }

        setPlaying(false);
        await publish(
            video.audioUrl,
            video.title,
            video.lyrics,
            video.scenes,
            duration || video.duration,
            canvas,
            audioRef.current,
            audioContext || null
        );
    };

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

                        <div className="flex items-center gap-3">
                            <button
                                onClick={handlePublish}
                                disabled={publishState !== 'idle'}
                                className="group relative flex items-center gap-2 px-5 py-2 bg-indigo-600 hover:bg-indigo-500 disabled:bg-slate-800 disabled:opacity-50 text-white rounded-lg text-[10px] font-black uppercase tracking-wider transition-all"
                            >
                                <Upload className="w-3.5 h-3.5" />
                                Publish & Render
                            </button>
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

            {/* Publishing Overlay */}
            {publishState !== 'idle' && (
                <div className="absolute inset-0 z-[100] bg-slate-950/90 backdrop-blur-xl flex items-center justify-center p-6 animate-in fade-in duration-300">
                    <div className="w-full max-w-md bg-slate-900 border border-white/10 rounded-3xl p-8 shadow-2xl space-y-8">
                        <div className="flex flex-col items-center text-center space-y-4">
                            {publishState === 'rendering' || publishState === 'uploading' || publishState === 'publishing' ? (
                                <div className="w-20 h-20 bg-indigo-500/10 rounded-2xl flex items-center justify-center border border-indigo-500/20 relative">
                                    <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 animate-pulse" />
                                    <Loader2 className="w-10 h-10 text-indigo-500 animate-spin" />
                                </div>
                            ) : publishState === 'done' ? (
                                <div className="w-20 h-20 bg-emerald-500/10 rounded-2xl flex items-center justify-center border border-emerald-500/20">
                                    <CheckCircle className="w-10 h-10 text-emerald-500" />
                                </div>
                            ) : (
                                <div className="w-20 h-20 bg-red-500/10 rounded-2xl flex items-center justify-center border border-red-500/20">
                                    <AlertCircle className="w-10 h-10 text-red-500" />
                                </div>
                            )}

                            <div className="space-y-2">
                                <h3 className="text-xl font-bold text-white uppercase tracking-wider">
                                    {publishState === 'rendering' && 'Rendering Video'}
                                    {publishState === 'uploading' && 'Finalizing Files'}
                                    {publishState === 'publishing' && 'Adding to Feed'}
                                    {publishState === 'done' && 'Video Published!'}
                                    {publishState === 'error' && 'Something went wrong'}
                                </h3>
                                <p className="text-slate-400 text-sm">
                                    {publishState === 'rendering' && 'This takes about 30-60 seconds...'}
                                    {publishState === 'uploading' && 'Storing assets securely...'}
                                    {publishState === 'publishing' && 'Setting up your karaoke room...'}
                                    {publishState === 'done' && 'Your video is now live on the feed.'}
                                    {publishState === 'error' && errorMsg}
                                </p>
                            </div>
                        </div>

                        {publishState !== 'done' && publishState !== 'error' && (
                            <div className="space-y-3">
                                <div className="flex justify-between text-[10px] font-bold text-slate-500 uppercase tracking-widest">
                                    <span>Progress</span>
                                    <span>{Math.round(progress)}%</span>
                                </div>
                                <div className="h-2 bg-white/5 rounded-full overflow-hidden">
                                    <div
                                        className="h-full bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)] transition-all duration-500"
                                        style={{ width: `${progress}%` }}
                                    />
                                </div>
                            </div>
                        )}

                        <div className="pt-4 flex justify-center">
                            {publishState === 'error' ? (
                                <button
                                    onClick={cancel}
                                    className="px-8 py-3 bg-white text-black rounded-xl font-black uppercase text-xs tracking-widest hover:scale-105 transition-transform"
                                >
                                    Try Again
                                </button>
                            ) : publishState !== 'done' ? (
                                <button
                                    onClick={cancel}
                                    className="text-xs font-bold text-slate-500 hover:text-white uppercase tracking-widest transition-colors"
                                >
                                    Cancel Rendering
                                </button>
                            ) : (
                                <button
                                    onClick={() => (window.location.href = '/')}
                                    className="px-8 py-3 bg-white text-black rounded-xl font-black uppercase text-xs tracking-widest hover:scale-105 transition-transform"
                                >
                                    Go to Feed
                                </button>
                            )}
                        </div>
                    </div>
                </div>
            )}
        </div>
    );
};

export default CreateStudio;
