import React from 'react';
import { Home, PlusSquare, User, Compass, Crown } from 'lucide-react';
import { AppView } from '../types';

interface NavigationProps {
    currentView: AppView;
    onNavigate: (view: AppView) => void;
}

const Navigation: React.FC<NavigationProps> = ({ currentView, onNavigate }) => {
    const navItems = [
        { view: 'feed' as AppView, icon: Home, label: 'Home' },
        { view: 'discovery' as AppView, icon: Compass, label: 'Discover' },
        { view: 'create' as AppView, icon: PlusSquare, label: 'Create', isSpecial: true },
        { view: 'pricing' as AppView, icon: Crown, label: 'Pro' },
        { view: 'profile' as AppView, icon: User, label: 'Profile' },
    ];

    return (
        <>
            {/* Desktop Logo (Hidden on Mobile) */}
            <div className="hidden md:flex flex-col w-64 border-r border-slate-800 bg-slate-950 shrink-0 z-50">
                <div className="p-6">
                    <h1 className="text-2xl font-black bg-gradient-to-r from-indigo-400 to-purple-400 bg-clip-text text-transparent">
                        KaraokeGenie
                    </h1>
                </div>

                <nav className="flex-1 flex flex-col gap-2 px-2">
                    {navItems.map(({ view, icon: Icon, label, isSpecial }) => (
                        <button
                            key={view}
                            onClick={() => onNavigate(view)}
                            className={`flex items-center gap-4 px-4 py-3.5 rounded-xl transition-all duration-200 group ${currentView === view
                                ? 'bg-indigo-500/10 text-indigo-400'
                                : 'text-slate-400 hover:bg-slate-900 hover:text-slate-200'
                                }`}
                        >
                            <Icon className={`w-6 h-6 ${currentView === view ? 'fill-indigo-500/20' : ''}`} />
                            <span className={`font-semibold text-lg ${currentView === view ? '' : ''}`}>{label}</span>

                            {isSpecial && (
                                <div className="ml-auto w-2 h-2 rounded-full bg-gradient-to-r from-indigo-500 to-purple-500" />
                            )}
                        </button>
                    ))}
                </nav>

                <div className="p-4 border-t border-slate-900">
                    <div className="text-xs text-slate-600 text-center">
                        © 2024 KaraokeGenie
                    </div>
                </div>
            </div>

            {/* Mobile Bottom Bar (Hidden on Desktop) */}
            <div className="md:hidden z-50 bg-slate-950/95 backdrop-blur-xl border-t border-slate-800 pb-[env(safe-area-inset-bottom)]">
                <nav className="flex justify-around items-center px-2 py-3">
                    {navItems.map(({ view, icon: Icon, label, isSpecial }) => (
                        <button
                            key={view}
                            onClick={() => onNavigate(view)}
                            className={`flex flex-col items-center gap-1 p-2 rounded-lg transition-all active:scale-95 ${currentView === view ? 'text-white' : 'text-slate-500'
                                }`}
                        >
                            <div className={`relative ${isSpecial ? 'bg-gradient-to-br from-indigo-500 to-purple-600 p-2.5 rounded-xl -mt-4 shadow-lg shadow-indigo-500/20' : ''}`}>
                                <Icon className={`${isSpecial ? 'w-6 h-6 text-white' : 'w-6 h-6'}`} />
                            </div>
                            {!isSpecial && <span className="text-[10px] font-medium">{label}</span>}
                        </button>
                    ))}
                </nav>
            </div>
        </>
    );
};

export default Navigation;
