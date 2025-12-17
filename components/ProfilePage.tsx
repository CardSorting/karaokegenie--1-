import React, { useState, useEffect } from 'react';
import { ArrowLeft, Eye, User as UserIcon, Grid3X3, Image as ImageIcon, Bookmark, Crown, Settings } from 'lucide-react';
import { User, KaraokeVideo } from '../types';
import { getUser, getUserVideos, formatViewCount, getBookmarkedVideos } from '../services/dataService';
import { useAuth } from '../contexts/AuthContext';
import SubscriptionManagement from './SubscriptionManagement';

interface ProfilePageProps {
    userId: string;
    onBack: () => void;
    onVideoClick: (video: KaraokeVideo) => void;
}

const ProfilePage: React.FC<ProfilePageProps> = ({ userId, onBack, onVideoClick }) => {
    const { currentUser } = useAuth();
    const [user, setUser] = useState<User | null>(null);
    const [videos, setVideos] = useState<KaraokeVideo[]>([]);
    const [bookmarkedVideos, setBookmarkedVideos] = useState<KaraokeVideo[]>([]);
    const [activeTab, setActiveTab] = useState<'videos' | 'images' | 'bookmarks' | 'subscription'>('videos');
    const [showSubscription, setShowSubscription] = useState(false);

    useEffect(() => {
        const loadData = async () => {
            const userData = await getUser(userId);
            if (userData) {
                setUser(userData);
                const userVideos = await getUserVideos(userId);
                setVideos(userVideos);

                // If viewing own profile, also load bookmarks
                if (currentUser && currentUser.id === userId) {
                    const bookmarks = await getBookmarkedVideos(userId);
                    setBookmarkedVideos(bookmarks);
                }
            }
        };
        loadData();
    }, [userId, currentUser]);

    if (!user) {
        return (
            <div className="h-full flex items-center justify-center text-white/60">
                <p>User not found</p>
            </div>
        );
    }

    const isCurrentUser = currentUser?.id === user.id;
    const totalViews = videos.reduce((sum, v) => sum + v.viewCount, 0);

    // Filter scenes for Images tab
    const allImages = videos.flatMap(v => v.scenes)
        .filter(s => s.imageUrl)
        .map(s => s.imageUrl as string);

    return (
        <div className="h-full flex flex-col bg-slate-950 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950 sticky top-0 z-10">
                <button
                    onClick={onBack}
                    className="p-2 hover:bg-slate-800 rounded-full transition-colors"
                >
                    <ArrowLeft className="w-5 h-5 text-white" />
                </button>
                <h1 className="text-white font-bold">@{user.username}</h1>
                <div className="w-9" /> {/* Spacer for alignment */}
            </div>

            <div className="flex-1 overflow-y-auto">
                {/* Profile Info */}
                <div className="p-6 text-center border-b border-slate-800">
                    {/* Avatar */}
                    <div className="w-24 h-24 mx-auto mb-4 rounded-full bg-gradient-to-br from-indigo-500 to-purple-600 flex items-center justify-center">
                        {user.avatarUrl ? (
                            <img src={user.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                        ) : (
                            <UserIcon className="w-12 h-12 text-white" />
                        )}
                    </div>

                    {/* Name */}
                    <h2 className="text-white text-xl font-bold mb-1">{user.displayName}</h2>
                    <p className="text-slate-400 text-sm mb-4">@{user.username}</p>

                    {/* Stats */}
                    <div className="flex justify-center gap-8 mb-4">
                        <div className="text-center">
                            <p className="text-white text-xl font-bold">{videos.length}</p>
                            <p className="text-slate-400 text-sm">Videos</p>
                        </div>
                        <div className="text-center">
                            <p className="text-white text-xl font-bold">{formatViewCount(totalViews)}</p>
                            <p className="text-slate-400 text-sm">Total Views</p>
                        </div>
                    </div>

                    {/* Bio */}
                    <p className="text-slate-300 text-sm">{user.bio}</p>
                </div>

                {/* Tabs */}
                <div className="flex items-center border-b border-slate-800 sticky top-0 bg-slate-950 z-[5]">
                    <button
                        onClick={() => setActiveTab('videos')}
                        className={`flex-1 p-3 flex justify-center items-center gap-2 transition-colors ${activeTab === 'videos' ? 'text-white border-b-2 border-white' : 'text-slate-500 hover:text-white'}`}
                    >
                        <Grid3X3 className="w-5 h-5" />
                    </button>
                    <button
                        onClick={() => setActiveTab('images')}
                        className={`flex-1 p-3 flex justify-center items-center gap-2 transition-colors ${activeTab === 'images' ? 'text-white border-b-2 border-white' : 'text-slate-500 hover:text-white'}`}
                    >
                        <ImageIcon className="w-5 h-5" />
                    </button>
                    {isCurrentUser && (
                        <>
                            <button
                                onClick={() => setActiveTab('bookmarks')}
                                className={`flex-1 p-3 flex justify-center items-center gap-2 transition-colors ${activeTab === 'bookmarks' ? 'text-white border-b-2 border-white' : 'text-slate-500 hover:text-white'}`}
                            >
                                <Bookmark className="w-5 h-5" />
                            </button>
                            <button
                                onClick={() => setActiveTab('subscription')}
                                className={`flex-1 p-3 flex justify-center items-center gap-2 transition-colors ${activeTab === 'subscription' ? 'text-white border-b-2 border-white' : 'text-slate-500 hover:text-white'}`}
                            >
                                <Crown className="w-5 h-5" />
                            </button>
                        </>
                    )}
                </div>

                {/* Content Grid */}
                <div className="p-1 min-h-[50vh]">
                    {activeTab === 'videos' && (
                        videos.length === 0 ? (
                            <div className="flex items-center justify-center h-40 text-slate-500">
                                <p>{isCurrentUser ? "You haven't created any videos yet" : "No videos yet"}</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-0.5">
                                {videos.map(video => (
                                    <div
                                        key={video.id}
                                        className="aspect-[9/16] relative cursor-pointer group overflow-hidden bg-slate-900"
                                        onClick={() => onVideoClick(video)}
                                    >
                                        <div
                                            className="absolute inset-0 transition-transform group-hover:scale-105"
                                            style={{
                                                background: `linear-gradient(135deg, ${getGradient(video.id)[0]} 0%, ${getGradient(video.id)[1]} 100%)`,
                                            }}
                                        />
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                                        <div className="absolute bottom-1 left-1 flex items-center gap-1 text-white text-[10px] font-medium drop-shadow-md">
                                            <Eye className="w-3 h-3" />
                                            <span>{formatViewCount(video.viewCount)}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    )}

                    {activeTab === 'images' && (
                        allImages.length === 0 ? (
                            <div className="flex items-center justify-center h-40 text-slate-500">
                                <p>No images generated yet</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-0.5">
                                {allImages.map((src, i) => (
                                    <div key={i} className="aspect-square relative cursor-pointer group overflow-hidden bg-slate-900">
                                        <img src={src} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-105" />
                                    </div>
                                ))}
                            </div>
                        )
                    )}

                    {activeTab === 'bookmarks' && (
                        bookmarkedVideos.length === 0 ? (
                            <div className="flex items-center justify-center h-40 text-slate-500">
                                <p>No bookmarks yet</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 md:grid-cols-4 lg:grid-cols-5 xl:grid-cols-6 gap-0.5">
                                {bookmarkedVideos.map(video => (
                                    <div
                                        key={video.id}
                                        className="aspect-[9/16] relative cursor-pointer group overflow-hidden bg-slate-900"
                                        onClick={() => onVideoClick(video)}
                                    >
                                        <div
                                            className="absolute inset-0 transition-transform group-hover:scale-105"
                                            style={{
                                                background: `linear-gradient(135deg, ${getGradient(video.id)[0]} 0%, ${getGradient(video.id)[1]} 100%)`,
                                            }}
                                        />
                                        <div className="absolute inset-0 bg-black/0 group-hover:bg-black/20 transition-colors" />
                                        <div className="absolute bottom-1 left-1 flex items-center gap-1 text-white text-[10px] font-medium drop-shadow-md">
                                            <Eye className="w-3 h-3" />
                                            <span>{formatViewCount(video.viewCount)}</span>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    )}

                    {activeTab === 'subscription' && isCurrentUser && (
                        <div className="p-4">
                            <SubscriptionManagement />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

// Helper to get gradient colors
const getGradient = (id: string): [string, string] => {
    const gradients: [string, string][] = [
        ['#667eea', '#764ba2'],
        ['#f093fb', '#f5576c'],
        ['#4facfe', '#00f2fe'],
        ['#43e97b', '#38f9d7'],
        ['#fa709a', '#fee140'],
        ['#a18cd1', '#fbc2eb'],
    ];
    // Simple hash to pick a gradient
    let hash = 0;
    for (let i = 0; i < id.length; i++) {
        hash = id.charCodeAt(i) + ((hash << 5) - hash);
    }
    const index = Math.abs(hash) % gradients.length;
    return gradients[index];
};

export default ProfilePage;
