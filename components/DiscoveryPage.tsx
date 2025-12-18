import React from 'react';
import { Play } from 'lucide-react';
import { KaraokeVideo } from '../types';
import { GENRES, getVideos } from '../services/data/dataService';

interface DiscoveryPageProps {
    onVideoClick: (video: KaraokeVideo) => void;
    onUserClick: (userId: string) => void;
}

const DiscoveryPage: React.FC<DiscoveryPageProps> = ({ onVideoClick, onUserClick }) => {
    const [categories, setCategories] = React.useState<{ name: string; videos: KaraokeVideo[] }[]>([]);

    React.useEffect(() => {
        const loadGenres = async () => {
            const genresToLoad = GENRES.filter(g => g !== 'All');
            const results = await Promise.all(
                genresToLoad.map(async (genre) => {
                    const { videos } = await getVideos(genre);
                    return { name: genre, videos };
                })
            );
            setCategories(results.filter(c => c.videos.length > 0));
        };
        loadGenres();
    }, []);

    return (
        <div className="h-full w-full bg-slate-950 overflow-y-auto pb-32 scrollbar-hide animate-fade-in px-4 md:px-8">
            <header className="py-12 md:py-16 space-y-2">
                <p className="text-indigo-400 font-black text-xs tracking-[0.3em] uppercase">CURATED FOR YOU</p>
                <h1 className="text-5xl md:text-7xl font-black text-white tracking-tighter">
                    DISCOVER<span className="text-white/20"> MAGIC</span>
                </h1>
            </header>

            <div className="space-y-16">
                {categories.map(category => (
                    <section key={category.name} className="space-y-6">
                        <div className="flex items-end justify-between border-b border-white/5 pb-4">
                            <div className="space-y-1">
                                <h2 className="text-2xl font-black text-white tracking-tight">{category.name}</h2>
                                <p className="text-xs text-slate-500 font-bold uppercase tracking-widest">TOP TRACKS IN {category.name}</p>
                            </div>
                            <button className="px-4 py-2 rounded-xl glass border border-white/5 text-[10px] font-black tracking-widest text-indigo-400 hover:bg-white/5 transition-colors uppercase">
                                View All
                            </button>
                        </div>

                        <div className="flex gap-6 overflow-x-auto pb-8 scrollbar-hide snap-x px-1">
                            {category.videos.map(video => (
                                <div
                                    key={video.id}
                                    onClick={() => onVideoClick(video)}
                                    className="flex-none w-[180px] md:w-[240px] snap-start group cursor-pointer"
                                >
                                    <div className="card-agency aspect-[9/16] group-hover:-translate-y-2 group-hover:shadow-2xl group-hover:shadow-indigo-500/20">
                                        {/* Immersive Placeholder */}
                                        <div className={`absolute inset-0 bg-gradient-to-br transition-transform duration-700 group-hover:scale-110 ${category.name === 'Pop' ? 'from-pink-600/40 via-purple-600/20 to-indigo-600/40' :
                                            category.name === 'Rock' ? 'from-red-600/40 via-orange-600/20 to-yellow-600/40' :
                                                category.name === 'Jazz' ? 'from-blue-600/40 via-cyan-600/20 to-emerald-600/40' :
                                                    'from-indigo-600/40 via-purple-600/20 to-pink-600/40'
                                            }`}></div>

                                        {/* Overlay Content */}
                                        <div className="absolute inset-0 glass-dark opacity-0 group-hover:opacity-100 transition-opacity duration-300 flex items-center justify-center">
                                            <div className="w-14 h-14 rounded-full bg-white flex items-center justify-center shadow-xl group-active:scale-90 transition-transform">
                                                <Play className="w-6 h-6 text-black fill-black ml-1" />
                                            </div>
                                        </div>

                                        <div className="absolute bottom-4 left-4 right-4 space-y-1">
                                            <div className="flex items-center gap-2">
                                                <div className="px-2 py-0.5 rounded-full glass border border-white/10 text-[8px] font-black text-white tracking-widest uppercase">
                                                    NEW
                                                </div>
                                            </div>
                                        </div>

                                        <div className="absolute top-4 right-4">
                                            <div className="glass px-2 py-1 rounded-lg border border-white/10 flex items-center gap-1.5 backdrop-blur-md">
                                                <div className="w-1.5 h-1.5 rounded-full bg-indigo-500 animate-pulse" />
                                                <span className="text-[10px] font-black text-white">{video.viewCount}</span>
                                            </div>
                                        </div>
                                    </div>

                                    <div className="mt-4 space-y-1 px-1">
                                        <h3 className="text-sm font-black text-white line-clamp-1 group-hover:text-indigo-400 transition-colors uppercase tracking-tight">
                                            {video.title}
                                        </h3>
                                        <div className="flex items-center gap-2">
                                            <p
                                                className="text-[10px] font-bold text-slate-500 hover:text-indigo-400 cursor-pointer transition-colors uppercase"
                                                onClick={(e) => {
                                                    e.stopPropagation();
                                                    onUserClick(video.userId);
                                                }}
                                            >
                                                @{video.user.username}
                                            </p>
                                        </div>
                                    </div>
                                </div>
                            ))}
                        </div>
                    </section>
                ))}
            </div>
        </div>
    );
};

export default DiscoveryPage;
