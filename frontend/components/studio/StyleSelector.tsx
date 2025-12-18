import React from 'react';
import {
    Palette, Film, Zap, Droplets, LayoutGrid,
    Box, Paintbrush, Wand2, Cat, Image as ImageIcon
} from 'lucide-react';
import { ART_STYLES } from '../../config/constants';

interface StyleSelectorProps {
    selectedStyle: string;
    onStyleSelect: (style: string) => void;
}

const STYLE_META: Record<string, { icon: React.ReactNode, color: string }> = {
    "MEOWACC": { icon: <Cat className="w-4 h-4" />, color: "from-pink-500 to-rose-500" },
    "Cinematic": { icon: <Film className="w-4 h-4" />, color: "from-blue-600 to-indigo-600" },
    "Anime": { icon: <ImageIcon className="w-4 h-4" />, color: "from-orange-400 to-red-500" },
    "Cyberpunk": { icon: <Zap className="w-4 h-4" />, color: "from-cyan-400 to-blue-500" },
    "Watercolor": { icon: <Droplets className="w-4 h-4" />, color: "from-teal-400 to-emerald-400" },
    "Pixel Art": { icon: <LayoutGrid className="w-4 h-4" />, color: "from-purple-400 to-indigo-500" },
    "3D Render": { icon: <Box className="w-4 h-4" />, color: "from-indigo-400 to-purple-600" },
    "Oil Painting": { icon: <Paintbrush className="w-4 h-4" />, color: "from-amber-600 to-orange-700" },
    "Abstract": { icon: <Wand2 className="w-4 h-4" />, color: "from-violet-500 to-fuchsia-500" }
};

export const StyleSelector: React.FC<StyleSelectorProps> = ({ selectedStyle, onStyleSelect }) => {
    return (
        <div className="space-y-4">
            <div className="flex items-center justify-between px-1">
                <div className="flex items-center gap-2 text-slate-300 font-semibold tracking-tight">
                    <Palette className="w-4 h-4 text-indigo-400" />
                    <span className="text-sm">Visual Style</span>
                </div>
                <span className="text-[10px] font-mono text-slate-500 uppercase tracking-widest bg-white/5 px-2 py-0.5 rounded">
                    {selectedStyle}
                </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-3 gap-3">
                {ART_STYLES.map(style => {
                    const isActive = selectedStyle === style;
                    const meta = STYLE_META[style];
                    return (
                        <button
                            key={style}
                            onClick={() => onStyleSelect(style)}
                            className={`
                                relative group flex flex-col items-center justify-center gap-2 
                                p-4 rounded-[1.5rem] border transition-all duration-500
                                ${isActive
                                    ? 'bg-white/[0.03] border-white/20 text-white shadow-2xl ring-1 ring-white/10'
                                    : 'bg-white/[0.01] border-white/5 text-slate-500 hover:bg-white/[0.03] hover:border-white/10'
                                }
                            `}
                        >
                            <div className={`
                                w-10 h-10 rounded-xl flex items-center justify-center transition-all duration-500 relative
                                ${isActive
                                    ? `bg-gradient-to-br ${meta.color} text-white shadow-lg`
                                    : 'bg-slate-900 border border-white/5 text-slate-500 group-hover:text-slate-300'
                                }
                            `}>
                                {meta.icon}
                                {isActive && (
                                    <div className={`absolute inset-0 bg-gradient-to-br ${meta.color} blur-lg opacity-40 animate-pulse`} />
                                )}
                            </div>

                            <span className={`text-[10px] font-black uppercase tracking-[0.15em] transition-colors ${isActive ? 'text-white' : 'group-hover:text-slate-300'}`}>
                                {style}
                            </span>

                            {isActive && (
                                <div className="absolute top-2 right-2 w-1.5 h-1.5 rounded-full bg-white shadow-[0_0_8px_white]" />
                            )}
                        </button>
                    );
                })}
            </div>
        </div>
    );
};
