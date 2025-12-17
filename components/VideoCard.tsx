import React from 'react';
import { Eye, User as UserIcon, Bookmark, Share2, PlusSquare } from 'lucide-react';
import { KaraokeVideo } from '../types';
import { formatViewCount } from '../services/dataService';
import { useVideoActions } from '../hooks/useVideoActions';
import { useVideoPlayback } from '../hooks/useVideoPlayback';

interface VideoCardProps {
    video: KaraokeVideo;
    isActive: boolean;
    onUserClick: (userId: string) => void;
}

const VideoCard: React.FC<VideoCardProps> = ({ video, isActive, onUserClick }) => {
    // Modular hooks
    const { currentTime, progress } = useVideoPlayback(video, isActive);
    const {
        bookmarked,
        toggleBookmark,
        handleShare,
        showShareToast,
        hasCountedView
    } = useVideoActions(video, isActive);

    // Find current lyric
    const currentLyricIndex = video.lyrics.findIndex((l, i) => {
        const next = video.lyrics[i + 1];
        return currentTime >= l.time && (!next || currentTime < next.time);
    });
    const currentLyric = video.lyrics[currentLyricIndex];

    // Get gradient colors based on scene
    const getGradientColors = () => {
        const gradients = [
            ['#6366f1', '#a855f7'], // Indigo to Purple
            ['#f43f5e', '#fb923c'], // Rose to Orange
            ['#06b6d4', '#3b82f6'], // Cyan to Blue
            ['#10b981', '#3b82f6'], // Emerald to Blue
            ['#8b5cf6', '#ec4899'], // Violet to Pink
        ];
        const index = parseInt(video.id.replace('video-', '')) % gradients.length;
        if (isNaN(index)) return gradients[0];
        return gradients[Math.abs(index)];
    };

    const [color1, color2] = getGradientColors();

    return (
        <div className="relative w-full h-full overflow-hidden bg-slate-950 animate-scale-in">
            {/* Immersive Background */}
            <div
                className="absolute inset-0 transition-colors duration-1000"
                style={{
                    background: `radial-gradient(circle at 50% 50%, ${color1}22 0%, transparent 70%), 
                                 radial-gradient(circle at 0% 0%, ${color2}11 0%, transparent 50%)`,
                }}
            />

            {/* Dynamic Pattern Overlay */}
            <div className="absolute inset-0 opacity-20 mix-blend-overlay">
                <div className="absolute inset-0 bg-[url('https://www.transparenttextures.com/patterns/carbon-fibre.png')] opacity-30" />
            </div>

            {/* Lyrics Display - Industry Standard Methodology (Center Focused) */}
            <div className="absolute inset-0 flex items-center justify-center pointer-events-none">
                <div className="text-center px-12 space-y-8 max-w-xl">
                    {/* Context Lyrics (Previous) */}
                    {video.lyrics[currentLyricIndex - 1] && (
                        <p className="text-white/20 text-sm font-black tracking-widest uppercase transition-all duration-500 blur-[2px]">
                            {video.lyrics[currentLyricIndex - 1].text}
                        </p>
                    )}

                    {/* Active Lyric (Main focus) */}
                    <div className="relative py-4">
                        {currentLyric && (
                            <p className="text-white text-4xl md:text-5xl font-black tracking-tighter leading-tight animate-fade-in drop-shadow-[0_0_30px_rgba(255,255,255,0.3)]">
                                {currentLyric.text.toUpperCase()}
                            </p>
                        )}
                        {/* Decorative line */}
                        <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 w-12 h-1 bg-white/20 rounded-full" />
                    </div>

                    {/* Context Lyrics (Next) */}
                    {video.lyrics[currentLyricIndex + 1] && (
                        <p className="text-white/20 text-sm font-black tracking-widest uppercase transition-all duration-500 blur-[1px]">
                            {video.lyrics[currentLyricIndex + 1].text}
                        </p>
                    )}
                </div>
            </div>

            {/* Interaction Layer (Vertical Sidebar) */}
            <div className="absolute right-6 bottom-32 flex flex-col gap-8 items-center z-20">
                {/* User Profile Hook */}
                <div
                    className="group cursor-pointer mb-2"
                    onClick={() => onUserClick(video.userId)}
                >
                    <div className="w-14 h-14 rounded-2xl glass border-2 border-white/20 p-0.5 overflow-hidden group-hover:scale-110 transition-transform duration-500 group-hover:border-indigo-500 shadow-2xl">
                        {video.user.avatarUrl ? (
                            <img src={video.user.avatarUrl} alt="" className="w-full h-full rounded-xl object-cover" />
                        ) : (
                            <div className="w-full h-full bg-slate-800 flex items-center justify-center rounded-xl">
                                <UserIcon className="w-6 h-6 text-white" />
                            </div>
                        )}
                    </div>
                    <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 bg-indigo-500 rounded-full p-1 shadow-lg shadow-indigo-500/50">
                        <PlusSquare className="w-3 h-3 text-white fill-white" />
                    </div>
                </div>

                {/* Save Action */}
                <button
                    onClick={toggleBookmark}
                    className="flex flex-col items-center gap-1 group"
                >
                    <div className={`w-12 h-12 rounded-2xl flex items-center justify-center transition-all duration-300 ${bookmarked ? 'bg-indigo-500 text-white shadow-lg shadow-indigo-500/40' : 'glass border border-white/10 text-white hover:bg-white/10'}`}>
                        <Bookmark className={`w-5 h-5 ${bookmarked ? 'fill-current' : 'group-hover:scale-110'}`} />
                    </div>
                    <span className="text-[10px] font-black text-white/60 tracking-widest uppercase">{bookmarked ? 'SAVED' : 'SAVE'}</span>
                </button>

                {/* Share Action */}
                <button
                    onClick={handleShare}
                    className="flex flex-col items-center gap-1 group"
                >
                    <div className="w-12 h-12 rounded-2xl glass border border-white/10 flex items-center justify-center text-white hover:bg-white/10 transition-all duration-300">
                        <Share2 className="w-5 h-5 group-hover:scale-110" />
                    </div>
                    <span className="text-[10px] font-black text-white/60 tracking-widest uppercase">SHARE</span>
                </button>
            </div>

            {/* Bottom Content Info */}
            <div className="absolute bottom-0 left-0 right-0 p-8 pt-20 bg-gradient-to-t from-black via-black/40 to-transparent pointer-events-none">
                <div className="max-w-md space-y-3 pointer-events-auto">
                    <div className="flex items-center gap-2">
                        <div className="h-0.5 w-8 bg-indigo-500" />
                        <span className="text-[10px] font-black tracking-[0.2em] text-indigo-400 uppercase">
                            {video.genre || 'ORIGINAL'}
                        </span>
                    </div>

                    <h2 className="text-2xl font-black text-white tracking-tight uppercase leading-none drop-shadow-lg">
                        {video.title}
                    </h2>

                    <div className="flex items-center gap-4">
                        <div className="flex items-center gap-1.5 glass px-3 py-1.5 rounded-xl border border-white/5">
                            <Eye className="w-4 h-4 text-indigo-400" />
                            <span className="text-xs font-black text-white">
                                {formatViewCount(video.viewCount + (hasCountedView ? 1 : 0))}
                            </span>
                        </div>
                        <p className="text-xs font-bold text-white/40 uppercase tracking-widest">
                            BY @{video.user.username}
                        </p>
                    </div>
                </div>
            </div>

            {/* Playback Progress Indicator */}
            <div className="absolute top-0 left-0 right-0 h-1 z-30">
                <div
                    className="h-full bg-gradient-to-r from-indigo-500 to-purple-500 transition-all duration-100 shadow-[0_0_10px_rgba(99,102,241,0.5)]"
                    style={{ width: `${progress}%` }}
                />
            </div>

            {/* Interaction feedback toasts */}
            {showShareToast && (
                <div className="absolute top-1/2 left-1/2 -translate-x-1/2 -translate-y-1/2 glass-dark px-8 py-4 rounded-2xl z-50 animate-scale-in border border-indigo-500/30">
                    <p className="text-white text-xs font-black tracking-widest uppercase">Link copied to clipboard</p>
                </div>
            )}
        </div>
    );
};

export default VideoCard;
