import React from 'react';
import { Palette } from 'lucide-react';
import { ART_STYLES } from '../../config/constants';

interface StyleSelectorProps {
    selectedStyle: string;
    onStyleSelect: (style: string) => void;
}

export const StyleSelector: React.FC<StyleSelectorProps> = ({ selectedStyle, onStyleSelect }) => {
    return (
        <div>
            <div className="flex items-center gap-2 mb-3 text-slate-300 font-medium px-1">
                <Palette className="w-4 h-4" /><span>Visual Style</span>
            </div>
            <div className="grid grid-cols-2 gap-2">
                {ART_STYLES.map(style => (
                    <button
                        key={style}
                        onClick={() => onStyleSelect(style)}
                        className={`px-3 py-2 rounded-lg border text-sm font-medium transition-all ${selectedStyle === style
                                ? 'bg-indigo-600 border-indigo-500 text-white'
                                : 'bg-slate-900 border-slate-800 text-slate-400'
                            }`}
                    >
                        {style}
                    </button>
                ))}
            </div>
        </div>
    );
};
