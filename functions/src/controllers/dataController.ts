import { Request, Response } from 'express';
import * as admin from 'firebase-admin';
import { db } from '../firebase';
const VIDEOS_COLLECTION = 'videos';
const USERS_COLLECTION = 'users';

export const RESERVED_USERNAMES = [
    'admin', 'administrator', 'system', 'root', 'support', 'help', 'api',
    'dreambees', 'dreambeesai', 'official', 'mod', 'moderator', 'staff'
];

const checkDailyUploadLimit = async (userId: string): Promise<boolean> => {
    const userRef = db.doc(`${USERS_COLLECTION}/${userId}`);
    const userSnap = await userRef.get();
    const userData = userSnap.data();

    const isPro = userData?.subscriptionTier === 'pro' || userData?.subscriptionTier === 'premium';

    if (isPro) return true;

    const now = new Date();
    const startOfDay = new Date(now.getFullYear(), now.getMonth(), now.getDate()).getTime();

    const videosRef = db.collection(VIDEOS_COLLECTION);
    const snapshot = await videosRef
        .where('userId', '==', userId)
        .where('createdAt', '>=', startOfDay)
        .get();

    if (snapshot.size >= 3) {
        return false;
    }

    return true;
};

export const createVideo = async (req: Request, res: Response) => {
    try {
        const authenticatedUser = (req as any).user;
        const userId = authenticatedUser.uid;
        const videoData = req.body;

        if (!videoData) {
            return res.status(400).json({ error: 'Missing video data' });
        }

        if (videoData.userId !== userId) {
            return res.status(403).json({ error: 'Forbidden: Cannot create video for another user' });
        }

        const canUpload = await checkDailyUploadLimit(userId);
        if (!canUpload) {
            return res.status(403).json({
                error: "You have reached your daily limit of 3 songs. Come back tomorrow for more, or upgrade to Pro for unlimited uploads!",
                code: 'LIMIT_REACHED'
            });
        }

        const newVideoData = {
            ...videoData,
            viewCount: 0,
            createdAt: Date.now(),
        };

        // Remove id if present in body to let Firestore auto-generate
        delete newVideoData.id;

        const docRef = await db.collection(VIDEOS_COLLECTION).add(newVideoData);

        return res.status(200).json({ id: docRef.id, ...newVideoData });
    } catch (error: any) {
        console.error('Error creating video:', error);
        return res.status(500).json({ error: error.message || 'Failed to create video' });
    }
};

const isUsernameAvailable = async (username: string, excludeUserId?: string): Promise<boolean> => {
    const cleanUsername = username.trim().toLowerCase();

    if (RESERVED_USERNAMES.includes(cleanUsername)) return false;

    const usersRef = db.collection(USERS_COLLECTION);
    const snapshot = await usersRef.where('username', '==', cleanUsername).get();

    if (snapshot.empty) return true;

    if (excludeUserId) {
        return snapshot.docs.every(doc => doc.id === excludeUserId);
    }

    return false;
};

export const updateProfile = async (req: Request, res: Response) => {
    try {
        const authenticatedUser = (req as any).user;
        const userId = authenticatedUser.uid;
        const data = req.body;

        if (!data) {
            return res.status(400).json({ error: 'Missing profile data' });
        }

        // Validate userId match if passed in body (optional, but good for safety)
        // We will use the authenticated userId for the doc ref regardless.

        const sanitizedData: any = {};
        if (data.displayName) sanitizedData.displayName = data.displayName.trim();
        if (data.bio) sanitizedData.bio = data.bio.trim();
        if (data.avatarUrl !== undefined) sanitizedData.avatarUrl = data.avatarUrl;

        if (data.username) {
            const cleanUsername = data.username.trim().toLowerCase();

            if (RESERVED_USERNAMES.includes(cleanUsername)) {
                return res.status(400).json({ error: 'This username is reserved and cannot be used.' });
            }

            const available = await isUsernameAvailable(cleanUsername, userId);
            if (!available) {
                return res.status(400).json({ error: 'This username is already taken.' });
            }

            sanitizedData.username = cleanUsername;
        }

        const userRef = db.doc(`${USERS_COLLECTION}/${userId}`);
        await userRef.update(sanitizedData);

        return res.status(200).json({ success: true });
    } catch (error: any) {
        console.error('Error updating profile:', error);
        return res.status(500).json({ error: error.message || 'Failed to update profile' });
    }
};

export const incrementViewCount = async (req: Request, res: Response) => {
    try {
        const { videoId } = req.body;

        if (!videoId) {
            return res.status(400).json({ error: 'Missing videoId' });
        }

        const videoRef = db.doc(`${VIDEOS_COLLECTION}/${videoId}`);

        await videoRef.update({
            viewCount: admin.firestore.FieldValue.increment(1)
        });

        return res.status(200).json({ success: true });
    } catch (error: any) {
        console.error('Error incrementing view count:', error);
        return res.status(500).json({ error: error.message || 'Failed to increment view count' });
    }
};

export const checkUsername = async (req: Request, res: Response) => {
    try {
        const { username } = req.body;
        // Optional: Allow excluding a user ID (e.g. for self-check during edit, though usually client knows this)
        // For simple availability check, we might just check if it exists.
        // If the user sends their own ID, we can exclude it.
        const authenticatedUser = (req as any).user;
        const currentUserId = authenticatedUser?.uid;

        if (!username) {
            return res.status(400).json({ error: 'Missing username' });
        }

        const available = await isUsernameAvailable(username, currentUserId);
        return res.status(200).json({ available });
    } catch (error: any) {
        console.error('Error checking username:', error);
        // Don't fail hard, just say unavailable or error
        return res.status(500).json({ error: error.message || 'Failed to check username' });
    }
};
