import React, { useEffect } from 'react';
import { KaraokeVideo } from '../types';
import VideoCard from './VideoCard';
import { useIntersectionObserver } from '../hooks/useIntersectionObserver';

interface FeedProps {
    videos: KaraokeVideo[];
    initialVideoId?: string | null;
    onUserClick: (userId: string) => void;
    onBack?: () => void;
    loadMore?: () => void;
    hasMore?: boolean;
}

const Feed: React.FC<FeedProps> = ({
    videos,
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

    if (videos.length === 0) {
        return (
            <div className="h-full flex flex-col items-center justify-center text-white/60 relative gap-4">
                {onBack && (
                    <button
                        onClick={onBack}
                        className="absolute top-4 left-4 z-50 bg-black/50 p-2 rounded-full text-white hover:bg-black/70"
                    >
                        ← Back
                    </button>
                )}
                <p>No videos found.</p>
                <div className="flex gap-4">
                    <button
                        onClick={async () => {
                            const { seedDatabase } = await import('../services/seedService');
                            const success = await seedDatabase();
                            if (success) window.location.reload();
                        }}
                        className="px-4 py-2 bg-indigo-600 text-white rounded-lg hover:bg-indigo-700 transition-colors text-sm font-medium"
                    >
                        Seed Database (Dev)
                    </button>
                </div>
            </div>
        );
    }

    // Virtualization / Windowing logic
    const RENDER_WINDOW = 1; // Render active +/- 1 item fully

    return (
        <div className="relative h-full w-full">
            {onBack && (
                <button
                    onClick={onBack}
                    className="absolute top-4 left-4 z-[60] bg-black/20 backdrop-blur-md p-2 rounded-full text-white hover:bg-black/40 transition-all border border-white/10"
                >
                    <svg width="24" height="24" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M19 12H5" /><path d="M12 19l-7-7 7-7" /></svg>
                </button>
            )}

            <div
                ref={containerRef}
                className="absolute inset-0 w-full h-full overflow-y-auto snap-y snap-mandatory scrollbar-hide scroll-smooth max-w-[500px] mx-auto [&::-webkit-scrollbar]:hidden overscroll-y-contain"
            >
                {videos.map((video, index) => {
                    // Determine if we should render full content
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
                                // Lightweight Placeholder
                                <div className="absolute inset-0 bg-slate-950 flex items-center justify-center">
                                    <div className="w-8 h-8 rounded-full border-2 border-slate-800 border-t-indigo-500 animate-spin" />
                                </div>
                            )}
                        </div>
                    );
                })}
                {/* Loading Indicator at bottom */}
                {hasMore && (
                    <div className="w-full h-24 snap-start flex items-center justify-center">
                        <div className="w-6 h-6 rounded-full border-2 border-white/20 border-t-white animate-spin" />
                    </div>
                )}
            </div>
        </div>
    );
};

export default Feed;
