import React, { ReactNode } from 'react';

interface GlassCardProps {
    children: ReactNode;
    className?: string;
    withGlow?: boolean;
    glowColor?: 'indigo' | 'purple' | 'pink' | 'emerald';
}

const GlassCard: React.FC<GlassCardProps> = ({
    children,
    className = '',
    withGlow = true,
    glowColor = 'indigo'
}) => {
    const glowColors = {
        indigo: 'bg-indigo-500/30',
        purple: 'bg-purple-500/30',
        pink: 'bg-pink-500/30',
        emerald: 'bg-emerald-500/30',
    };

    return (
        <div className={`relative rounded-3xl border border-slate-700/50 overflow-hidden backdrop-blur-xl ${className}`}>
            {/* Glow effects */}
            {withGlow && (
                <>
                    <div className={`absolute -top-20 -left-20 w-40 h-40 ${glowColors[glowColor]} rounded-full blur-3xl`} />
                    <div className={`absolute -bottom-20 -right-20 w-40 h-40 ${glowColors[glowColor === 'indigo' ? 'purple' : 'indigo']} rounded-full blur-3xl`} />
                </>
            )}

            {/* Glass effect background */}
            <div className="absolute inset-0 bg-gradient-to-b from-slate-800/80 to-slate-900/80" />

            {/* Content */}
            <div className="relative">
                {children}
            </div>
        </div>
    );
};

export default GlassCard;
