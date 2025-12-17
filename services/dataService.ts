import { db } from '../firebaseConfig';
import {
    collection,
    getDocs,
    getDoc,
    doc,
    addDoc,
    updateDoc,
    increment,
    query,
    where,
    orderBy,
    limit
} from 'firebase/firestore';
import { User, KaraokeVideo } from '../types';

export const GENRES = ['All', 'Pop', 'Rock', 'R&B', 'Jazz', 'Electronic'];

const VIDEOS_COLLECTION = 'videos';
const USERS_COLLECTION = 'users';

// Temporary fallback user removed in favor of AuthContext
// export const currentUser = ...

// Get all videos for feed
export const getVideos = async (genre: string = 'All'): Promise<KaraokeVideo[]> => {
    try {
        let q;
        const videosRef = collection(db, VIDEOS_COLLECTION);

        if (genre !== 'All') {
            q = query(videosRef, where('genre', '==', genre), orderBy('createdAt', 'desc'));
        } else {
            q = query(videosRef, orderBy('createdAt', 'desc'));
        }

        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data() as any
        } as KaraokeVideo));
    } catch (error) {
        console.error("Error getting videos: ", error);
        return [];
    }
};

// Get videos by user
export const getUserVideos = async (userId: string): Promise<KaraokeVideo[]> => {
    try {
        const videosRef = collection(db, VIDEOS_COLLECTION);
        const q = query(videosRef, where('userId', '==', userId), orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);
        return querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data() as any
        } as KaraokeVideo));
    } catch (error) {
        console.error("Error getting user videos: ", error);
        return [];
    }
};

// Get user by ID
// Now async
export const getUser = async (userId: string): Promise<User | undefined> => {
    try {
        const userRef = doc(db, USERS_COLLECTION, userId);
        const userSnap = await getDoc(userRef);

        if (userSnap.exists()) {
            return { id: userSnap.id, ...userSnap.data() } as User;
        } else {
            // Fallback for demo if user not found (or return undefined)
            // if (userId === currentUser.id) return currentUser;
            return undefined;
        }
    } catch (error) {
        console.error("Error getting user: ", error);
        return undefined;
    }
};

// Increment view count
export const incrementViewCount = async (videoId: string): Promise<void> => {
    try {
        const videoRef = doc(db, VIDEOS_COLLECTION, videoId);
        await updateDoc(videoRef, {
            viewCount: increment(1)
        });
    } catch (error) {
        console.error("Error incrementing view count: ", error);
    }
};

// Add a new video
export const addVideo = async (video: Omit<KaraokeVideo, 'id' | 'viewCount' | 'createdAt'>): Promise<KaraokeVideo> => {
    try {
        const newVideoData = {
            ...video,
            viewCount: 0,
            createdAt: Date.now(),
        };
        const docRef = await addDoc(collection(db, VIDEOS_COLLECTION), newVideoData);
        return { id: docRef.id, ...newVideoData } as KaraokeVideo;
    } catch (error) {
        console.error("Error adding video: ", error);
        throw error;
    }
};

// Format view count for display
export const formatViewCount = (count: number): string => {
    if (count >= 1000000) {
        return `${(count / 1000000).toFixed(1)}M`;
    }
    if (count >= 1000) {
        return `${(count / 1000).toFixed(1)}K`;
    }
    return count.toString();
};

