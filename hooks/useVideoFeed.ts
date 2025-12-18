import { useState, useCallback, useEffect } from 'react';
import { KaraokeVideo } from '../types';
import { getFeed } from '../services/data/feedService';

interface UseVideoFeedReturn {
    videos: KaraokeVideo[];
    loading: boolean;
    error: string | null;
    hasMore: boolean;
    loadMore: () => Promise<void>;
    refresh: () => Promise<void>;
}

export const useVideoFeed = (genre: string = 'All'): UseVideoFeedReturn => {
    const [videos, setVideos] = useState<KaraokeVideo[]>([]);
    const [nextPageToken, setNextPageToken] = useState<string | null>(null);
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [hasMore, setHasMore] = useState(true);

    const loadMore = useCallback(async () => {
        if (loading || !hasMore) return;

        setLoading(true);
        try {
            const { videos: newVideos, nextPageToken: newToken } = await getFeed(genre, nextPageToken || undefined);

            if (newVideos.length === 0) {
                setHasMore(false);
            } else {
                setVideos(prev => {
                    // Filter duplicates just in case
                    const existingIds = new Set(prev.map(v => v.id));
                    const uniqueNew = newVideos.filter(v => !existingIds.has(v.id));
                    return [...prev, ...uniqueNew];
                });
                setNextPageToken(newToken);
            }
        } catch (err) {
            setError('Failed to load videos');
            console.error(err);
        } finally {
            setLoading(false);
        }
    }, [genre, nextPageToken, loading, hasMore]);

    const refresh = useCallback(async () => {
        setLoading(true);
        setHasMore(true);
        setNextPageToken(null);
        setVideos([]); // Optional: clear immediately or wait

        try {
            // Pass null as lastDoc to start from beginning
            const { videos: newVideos, nextPageToken: newToken } = await getFeed(genre, undefined);
            setVideos(newVideos);
            setNextPageToken(newToken);
            if (newVideos.length === 0) setHasMore(false);
        } catch (err) {
            setError('Failed to refresh feed');
        } finally {
            setLoading(false);
        }
    }, [genre]);

    // Initial load
    useEffect(() => {
        refresh();
        // eslint-disable-next-line react-hooks/exhaustive-deps
    }, [genre]);

    return {
        videos,
        loading,
        error,
        hasMore,
        loadMore,
        refresh
    };
};
