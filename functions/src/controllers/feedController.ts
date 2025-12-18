import { Request, Response } from 'express';
import { db } from '../firebase';
const VIDEOS_COLLECTION = 'videos';

export const getFeed = async (req: Request, res: Response) => {
    try {
        const genre = req.query.genre as string || 'All';
        const pageSize = parseInt(req.query.pageSize as string) || 10;
        const pageToken = req.query.pageToken as string; // Expecting ID of the last video

        let query = db.collection(VIDEOS_COLLECTION).orderBy('createdAt', 'desc');

        if (genre !== 'All') {
            query = query.where('genre', '==', genre);
        }

        if (pageToken) {
            const lastDocRef = db.collection(VIDEOS_COLLECTION).doc(pageToken);
            const lastDocSnap = await lastDocRef.get();
            if (lastDocSnap.exists) {
                query = query.startAfter(lastDocSnap);
            }
        }

        query = query.limit(pageSize);

        const snapshot = await query.get();
        const videos = snapshot.docs.map(doc => ({
            id: doc.id,
            ...doc.data()
        }));

        let nextPageToken = null;
        if (videos.length === pageSize) {
            nextPageToken = videos[videos.length - 1].id;
        }

        return res.status(200).json({
            videos,
            nextPageToken
        });
    } catch (error: any) {
        console.error('Error getting feed:', error);
        return res.status(500).json({ error: error.message || 'Failed to fetch feed' });
    }
};
