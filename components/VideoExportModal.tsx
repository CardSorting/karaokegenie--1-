import React, { useState, useRef, useEffect } from 'react';
import { KaraokeVideo, User, LyricLine, Scene } from '../types';
import { renderKaraokeVideoToMp4 } from '../services/videoExportService';
import { uploadVideo, uploadImageFromUrl } from '../services/storageService';
import { addVideo } from '../services/dataService';
import { Upload, X, Loader2, CheckCircle2, AlertCircle, Rocket } from 'lucide-react';

export type PublishState = 'idle' | 'rendering' | 'uploading' | 'publishing' | 'done' | 'error';

interface PublishModalProps {
    // Video data from the studio
    audioUrl: string;
    title: string;
    lyrics: LyricLine[];
    scenes: Scene[];
    duration: number;
    currentUser: User;
    onClose: () => void;
    onSuccess: () => void;
}

export const PublishModal: React.FC<PublishModalProps> = ({
    audioUrl,
    title,
    lyrics,
    scenes,
    duration,
    currentUser,
    onClose,
    onSuccess
}) => {
    const [publishState, setPublishState] = useState<PublishState>('idle');
    const [progress, setProgress] = useState(0);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const abortControllerRef = useRef<AbortController | null>(null);

    useEffect(() => {
        return () => {
            if (abortControllerRef.current) {
                abortControllerRef.current.abort();
            }
        };
    }, []);

    const startPublish = async () => {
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

            // Step 2: Render video to MP4
            const videoBlob = await renderKaraokeVideoToMp4(
                tempVideo,
                abortControllerRef.current.signal,
                (percent) => {
                    // Rendering is 0-60% of total progress
                    setProgress(percent * 0.6);
                },
                currentUser.subscriptionTier === 'free' || !currentUser.subscriptionTier,
                currentUser.subscriptionTier || 'free'
            );

            if (abortControllerRef.current?.signal.aborted) {
                return;
            }

            // Step 3: Upload video to storage
            setPublishState('uploading');
            setProgress(65);

            const videoUrl = await uploadVideo(videoBlob, currentUser.id, title);
            setProgress(80);

            // Step 4: Upload thumbnail (first scene image)
            let thumbnailUrl = null;
            if (scenes.length > 0 && scenes[0].imageUrl) {
                if (scenes[0].imageUrl.startsWith('data:')) {
                    thumbnailUrl = await uploadImageFromUrl(scenes[0].imageUrl, currentUser.id);
                } else {
                    thumbnailUrl = scenes[0].imageUrl;
                }
            }
            setProgress(90);

            // Step 5: Add video to feed
            setPublishState('publishing');

            await addVideo({
                userId: currentUser.id,
                user: currentUser,
                audioUrl: videoUrl, // Now stores the rendered MP4 URL
                thumbnailUrl: thumbnailUrl,
                title: title,
                lyrics: lyrics,
                scenes: scenes,
                duration: duration,
                genre: 'Pop'
            });

            setProgress(100);
            setPublishState('done');

            // Auto-close and notify success after a brief delay
            setTimeout(() => {
                onSuccess();
            }, 1500);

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
    };

    const cancelPublish = () => {
        if (abortControllerRef.current) {
            abortControllerRef.current.abort();
        }
        setPublishState('idle');
    };

    const handleClose = () => {
        if (publishState === 'rendering' || publishState === 'uploading' || publishState === 'publishing') {
            cancelPublish();
        }
        onClose();
    };

    const getStatusMessage = () => {
        switch (publishState) {
            case 'idle':
                return "Your video will be rendered and published to your profile and the feed.";
            case 'rendering':
                return "Rendering your karaoke video. This may take a minute...";
            case 'uploading':
                return "Uploading video to cloud storage...";
            case 'publishing':
                return "Adding to your profile and the feed...";
            case 'done':
                return "Your video is now live!";
            case 'error':
                return errorMsg || "Something went wrong.";
        }
    };

    const getTitle = () => {
        switch (publishState) {
            case 'idle':
                return "Publish Video";
            case 'rendering':
                return "Rendering...";
            case 'uploading':
                return "Uploading...";
            case 'publishing':
                return "Publishing...";
            case 'done':
                return "Published!";
            case 'error':
                return "Publish Failed";
        }
    };

    const isProcessing = publishState === 'rendering' || publishState === 'uploading' || publishState === 'publishing';

    return (
        <div className="fixed inset-0 z-[60] flex items-center justify-center bg-black/80 backdrop-blur-sm p-4">
            <div className="bg-slate-900 border border-slate-800 rounded-2xl max-w-md w-full p-6 shadow-2xl relative">

                {/* Close button */}
                <button
                    onClick={handleClose}
                    className="absolute top-4 right-4 text-slate-500 hover:text-white p-2 transition-colors"
                >
                    <X className="w-5 h-5" />
                </button>

                <div className="text-center">
                    {/* Icon */}
                    <div className="w-16 h-16 bg-indigo-600/20 rounded-full flex items-center justify-center mx-auto mb-5">
                        {publishState === 'done' ? (
                            <CheckCircle2 className="w-8 h-8 text-emerald-500" />
                        ) : publishState === 'error' ? (
                            <AlertCircle className="w-8 h-8 text-red-500" />
                        ) : isProcessing ? (
                            <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
                        ) : (
                            <Rocket className="w-8 h-8 text-indigo-400" />
                        )}
                    </div>

                    {/* Title */}
                    <h3 className="text-xl font-bold text-white mb-2">
                        {getTitle()}
                    </h3>

                    {/* Description */}
                    <p className="text-slate-400 text-sm mb-6">
                        {getStatusMessage()}
                    </p>

                    {/* Progress Bar */}
                    {isProcessing && (
                        <div className="mb-6">
                            <div className="w-full bg-slate-800 rounded-full h-2 overflow-hidden">
                                <div
                                    className="bg-gradient-to-r from-indigo-500 to-purple-500 h-2 rounded-full transition-all duration-300"
                                    style={{ width: `${progress}%` }}
                                />
                            </div>
                            <p className="text-slate-500 text-xs mt-2">{Math.round(progress)}% complete</p>
                        </div>
                    )}

                    {/* Actions */}
                    <div className="flex justify-center gap-3">
                        {publishState === 'idle' && (
                            <>
                                <button
                                    onClick={handleClose}
                                    className="px-5 py-2.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors font-medium"
                                >
                                    Cancel
                                </button>
                                <button
                                    onClick={startPublish}
                                    className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors font-medium flex items-center gap-2"
                                >
                                    <Upload className="w-4 h-4" />
                                    Publish Now
                                </button>
                            </>
                        )}

                        {publishState === 'done' && (
                            <button
                                onClick={handleClose}
                                className="px-5 py-2.5 rounded-lg bg-emerald-600 text-white hover:bg-emerald-500 transition-colors font-medium flex items-center gap-2"
                            >
                                <CheckCircle2 className="w-4 h-4" />
                                Done
                            </button>
                        )}

                        {publishState === 'error' && (
                            <>
                                <button
                                    onClick={handleClose}
                                    className="px-5 py-2.5 rounded-lg bg-slate-800 text-slate-300 hover:bg-slate-700 transition-colors font-medium"
                                >
                                    Close
                                </button>
                                <button
                                    onClick={startPublish}
                                    className="px-5 py-2.5 rounded-lg bg-indigo-600 text-white hover:bg-indigo-500 transition-colors font-medium"
                                >
                                    Try Again
                                </button>
                            </>
                        )}
                    </div>
                </div>
            </div>
        </div>
    );
};

export default PublishModal;
