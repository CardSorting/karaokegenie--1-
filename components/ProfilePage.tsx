import React, { useState } from 'react';
import { ArrowLeft, Eye, User as UserIcon, Grid3X3, Image as ImageIcon, Bookmark, Crown } from 'lucide-react';
import { KaraokeVideo } from '../types';
import { formatViewCount } from '../services/data/dataService';
import { useAuth } from '../contexts/AuthContext';
import { getGradient } from '../utils/styleUtils';
import { useProfileData } from '../hooks/useProfileData';
import SubscriptionManagement from './SubscriptionManagement';
import EditProfileModal from './EditProfileModal';

interface ProfilePageProps {
    userId: string;
    onBack: () => void;
    onVideoClick: (video: KaraokeVideo) => void;
}

const ProfilePage: React.FC<ProfilePageProps> = ({ userId, onBack, onVideoClick }) => {
    const { currentUser } = useAuth();
    const { user, videos, bookmarkedVideos, loading, refreshProfile } = useProfileData(userId);
    const [activeTab, setActiveTab] = useState<'videos' | 'images' | 'bookmarks' | 'subscription'>('videos');
    const [isEditModalOpen, setIsEditModalOpen] = useState(false);

    if (loading) {
        return (
            <div className="h-full flex flex-col items-center justify-center bg-slate-950 gap-4">
                <div className="w-12 h-12 rounded-2xl border-2 border-indigo-500/20 border-t-indigo-500 animate-spin" />
                <p className="text-[10px] font-black tracking-[0.2em] text-indigo-400 uppercase">Synchronizing</p>
            </div>
        );
    }

    if (!user) {
        return (
            <div className="h-full flex items-center justify-center bg-slate-950 text-white/40">
                <p className="text-xs font-black tracking-widest uppercase">Artist not found</p>
            </div>
        );
    }

    const isCurrentUser = currentUser?.id === user.id;
    const totalViews = videos.reduce((sum, v) => sum + v.viewCount, 0);

    const allImages = videos.flatMap(v => v.scenes)
        .filter(s => s.imageUrl)
        .map(s => s.imageUrl as string);

    return (
        <div className="h-full bg-slate-950 overflow-y-auto animate-fade-in custom-scrollbar">
            <div className="max-w-4xl mx-auto px-4 sm:px-6 py-8 md:py-12">
                {/* TikTok Style Header */}
                <div className="flex flex-col space-y-6 mb-12">
                    <div className="flex items-center gap-5 md:gap-8">
                        {/* Avatar */}
                        <div className="relative shrink-0">
                            <div className="w-24 h-24 md:w-28 md:h-28 rounded-full bg-gradient-premium p-1">
                                <div className="w-full h-full rounded-full bg-slate-950 p-1">
                                    {user.avatarUrl ? (
                                        <img src={user.avatarUrl} alt="" className="w-full h-full rounded-full object-cover" />
                                    ) : (
                                        <div className="w-full h-full bg-slate-900 flex items-center justify-center rounded-full">
                                            <UserIcon className="w-10 h-10 text-slate-500" />
                                        </div>
                                    )}
                                </div>
                            </div>
                            {isCurrentUser && (
                                <div className="absolute bottom-0 right-0 bg-indigo-500 p-1.5 rounded-full border-2 border-slate-950">
                                    <Crown className="w-3 h-3 text-white" />
                                </div>
                            )}
                        </div>

                        {/* Name and Handle */}
                        <div className="flex-1 min-w-0">
                            <h2 className="text-xl md:text-2xl font-black text-white truncate mb-1">
                                {user.displayName}
                            </h2>
                            <p className="text-sm md:text-base font-bold text-slate-400">@{user.username}</p>

                            {isCurrentUser && (
                                <button
                                    onClick={() => setIsEditModalOpen(true)}
                                    className="mt-3 px-6 py-1.5 rounded-md bg-white/10 hover:bg-white/15 text-white text-sm font-black transition-colors border border-white/5"
                                >
                                    Edit profile
                                </button>
                            )}
                        </div>
                    </div>

                    {/* Stats Row */}
                    <div className="flex gap-6 md:gap-8 border-y border-white/5 py-4">
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-lg font-black text-white">{videos.length}</span>
                            <span className="text-sm font-medium text-slate-500">Creations</span>
                        </div>
                        <div className="flex items-baseline gap-1.5">
                            <span className="text-lg font-black text-white">{formatViewCount(totalViews)}</span>
                            <span className="text-sm font-medium text-slate-500">Reach</span>
                        </div>
                    </div>

                    {/* Bio */}
                    {user.bio ? (
                        <p className="text-sm md:text-base font-medium text-white/90 leading-relaxed max-w-xl">
                            {user.bio}
                        </p>
                    ) : (
                        <p className="text-sm text-slate-500 italic">No bio yet.</p>
                    )}
                </div>

                {/* TikTok Style Tabs */}
                <div className="flex border-b border-white/5 mb-6">
                    {[
                        { id: 'videos', icon: Grid3X3, label: 'Videos' },
                        { id: 'images', icon: ImageIcon, label: 'Art' },
                        { id: 'bookmarks', icon: Bookmark, label: 'Saved', hidden: !isCurrentUser },
                        { id: 'subscription', icon: Crown, label: 'Billing', hidden: !isCurrentUser }
                    ].filter(t => !t.hidden).map(tab => (
                        <button
                            key={tab.id}
                            onClick={() => setActiveTab(tab.id as any)}
                            className={`flex items-center gap-2 px-6 py-3 transition-all relative group`}
                        >
                            <span className={`text-base font-black transition-colors ${activeTab === tab.id ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'}`}>
                                {tab.label}
                            </span>
                            {activeTab === tab.id && (
                                <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-white" />
                            )}
                        </button>
                    ))}
                </div>

                {/* Content Area */}
                <div className="min-h-[40vh]">
                    {activeTab === 'videos' && (
                        videos.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
                                <div className="w-16 h-16 rounded-full bg-slate-900 flex items-center justify-center border border-white/5">
                                    <Grid3X3 className="w-6 h-6 text-slate-700" />
                                </div>
                                <p className="text-xs font-black text-slate-600 tracking-widest uppercase">
                                    {isCurrentUser ? "Your creative journey starts here" : "No creations yet"}
                                </p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-0.5 md:gap-1">
                                {videos.map(video => (
                                    <div
                                        key={video.id}
                                        className="relative aspect-[3/4] overflow-hidden cursor-pointer bg-slate-900"
                                        onClick={() => onVideoClick(video)}
                                    >
                                        <div
                                            className="absolute inset-0 bg-gradient-to-br opacity-60"
                                            style={{
                                                background: `linear-gradient(135deg, ${getGradient(video.id)[0]} 0%, ${getGradient(video.id)[1]} 100%)`,
                                            }}
                                        />
                                        <div className="absolute inset-x-0 bottom-0 p-2 bg-gradient-to-t from-black/60 to-transparent">
                                            <div className="flex items-center gap-1">
                                                <Eye className="w-3 h-3 text-white" />
                                                <span className="text-[11px] font-bold text-white">{formatViewCount(video.viewCount)}</span>
                                            </div>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    )}

                    {activeTab === 'images' && (
                        allImages.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
                                <ImageIcon className="w-8 h-8 text-slate-700" />
                                <p className="text-xs font-black text-slate-600 tracking-widest uppercase">Gallery Empty</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-0.5 md:gap-1">
                                {allImages.map((src, i) => (
                                    <div key={i} className="relative aspect-square overflow-hidden cursor-pointer bg-slate-900 group">
                                        <img src={src} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-105 duration-500" />
                                        <div className="absolute inset-0 bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity" />
                                    </div>
                                ))}
                            </div>
                        )
                    )}

                    {activeTab === 'bookmarks' && (
                        bookmarkedVideos.length === 0 ? (
                            <div className="flex flex-col items-center justify-center py-24 text-center space-y-4">
                                <Bookmark className="w-8 h-8 text-slate-700" />
                                <p className="text-xs font-black text-slate-600 tracking-widest uppercase">Nothing saved</p>
                            </div>
                        ) : (
                            <div className="grid grid-cols-3 sm:grid-cols-4 md:grid-cols-5 lg:grid-cols-6 gap-0.5 md:gap-1">
                                {bookmarkedVideos.map(video => (
                                    <div
                                        key={video.id}
                                        className="relative aspect-[3/4] overflow-hidden cursor-pointer bg-slate-900 group"
                                        onClick={() => onVideoClick(video)}
                                    >
                                        <div
                                            className="absolute inset-0 bg-gradient-to-br opacity-60"
                                            style={{
                                                background: `linear-gradient(135deg, ${getGradient(video.id)[0]} 0%, ${getGradient(video.id)[1]} 100%)`,
                                            }}
                                        />
                                        <div className="absolute inset-0 flex items-center justify-center bg-black/20 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Bookmark className="w-6 h-6 text-white fill-white" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    )}

                    {activeTab === 'subscription' && isCurrentUser && (
                        <div className="max-w-4xl mx-auto pb-12">
                            <SubscriptionManagement />
                        </div>
                    )}
                </div>
            </div>

            {isCurrentUser && (
                <EditProfileModal
                    isOpen={isEditModalOpen}
                    onClose={() => setIsEditModalOpen(false)}
                    user={user}
                    onUpdate={() => refreshProfile()}
                />
            )}
        </div>
    );
};

export default ProfilePage;
