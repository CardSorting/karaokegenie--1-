import React, { useState } from 'react';
import { ArrowLeft, Eye, User as UserIcon, Grid3X3, Image as ImageIcon, Bookmark, Crown } from 'lucide-react';
import { KaraokeVideo } from '../types';
import { formatViewCount } from '../services/dataService';
import { useAuth } from '../contexts/AuthContext';
import { getGradient } from '../utils/styleUtils';
import { useProfileData } from '../hooks/useProfileData';
import SubscriptionManagement from './SubscriptionManagement';

interface ProfilePageProps {
    userId: string;
    onBack: () => void;
    onVideoClick: (video: KaraokeVideo) => void;
}

const ProfilePage: React.FC<ProfilePageProps> = ({ userId, onBack, onVideoClick }) => {
    const { currentUser } = useAuth();
    const { user, videos, bookmarkedVideos, loading } = useProfileData(userId);
    const [activeTab, setActiveTab] = useState<'videos' | 'images' | 'bookmarks' | 'subscription'>('videos');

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
        <div className="h-full flex flex-col bg-slate-950 overflow-hidden animate-fade-in">
            {/* Immersive Header */}
            <div className="relative px-6 py-8 md:py-12 border-b border-white/5 bg-slate-950/50 backdrop-blur-xl z-20">
                <div className="flex items-center justify-between mb-8">
                    <button
                        onClick={onBack}
                        className="glass p-3 rounded-2xl text-white hover:bg-white/10 border border-white/5 transition-all active:scale-90"
                    >
                        <ArrowLeft className="w-5 h-5" />
                    </button>
                    <div className="flex items-center gap-2">
                        <div className="w-2 h-2 rounded-full bg-indigo-500 animate-pulse" />
                        <span className="text-[10px] font-black tracking-widest text-indigo-400 uppercase">PRO PROFILE</span>
                    </div>
                    <div className="w-11" />
                </div>

                <div className="flex flex-col md:flex-row items-center gap-8 md:items-start text-center md:text-left">
                    {/* Avatar Treatment */}
                    <div className="relative group">
                        <div className="w-28 h-28 md:w-32 md:h-32 rounded-[2.5rem] bg-gradient-premium p-1 shadow-2xl shadow-indigo-500/20 group-hover:rotate-3 transition-transform duration-500">
                            <div className="w-full h-full rounded-[2.25rem] bg-slate-950 p-1">
                                {user.avatarUrl ? (
                                    <img src={user.avatarUrl} alt="" className="w-full h-full rounded-[2rem] object-cover" />
                                ) : (
                                    <div className="w-full h-full bg-slate-900 flex items-center justify-center rounded-[2rem]">
                                        <UserIcon className="w-10 h-10 text-indigo-500" />
                                    </div>
                                )}
                            </div>
                        </div>
                        {isCurrentUser && (
                            <div className="absolute -bottom-2 -right-2 glass p-2 rounded-xl border border-white/10 shadow-lg">
                                <Crown className="w-4 h-4 text-indigo-400" />
                            </div>
                        )}
                    </div>

                    <div className="flex-1 space-y-4">
                        <div className="space-y-1">
                            <h2 className="text-4xl md:text-5xl font-black text-white tracking-tighter uppercase leading-none">
                                {user.displayName}
                            </h2>
                            <p className="text-sm font-bold text-slate-500 tracking-widest uppercase">@{user.username}</p>
                        </div>

                        {/* Stats Row */}
                        <div className="flex flex-wrap justify-center md:justify-start gap-4 md:gap-8">
                            <div className="glass px-6 py-3 rounded-2xl border border-white/5">
                                <p className="text-xl font-black text-white tracking-tight">{videos.length}</p>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Creations</p>
                            </div>
                            <div className="glass px-6 py-3 rounded-2xl border border-white/5">
                                <p className="text-xl font-black text-white tracking-tight">{formatViewCount(totalViews)}</p>
                                <p className="text-[10px] font-bold text-slate-500 uppercase tracking-widest">Global Reach</p>
                            </div>
                        </div>

                        {user.bio && (
                            <p className="max-w-md text-xs font-bold text-slate-400 leading-relaxed uppercase tracking-wide">
                                {user.bio}
                            </p>
                        )}
                    </div>
                </div>
            </div>

            {/* Premium Navigation Tabs */}
            <div className="flex px-4 md:px-8 border-b border-white/5 bg-slate-950/30 backdrop-blur-md sticky top-0 z-10">
                {[
                    { id: 'videos', icon: Grid3X3, label: 'FEED' },
                    { id: 'images', icon: ImageIcon, label: 'ART' },
                    { id: 'bookmarks', icon: Bookmark, label: 'SAVED', hidden: !isCurrentUser },
                    { id: 'subscription', icon: Crown, label: 'BILLING', hidden: !isCurrentUser }
                ].filter(t => !t.hidden).map(tab => (
                    <button
                        key={tab.id}
                        onClick={() => setActiveTab(tab.id as any)}
                        className={`flex-1 md:flex-none md:px-12 py-5 flex flex-col items-center gap-2 transition-all relative group`}
                    >
                        <tab.icon className={`w-4 h-4 transition-colors ${activeTab === tab.id ? 'text-indigo-400' : 'text-slate-600 group-hover:text-slate-400'}`} />
                        <span className={`text-[9px] font-black tracking-[0.2em] transition-colors ${activeTab === tab.id ? 'text-white' : 'text-slate-600 group-hover:text-slate-400'}`}>
                            {tab.label}
                        </span>
                        {activeTab === tab.id && (
                            <div className="absolute bottom-0 left-0 right-0 h-0.5 bg-indigo-500 shadow-[0_0_10px_rgba(99,102,241,0.5)]" />
                        )}
                    </button>
                ))}
            </div>

            <div className="flex-1 overflow-y-auto scrollbar-hide px-4 md:px-8 py-8">
                <div className="max-w-6xl mx-auto min-h-[40vh]">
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
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                {videos.map(video => (
                                    <div
                                        key={video.id}
                                        className="card-agency aspect-[9/16] group cursor-pointer"
                                        onClick={() => onVideoClick(video)}
                                    >
                                        <div
                                            className="absolute inset-0 bg-gradient-to-br opacity-40 transition-transform group-hover:scale-110 duration-700"
                                            style={{
                                                background: `linear-gradient(135deg, ${getGradient(video.id)[0]} 0%, ${getGradient(video.id)[1]} 100%)`,
                                            }}
                                        />
                                        <div className="absolute inset-0 glass-dark opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <div className="w-10 h-10 rounded-full bg-white flex items-center justify-center shadow-xl transform scale-75 group-hover:scale-100 transition-transform duration-300">
                                                <div className="w-0 h-0 border-t-[6px] border-t-transparent border-l-[10px] border-l-black border-b-[6px] border-b-transparent ml-1" />
                                            </div>
                                        </div>
                                        <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between">
                                            <div className="flex items-center gap-1 glass px-2 py-1 rounded-lg border border-white/5">
                                                <Eye className="w-3 h-3 text-indigo-400" />
                                                <span className="text-[10px] font-black text-white">{formatViewCount(video.viewCount)}</span>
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
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                {allImages.map((src, i) => (
                                    <div key={i} className="card-agency aspect-square group cursor-pointer">
                                        <img src={src} alt="" className="w-full h-full object-cover transition-transform group-hover:scale-110 duration-700" />
                                        <div className="absolute inset-0 bg-indigo-500/20 opacity-0 group-hover:opacity-100 transition-opacity" />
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
                            <div className="grid grid-cols-2 sm:grid-cols-3 md:grid-cols-4 lg:grid-cols-5 gap-4">
                                {bookmarkedVideos.map(video => (
                                    <div
                                        key={video.id}
                                        className="card-agency aspect-[9/16] group cursor-pointer"
                                        onClick={() => onVideoClick(video)}
                                    >
                                        <div
                                            className="absolute inset-0 bg-gradient-to-br opacity-40 transition-transform group-hover:scale-110 duration-700"
                                            style={{
                                                background: `linear-gradient(135deg, ${getGradient(video.id)[0]} 0%, ${getGradient(video.id)[1]} 100%)`,
                                            }}
                                        />
                                        <div className="absolute inset-0 glass-dark opacity-0 group-hover:opacity-100 transition-opacity flex items-center justify-center">
                                            <Bookmark className="w-8 h-8 text-white fill-white" />
                                        </div>
                                    </div>
                                ))}
                            </div>
                        )
                    )}

                    {activeTab === 'subscription' && isCurrentUser && (
                        <div className="max-w-2xl mx-auto pb-12">
                            <SubscriptionManagement />
                        </div>
                    )}
                </div>
            </div>
        </div>
    );
};

export default ProfilePage;
