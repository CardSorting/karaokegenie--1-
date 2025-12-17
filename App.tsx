import React, { useState, useEffect, useRef } from 'react';
import {
    Play, Pause, AlertCircle, CheckCircle2,
    Loader2, Upload, ArrowLeft, Key, Palette
} from 'lucide-react';

import VisualizerCanvas, { VisualizerHandle } from './components/VisualizerCanvas';
import Feed from './components/Feed';
import ProfilePage from './components/ProfilePage';
import Navigation from './components/Navigation';
import DiscoveryPage from './components/DiscoveryPage';
import AuthModal from './components/AuthModal';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { parseLrc, formatTime } from './utils/lrcParser';
import { fileToBase64, extractBase64Data } from './utils/fileUtils';
import { generateBackgroundImage, generateLrcFromAudio, generateStoryboardFromAudio } from './services/geminiService';
import { addVideo, getVideos, getUserVideos } from './services/dataService';
import { uploadAudio, uploadImageFromUrl } from './services/storageService';
import { LyricLine, RecorderState, Scene, AppStep, ProcessingState, AspectRatio, AppView, KaraokeVideo } from './types';
import { ART_STYLES } from './config/constants';
import { useAudioPlayer } from './hooks/useAudioPlayer';

const AppContent: React.FC = () => {
    // --- State & Hooks ---
    const { currentUser } = useAuth();
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);

    const {
        audioRef, analyser, isPlaying, currentTime, duration,
        seek, initAudioSystem, sourceNodeRef, audioContext, togglePlay
    } = useAudioPlayer();

    const [hasApiKey, setHasApiKey] = useState(false);

    // Main app view state
    // 'user_feed' is a special view ensuring we see a specific user's videos
    const [currentView, setCurrentView] = useState<AppView | 'user_feed'>('feed');
    const [profileUserId, setProfileUserId] = useState<string | null>(null);
    const [feedVideos, setFeedVideos] = useState<KaraokeVideo[]>([]);
    const [initialVideoId, setInitialVideoId] = useState<string | null>(null);

    // Create mode state
    const [currentStep, setCurrentStep] = useState<AppStep>('upload');

    // Project Config
    const [selectedStyle, setSelectedStyle] = useState<string>("Cinematic");
    const [aspectRatio] = useState<AspectRatio>('9:16'); // Default to portrait for TikTok style

    // Assets
    const [audioSrc, setAudioSrc] = useState<string | null>(null);
    const [audioFile, setAudioFile] = useState<File | null>(null);
    const [lrcContent, setLrcContent] = useState<string>("");
    const [parsedLyrics, setParsedLyrics] = useState<LyricLine[]>([]);
    const [scenes, setScenes] = useState<Scene[]>([]);

    // Status
    const [processingStatus, setProcessingStatus] = useState<ProcessingState>({ lyrics: 'idle', storyboard: 'idle' });
    const [recorderState, setRecorderState] = useState<RecorderState>(RecorderState.IDLE);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    const visualizerRef = useRef<VisualizerHandle>(null);
    const mediaRecorderRef = useRef<MediaRecorder | null>(null);

    // --- Effects ---

    useEffect(() => {
        const checkKey = async () => {
            if ((window as any).aistudio) {
                setHasApiKey(await (window as any).aistudio.hasSelectedApiKey());
            } else {
                setHasApiKey(true); // Dev fallback
            }
        };
        checkKey();
    }, []);

    useEffect(() => {
        if (currentView === 'feed') {
            getVideos().then(videos => {
                setFeedVideos(videos);
                setInitialVideoId(null);
            });
        }
    }, [currentView]);

    useEffect(() => {
        setParsedLyrics(parseLrc(lrcContent));
    }, [lrcContent]);

    // Image Generation Queue (unchanged logic)
    useEffect(() => {
        const processQueue = async () => {
            const pendingIndex = scenes.findIndex(s => s.status === 'pending');
            if (pendingIndex === -1) return;

            const scene = scenes[pendingIndex];
            setScenes(prev => {
                const next = [...prev];
                next[pendingIndex] = { ...scene, status: 'generating' };
                return next;
            });

            try {
                const imageUrl = await generateBackgroundImage(scene.prompt, aspectRatio);
                setScenes(prev => {
                    const next = [...prev];
                    next[pendingIndex] = { ...scene, imageUrl, status: 'completed' };
                    return next;
                });
            } catch (err) {
                console.error(`Failed scene ${pendingIndex}`, err);
                setScenes(prev => {
                    const next = [...prev];
                    next[pendingIndex] = { ...scene, status: 'error' };
                    return next;
                });
            }
        };

        const isGenerating = scenes.some(s => s.status === 'generating');
        if (!isGenerating && scenes.length > 0) processQueue();
    }, [scenes, aspectRatio]);

    // --- Handlers ---

    const handleSelectKey = async () => {
        if ((window as any).aistudio) {
            await (window as any).aistudio.openSelectKey();
            setHasApiKey(true);
        }
    };

    const handleNavigate = (view: AppView) => {
        // Protect restricted routes
        if ((view === 'create' || view === 'profile') && !currentUser) {
            // For profile, allow viewing other users, but "profile" tab usually implies "My Profile"
            // If viewing own profile via tab:
            if (view === 'profile') {
                // Determine if this is a navigation click (My Profile) or handleUserClick (Public Profile)
                // Navigation click passes 'profile'.
                // If not logged in, show auth modal
                if (!currentUser) {
                    setIsAuthModalOpen(true);
                    return;
                }
                setProfileUserId(currentUser.id);
            } else if (view === 'create') {
                if (!currentUser) {
                    setIsAuthModalOpen(true);
                    return;
                }
            }
        }

        if (view === 'profile' && currentUser) {
            setProfileUserId(currentUser.id);
        }
        setCurrentView(view);
        // Reset create mode when leaving
        if (view !== 'create') {
            setCurrentStep('upload');
        }
    };

    const handleUserClick = (userId: string) => {
        setProfileUserId(userId);
        setCurrentView('profile');
    };

    const handleBackFromProfile = () => {
        setCurrentView('feed');
        setProfileUserId(null);
    };

    const handleBackFromDiscovery = () => {
        setCurrentView('discovery');
    };

    const handleVideoClick = async (video: KaraokeVideo) => {
        // When clicking a video on profile, switch to feed view but with user's videos
        const videos = await getUserVideos(video.userId);
        setFeedVideos(videos);
        setInitialVideoId(video.id);
        setCurrentView('user_feed');
    };

    const handleDiscoveryVideoClick = async (video: KaraokeVideo) => {
        // When clicking a video on discovery, switch to feed with ALL videos (implied) or just that one?
        // Let's assume we want to see that video in context of "feed" but maybe just that specific video for now?
        // Or better: load the feed but start at that video.
        // Since getVideos() returns everything, we can just use the main feed but jump to index.
        const videos = await getVideos();
        setFeedVideos(videos);
        setInitialVideoId(video.id);
        setCurrentView('user_feed'); // Re-using user_feed view logic for "Single Context" feed for now, or add 'discovery_feed'
        // Actually, 'user_feed' logic allows going back. Let's reuse it but with a "Back to Discovery" context if possible.
        // For simplicity: reuse user_feed logic but set onBack to go to discovery.
    };

    const handleBackFromUserFeed = () => {
        setCurrentView('profile'); // Go back to profile
    };

    const startProcessing = async (file: File) => {
        try {
            if (file.size > 25 * 1024 * 1024) throw new Error("File too large (>25MB)");
            const base64Data = extractBase64Data(await fileToBase64(file));

            setProcessingStatus({ lyrics: 'loading', storyboard: 'loading' });

            const [lyricsRes, storyboardRes] = await Promise.allSettled([
                generateLrcFromAudio(base64Data, file.type),
                generateStoryboardFromAudio(base64Data, file.type, selectedStyle)
            ]);

            if (lyricsRes.status === 'fulfilled') {
                setLrcContent(lyricsRes.value);
                setProcessingStatus(p => ({ ...p, lyrics: 'success' }));
            } else {
                setLrcContent("[00:00.00] (Generation failed)");
                setProcessingStatus(p => ({ ...p, lyrics: 'error' }));
            }

            if (storyboardRes.status === 'fulfilled') {
                const raw = storyboardRes.value;
                const validScenes = (Array.isArray(raw) && raw.length) ? raw : [{ time: 0, description: "Start", prompt: `Abstract ${selectedStyle}` }];

                setScenes(validScenes.map((s: any, i: number) => ({
                    id: `scene-${i}`,
                    time: s.time || (i * 15),
                    description: s.description || `Scene ${i + 1}`,
                    prompt: s.prompt || "Abstract",
                    imageUrl: null,
                    status: 'pending'
                })));
                setProcessingStatus(p => ({ ...p, storyboard: 'success' }));
                setTimeout(() => setCurrentStep('studio'), 800);
            } else {
                throw new Error("Storyboard generation failed");
            }
        } catch (err: any) {
            setErrorMsg(err.message);
            setProcessingStatus({ lyrics: 'error', storyboard: 'error' });
        }
    };

    const handleUpload = async (e: React.ChangeEvent<HTMLInputElement>) => {
        if (!e.target.files?.[0]) return;
        const file = e.target.files[0];
        setAudioFile(file);
        setAudioSrc(URL.createObjectURL(file));
        seek(0);
        setLrcContent("");
        setScenes([]);
        setCurrentStep('processing');
        await startProcessing(file);
    };

    // ... inside AppContent ...

    const handlePublish = async () => {
        // Add video to feed
        if (audioFile && parsedLyrics.length > 0 && currentUser) {
            try {
                // Upload audio to specific path for user
                const downloadUrl = await uploadAudio(audioFile, currentUser.id);

                // Upload scene images
                const processedScenes = await Promise.all(scenes.map(async (scene) => {
                    if (scene.imageUrl && scene.imageUrl.startsWith('data:')) {
                        try {
                            const imageUrl = await uploadImageFromUrl(scene.imageUrl, currentUser.id);
                            return { ...scene, imageUrl };
                        } catch (err) {
                            console.error(`Failed to upload image for scene ${scene.id}`, err);
                            return scene; // Keep original (broken) URL or handle differently
                        }
                    }
                    return scene;
                }));

                await addVideo({
                    userId: currentUser.id,
                    user: currentUser,
                    audioUrl: downloadUrl, // Use the persistent URL
                    thumbnailUrl: processedScenes.length > 0 ? processedScenes[0].imageUrl : null,
                    title: audioFile.name.replace(/\.[^/.]+$/, ''),
                    lyrics: parsedLyrics,
                    scenes: processedScenes,
                    duration: duration || 30,
                    genre: 'Pop' // Default genre for now
                });

                // Reset and go to feed
                setCurrentStep('upload');
                setAudioSrc(null);
                setAudioFile(null);
                setLrcContent('');
                setScenes([]);
                handleNavigate('feed');
            } catch (error) {
                console.error("Failed to publish video:", error);
                setErrorMsg("Failed to upload video. Please try again.");
            }
        } else if (!currentUser) {
            setIsAuthModalOpen(true);
        }
    };

    // Removed recording logic as it's not core to the refactor, but kept structure if needed later

    // --- Render Helpers ---

    const canvasW = aspectRatio === '16:9' ? 1920 : 1080;
    const canvasH = aspectRatio === '16:9' ? 1080 : 1920;

    if (!hasApiKey) return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-white p-6 text-center">
            <Key className="w-12 h-12 text-indigo-400 mb-6" />
            <h1 className="text-3xl font-bold mb-4">Access Required</h1>
            <button onClick={handleSelectKey} className="bg-indigo-600 px-8 py-3 rounded-lg font-bold">Connect Google AI Studio</button>
        </div>
    );

    // Render Create Mode
    const renderCreateMode = () => (
        <div className="creator-container">
            <audio ref={audioRef} src={audioSrc || undefined} crossOrigin="anonymous" />

            {currentStep === 'upload' && (
                <div className="flex flex-col items-center justify-center flex-1 p-6 animate-fade-in">
                    <div className="text-center mb-8">
                        <h1 className="text-4xl font-black text-transparent bg-clip-text bg-gradient-to-r from-indigo-200 via-white to-indigo-200 tracking-tighter mb-2">Create</h1>
                        <p className="text-slate-400">Upload a song to create a karaoke video</p>
                    </div>

                    <div className="w-full max-w-sm space-y-6">
                        <div>
                            <div className="flex items-center gap-2 mb-3 text-slate-300 font-medium px-1">
                                <Palette className="w-4 h-4" /><span>Visual Style</span>
                            </div>
                            <div className="grid grid-cols-2 gap-2">
                                {ART_STYLES.slice(0, 6).map(style => (
                                    <button
                                        key={style}
                                        onClick={() => setSelectedStyle(style)}
                                        className={`px-3 py-2 rounded-lg border text-sm font-medium transition-all ${selectedStyle === style ? 'bg-indigo-600 border-indigo-500 text-white' : 'bg-slate-900 border-slate-800 text-slate-400'}`}
                                    >
                                        {style}
                                    </button>
                                ))}
                            </div>
                        </div>

                        <label className="group relative cursor-pointer block">
                            <input type="file" accept="audio/*" onChange={handleUpload} className="hidden" />
                            <div className="bg-slate-900 border-2 border-dashed border-slate-700 hover:border-indigo-500 rounded-2xl flex flex-col items-center justify-center gap-3 p-8 transition-all">
                                <Upload className="w-10 h-10 text-indigo-400" />
                                <span className="text-slate-200 font-medium">Upload Song</span>
                                <span className="text-slate-500 text-sm">MP3, WAV, M4A up to 25MB</span>
                            </div>
                        </label>
                    </div>
                </div>
            )}

            {currentStep === 'processing' && (
                <div className="flex flex-col items-center justify-center flex-1 p-6">
                    <Loader2 className="w-12 h-12 text-indigo-500 animate-spin mb-6" />
                    <h2 className="text-xl font-bold text-white mb-6">Creating Experience...</h2>
                    <div className="w-full max-w-sm space-y-3">
                        <div className="bg-slate-900 border border-slate-800 p-4 rounded-lg flex justify-between text-slate-300">
                            <span>Lyrics</span>
                            {processingStatus.lyrics === 'loading' ? <Loader2 className="animate-spin w-5 h-5" /> : <CheckCircle2 className="text-emerald-500 w-5 h-5" />}
                        </div>
                        <div className="bg-slate-900 border border-slate-800 p-4 rounded-lg flex justify-between text-slate-300">
                            <span>Visuals</span>
                            {processingStatus.storyboard === 'loading' ? <Loader2 className="animate-spin w-5 h-5" /> : <CheckCircle2 className="text-emerald-500 w-5 h-5" />}
                        </div>
                    </div>
                </div>
            )}

            {(currentStep === 'studio' || currentStep === 'export') && (
                <div className="flex flex-col flex-1 overflow-hidden">
                    {/* Header */}
                    <div className="h-14 border-b border-slate-800 flex items-center justify-between px-4 bg-slate-900/50">
                        <button onClick={() => setCurrentStep('upload')} className="text-sm text-slate-500 hover:text-white flex gap-2">
                            <ArrowLeft className="w-4 h-4" />Back
                        </button>
                        <button onClick={handlePublish} className="bg-indigo-600 text-white px-4 py-1.5 rounded-lg text-sm font-medium">
                            Publish
                        </button>
                    </div>

                    {/* Preview */}
                    <div className="flex-1 p-4 bg-black flex items-center justify-center">
                        <div className="relative overflow-hidden shadow-2xl ring-1 ring-slate-800 bg-slate-900 aspect-[9/16] h-full max-h-full rounded-lg">
                            <VisualizerCanvas
                                ref={visualizerRef}
                                lyrics={parsedLyrics}
                                scenes={scenes}
                                currentTime={currentTime}
                                width={canvasW}
                                height={canvasH}
                                isPlaying={isPlaying}
                                analyser={analyser}
                            />
                        </div>
                    </div>

                    {/* Controls */}
                    <div className="h-20 bg-slate-900 border-t border-slate-800 flex items-center px-4 gap-4">
                        <button onClick={togglePlay} className="w-12 h-12 bg-white text-black rounded-full flex items-center justify-center shrink-0">
                            {isPlaying ? <Pause className="w-5 h-5" /> : <Play className="ml-1 w-5 h-5" />}
                        </button>
                        <div className="flex-1 flex flex-col gap-2">
                            <div className="flex justify-between text-xs font-mono text-slate-400">
                                <span>{formatTime(currentTime)}</span>
                                <span>{formatTime(duration)}</span>
                            </div>
                            <input
                                type="range"
                                min="0"
                                max={duration || 100}
                                value={currentTime}
                                onChange={(e) => seek(parseFloat(e.target.value))}
                                className="w-full h-2 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                            />
                        </div>
                    </div>
                </div>
            )}
        </div>
    );

    return (
        <div className="app-container">
            {errorMsg && (
                <div className="fixed top-4 left-4 right-4 z-[100] bg-red-500 text-white px-4 py-3 rounded-lg shadow-2xl flex items-center gap-3 max-w-md mx-auto">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <span className="flex-1 text-sm">{errorMsg}</span>
                    <button onClick={() => setErrorMsg(null)} className="opacity-50 hover:opacity-100">✕</button>
                </div>
            )}

            <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />

            {/* Main Content */}
            {currentView === 'feed' && (
                <Feed
                    videos={feedVideos}
                    onUserClick={handleUserClick}
                />
            )}

            {currentView === 'user_feed' && (
                <Feed
                    videos={feedVideos}
                    initialVideoId={initialVideoId}
                    onUserClick={handleUserClick}
                    onBack={() => setCurrentView('discovery')} // Basic back functionality, could ideally remember previous view
                />
            )}

            {currentView === 'discovery' && (
                <DiscoveryPage
                    onVideoClick={handleDiscoveryVideoClick}
                />
            )}

            {currentView === 'profile' && profileUserId && (
                <ProfilePage
                    userId={profileUserId}
                    onBack={handleBackFromProfile}
                    onVideoClick={handleVideoClick}
                />
            )}

            {currentView === 'create' && renderCreateMode()}

            {/* Navigation */}
            <Navigation
                currentView={currentView === 'user_feed' ? 'feed' : currentView}
                onNavigate={handleNavigate}
            />
        </div>
    );
};

const App: React.FC = () => {
    return (
        <AuthProvider>
            <AppContent />
        </AuthProvider>
    );
};

export default App;
