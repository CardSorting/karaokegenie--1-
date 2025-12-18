import React from 'react';
import { Upload } from 'lucide-react';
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

    return (
        <div className="flex flex-col items-center justify-center flex-1 p-6 animate-fade-in">
            <div className="text-center mb-8">
                <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-white to-indigo-200 tracking-tighter mb-2">Create</h1>
                <p className="text-slate-400">Upload a song to create a karaoke video</p>
            </div>

            {errorMsg && (
                <div className="w-full max-w-sm mb-6 p-4 rounded-xl bg-red-500/10 border border-red-500/20 text-red-400 text-sm animate-shake">
                    <p className="font-bold mb-1">Upload Failed</p>
                    <p className="opacity-80 text-xs">{errorMsg}</p>
                </div>
            )}

            <div className="w-full max-w-sm space-y-6">
                <StyleSelector
                    selectedStyle={selectedStyle}
                    onStyleSelect={onStyleSelect}
                />

                <label
                    className="group relative cursor-pointer block"
                    onDragOver={onDragOver}
                    onDragLeave={onDragLeave}
                    onDrop={onDrop}
                >
                    <input
                        type="file"
                        accept="audio/*"
                        onChange={onFileChange}
                        className="hidden"
                    />
                    <div className={`bg-slate-900 border-2 border-dashed rounded-3xl flex flex-col items-center justify-center gap-6 p-12 transition-all duration-500 ease-[cubic-bezier(0.23,1,0.32,1)] relative overflow-hidden ${isDragging
                            ? 'border-indigo-400 bg-indigo-500/10 scale-[1.05] shadow-[0_0_50px_rgba(99,102,241,0.3)]'
                            : 'border-slate-800 hover:border-indigo-500/50 hover:bg-slate-900/50'
                        }`}>
                        {isDragging && (
                            <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/20 via-transparent to-purple-600/20 animate-pulse pointer-events-none" />
                        )}

                        <div className={`p-6 rounded-2xl transition-all duration-500 ${isDragging ? 'bg-indigo-500 text-white rotate-6 scale-125 shadow-lg shadow-indigo-500/50' : 'bg-slate-800 text-indigo-400'
                            }`}>
                            <Upload className={`w-10 h-10 ${isDragging ? 'animate-bounce' : 'group-hover:scale-110 transition-transform'}`} />
                        </div>

                        <div className="text-center relative z-10">
                            <span className={`block font-black text-2xl mb-1 tracking-tight transition-all duration-300 ${isDragging ? 'text-white translate-y-[-2px]' : 'text-slate-200'
                                }`}>
                                {isDragging ? 'Release to Upload' : 'Choose Audio'}
                            </span>
                            <span className={`text-sm transition-colors duration-300 ${isDragging ? 'text-indigo-200' : 'text-slate-500'}`}>
                                {isDragging ? 'Drop it like it\'s hot!' : 'MP3, WAV, M4A up to 25MB'}
                            </span>
                        </div>

                        {!isDragging && (
                            <div className="mt-2 px-6 py-2 bg-slate-800/80 backdrop-blur-sm rounded-full text-[10px] uppercase tracking-[0.2em] font-black text-slate-500 group-hover:text-indigo-300 group-hover:bg-slate-800 transition-all border border-transparent group-hover:border-indigo-500/20">
                                Drag & Drop Anywhere
                            </div>
                        )}
                    </div>
                </label>
            </div>
        </div>
    );
};
