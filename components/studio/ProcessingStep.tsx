import React from 'react';
import { Loader2, CheckCircle2, XCircle, AlertCircle, Upload, Sparkles, Image, Package } from 'lucide-react';
import { ProcessingState, GenerationPhase } from '../../types';

interface ProcessingStepProps {
    status: ProcessingState;
    errorMsg?: string | null;
}

const PHASE_CONFIG: Record<GenerationPhase, { label: string; icon: React.ReactNode; progress: number }> = {
    uploading: { label: 'Uploading Audio', icon: <Upload className="w-4 h-4" />, progress: 15 },
    generating: { label: 'AI Generating', icon: <Sparkles className="w-4 h-4" />, progress: 45 },
    processing_images: { label: 'Processing Scenes', icon: <Image className="w-4 h-4" />, progress: 75 },
    finalizing: { label: 'Finalizing', icon: <Package className="w-4 h-4" />, progress: 95 },
};

export const ProcessingStep: React.FC<ProcessingStepProps> = ({ status, errorMsg }) => {
    const hasError = status.status === 'error';
    const isComplete = status.status === 'success';
    const [thoughtIdx, setThoughtIdx] = React.useState(0);

    const THOUGHTS = [
        "Analyzing rhythmic patterns...",
        "Identifying vocal stems...",
        "Mapping semantic emotional depth...",
        "Selecting artistic color palettes...",
        "Synthesizing visual metaphors...",
        "Optimizing storyboard transitions...",
        "Applying cinematic lighting models...",
        "Polishing metadata layers..."
    ];

    React.useEffect(() => {
        const interval = setInterval(() => {
            setThoughtIdx(prev => (prev + 1) % THOUGHTS.length);
        }, 3000);
        return () => clearInterval(interval);
    }, []);

    const phaseConfig = PHASE_CONFIG[status.phase];
    const currentProgress = isComplete ? 100 : (hasError ? phaseConfig.progress : phaseConfig.progress);

    return (
        <div className="flex flex-col items-center justify-center flex-1 p-6 min-h-[500px] animate-in fade-in zoom-in-95 duration-500">
            {!hasError ? (
                <div className="relative mb-12">
                    <div className="absolute inset-0 bg-indigo-500/20 blur-3xl rounded-full animate-pulse" />
                    <div className="relative">
                        {isComplete ? (
                            <CheckCircle2 className="w-24 h-24 text-emerald-500" />
                        ) : (
                            <Loader2 className="w-24 h-24 text-indigo-500 animate-[spin_3s_linear_infinite]" />
                        )}
                        <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-xs font-black text-white">{currentProgress}%</span>
                        </div>
                    </div>
                </div>
            ) : (
                <XCircle className="w-24 h-24 text-red-500 mb-12 shadow-2xl shadow-red-500/20" />
            )}

            <div className="text-center space-y-2 mb-10">
                <h2 className="text-3xl font-black text-white tracking-tight">
                    {hasError ? 'Generation Failed' : isComplete ? 'Ready!' : 'AI Engine Active'}
                </h2>
                <div className="h-6 overflow-hidden">
                    <p className={`text-sm font-medium transition-all duration-500 ${hasError ? 'text-red-400' : 'text-indigo-400'}`}>
                        {hasError ? status.message : isComplete ? 'Your content is ready' : THOUGHTS[thoughtIdx]}
                    </p>
                </div>
            </div>

            <div className="w-full max-w-md space-y-6">
                <div className="relative py-2">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-3 flex justify-between">
                        <span>{status.message || phaseConfig.label}</span>
                        <span>{currentProgress}% Complete</span>
                    </p>
                    <div className="w-full bg-slate-900 rounded-full h-1.5 overflow-hidden">
                        <div
                            className={`h-full transition-all duration-1000 ease-out ${hasError ? 'bg-red-500' : 'bg-gradient-to-r from-indigo-600 to-purple-500'
                                }`}
                            style={{ width: `${currentProgress}%` }}
                        />
                    </div>
                </div>

                {/* Phase indicators */}
                <div className="grid grid-cols-4 gap-2">
                    {(Object.entries(PHASE_CONFIG) as [GenerationPhase, typeof PHASE_CONFIG[GenerationPhase]][]).map(([phase, config]) => {
                        const isPast = PHASE_CONFIG[status.phase].progress > config.progress;
                        const isCurrent = status.phase === phase;
                        const isError = hasError && isCurrent;

                        return (
                            <div
                                key={phase}
                                className={`p-2 rounded-xl flex flex-col items-center gap-1.5 transition-all duration-300 ${isError ? 'bg-red-500/10 border border-red-500/20' :
                                        isCurrent ? 'bg-indigo-500/10 border border-indigo-500/20' :
                                            isPast ? 'bg-emerald-500/5 border border-emerald-500/10' :
                                                'bg-slate-900 border border-white/5'
                                    }`}
                            >
                                <div className={`${isError ? 'text-red-400' :
                                        isCurrent ? 'text-indigo-400' :
                                            isPast ? 'text-emerald-400' :
                                                'text-slate-600'
                                    }`}>
                                    {isPast && !isCurrent ? <CheckCircle2 className="w-4 h-4" /> : config.icon}
                                </div>
                                <span className={`text-[9px] font-bold uppercase tracking-wider text-center leading-tight ${isError ? 'text-red-400' :
                                        isCurrent ? 'text-indigo-400' :
                                            isPast ? 'text-emerald-400' :
                                                'text-slate-600'
                                    }`}>
                                    {config.label.split(' ')[0]}
                                </span>
                            </div>
                        );
                    })}
                </div>
            </div>

            {errorMsg && (
                <div className="mt-12 p-5 bg-red-500/5 border border-red-500/10 rounded-2xl flex items-start gap-4 w-full max-w-md animate-in fade-in slide-in-from-bottom-4 duration-500">
                    <div className="w-10 h-10 rounded-xl bg-red-500/10 flex items-center justify-center shrink-0">
                        <AlertCircle className="w-5 h-5 text-red-500" />
                    </div>
                    <div className="space-y-1">
                        <h4 className="text-sm font-bold text-red-200">Processing Failed</h4>
                        <p className="text-xs text-red-300/70 leading-relaxed font-medium">{errorMsg}</p>
                    </div>
                </div>
            )}
        </div>
    );
};

