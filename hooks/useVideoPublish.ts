import { useState, useRef, useEffect, useCallback } from 'react';
import { KaraokeVideo, User, LyricLine, Scene } from '../types';
import { renderKaraokeVideoServerSide } from '../services/video/videoExportService';
import { uploadImageFromUrl } from '../services/storage/storageService';
import { addVideo } from '../services/data/dataService';

export type PublishState = 'idle' | 'rendering' | 'uploading' | 'publishing' | 'done' | 'error';

interface UseVideoPublishProps {
    currentUser: User;
    onSuccess?: () => void;
}

export const useVideoPublish = ({ currentUser, onSuccess }: UseVideoPublishProps) => {
    const [publishState, setPublishState] = useState<PublishState>('idle');
    const [progress, setProgress] = useState(0);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const abortControllerRef = useRef<AbortController | null>(null);

    // Cleanup on unmount
    useEffect(() => {
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, []);

    const publish = useCallback(async (
        audioUrl: string,
        title: string,
        lyrics: LyricLine[],
        scenes: Scene[],
        duration: number
    ) => {
        setPublishState('rendering');
        setProgress(0);
        setErrorMsg(null);
        abortControllerRef.current = new AbortController();

        try {
            // Step 1: Build temporary video object for rendering
            const tempVideo: KaraokeVideo = {
                id: 'temp-render',
                userId: currentUser.id,
                user: currentUser,
                audioUrl: audioUrl,
                thumbnailUrl: scenes.length > 0 ? scenes[0].imageUrl : null,
                title: title,
                lyrics: lyrics,
                scenes: scenes,
                duration: duration,
                viewCount: 0,
                createdAt: Date.now(),
                genre: 'Pop'
            };

            // Step 2: Render video (SERVER-SIDE)
            const videoUrl = await renderKaraokeVideoServerSide(
                tempVideo,
                (percent) => {
                    setProgress(percent * 0.9); // Render is 90% of the wait time
                },
                30,
                currentUser.subscriptionTier === 'premium' ? '1080p' : '720p'
            );

            if (abortControllerRef.current?.signal.aborted) {
                return;
            }

            setProgress(95);
            setPublishState('uploading');

            // Step 3: Upload thumbnail (first scene image)
            let thumbnailUrl = null;
            if (scenes.length > 0 && scenes[0].imageUrl) {
                if (scenes[0].imageUrl.startsWith('data:')) {
                    thumbnailUrl = await uploadImageFromUrl(scenes[0].imageUrl, currentUser.id);
                } else {
                    thumbnailUrl = scenes[0].imageUrl;
                }
            }
            setProgress(98);

            // Step 4: Add video to feed
            setPublishState('publishing');

            await addVideo({
                userId: currentUser.id,
                user: currentUser,
                audioUrl: videoUrl,
                thumbnailUrl: thumbnailUrl,
                title: title,
                lyrics: lyrics,
                scenes: scenes,
                duration: duration,
                genre: 'Pop'
            });

            setProgress(100);
            setPublishState('done');

            if (onSuccess) {
                setTimeout(() => {
                    onSuccess();
                }, 1500);
            }

        } catch (err: any) {
            if (abortControllerRef.current?.signal.aborted) {
                console.log("Publish aborted");
                setPublishState('idle');
            } else {
                console.error("Publish failed", err);
                setErrorMsg(err.message || "An unknown error occurred.");
                setPublishState('error');
            }
        }
    }, [currentUser, onSuccess]);

    const cancel = useCallback(() => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        setPublishState('idle');
    }, []);

    return {
        publishState,
        progress,
        errorMsg,
        publish,
        cancel
    };
};
