import { useState, useEffect } from 'react';
import { User, KaraokeVideo } from '../types';
import { getUser, getUserVideos, getBookmarkedVideos } from '../services/dataService';
import { useAuth } from '../contexts/AuthContext';

export const useProfileData = (userId: string) => {
    const { currentUser } = useAuth();
    const [user, setUser] = useState<User | null>(null);
    const [videos, setVideos] = useState<KaraokeVideo[]>([]);
    const [bookmarkedVideos, setBookmarkedVideos] = useState<KaraokeVideo[]>([]);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        const loadData = async () => {
            setLoading(true);
            try {
                const userData = await getUser(userId);
                if (userData) {
                    setUser(userData);
                    const userVideos = await getUserVideos(userId);
                    setVideos(userVideos);

                    // If viewing own profile, also load bookmarks
                    if (currentUser && currentUser.id === userId) {
                        const bookmarks = await getBookmarkedVideos(userId);
                        setBookmarkedVideos(bookmarks);
                    }
                }
            } catch (err) {
                console.error("Failed to load profile data", err);
            } finally {
                setLoading(false);
            }
        };
        loadData();
    }, [userId, currentUser]);

    return { user, videos, bookmarkedVideos, loading };
};
