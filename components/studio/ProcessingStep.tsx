import React from 'react';
import { Loader2, CheckCircle2 } from 'lucide-react';
import { ProcessingState } from '../../types';

interface ProcessingStepProps {
    status: ProcessingState;
}

export const ProcessingStep: React.FC<ProcessingStepProps> = ({ status }) => {
    return (
        <div className="flex flex-col items-center justify-center flex-1 p-6">
            <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-6" />
            <h2 className="text-xl font-bold text-white mb-6">Creating Experience...</h2>
            <div className="w-full max-w-sm space-y-3">
                <StatusRow label="Lyrics" status={status.lyrics} />
                <StatusRow label="Visuals" status={status.storyboard} />
            </div>
        </div>
    );
};

const StatusRow: React.FC<{ label: string; status: string }> = ({ label, status }) => (
    <div className="bg-slate-900 border border-slate-800 p-4 rounded-lg flex justify-between text-slate-300">
        <span>{label}</span>
        {status === 'loading' ? (
            <Loader2 className="animate-spin w-5 h-5" />
        ) : (
            <CheckCircle2 className="text-emerald-500 w-5 h-5" />
        )}
    </div>
);
