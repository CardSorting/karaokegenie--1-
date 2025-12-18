import React from 'react';
import { Home, PlusSquare, User, Compass, Crown } from 'lucide-react';
import { AppView } from '../types';
import { useSubscription } from '../hooks/useSubscription';

interface NavigationProps {
    currentView: AppView;
    onNavigate: (view: AppView) => void;
}

const Navigation: React.FC<NavigationProps> = ({ currentView, onNavigate }) => {
    const { subscription, loading } = useSubscription();

    const navItems = [
        { view: 'feed' as AppView, icon: Home, label: 'Feed' },
        { view: 'discovery' as AppView, icon: Compass, label: 'Explore' },
        { view: 'create' as AppView, icon: PlusSquare, label: 'New Studio', isSpecial: true },
        { view: 'pricing' as AppView, icon: Crown, label: 'Upgrade' },
        { view: 'profile' as AppView, icon: User, label: 'Profile' },
    ];

    const getSubscriptionLabel = () => {
        if (loading) return "LOADING...";
        if (!subscription || (subscription.status !== 'active' && subscription.status !== 'trialing')) return "STARTER PLAN";

        switch (subscription.tier) {
            case 'pro': return "ARTIST PLAN";
            case 'premium': return "SUPERSTAR PLAN";
            default: return "STARTER PLAN";
        }
    };

    const getStatusColor = () => {
        if (!subscription || (subscription.status !== 'active' && subscription.status !== 'trialing')) return 'text-slate-400';
        switch (subscription.tier) {
            case 'pro': return 'text-indigo-400';
            case 'premium': return 'text-amber-400';
            default: return 'text-slate-400';
        }
    };

    return (
        <>
            {/* Agency Sidebar (Desktop) */}
            <div className="hidden md:flex flex-col w-72 border-r border-white/5 bg-slate-950/50 backdrop-blur-xl shrink-0 z-50">
                <div className="p-8 pb-12">
                    <div className="flex items-center gap-3 group cursor-pointer" onClick={() => onNavigate('feed')}>
                        <div className="w-10 h-10 rounded-xl bg-gradient-premium flex items-center justify-center shadow-lg shadow-indigo-500/20 group-hover:scale-110 transition-transform duration-300">
                            <PlusSquare className="w-6 h-6 text-white" />
                        </div>
                        <h1 className="text-xl font-black tracking-tighter text-white">
                            DREAMBEES<span className="text-indigo-400">AI</span>
                        </h1>
                    </div>
                </div>

                <nav className="flex-1 px-4 space-y-1">
                    {navItems.map(({ view, icon: Icon, label, isSpecial }) => {
                        const isActive = currentView === view;
                        if (isSpecial) return null; // Handle special separately below if needed, or inline

                        return (
                            <button
                                key={view}
                                onClick={() => onNavigate(view)}
                                className={`w-full flex items-center gap-4 px-4 py-4 rounded-2xl transition-all duration-300 group relative opacity-80 hover:opacity-100 ${isActive ? 'nav-item-active opacity-100 bg-white/5' : 'hover:bg-white/[0.02]'}`}
                            >
                                <Icon className={`w-6 h-6 transition-colors duration-300 ${isActive ? 'text-indigo-400' : 'text-slate-500 group-hover:text-slate-300'}`} />
                                <span className={`font-bold text-sm tracking-wide transition-colors duration-300 ${isActive ? 'text-white' : 'text-slate-500 group-hover:text-slate-300'}`}>
                                    {label.toUpperCase()}
                                </span>
                            </button>
                        );
                    })}
                </nav>

                <div className="p-6 space-y-4">
                    <button
                        onClick={() => onNavigate('create')}
                        className="w-full btn-premium py-4 rounded-2xl flex items-center justify-center gap-3 group shadow-xl shadow-indigo-500/10"
                    >
                        <PlusSquare className="w-5 h-5 text-white group-hover:rotate-90 transition-transform duration-500" />
                        <span className="font-black text-xs tracking-widest text-white">CREATE NOW</span>
                    </button>

                    <div className="py-6 px-2 border-t border-white/5">
                        <div className="flex items-center gap-3 p-3 rounded-2xl bg-white/5 border border-white/5">
                            <div className="w-8 h-8 rounded-lg bg-slate-800 flex items-center justify-center">
                                <Crown className={`w-4 h-4 ${getStatusColor()}`} />
                            </div>
                            <div className="flex-1 min-w-0">
                                <p className="text-[10px] font-bold text-slate-500 tracking-wider uppercase">Status</p>
                                <p className={`text-xs font-black truncate ${getStatusColor()}`}>
                                    {getSubscriptionLabel()}
                                </p>
                            </div>
                        </div>
                    </div>
                </div>
            </div>

            {/* Premium Bottom Bar (Mobile) */}
            <div className="md:hidden z-50 fixed bottom-0 left-0 right-0 p-4 pointer-events-none">
                <nav className="max-w-md mx-auto h-20 glass-dark rounded-3xl flex items-center justify-around px-4 pointer-events-auto shadow-2xl overflow-visible">
                    {navItems.map(({ view, icon: Icon, label, isSpecial }) => {
                        const isActive = currentView === view;

                        if (isSpecial) {
                            return (
                                <button
                                    key={view}
                                    onClick={() => onNavigate(view)}
                                    className="relative -top-8 w-16 h-16 btn-premium rounded-2xl flex items-center justify-center shadow-2xl shadow-indigo-500/40 active:scale-90 transition-all border-4 border-slate-950"
                                >
                                    <Icon className="w-8 h-8 text-white" />
                                </button>
                            );
                        }

                        return (
                            <button
                                key={view}
                                onClick={() => onNavigate(view)}
                                className={`flex flex-col items-center gap-1 transition-all duration-300 active:scale-95 ${isActive ? 'text-indigo-400' : 'text-slate-500'}`}
                            >
                                <Icon className={`w-6 h-6 ${isActive ? 'fill-indigo-500/10' : ''}`} />
                                <span className="text-[10px] font-black tracking-tighter uppercase">{label}</span>
                            </button>
                        );
                    })}
                </nav>
            </div>
        </>
    );
};

export default Navigation;
