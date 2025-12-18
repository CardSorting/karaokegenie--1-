import * as admin from 'firebase-admin';
import { db } from '../firebase';
import { Logger } from '../utils/observability';

const VIDEOS_COLLECTION = 'videos';

export class VideoDataService {

    /**
     * Saves metadata for a new video.
     */
    async saveVideoMetadata(userId: string, videoData: any) {
        const newVideoData = {
            ...videoData,
            userId,
            viewCount: 0,
            createdAt: Date.now(),
        };

        // Remove id if present to let Firestore auto-generate
        delete newVideoData.id;

        const docRef = await db.collection(VIDEOS_COLLECTION).add(newVideoData);

        Logger.event('video_metadata_saved', { videoId: docRef.id, userId });

        return { id: docRef.id, ...newVideoData };
    }

    /**
     * Increments the view count for a video.
     */
    async incrementViewCount(videoId: string): Promise<void> {
        const videoRef = db.doc(`${VIDEOS_COLLECTION}/${videoId}`);

        await videoRef.update({
            viewCount: admin.firestore.FieldValue.increment(1)
        });

        // Optional: reduce log volume for high traffic events, or sample them
        // Logger.event('video_viewed', { videoId }); 
    }
}

export const videoDataService = new VideoDataService();
