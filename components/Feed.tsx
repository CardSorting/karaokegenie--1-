import React, { useEffect } from 'react';
import { KaraokeVideo } from '../types';
import VideoCard from './VideoCard';
import VideoSkeleton from './VideoSkeleton';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';

interface FeedProps {
    videos: KaraokeVideo[];
    loading?: boolean;
    initialVideoId?: string | null;
    onUserClick: (userId: string) => void;
    onBack?: () => void;
    loadMore?: () => void;
    hasMore?: boolean;
}

const Feed: React.FC<FeedProps> = ({
    videos,
    loading,
    initialVideoId,
    onUserClick,
    onBack,
    loadMore,
    hasMore
}) => {
    // Custom hook handles observation logic
    const { containerRef, activeIndex, setActiveIndex } = useIntersectionObserver({
        threshold: 0.6,
        dependencies: [videos.length]
    });

    // Jump to initial video if specified
    useEffect(() => {
        if (initialVideoId && containerRef.current) {
            const index = videos.findIndex(v => v.id === initialVideoId);
            if (index !== -1) {
                setActiveIndex(index);
                const el = containerRef.current.children[index] as HTMLElement;
                if (el) {
                    // Use setTimeout to ensure layout is ready
                    setTimeout(() => el.scrollIntoView(), 0);
                }
            }
        }
    }, [initialVideoId, videos, setActiveIndex]);

    // Keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            const container = containerRef.current;
            if (!container) return;

            if (e.key === 'ArrowDown' || e.key === 'j') {
                e.preventDefault();
                const next = container.children[activeIndex + 1] as HTMLElement;
                if (next) next.scrollIntoView({ behavior: 'smooth' });
            } else if (e.key === 'ArrowUp' || e.key === 'k') {
                e.preventDefault();
                const prev = container.children[activeIndex - 1] as HTMLElement;
                if (prev) prev.scrollIntoView({ behavior: 'smooth' });
            }
        };

        window.addEventListener('keydown', handleKeyDown);
        return () => window.removeEventListener('keydown', handleKeyDown);
    }, [activeIndex]);

    // Infinite Scroll Logic
    useEffect(() => {
        if (loadMore && hasMore && activeIndex >= videos.length - 3) {
            loadMore();
        }
    }, [activeIndex, videos.length, loadMore, hasMore]);

    // Initial Loading State
    if (loading && videos.length === 0) {
        return (
            <div className="h-full w-full max-w-[500px] mx-auto bg-slate-950 overflow-hidden">
                <div className="h-full snap-start"><VideoSkeleton /></div>
                <div className="h-full snap-start opacity-50"><VideoSkeleton /></div>
                <div className="h-full snap-start opacity-20"><VideoSkeleton /></div>
            </div>
        );
    }

    if (videos.length === 0) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-white/60 relative gap-8 p-12 text-center animate-scale-in max-w-lg mx-auto">
                {onBack && (
                    <button
                        onClick={onBack}
                        className="absolute top-8 left-8 z-50 glass p-3 rounded-2xl text-white hover:bg-white/10 border border-white/10 transition-all active:scale-90"
                    >
                        <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></svg>
                    </button>
                )}

                <div className="space-y-6">
                    <div className="w-24 h-24 rounded-[2rem] bg-gradient-premium mx-auto flex items-center justify-center shadow-2xl shadow-indigo-500/20 rotate-3 animate-float">
                        <svg className="w-12 h-12 text-white" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2.5} d="M15 10l4.553-2.276A1 1 0 0121 8.618v6.764a1 1 0 01-1.447.894L15 14M5 18h8a2 2 0 002-2V8a2 2 0 00-2-2H5a2 2 0 00-2 2v8a2 2 0 002 2z" />
                        </svg>
                    </div>

                    <div className="space-y-2">
                        <h3 className="text-3xl font-black text-white tracking-tighter uppercase">No Magic Found</h3>
                        <p className="max-w-[280px] mx-auto text-xs font-bold text-slate-500 tracking-widest leading-loose">YOU'RE WITNESSING THE START OF SOMETHING BIG. BE THE FIRST TO CREATE A MASTERPIECE.</p>
                    </div>
                </div>

                <button
                    onClick={async () => {
                        const { seedDatabase } = await import('../services/data/seedService');
                        const success = await seedDatabase();
                        if (success) window.location.reload();
                    }}
                    className="btn-premium px-10 py-5 text-white rounded-[1.5rem] text-xs font-black tracking-[0.2em] shadow-2xl shadow-indigo-500/20 uppercase"
                >
                    Initialize Feed
                </button>
            </div>
        );
    }

    // Virtualization / Windowing logic
    const RENDER_WINDOW = 1;

    return (
        <div className="relative h-full w-full bg-slate-950 overflow-hidden">
            {onBack && (
                <button
                    onClick={onBack}
                    className="absolute top-8 left-8 z-[100] glass p-3 rounded-2xl text-white hover:bg-white/10 border border-white/5 shadow-2xl transition-all active:scale-90 pointer-events-auto"
                >
                    <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></svg>
                </button>
            )}

            <div
                ref={containerRef}
                className="absolute inset-0 w-full h-full overflow-y-auto snap-y snap-mandatory scrollbar-hide scroll-smooth max-w-[500px] mx-auto [&::-webkit-scrollbar]:hidden overscroll-y-contain bg-slate-950 border-x border-white/5"
            >
                {videos.map((video, index) => {
                    const shouldRender = Math.abs(activeIndex - index) <= RENDER_WINDOW;

                    return (
                        <div
                            key={video.id}
                            data-index={index}
                            className="w-full h-full snap-start snap-always [scroll-snap-stop:always] relative"
                        >
                            {shouldRender ? (
                                <VideoCard
                                    video={video}
                                    isActive={index === activeIndex}
                                    onUserClick={onUserClick}
                                />
                            ) : (
                                <VideoSkeleton />
                            )}
                        </div>
                    );
                })}

                {hasMore && (
                    <div className="w-full h-full snap-start">
                        <VideoSkeleton />
                    </div>
                )}
            </div>
        </div>
    );
};

export default Feed;
