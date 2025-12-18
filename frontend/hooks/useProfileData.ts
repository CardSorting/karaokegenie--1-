import { useState, useEffect } from 'react';
import { User, KaraokeVideo } from '../types';
import { getUserVideos, getBookmarkedVideos } from '../services/data/dataService';
import { useAuth } from '../contexts/AuthContext';
import { doc, onSnapshot } from 'firebase/firestore';
import { db } from '../firebaseConfig';

export const useProfileData = (userId: string) => {
    const { currentUser } = useAuth();
    const [user, setUser] = useState<User | null>(null);
    const [videos, setVideos] = useState<KaraokeVideo[]>([]);
    const [bookmarkedVideos, setBookmarkedVideos] = useState<KaraokeVideo[]>([]);
    const [loading, setLoading] = useState(true);

    const loadContent = async () => {
        try {
            const userVideos = await getUserVideos(userId);
            setVideos(userVideos);

            if (currentUser && currentUser.id === userId) {
                const bookmarks = await getBookmarkedVideos(userId);
                setBookmarkedVideos(bookmarks);
            }
        } catch (err) {
            console.error("Failed to load profile content", err);
        }
    };

    useEffect(() => {
        let unsubscribeUser: (() => void) | undefined;

        // Listen for user data real-time
        const userRef = doc(db, 'users', userId);
        unsubscribeUser = onSnapshot(userRef, (doc) => {
            if (doc.exists()) {
                setUser({ id: doc.id, ...doc.data() } as User);
            } else {
                setUser(null);
            }
            setLoading(false);
        }, (error) => {
            console.error("Error listening to user data:", error);
            setLoading(false);
        });

        loadContent();

        return () => {
            if (unsubscribeUser) unsubscribeUser();
        };
    }, [userId, currentUser?.id]);

    return { user, videos, bookmarkedVideos, loading, refreshProfile: loadContent };
};
