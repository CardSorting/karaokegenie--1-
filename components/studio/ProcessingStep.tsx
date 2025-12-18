import React from 'react';
import { Loader2, CheckCircle2, XCircle, AlertCircle } from 'lucide-react';
import { ProcessingState } from '../../types';

interface ProcessingStepProps {
    status: ProcessingState;
    errorMsg?: string | null;
}

export const ProcessingStep: React.FC<ProcessingStepProps> = ({ status, errorMsg }) => {
    const hasError = status.lyrics === 'error' || status.storyboard === 'error';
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

    const getLoadingMessage = () => {
        if (status.lyrics === 'loading' && status.storyboard === 'loading') return "Orchestrating AI Pipeline...";
        if (status.lyrics === 'success' && status.storyboard === 'loading') return "Lyrics processed. Visualizing scenes...";
        if (status.lyrics === 'loading' && status.storyboard === 'success') return "Visuals ready. Aligning transcription...";
        if (status.lyrics === 'success' && status.storyboard === 'success') return "Synthesizing final composition...";
        return "Initializing generation...";
    };

    const getProgress = () => {
        let p = 0;
        if (status.lyrics === 'success') p += 40;
        if (status.storyboard === 'success') p += 60;
        return p;
    };

    return (
        <div className="flex flex-col items-center justify-center flex-1 p-6 min-h-[500px] animate-in fade-in zoom-in-95 duration-500">
            {!hasError ? (
                <div className="relative mb-12">
                    <div className="absolute inset-0 bg-indigo-500/20 blur-3xl rounded-full animate-pulse" />
                    <div className="relative">
                        <Loader2 className="w-24 h-24 text-indigo-500 animate-[spin_3s_linear_infinite]" />
                        <div className="absolute inset-0 flex items-center justify-center">
                            <span className="text-xs font-black text-white">{getProgress()}%</span>
                        </div>
                    </div>
                </div>
            ) : (
                <XCircle className="w-24 h-24 text-red-500 mb-12 shadow-2xl shadow-red-500/20" />
            )}

            <div className="text-center space-y-2 mb-10">
                <h2 className="text-3xl font-black text-white tracking-tight">
                    {hasError ? 'Pipeline Interrupted' : 'AI Engine Active'}
                </h2>
                <div className="h-6 overflow-hidden">
                    <p className={`text-sm font-medium transition-all duration-500 ${hasError ? 'text-red-400' : 'text-indigo-400'}`}>
                        {hasError ? 'Error during asset synthesis' : THOUGHTS[thoughtIdx]}
                    </p>
                </div>
            </div>

            <div className="w-full max-w-md space-y-6">
                <div className="relative py-2">
                    <p className="text-[10px] font-bold text-slate-500 uppercase tracking-[0.2em] mb-3 flex justify-between">
                        <span>System Status</span>
                        <span>{getProgress()}% Complete</span>
                    </p>
                    <div className="w-full bg-slate-900 rounded-full h-1 overflow-hidden">
                        <div
                            className="h-full bg-gradient-to-r from-indigo-600 to-purple-500 transition-all duration-1000 ease-out"
                            style={{ width: `${getProgress()}%` }}
                        />
                    </div>
                </div>

                <div className="grid grid-cols-2 gap-4">
                    <StatusRow label="Vocal Analysis" status={status.lyrics} />
                    <StatusRow label="Visual Mapping" status={status.storyboard} />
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

const StatusRow: React.FC<{ label: string; status: string }> = ({ label, status }) => {
    const getIcon = () => {
        switch (status) {
            case 'loading':
                return <Loader2 className="animate-spin w-4 h-4 text-indigo-400" />;
            case 'success':
                return <CheckCircle2 className="text-emerald-500 w-4 h-4" />;
            case 'error':
                return <XCircle className="text-red-500 w-4 h-4" />;
            default:
                return <div className="w-4 h-4 rounded-full border border-slate-700" />;
        }
    };

    return (
        <div className={`p-3 rounded-xl flex justify-between items-center transition-all duration-300 ${status === 'error' ? 'bg-red-500/5 border border-red-500/20' : 'bg-slate-900 border border-white/5'
            }`}>
            <span className={`text-xs font-bold uppercase tracking-wider ${status === 'error' ? 'text-red-400' : 'text-slate-400'}`}>{label}</span>
            {getIcon()}
        </div>
    );
};
