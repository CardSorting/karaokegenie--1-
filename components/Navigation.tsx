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
        <div className="absolute bottom-0 left-0 right-0 z-50">
            {/* Genre Selector removed - now in Discovery Page */}

            <nav className="navigation-bar">
                {navItems.map(({ view, icon: Icon, label, isSpecial }) => (
                    <button
                        key={view}
                        onClick={() => onNavigate(view)}
                        className={`nav-item ${isSpecial ? 'nav-item-special' : ''} ${currentView === view ? 'active' : ''}`}
                    >
                        <Icon className="w-6 h-6" />
                        <span className="text-xs mt-1">{label}</span>
                    </button>
                ))}
            </nav>
        </div>
    );
};

export default Navigation;
