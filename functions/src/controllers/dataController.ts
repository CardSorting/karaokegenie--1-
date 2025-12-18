import { Request, Response } from 'express';
import * as admin from 'firebase-admin';
import { db } from '../firebase';
import { Logger } from '../utils/observability';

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

// Helper to save video metadata (can be used by internal services)
export const saveVideoMetadata = async (userId: string, videoData: any) => {
    // 1. Check Limits (Optional: might skip for internal calls or enforce consistently)
    // For now, let's enforce limits even for internal generation to prevent abuse, 
    // BUT if the user already paid/used credits for generation, we shouldn't block saving.
    // Assuming backend generation is trusted or pre-validated. 
    // Let's SKIP the limit check here for the helper, assuming the caller checks strictly if needed, 
    // OR we just enforce it. 
    // DECISION: Internal rendering is expensive; if they got here, they probably passed a check or paid. 
    // We'll proceed with saving.

    const newVideoData = {
        ...videoData,
        userId,
        viewCount: 0,
        createdAt: Date.now(),
    };

    // Remove id if present to let Firestore auto-generate
    delete newVideoData.id;

    const docRef = await db.collection(VIDEOS_COLLECTION).add(newVideoData);

    // Get the user to attach user info to the returned object if needed, 
    // but typically we just return the ID and data.

    Logger.event('video_saved', { videoId: docRef.id, userId });

    return { id: docRef.id, ...newVideoData };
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

        // Enforce limit for manual creation calls
        const canUpload = await checkDailyUploadLimit(userId);
        if (!canUpload) {
            return res.status(403).json({
                error: "You have reached your daily limit of 3 songs. Come back tomorrow for more, or upgrade to Pro for unlimited uploads!",
                code: 'LIMIT_REACHED'
            });
        }

        const savedVideo = await saveVideoMetadata(userId, videoData);

        return res.status(200).json(savedVideo);
    } catch (error: any) {
        Logger.error('Error creating video', error);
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

        Logger.event('profile_updated', { userId });

        return res.status(200).json({ success: true });
    } catch (error: any) {
        Logger.error('Error updating profile', error);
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
        Logger.error('Error incrementing view count', error);
        return res.status(500).json({ error: error.message || 'Failed to increment view count' });
    }
};

export const checkUsername = async (req: Request, res: Response) => {
    try {
        const { username } = req.body;
        const authenticatedUser = (req as any).user;
        const currentUserId = authenticatedUser?.uid;

        if (!username) {
            return res.status(400).json({ error: 'Missing username' });
        }

        const available = await isUsernameAvailable(username, currentUserId);
        return res.status(200).json({ available });
    } catch (error: any) {
        Logger.error('Error checking username', error);
        return res.status(500).json({ error: error.message || 'Failed to check username' });
    }
};
