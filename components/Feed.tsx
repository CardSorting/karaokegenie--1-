import React, { useRef, useEffect, useState } from 'react';
import { KaraokeVideo } from '../types';
import VideoCard from './VideoCard';

interface FeedProps {
    videos: KaraokeVideo[];
    initialVideoId?: string | null;
    onUserClick: (userId: string) => void;
    onBack?: () => void; // Optional back button for user feeds
}

const Feed: React.FC<FeedProps> = ({ videos, initialVideoId, onUserClick, onBack }) => {
    const [activeIndex, setActiveIndex] = useState(0);
    const containerRef = useRef<HTMLDivElement>(null);
    const observerRef = useRef<IntersectionObserver | null>(null);

    // Initialize active index based on initialVideoId or 0
    useEffect(() => {
        if (initialVideoId) {
            const index = videos.findIndex(v => v.id === initialVideoId);
            if (index !== -1) {
                setActiveIndex(index);
                // Scroll to item immediately
                if (containerRef.current) {
                    const el = containerRef.current.children[index] as HTMLElement;
                    if (el) el.scrollIntoView();
                }
            }
        }
    }, [initialVideoId, videos]);

    // Setup Intersection Observer for active card detection
    useEffect(() => {
        const container = containerRef.current;
        if (!container) return;

        const options = {
            root: container,
            threshold: 0.6 // Card must be 60% visible to be considered active
        };

        observerRef.current = new IntersectionObserver((entries) => {
            entries.forEach(entry => {
                if (entry.isIntersecting) {
                    const index = Number(entry.target.getAttribute('data-index'));
                    if (!isNaN(index)) {
                        setActiveIndex(index);
                    }
                }
            });
        }, options);

        // Observe all children
        Array.from(container.children).forEach(child => {
            observerRef.current?.observe(child);
        });

        return () => {
            observerRef.current?.disconnect();
        };
    }, [videos]);


    // Handle keyboard navigation
    useEffect(() => {
        const handleKeyDown = (e: KeyboardEvent) => {
            if (!containerRef.current) return;
            const container = containerRef.current;
            const currentChild = container.children[activeIndex] as HTMLElement;

            if (!currentChild) return;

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
        );
    }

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
                className="feed-container h-full w-full overflow-y-scroll snap-y snap-mandatory scrollbar-hide"
            >
                {videos.map((video, index) => (
                    <div
                        key={video.id}
                        data-index={index}
                        className="w-full h-full snap-start snap-always"
                    >
                        <VideoCard
                            video={video}
                            isActive={index === activeIndex}
                            onUserClick={onUserClick}
                        />
                    </div>
                ))}
            </div>
        </div>
    );
};

export default Feed;
