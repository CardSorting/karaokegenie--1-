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
import { getVideos, getUserVideos } from './services/dataService';
import { AppView, KaraokeVideo } from './types';

const AppContent: React.FC = () => {
    const { currentUser } = useAuth();
    const [isAuthModalOpen, setIsAuthModalOpen] = useState(false);
    const [hasApiKey, setHasApiKey] = useState(false);

    // Main app view state
    const [currentView, setCurrentView] = useState<AppView | 'user_feed'>('feed');
    const [profileUserId, setProfileUserId] = useState<string | null>(null);
    const [feedVideos, setFeedVideos] = useState<KaraokeVideo[]>([]);
    const [initialVideoId, setInitialVideoId] = useState<string | null>(null);
    const [errorMsg, setErrorMsg] = useState<string | null>(null);

    // Initial Checks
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

    // Load Feed
    useEffect(() => {
        if (currentView === 'feed') {
            getVideos().then(videos => {
                setFeedVideos(videos);
                setInitialVideoId(null);
            });
        }
    }, [currentView]);

    const handleSelectKey = async () => {
        if ((window as any).aistudio) {
            await (window as any).aistudio.openSelectKey();
            setHasApiKey(true);
        }
    };

    const handleNavigate = (view: AppView) => {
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
        const videos = await getVideos();
        setFeedVideos(videos);
        setInitialVideoId(video.id);
        setCurrentView('user_feed');
    };

    const handleVideoClick = async (video: KaraokeVideo) => {
        const videos = await getUserVideos(video.userId);
        setFeedVideos(videos);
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
                        onBack={() => setCurrentView('discovery')}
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

                {currentView === 'create' && (
                    <CreateStudio
                        onBack={() => setCurrentView('feed')}
                        onPublishSuccess={() => handleNavigate('feed')}
                        onAuthRequest={() => setIsAuthModalOpen(true)}
                    />
                )}

                {currentView === 'pricing' && (
                    <PricingPage onBack={() => handleNavigate('feed')} />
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
