import React from 'react';
import { Crown, CheckCircle2, AlertCircle, Loader2 } from 'lucide-react';
import { useSubscription } from '../hooks/useSubscription';

interface PaymentStatusIndicatorProps {
    className?: string;
    showLabel?: boolean;
}

/**
 * Displays the current subscription status with a visual indicator
 * Used throughout the app to show premium status
 */
const PaymentStatusIndicator: React.FC<PaymentStatusIndicatorProps> = ({
    className = '',
    showLabel = false,
}) => {
    const { subscription, loading, isActive, isPro } = useSubscription();

    if (loading) {
        return (
            <div className={`flex items-center gap-2 ${className}`}>
                <Loader2 className="w-4 h-4 text-slate-400 animate-spin" />
                {showLabel && <span className="text-slate-400 text-sm">Loading...</span>}
            </div>
        );
    }

    if (!subscription || !isActive) {
        return null;
    }

    if (isPro && isActive) {
        return (
            <div className={`flex items-center gap-2 ${className}`}>
                <div className="relative">
                    <Crown className="w-4 h-4 text-amber-400" />
                    <div className="absolute inset-0 w-4 h-4 text-amber-400 animate-pulse" />
                </div>
                {showLabel && (
                    <span className="text-amber-400 text-sm font-medium">
                        {subscription.tier === 'premium' ? 'Superstar' : 'Artist'}
                    </span>
                )}
            </div>
        );
    }

    return null;
};

export default PaymentStatusIndicator;

