import React, { useRef, useEffect, useState } from 'react';
import { Eye, User as UserIcon, Bookmark } from 'lucide-react';
import { KaraokeVideo, LyricLine } from '../types';
import { formatViewCount, incrementViewCount, bookmarkVideo, removeBookmark, isBookmarked } from '../services/dataService';
import { useAuth } from '../contexts/AuthContext';

interface VideoCardProps {
    video: KaraokeVideo;
    isActive: boolean;
    onUserClick: (userId: string) => void;
}

const VideoCard: React.FC<VideoCardProps> = ({ video, isActive, onUserClick }) => {
    const { currentUser } = useAuth();
    const [currentTime, setCurrentTime] = useState(0);
    const [hasCountedView, setHasCountedView] = useState(false);
    const [bookmarked, setBookmarked] = useState(false);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    // Check bookmark status
    useEffect(() => {
        const checkBookmark = async () => {
            if (currentUser) {
                const status = await isBookmarked(currentUser.id, video.id);
                setBookmarked(status);
            } else {
                setBookmarked(false);
            }
        };
        if (isActive) { // Optimization: only check when card becomes active (or visible)
            checkBookmark();
        }
    }, [currentUser, video.id, isActive]);

    const toggleBookmark = async (e: React.MouseEvent) => {
        e.stopPropagation();
        if (!currentUser) return; // Silent fail or TODO: Trigger auth modal

        if (bookmarked) {
            await removeBookmark(currentUser.id, video.id);
            setBookmarked(false);
        } else {
            await bookmarkVideo(currentUser.id, video.id);
            setBookmarked(true);
        }
    };

    // Simulate video playback timer when active
    useEffect(() => {
        if (isActive) {
            intervalRef.current = setInterval(() => {
                setCurrentTime(prev => {
                    const next = prev + 0.1;
                    return next >= video.duration ? 0 : next;
                });
            }, 100);

            // Count view after 3 seconds of watching
            if (!hasCountedView) {
                const viewTimer = setTimeout(() => {
                    incrementViewCount(video.id);
                    setHasCountedView(true);
                }, 3000);
                return () => {
                    clearTimeout(viewTimer);
                    if (intervalRef.current) clearInterval(intervalRef.current);
                };
            }
        } else {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
                intervalRef.current = null;
            }
        }

        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [isActive, video.id, video.duration, hasCountedView]);

    // Reset view count flag when video changes
    useEffect(() => {
        setHasCountedView(false);
        setCurrentTime(0);
        // Bookmark status is reset by the other effect
    }, [video.id]);

    // Find current lyric
    const currentLyricIndex = video.lyrics.findIndex((l, i) => {
        const next = video.lyrics[i + 1];
        return currentTime >= l.time && (!next || currentTime < next.time);
    });
    const currentLyric = video.lyrics[currentLyricIndex];

    // Get gradient colors based on scene
    const getGradientColors = () => {
        const gradients = [
            ['#667eea', '#764ba2'],
            ['#f093fb', '#f5576c'],
            ['#4facfe', '#00f2fe'],
            ['#43e97b', '#38f9d7'],
            ['#fa709a', '#fee140'],
            ['#a18cd1', '#fbc2eb'],
        ];
        const index = parseInt(video.id.replace('video-', '')) % gradients.length;
        return gradients[index];
    };

    const [color1, color2] = getGradientColors();

    return (
        <div className="video-card">
            {/* Background Gradient Animation */}
            <div
                className="absolute inset-0"
                style={{
                    background: `linear-gradient(135deg, ${color1} 0%, ${color2} 100%)`,
                }}
            />

            {/* Animated overlay pattern */}
            <div
                className="absolute inset-0 opacity-30"
                style={{
                    background: `radial-gradient(circle at ${30 + Math.sin(currentTime) * 20}% ${40 + Math.cos(currentTime * 0.7) * 20}%, rgba(255,255,255,0.3) 0%, transparent 50%)`,
                }}
            />

            {/* Dark overlay for text readability */}
            <div className="absolute inset-0 bg-black/30" />

            {/* Lyrics Display */}
            <div className="absolute inset-0 flex items-center justify-center px-8">
                <div className="text-center space-y-4">
                    {/* Previous lyric */}
                    {video.lyrics[currentLyricIndex - 1] && (
                        <p className="text-white/40 text-lg font-medium blur-[1px]">
                            {video.lyrics[currentLyricIndex - 1].text}
                        </p>
                    )}

                    {/* Current lyric */}
                    {currentLyric && (
                        <p
                            className="text-white text-3xl font-bold drop-shadow-lg"
                            style={{
                                textShadow: '0 0 20px rgba(255,255,255,0.5)',
                            }}
                        >
                            {currentLyric.text}
                        </p>
                    )}

                    {/* Next lyric */}
                    {video.lyrics[currentLyricIndex + 1] && (
                        <p className="text-white/40 text-lg font-medium blur-[1px]">
                            {video.lyrics[currentLyricIndex + 1].text}
                        </p>
                    )}
                </div>
            </div>

            {/* Interaction Buttons (Right Side) */}
            <div className="absolute right-4 bottom-24 flex flex-col gap-6 items-center z-10">
                <button
                    onClick={toggleBookmark}
                    className="flex flex-col items-center gap-1 group"
                >
                    <div className={`p-3 rounded-full bg-black/40 backdrop-blur-md border border-white/10 transition-all ${bookmarked ? 'text-yellow-400 bg-yellow-400/20 border-yellow-400/50' : 'text-white hover:bg-black/60'}`}>
                        <Bookmark className={`w-6 h-6 ${bookmarked ? 'fill-current' : ''}`} />
                    </div>
                    <span className="text-white text-xs font-medium shadow-black drop-shadow-md">Save</span>
                </button>
            </div>

            {/* Bottom Info Overlay */}
            <div className="absolute bottom-0 left-0 right-0 p-6 bg-gradient-to-t from-black/80 via-black/40 to-transparent">
                {/* User Info */}
                <div
                    className="flex items-center gap-3 mb-3 cursor-pointer"
                    onClick={() => onUserClick(video.userId)}
                >
                    <div className="w-12 h-12 rounded-full bg-white/20 backdrop-blur-sm flex items-center justify-center border-2 border-white/50">
                        {video.user.avatarUrl ? (
                            <img src={video.user.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                        ) : (
                            <UserIcon className="w-6 h-6 text-white" />
                        )}
                    </div>
                    <div>
                        <p className="text-white font-bold">@{video.user.username}</p>
                        <p className="text-white/70 text-sm">{video.user.displayName}</p>
                    </div>
                </div>

                {/* Title */}
                <h2 className="text-white text-xl font-bold mb-2">{video.title}</h2>

                {/* View Count */}
                <div className="flex items-center gap-2 text-white/80">
                    <Eye className="w-4 h-4" />
                    <span className="text-sm">{formatViewCount(video.viewCount + (hasCountedView ? 1 : 0))} views</span>
                </div>
            </div>

            {/* Progress Bar */}
            <div className="absolute bottom-0 left-0 right-0 h-1 bg-white/20">
                <div
                    className="h-full bg-white transition-all duration-100"
                    style={{ width: `${(currentTime / video.duration) * 100}%` }}
                />
            </div>
        </div>
    );
};

export default VideoCard;
