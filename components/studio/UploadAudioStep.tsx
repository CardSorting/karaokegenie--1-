import React, { useCallback } from 'react';
import { useDropzone, DropzoneOptions } from 'react-dropzone';
import { UploadCloud, Music, FileAudio, X } from 'lucide-react';

interface UploadAudioStepProps {
    onFileSelect: (file: File) => void;
    selectedFile: File | null;
    onClear: () => void;
}

export const UploadAudioStep: React.FC<UploadAudioStepProps> = ({ onFileSelect, selectedFile, onClear }) => {
    const onDrop = useCallback((acceptedFiles: File[]) => {
        if (acceptedFiles?.length > 0) {
            onFileSelect(acceptedFiles[0]);
        }
    }, [onFileSelect]);

    const { getRootProps, getInputProps, isDragActive } = useDropzone({
        onDrop,
        accept: {
            'audio/mpeg': ['.mp3'],
            'audio/wav': ['.wav'],
            'audio/x-m4a': ['.m4a']
        },
        maxFiles: 1,
        multiple: false
    } as unknown as DropzoneOptions);

    if (selectedFile) {
        return (
            <div className="flex flex-col items-center justify-center h-full animate-in fade-in zoom-in duration-300">
                <div className="relative group">
                    <div className="absolute inset-0 bg-indigo-500 blur-xl opacity-20 group-hover:opacity-40 transition-opacity rounded-full" />
                    <div className="w-24 h-24 bg-slate-900 rounded-full flex items-center justify-center border border-white/10 shadow-2xl relative z-10">
                        <Music className="w-10 h-10 text-indigo-400" />
                    </div>
                    <button
                        onClick={(e) => {
                            e.stopPropagation();
                            onClear();
                        }}
                        className="absolute -top-2 -right-2 w-8 h-8 bg-slate-800 text-slate-400 hover:text-white hover:bg-slate-700 rounded-full flex items-center justify-center border border-white/5 transition-colors z-20"
                    >
                        <X className="w-4 h-4" />
                    </button>
                </div>

                <h3 className="mt-6 text-xl font-bold text-white tracking-tight">{selectedFile.name}</h3>
                <p className="mt-2 text-sm text-slate-500 font-medium">
                    {(selectedFile.size / (1024 * 1024)).toFixed(2)} MB • {selectedFile.type}
                </p>

                <div className="mt-8 flex gap-3">
                    <button
                        onClick={onClear}
                        className="px-6 py-2.5 rounded-xl bg-white/5 hover:bg-white/10 text-sm font-semibold text-white transition-colors"
                    >
                        Replace Audio
                    </button>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col items-center justify-center">
            <div
                {...getRootProps()}
                className={`
                    w-full max-w-xl aspect-[2/1] rounded-3xl border-2 border-dashed transition-all duration-300
                    flex flex-col items-center justify-center cursor-pointer relative overflow-hidden
                    ${isDragActive
                        ? 'border-indigo-500 bg-indigo-500/10 scale-[1.02]'
                        : 'border-white/10 bg-white/[0.02] hover:bg-white/[0.04] hover:border-white/20'
                    }
                `}
            >
                <input {...getInputProps()} />

                <div className={`
                    w-16 h-16 rounded-2xl flex items-center justify-center mb-6 transition-all duration-300
                    ${isDragActive ? 'bg-indigo-500 text-white' : 'bg-slate-800 text-slate-400'}
                `}>
                    <UploadCloud className={`w-8 h-8 ${isDragActive ? 'animate-bounce' : ''}`} />
                </div>

                <h3 className="text-lg font-bold text-white mb-2">
                    {isDragActive ? 'Drop your audio here' : 'Upload your track'}
                </h3>
                <p className="text-slate-500 text-sm max-w-xs text-center leading-relaxed">
                    Support for MP3, WAV, and M4A. <br />
                    <span className="opacity-50">Max file size 50MB.</span>
                </p>

                {/* Decorative Elements */}
                <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-indigo-500/50 to-transparent opacity-0 transition-opacity duration-300" style={{ opacity: isDragActive ? 1 : 0 }} />
            </div>
        </div>
    );
};
