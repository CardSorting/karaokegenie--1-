import { db } from '../../firebaseConfig';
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
    limit,
    setDoc,
    deleteDoc,
    startAfter
} from 'firebase/firestore';
import { User, KaraokeVideo } from '../../types';

export const GENRES = ['All', 'Pop', 'Rock', 'R&B', 'Jazz', 'Electronic'];

const VIDEOS_COLLECTION = 'videos';
const USERS_COLLECTION = 'users';

// Temporary fallback user removed in favor of AuthContext
// export const currentUser = ...

// Get videos for feed with pagination
export const getVideos = async (
    genre: string = 'All',
    lastDoc: any = null,
    pageSize: number = 10
): Promise<{ videos: KaraokeVideo[], lastVisible: any }> => {
    try {
        let q;
        const videosRef = collection(db, VIDEOS_COLLECTION);
        const constraints: any[] = [orderBy('createdAt', 'desc')];

        if (genre !== 'All') {
            constraints.push(where('genre', '==', genre));
        }

        if (lastDoc) {
            constraints.push(startAfter(lastDoc)); // You need to import startAfter
        }

        constraints.push(limit(pageSize));

        q = query(videosRef, ...constraints);

        const querySnapshot = await getDocs(q);
        const videos = querySnapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data() as any
        } as KaraokeVideo));

        return {
            videos,
            lastVisible: querySnapshot.docs[querySnapshot.docs.length - 1] || null
        };
    } catch (error) {
        console.error("Error getting videos: ", error);
        return { videos: [], lastVisible: null };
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

// Check daily upload limit for Free users
export const checkDailyUploadLimit = async (userId: string): Promise<boolean> => {
    const user = await getUser(userId);
    const isPro = user?.subscriptionTier === 'pro' || user?.subscriptionTier === 'premium';

    // Pro/Premium users have no limit
    if (isPro) return true;

    // Calculate start of current day
    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    // Query videos created by this user today
    const videosRef = collection(db, VIDEOS_COLLECTION);
    const q = query(
        videosRef,
        where('userId', '==', userId),
        where('createdAt', '>=', startOfDay)
    );

    const snapshot = await getDocs(q);

    // Limit: 3 songs per day
    if (snapshot.size >= 3) {
        return false;
    }

    return true;
};

// Add a new video
export const addVideo = async (video: Omit<KaraokeVideo, 'id' | 'viewCount' | 'createdAt'>): Promise<KaraokeVideo> => {
    try {
        // Enforce Daily Limit
        const canUpload = await checkDailyUploadLimit(video.userId);
        if (!canUpload) {
            throw new Error("You have reached your daily limit of 3 songs. Come back tomorrow for more, or upgrade to Pro for unlimited uploads!");
        }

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

// Bookmarks
export const bookmarkVideo = async (userId: string, videoId: string): Promise<void> => {
    try {
        const bookmarkRef = doc(db, USERS_COLLECTION, userId, 'bookmarks', videoId);
        await setDoc(bookmarkRef, {
            videoId,
            createdAt: Date.now()
        });
    } catch (error) {
        console.error("Error bookmarking video: ", error);
    }
};

export const removeBookmark = async (userId: string, videoId: string): Promise<void> => {
    try {
        const bookmarkRef = doc(db, USERS_COLLECTION, userId, 'bookmarks', videoId);
        await deleteDoc(bookmarkRef);
    } catch (error) {
        console.error("Error removing bookmark: ", error);
    }
};

export const isBookmarked = async (userId: string, videoId: string): Promise<boolean> => {
    try {
        const bookmarkRef = doc(db, USERS_COLLECTION, userId, 'bookmarks', videoId);
        const docSnap = await getDoc(bookmarkRef);
        return docSnap.exists();
    } catch (error) {
        return false;
    }
};

export const getBookmarkedVideos = async (userId: string): Promise<KaraokeVideo[]> => {
    try {
        const bookmarksRef = collection(db, USERS_COLLECTION, userId, 'bookmarks');
        const q = query(bookmarksRef, orderBy('createdAt', 'desc'));
        const querySnapshot = await getDocs(q);

        const videoIds = querySnapshot.docs.map(doc => doc.id);

        if (videoIds.length === 0) return [];

        const videos = await Promise.all(videoIds.map(async (vid) => {
            const vRef = doc(db, VIDEOS_COLLECTION, vid);
            const vSnap = await getDoc(vRef);
            if (vSnap.exists()) {
                return { id: vSnap.id, ...vSnap.data() } as KaraokeVideo;
            }
            return null;
        }));

        return videos.filter(v => v !== null) as KaraokeVideo[];
    } catch (error) {
        console.error("Error getting bookmarked videos: ", error);
        return [];
    }
};
export const RESERVED_USERNAMES = [
    'admin', 'administrator', 'system', 'root', 'support', 'help', 'api',
    'dreambees', 'dreambeesai', 'official', 'mod', 'moderator', 'staff'
];

// Check if username is available
export const isUsernameAvailable = async (username: string, excludeUserId?: string): Promise<boolean> => {
    const cleanUsername = username.trim().toLowerCase();

    // Check reserved list first
    if (RESERVED_USERNAMES.includes(cleanUsername)) return false;

    // Check Firestore
    const usersRef = collection(db, USERS_COLLECTION);
    const q = query(usersRef, where('username', '==', cleanUsername));
    const snapshot = await getDocs(q);

    if (snapshot.empty) return true;

    // If we have a match, check if it's the current user (allowed)
    if (excludeUserId) {
        return snapshot.docs.every(doc => doc.id === excludeUserId);
    }

    return false;
};

// Update user profile
export const updateUserProfile = async (userId: string, data: Partial<User>): Promise<void> => {
    try {
        const userRef = doc(db, USERS_COLLECTION, userId);

        // Basic backend-side sanitization
        const sanitizedData = { ...data };
        if (sanitizedData.displayName) sanitizedData.displayName = sanitizedData.displayName.trim();

        if (sanitizedData.username) {
            const cleanUsername = sanitizedData.username.trim().toLowerCase();

            // Re-validate on backend
            if (RESERVED_USERNAMES.includes(cleanUsername)) {
                throw new Error('This username is reserved and cannot be used.');
            }

            const available = await isUsernameAvailable(cleanUsername, userId);
            if (!available) {
                throw new Error('This username is already taken.');
            }

            sanitizedData.username = cleanUsername;
        }

        if (sanitizedData.bio) sanitizedData.bio = sanitizedData.bio.trim();

        await updateDoc(userRef, sanitizedData as any);
    } catch (error) {
        console.error("Error updating user profile: ", error);
        throw error;
    }
};
