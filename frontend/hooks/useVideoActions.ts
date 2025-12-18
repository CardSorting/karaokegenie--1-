import React, { useState, useCallback, useEffect } from 'react';
import { useAuth } from '../contexts/AuthContext';
import {
    isBookmarked,
    bookmarkVideo,
    removeBookmark,
    incrementViewCount
} from '../services/data/dataService';
import { KaraokeVideo } from '../types';

export const useVideoActions = (video: KaraokeVideo, isActive: boolean) => {
    const { currentUser } = useAuth();
    const [bookmarked, setBookmarked] = useState(false);
    const [hasCountedView, setHasCountedView] = useState(false);
    const [showShareToast, setShowShareToast] = useState(false);

    // Initial bookmark check
    useEffect(() => {
        let mounted = true;
        const checkStatus = async () => {
            if (currentUser && isActive) {
                const status = await isBookmarked(currentUser.id, video.id);
                if (mounted) setBookmarked(status);
            }
        };
        checkStatus();
        return () => { mounted = false; };
    }, [currentUser, video.id, isActive]);

    // View counting logic
    useEffect(() => {
        let timer: NodeJS.Timeout;
        if (isActive && !hasCountedView) {
            timer = setTimeout(() => {
                incrementViewCount(video.id);
                setHasCountedView(true);
            }, 3000);
        }
        return () => clearTimeout(timer);
    }, [isActive, video.id, hasCountedView]);

    const toggleBookmark = useCallback(async (e?: React.MouseEvent) => {
        e?.stopPropagation();
        if (!currentUser) return; // Hook caller should handle auth prompt if needed

        try {
            if (bookmarked) {
                await removeBookmark(currentUser.id, video.id);
                setBookmarked(false);
            } else {
                await bookmarkVideo(currentUser.id, video.id);
                setBookmarked(true);
            }
        } catch (error) {
            console.error("Bookmark toggle failed", error);
        }
    }, [currentUser, video.id, bookmarked]);

    const handleShare = useCallback(async (e?: React.MouseEvent) => {
        e?.stopPropagation();
        const shareUrl = `${window.location.origin}?video=${video.id}`;
        const shareData = {
            title: video.title,
            text: `Check out this karaoke video: ${video.title} by @${video.user.username}`,
            url: shareUrl,
        };

        try {
            if (navigator.share && navigator.canShare && navigator.canShare(shareData)) {
                await navigator.share(shareData);
            } else {
                await navigator.clipboard.writeText(shareUrl);
                setShowShareToast(true);
                setTimeout(() => setShowShareToast(false), 2000);
            }
        } catch (err) {
            if ((err as Error).name !== 'AbortError') {
                try {
                    await navigator.clipboard.writeText(shareUrl);
                    setShowShareToast(true);
                    setTimeout(() => setShowShareToast(false), 2000);
                } catch {
                    // Fallback failed
                }
            }
        }
    }, [video]);

    return {
        bookmarked,
        toggleBookmark,
        handleShare,
        showShareToast,
        hasCountedView
    };
};
