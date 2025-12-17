import React from 'react';
import { Play } from 'lucide-react';
import { KaraokeVideo } from '../types';
import { GENRES, getVideos } from '../services/dataService';

interface DiscoveryPageProps {
    onVideoClick: (video: KaraokeVideo) => void;
}

const DiscoveryPage: React.FC<DiscoveryPageProps> = ({ onVideoClick }) => {
    const [categories, setCategories] = React.useState<{ name: string; videos: KaraokeVideo[] }[]>([]);

    React.useEffect(() => {
        const loadGenres = async () => {
            const genresToLoad = GENRES.filter(g => g !== 'All');
            const results = await Promise.all(
                genresToLoad.map(async (genre) => {
                    const videos = await getVideos(genre);
                    return { name: genre, videos };
                })
            );
            setCategories(results.filter(c => c.videos.length > 0));
        };
        loadGenres();
    }, []);

    return (
        <div className="h-full w-full bg-slate-950 overflow-y-auto pb-20 animate-fade-in">
            <div className="p-6 sticky top-0 bg-slate-950/90 backdrop-blur-md z-10 border-b border-slate-800">
                <h1 className="text-2xl font-bold bg-clip-text text-transparent bg-gradient-to-r from-indigo-400 to-purple-400">Discover</h1>
            </div>

            <div className="p-4 space-y-8">
                {categories.map(category => (
                    <div key={category.name} className="space-y-3">
                        <div className="flex items-center justify-between px-1">
                            <h2 className="text-lg font-bold text-white">{category.name}</h2>
                            <button className="text-xs text-indigo-400 font-medium hover:text-indigo-300">See All</button>
                        </div>

                        <div className="flex gap-4 overflow-x-auto pb-4 scrollbar-hide snap-x">
                            {category.videos.map(video => (
                                <div
                                    key={video.id}
                                    onClick={() => onVideoClick(video)}
                                    className="flex-none w-32 md:w-48 snap-start group cursor-pointer"
                                >
                                    <div className="relative aspect-[9/16] bg-slate-800 rounded-lg overflow-hidden mb-2 border border-slate-700 group-hover:border-indigo-500 transition-all">
                                        {/* Thumbnail Placeholder since we don't have real ones yet, using gradient */}
                                        <div className={`w-full h-full bg-gradient-to-br ${category.name === 'Pop' ? 'from-pink-500/20 to-purple-500/20' :
                                            category.name === 'Rock' ? 'from-red-500/20 to-orange-500/20' :
                                                category.name === 'Jazz' ? 'from-blue-500/20 to-cyan-500/20' :
                                                    'from-emerald-500/20 to-teal-500/20'
                                            }`}></div>

                                        <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity bg-black/40">
                                            <Play className="w-8 h-8 text-white fill-white" />
                                        </div>

                                        <div className="absolute bottom-1 right-1 bg-black/60 px-1 rounded text-[10px] flex items-center gap-1">
                                            <span>👁 {video.viewCount}</span>
                                        </div>
                                    </div>
                                    <h3 className="text-sm font-medium text-white line-clamp-1 group-hover:text-indigo-400 transition-colors">{video.title}</h3>
                                    <p className="text-xs text-slate-400 line-clamp-1">@{video.user.username}</p>
                                </div>
                            ))}
                        </div>
                    </div>
                ))}
            </div>
        </div>
    );
};

export default DiscoveryPage;
