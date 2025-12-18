import React, { useState } from 'react';
import { Upload, Music, Sparkles, FileAudio } from 'lucide-react';
import { StyleSelector } from './StyleSelector';
import { useFileHandlers } from '../../hooks/useFileHandlers';

interface UploadStepProps {
    onUpload: (file: File) => void;
    onError: (msg: string) => void;
    errorMsg: string | null;
    selectedStyle: string;
    onStyleSelect: (style: string) => void;
}

export const UploadStep: React.FC<UploadStepProps> = ({
    onUpload,
    onError,
    errorMsg,
    selectedStyle,
    onStyleSelect
}) => {
    const { isDragging, onDragOver, onDragLeave, onDrop, onFileChange } = useFileHandlers({
        onUpload,
        onError
    });

    const [isHovering, setIsHovering] = useState(false);

    return (
        <div className="min-h-full flex flex-col justify-center w-full max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 py-6 sm:py-10 lg:py-12 animate-fade-in relative z-10 overflow-x-hidden">

            <div className="flex flex-col items-center w-full max-w-4xl mx-auto space-y-12">

                {/* Unified Header Section */}
                <div className="text-center space-y-4 max-w-2xl px-4">
                    <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-indigo-500/10 border border-indigo-500/20 text-[10px] font-bold text-indigo-400 uppercase tracking-[0.2em] backdrop-blur-md">
                        <Sparkles className="w-3 h-3" />
                        <span>Studio Session v2.0</span>
                    </div>
                    <h1 className="text-4xl sm:text-5xl font-black text-white tracking-tight">
                        Create Your <span className="text-transparent bg-clip-text bg-gradient-to-r from-indigo-400 to-purple-400">Masterpiece</span>
                    </h1>
                    <p className="text-slate-400 text-sm sm:text-base font-medium leading-relaxed">
                        Select an artistic vision and provide your audio track to begin the AI generation process.
                    </p>
                </div>

                <div className="w-full space-y-8 px-4">
                    {/* Step Container */}
                    <div className="relative group">
                        {/* Ambient Glow */}
                        <div className="absolute -inset-4 bg-indigo-500/5 rounded-[3rem] blur-2xl -z-10 group-hover:bg-indigo-500/10 transition-colors duration-500" />

                        <div className="bg-[#0A0A0B]/60 border border-white/5 backdrop-blur-xl rounded-[2.5rem] overflow-hidden shadow-2xl">

                            {/* Inner Padding Container */}
                            <div className="p-8 sm:p-12 space-y-12">

                                {errorMsg && (
                                    <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-200 flex items-center gap-3 animate-shake backdrop-blur-sm">
                                        <div className="w-2 h-2 rounded-full bg-red-500 animate-pulse" />
                                        <p className="text-sm font-medium">{errorMsg}</p>
                                    </div>
                                )}

                                {/* Style Selection Section */}
                                <div className="space-y-6">
                                    <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-white/5 pb-6">
                                        <div className="space-y-1">
                                            <h3 className="text-[10px] font-bold text-indigo-400 uppercase tracking-[0.2em]">
                                                Step 01
                                            </h3>
                                            <h2 className="text-2xl font-bold text-white tracking-tight">
                                                Artistic Vision
                                            </h2>
                                        </div>
                                        <p className="text-xs text-slate-500 max-w-xs sm:text-right font-medium">
                                            Choose a visual aesthetic that complements the mood and tempo of your music.
                                        </p>
                                    </div>

                                    <StyleSelector
                                        selectedStyle={selectedStyle}
                                        onStyleSelect={onStyleSelect}
                                    />
                                </div>

                                {/* Upload Section */}
                                <div className="space-y-6">
                                    <div className="flex flex-col sm:items-start space-y-1">
                                        <h3 className="text-[10px] font-bold text-indigo-400 uppercase tracking-[0.2em]">
                                            Step 02
                                        </h3>
                                        <h2 className="text-2xl font-bold text-white tracking-tight">
                                            Source Audio
                                        </h2>
                                    </div>

                                    <div className={`relative transition-all duration-700 ease-out ${isDragging ? 'scale-[1.01]' : ''}`}>
                                        <label
                                            className="relative flex flex-col cursor-pointer group/dropzone rounded-[1.5rem] overflow-hidden border border-white/5 bg-white/[0.02] hover:bg-white/[0.04] transition-all"
                                            onDragOver={onDragOver}
                                            onDragLeave={onDragLeave}
                                            onDrop={onDrop}
                                            onMouseEnter={() => setIsHovering(true)}
                                            onMouseLeave={() => setIsHovering(false)}
                                        >
                                            <input type="file" accept="audio/*" onChange={onFileChange} className="hidden" />

                                            <div className="flex flex-col items-center justify-center py-12 px-6 relative z-10">
                                                <div className={`w-20 h-20 rounded-2xl flex items-center justify-center transition-all duration-500 mb-6 ${isDragging ? 'bg-indigo-500 rotate-3 shadow-[0_0_30px_rgba(99,102,241,0.4)]' : 'bg-slate-900 border border-white/10'}`}>
                                                    {isDragging ? <Upload className="w-8 h-8 text-white animate-bounce" /> : <Music className="w-8 h-8 text-indigo-400" />}
                                                </div>

                                                <div className="text-center space-y-2">
                                                    <h3 className="text-xl font-bold text-white">
                                                        {isDragging ? 'Release to Upload' : 'Drop Audio File'}
                                                    </h3>
                                                    <p className="text-sm text-slate-400 font-medium">
                                                        High-quality MP3 or WAV (Max 25MB)
                                                    </p>
                                                    {!isDragging && (
                                                        <div className="pt-2">
                                                            <span className="text-xs text-indigo-400 border border-indigo-500/30 px-3 py-1 rounded-full hover:bg-indigo-400 hover:text-white transition-all">
                                                                Browse Library
                                                            </span>
                                                        </div>
                                                    )}
                                                </div>
                                            </div>

                                            {/* Minimal Progress/Info Bar */}
                                            <div className="px-8 py-3 bg-black/40 border-t border-white/5 flex items-center justify-between text-[10px] text-slate-500 font-mono uppercase tracking-widest">
                                                <span>Ready to Import</span>
                                                <div className="flex gap-4">
                                                    <span>Secure SSL</span>
                                                    <span>AI Studio 3.0</span>
                                                </div>
                                            </div>
                                        </label>
                                    </div>
                                </div>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Mobile Footer Context */}
            <div className="mt-12 text-center lg:hidden flex justify-center pb-8">
                <div className="flex items-center gap-2 text-xs text-slate-500 font-mono uppercase tracking-widest opacity-60">
                    <FileAudio className="w-3 h-3" />
                    Secure Audio Processing
                </div>
            </div>

        </div>
    );
};
