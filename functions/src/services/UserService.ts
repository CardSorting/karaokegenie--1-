import { db } from '../firebase';
import { Logger } from '../utils/observability';

const USERS_COLLECTION = 'users';
const VIDEOS_COLLECTION = 'videos';

export const RESERVED_USERNAMES = [
    'admin', 'administrator', 'system', 'root', 'support', 'help', 'api',
    'dreambees', 'dreambeesai', 'official', 'mod', 'moderator', 'staff'
];

export class UserService {

    /**
     * Checks if a user has reached their daily upload limit.
     * Pro users have no limit. Free users have a limit of 3.
     */
    async checkDailyUploadLimit(userId: string): Promise<boolean> {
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

        const canUpload = snapshot.size < 3;

        Logger.event('check_daily_limit', { userId, isPro, count: snapshot.size, allowed: canUpload });

        return canUpload;
    }

    /**
     * Checks if a username is available.
     */
    async isUsernameAvailable(username: string, excludeUserId?: string): Promise<boolean> {
        const cleanUsername = username.trim().toLowerCase();

        if (RESERVED_USERNAMES.includes(cleanUsername)) return false;

        const usersRef = db.collection(USERS_COLLECTION);
        const snapshot = await usersRef.where('username', '==', cleanUsername).get();

        if (snapshot.empty) return true;

        if (excludeUserId) {
            return snapshot.docs.every(doc => doc.id === excludeUserId);
        }

        return false;
    }

    /**
     * Updates a user's profile.
     */
    async updateProfile(userId: string, data: any): Promise<void> {
        const sanitizedData: any = {};
        if (data.displayName) sanitizedData.displayName = data.displayName.trim();
        if (data.bio) sanitizedData.bio = data.bio.trim();
        if (data.avatarUrl !== undefined) sanitizedData.avatarUrl = data.avatarUrl;

        // Username check should be done by controller or here if passed explicitly
        if (data.username) {
            sanitizedData.username = data.username;
        }

        const userRef = db.doc(`${USERS_COLLECTION}/${userId}`);
        await userRef.update(sanitizedData);

        Logger.event('profile_updated', { userId, fields: Object.keys(sanitizedData) });
    }
}

export const userService = new UserService();
