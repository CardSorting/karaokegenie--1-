import React from 'react';

const VideoSkeleton: React.FC = () => {
    return (
        <div className="relative w-full h-full overflow-hidden bg-slate-900 flex flex-col justify-end p-6">
            {/* Background Shimmer */}
            <div className="absolute inset-0 skeleton opacity-20" />

            {/* Lyrics Placeholder */}
            <div className="absolute inset-0 flex items-center justify-center px-8">
                <div className="space-y-4 w-full flex flex-col items-center">
                    <div className="h-4 w-40 skeleton rounded-full opacity-30" />
                    <div className="h-8 w-64 skeleton rounded-full opacity-60 shadow-lg" />
                    <div className="h-4 w-48 skeleton rounded-full opacity-30" />
                </div>
            </div>

            {/* Right Side Icons Placeholder */}
            <div className="absolute right-4 bottom-24 flex flex-col gap-6 items-center">
                <div className="w-12 h-12 rounded-full skeleton opacity-40 border border-white/5" />
                <div className="w-12 h-12 rounded-full skeleton opacity-40 border border-white/5" />
            </div>

            {/* Bottom Info Placeholder */}
            <div className="space-y-4 relative z-10 w-full max-w-[80%]">
                <div className="flex items-center gap-3">
                    <div className="w-12 h-12 rounded-full skeleton opacity-40 border-2 border-white/10" />
                    <div className="space-y-2">
                        <div className="h-3 w-24 skeleton rounded-full opacity-50" />
                        <div className="h-3 w-16 skeleton rounded-full opacity-30" />
                    </div>
                </div>
                <div className="h-5 w-[80%] skeleton rounded-full opacity-60" />
                <div className="h-3 w-20 skeleton rounded-full opacity-30" />
            </div>

            {/* Progress Bar Placeholder */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/5">
                <div className="h-full w-1/3 skeleton opacity-40 shadow-[0_0_10px_rgba(255,255,255,0.3)]" />
            </div>
        </div>
    );
};

export default VideoSkeleton;
