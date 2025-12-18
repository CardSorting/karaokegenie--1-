import { useState, useRef, useEffect } from 'react';
import { KaraokeVideo } from '../types';

export const useVideoPlayback = (video: KaraokeVideo, isActive: boolean) => {
    const [currentTime, setCurrentTime] = useState(0);
    const intervalRef = useRef<NodeJS.Timeout | null>(null);

    // Playback loop
    useEffect(() => {
        if (isActive) {
            intervalRef.current = setInterval(() => {
                setCurrentTime(prev => {
                    const next = prev + 0.1;
                    return next >= video.duration ? 0 : next;
                });
            }, 100);
        } else {
            if (intervalRef.current) {
                clearInterval(intervalRef.current);
                intervalRef.current = null;
            }
        }

        return () => {
            if (intervalRef.current) clearInterval(intervalRef.current);
        };
    }, [isActive, video.duration]);

    // Reset when video changes
    useEffect(() => {
        setCurrentTime(0);
    }, [video.id]);

    const progress = (currentTime / video.duration) * 100;

    return {
        currentTime,
        progress
    };
};
