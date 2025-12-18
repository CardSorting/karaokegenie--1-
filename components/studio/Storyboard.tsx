import React from 'react';
import { Scene } from '../../types';
import { Image as ImageIcon, CheckCircle2, Loader2, ArrowRight } from 'lucide-react';

interface StoryboardProps {
    scenes: Scene[];
    currentTime: number;
    onSeek: (time: number) => void;
}

export const Storyboard: React.FC<StoryboardProps> = ({ scenes, currentTime, onSeek }) => {
    return (
        <div className="flex flex-col h-full bg-slate-900/50 border-l border-white/5 backdrop-blur-xl">
            <div className="p-6 border-b border-white/5 bg-slate-900/40">
                <div className="flex items-center justify-between">
                    <div>
                        <h3 className="text-sm font-black text-white uppercase tracking-[0.2em] mb-1">Visual Timeline</h3>
                        <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">{scenes.length} Generated Scenes</p>
                    </div>
                </div>
            </div>

            <div className="flex-1 overflow-y-auto p-4 space-y-3 custom-scrollbar">
                {scenes.map((scene, idx) => {
                    const isActive = currentTime >= scene.time && (!scenes[idx + 1] || currentTime < scenes[idx + 1].time);
                    const isCompleted = scene.status === 'completed';
                    const isGenerating = scene.status === 'generating';

                    return (
                        <button
                            key={scene.id}
                            onClick={() => onSeek(scene.time)}
                            className={`w-full group relative flex gap-4 p-3 rounded-2xl border transition-all duration-300 text-left ${isActive
                                    ? 'bg-indigo-600/10 border-indigo-500/30 ring-1 ring-indigo-500/20'
                                    : 'bg-slate-900/40 border-white/5 hover:border-white/10 hover:bg-slate-800/40'
                                }`}
                        >
                            <div className="relative shrink-0">
                                <div className={`w-20 aspect-square rounded-xl overflow-hidden bg-slate-800 border border-white/5 transition-transform duration-500 ${isActive ? 'scale-105' : 'group-hover:scale-105'}`}>
                                    {scene.imageUrl ? (
                                        <img src={scene.imageUrl} alt="" className="w-full h-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full flex items-center justify-center">
                                            {isGenerating ? (
                                                <Loader2 className="w-5 h-5 text-indigo-400 animate-spin" />
                                            ) : (
                                                <ImageIcon className="w-5 h-5 text-slate-600" />
                                            )}
                                        </div>
                                    )}
                                </div>
                                {isCompleted && (
                                    <div className="absolute -top-1.5 -right-1.5 bg-emerald-500 rounded-full p-0.5 shadow-lg shadow-emerald-500/20">
                                        <CheckCircle2 className="w-3 h-3 text-white" />
                                    </div>
                                )}
                            </div>

                            <div className="flex-1 min-w-0 py-1">
                                <div className="flex items-center justify-between mb-1">
                                    <span className={`text-[10px] font-bold uppercase tracking-widest ${isActive ? 'text-indigo-400' : 'text-slate-500'}`}>
                                        Scene {idx + 1}
                                    </span>
                                    <span className="text-[10px] font-mono text-slate-500">
                                        {Math.floor(scene.time)}s
                                    </span>
                                </div>
                                <p className={`text-xs font-medium line-clamp-2 leading-relaxed transition-colors ${isActive ? 'text-white' : 'text-slate-400'}`}>
                                    {scene.description}
                                </p>
                            </div>

                            {isActive && (
                                <div className="absolute left-0 top-1/2 -translate-y-1/2 -translate-x-1 w-1 h-8 bg-indigo-500 rounded-full shadow-[0_0_12px_rgba(99,102,241,0.6)]" />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
