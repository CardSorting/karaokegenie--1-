import React, { useState, useEffect } from 'react';
import {
    AlertCircle, Key
} from 'lucide-react';

import Feed from './components/Feed';
import ProfilePage from './components/ProfilePage';
import Navigation from './components/Navigation';
import DiscoveryPage from './components/DiscoveryPage';
import AuthModal from './components/AuthModal';
import PricingPage from './components/PricingPage';
import CreateStudio from './components/CreateStudio'; // Import new component

import { AuthProvider, useAuth } from './contexts/AuthContext';
import { useVideoFeed } from './hooks/useVideoFeed';
import { getVideos, getUserVideos } from './services/data/dataService';
import { AppView, KaraokeVideo } from './types';

const AppContent: React.FC = () => {
    const { currentUser } = useAuth();
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [hasApiKey, setHasApiKey] = useState(false);

    // Main infinite feed hook
    const mainFeed = useVideoFeed('All');

    // Main app view state
    const [currentView, setCurrentView] = useState<AppView | 'user_feed'>('feed');
    const [profileUserId, setProfileUserId] = useState<string | null>(null);

    // For user profiles or static lists
    const [staticVideos, setStaticVideos] = useState<KaraokeVideo[]>([]);

    const [initialVideoId, setInitialVideoId] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Initial Checks
    useEffect(() => {
        const checkKey = async () => {
            // ...
            if ((window as any).aistudio) {
                setHasApiKey(await (window as any).aistudio.hasSelectedApiKey());
            } else {
                setHasApiKey(true); // Dev fallback
            }
        };
        checkKey();
    }, []);

    // We no longer need the useEffect to load feed videos here, the hook manages it.

    const handleSelectKey = async () => {
        if ((window as any).aistudio) {
            await (window as any).aistudio.openSelectKey();
            setHasApiKey(true);
        }
    };

    const handleNavigate = (view: AppView) => {
        // ... same logic ...
        if ((view === 'create' || view === 'profile') && !currentUser) {
            if (view === 'profile') {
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
    };

    const handleUserClick = (userId: string) => {
        setProfileUserId(userId);
        setCurrentView('profile');
    };

    const handleBackFromProfile = () => {
        setCurrentView('feed');
        setProfileUserId(null);
    };

    const handleDiscoveryVideoClick = async (video: KaraokeVideo) => {
        // Since we don't have a paginated discovery backend yet, we fetch all (or just 10)
        // For now, let's just make a static list of "Simulated Discovery"
        const videos = await getVideos(); // Fallback to fetching new batch
        setStaticVideos(videos.videos); // Note: getVideos now returns { videos, lastVisible }
        setInitialVideoId(video.id);
        setCurrentView('user_feed');
    };

    const handleVideoClick = async (video: KaraokeVideo) => {
        const videos = await getUserVideos(video.userId);
        setStaticVideos(videos);
        setInitialVideoId(video.id);
        setCurrentView('user_feed');
    };

    if (!hasApiKey) return (
        <div className="flex flex-col items-center justify-center min-h-screen bg-slate-950 text-white p-6 text-center">
            <Key className="w-12 h-12 text-indigo-400 mb-6" />
            <h1 className="text-3xl font-bold mb-4">Access Required</h1>
            <button onClick={handleSelectKey} className="bg-indigo-600 px-8 py-3 rounded-lg font-bold">Connect Google AI Studio</button>
        </div>
    );

    return (
        <div className="h-dvh flex flex-col-reverse w-full mx-auto bg-slate-950 relative md:flex-row md:max-w-7xl md:overflow-hidden">
            {errorMsg && (
                <div className="fixed top-4 left-4 right-4 z-[100] bg-red-500 text-white px-4 py-3 rounded-lg shadow-2xl flex items-center gap-3 max-w-md mx-auto animate-slide-down">
                    <AlertCircle className="w-5 h-5 shrink-0" />
                    <span className="flex-1 text-sm font-medium">{errorMsg}</span>
                    <button onClick={() => setErrorMsg(null)} className="opacity-70 hover:opacity-100 transition-opacity">✕</button>
                </div>
            )}

            <AuthModal isOpen={isAuthModalOpen} onClose={() => setIsAuthModalOpen(false)} />

            <Navigation
                currentView={currentView === 'user_feed' ? 'feed' : currentView}
                onNavigate={handleNavigate}
            />

            <main className="flex-1 relative w-full h-full overflow-hidden bg-slate-950">
                {currentView === 'feed' && (
                    <div className="h-full w-full animate-fade-in">
                        <Feed
                            videos={mainFeed.videos}
                            loading={mainFeed.loading}
                            onUserClick={handleUserClick}
                            loadMore={mainFeed.loadMore}
                            hasMore={mainFeed.hasMore}
                        />
                    </div>
                )}

                {currentView === 'user_feed' && (
                    <div className="h-full w-full animate-fade-in">
                        <Feed
                            videos={staticVideos}
                            initialVideoId={initialVideoId}
                            onUserClick={handleUserClick}
                            onBack={() => setCurrentView('discovery')}
                        />
                    </div>
                )}

                {currentView === 'discovery' && (
                    <div className="h-full w-full animate-slide-up">
                        <DiscoveryPage
                            onVideoClick={handleDiscoveryVideoClick}
                            onUserClick={handleUserClick}
                        />
                    </div>
                )}

                {currentView === 'profile' && profileUserId && (
                    <div className="h-full w-full animate-fade-in">
                        <ProfilePage
                            userId={profileUserId}
                            onBack={handleBackFromProfile}
                            onVideoClick={handleVideoClick}
                        />
                    </div>
                )}

                {currentView === 'create' && (
                    <div className="h-full w-full animate-slide-up">
                        <CreateStudio
                            onBack={() => setCurrentView('feed')}
                            onPublishSuccess={() => handleNavigate('feed')}
                            onAuthRequest={() => setIsAuthModalOpen(true)}
                        />
                    </div>
                )}

                {currentView === 'pricing' && (
                    <div className="h-full w-full animate-scale-in">
                        <PricingPage onBack={() => handleNavigate('feed')} />
                    </div>
                )}
            </main>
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
