import React, { useState } from 'react';
import {
    Crown, Check, X, Loader2, Calendar, CreditCard, AlertCircle,
    Sparkles, Shield, ChevronRight, ExternalLink
} from 'lucide-react';
import { createBillingPortalSession, cancelSubscription } from '../services/paymentService';
import { SubscriptionTier } from '../types';
import GlassCard from './ui/GlassCard';
import { useSubscription } from '../hooks/useSubscription';

interface SubscriptionManagementProps {
    onClose?: () => void;
}

const SubscriptionManagement: React.FC<SubscriptionManagementProps> = ({ onClose }) => {
    const { subscription, loading, error: subscriptionError, refetch } = useSubscription();
    const [error, setError] = useState<string | null>(null);
    const [isCanceling, setIsCanceling] = useState(false);
    const [showCancelConfirm, setShowCancelConfirm] = useState(false);

    const displayError = error || subscriptionError;

    const handleManageBilling = async () => {
        if (!subscription?.stripeCustomerId) return;

        try {
            const result = await createBillingPortalSession(
                subscription.stripeCustomerId,
                window.location.href
            );

            if (result.success && result.url) {
                window.location.href = result.url;
            } else {
                setError(result.error || 'Failed to open billing portal');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to open billing portal');
        }
    };

    const handleCancelSubscription = async () => {
        if (!subscription?.stripeSubscriptionId) return;

        setIsCanceling(true);
        setError(null);

        try {
            const result = await cancelSubscription(subscription.stripeSubscriptionId, false);

            if (result.success) {
                setShowCancelConfirm(false);
                await refetch();
            } else {
                setError(result.error || 'Failed to cancel subscription');
            }
        } catch (err: any) {
            setError(err.message || 'Failed to cancel subscription');
        } finally {
            setIsCanceling(false);
        }
    };

    const getTierDisplay = (tier: SubscriptionTier) => {
        switch (tier) {
            case 'free':
                return { name: 'Starter', color: 'text-slate-400' };
            case 'pro':
                return { name: 'Artist', color: 'text-indigo-400' };
            case 'premium':
                return { name: 'Superstar', color: 'text-amber-400' };
        }
    };

    const getStatusDisplay = (status: string) => {
        switch (status) {
            case 'active':
                return { text: 'Active', color: 'text-emerald-400', bg: 'bg-emerald-500/10' };
            case 'trialing':
                return { text: 'Trialing', color: 'text-blue-400', bg: 'bg-blue-500/10' };
            case 'past_due':
                return { text: 'Past Due', color: 'text-yellow-400', bg: 'bg-yellow-500/10' };
            case 'canceled':
                return { text: 'Canceled', color: 'text-slate-400', bg: 'bg-slate-500/10' };
            default:
                return { text: status, color: 'text-slate-400', bg: 'bg-slate-500/10' };
        }
    };

    const formatDate = (timestamp: number) => {
        return new Date(timestamp).toLocaleDateString('en-US', {
            year: 'numeric',
            month: 'long',
            day: 'numeric',
        });
    };

    if (loading) {
        return (
            <div className="flex items-center justify-center p-8">
                <Loader2 className="w-8 h-8 text-indigo-400 animate-spin" />
            </div>
        );
    }

    if (!subscription) {
        return (
            <GlassCard className="p-8">
                <div className="text-center">
                    <div className="w-16 h-16 mx-auto mb-4 rounded-full bg-slate-700/50 flex items-center justify-center">
                        <Crown className="w-8 h-8 text-slate-400" />
                    </div>
                    <h3 className="text-xl font-bold text-white mb-2">No Active Subscription</h3>
                    <p className="text-slate-400 mb-6">
                        Upgrade to Artist or Superstar to unlock unlimited music and premium tools.
                    </p>
                    {onClose && (
                        <button
                            onClick={onClose}
                            className="px-6 py-3 rounded-xl bg-gradient-to-r from-indigo-500 to-purple-500 text-white font-semibold hover:shadow-lg transition-all"
                        >
                            View Plans
                        </button>
                    )}
                </div>
            </GlassCard>
        );
    }

    const tierDisplay = getTierDisplay(subscription.tier);
    const statusDisplay = getStatusDisplay(subscription.status);

    return (
        <div className="space-y-4">
            {displayError && (
                <div className="p-4 rounded-xl bg-red-500/10 border border-red-500/20 flex items-start gap-3">
                    <AlertCircle className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                    <div className="flex-1">
                        <p className="text-red-400 text-sm">{displayError}</p>
                    </div>
                    <button onClick={() => setError(null)} className="text-red-400 hover:text-red-300">
                        <X className="w-4 h-4" />
                    </button>
                </div>
            )}

            <GlassCard className="p-6">
                {/* Subscription Header */}
                <div className="flex items-start justify-between mb-6">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <Crown className={`w-6 h-6 ${tierDisplay.color}`} />
                            <h3 className={`text-2xl font-black ${tierDisplay.color}`}>
                                {tierDisplay.name} Plan
                            </h3>
                        </div>
                        <div className="flex items-center gap-2">
                            <span className={`px-3 py-1 rounded-full text-xs font-semibold ${statusDisplay.bg} ${statusDisplay.color}`}>
                                {statusDisplay.text}
                            </span>
                            {subscription.cancelAtPeriodEnd && (
                                <span className="px-3 py-1 rounded-full text-xs font-semibold bg-yellow-500/10 text-yellow-400">
                                    Cancels on {formatDate(subscription.currentPeriodEnd)}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Subscription Details */}
                <div className="space-y-4 mb-6">
                    <div className="flex items-center justify-between p-4 rounded-xl bg-slate-800/50">
                        <div className="flex items-center gap-3">
                            <Calendar className="w-5 h-5 text-slate-400" />
                            <div>
                                <p className="text-slate-400 text-sm">Current Period</p>
                                <p className="text-white font-medium">
                                    {formatDate(subscription.currentPeriodStart)} - {formatDate(subscription.currentPeriodEnd)}
                                </p>
                            </div>
                        </div>
                    </div>

                    {subscription.status === 'active' && !subscription.cancelAtPeriodEnd && (
                        <div className="p-4 rounded-xl bg-indigo-500/10 border border-indigo-500/20">
                            <div className="flex items-start gap-3">
                                <Sparkles className="w-5 h-5 text-indigo-400 shrink-0 mt-0.5" />
                                <div className="flex-1">
                                    <p className="text-white font-medium mb-1">All Premium Features Active</p>
                                    <p className="text-slate-400 text-sm">
                                        You have full access to all {tierDisplay.name.toLowerCase()} features.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="space-y-3">
                    <button
                        onClick={handleManageBilling}
                        className="w-full p-4 rounded-xl bg-slate-800/50 hover:bg-slate-700/50 border border-slate-700/50 hover:border-slate-600/50 transition-all flex items-center justify-between group"
                    >
                        <div className="flex items-center gap-3">
                            <CreditCard className="w-5 h-5 text-slate-400" />
                            <span className="text-white font-medium">Manage Billing</span>
                        </div>
                        <ChevronRight className="w-5 h-5 text-slate-400 group-hover:text-white transition-colors" />
                    </button>

                    {subscription.status === 'active' && !subscription.cancelAtPeriodEnd && (
                        <button
                            onClick={() => setShowCancelConfirm(true)}
                            className="w-full p-4 rounded-xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/30 transition-all text-red-400 font-medium"
                        >
                            Cancel Subscription
                        </button>
                    )}

                    {subscription.cancelAtPeriodEnd && (
                        <div className="p-4 rounded-xl bg-yellow-500/10 border border-yellow-500/20">
                            <p className="text-yellow-400 text-sm text-center">
                                Your subscription will remain active until {formatDate(subscription.currentPeriodEnd)}.
                                You can reactivate anytime before then.
                            </p>
                        </div>
                    )}
                </div>
            </GlassCard>

            {/* Cancel Confirmation Modal */}
            {showCancelConfirm && (
                <div className="fixed inset-0 z-[100] flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
                    <GlassCard className="max-w-md w-full p-6">
                        <h3 className="text-xl font-bold text-white mb-4">Cancel Subscription?</h3>
                        <p className="text-slate-300 mb-6 leading-relaxed">
                            Your subscription will remain active until {formatDate(subscription.currentPeriodEnd)}.
                            After that, you'll lose access to premium features. You can reactivate anytime before then.
                        </p>
                        <div className="flex gap-3">
                            <button
                                onClick={() => setShowCancelConfirm(false)}
                                className="flex-1 py-3 rounded-xl bg-slate-700/50 hover:bg-slate-600/50 text-white font-medium transition-colors"
                            >
                                Keep Subscription
                            </button>
                            <button
                                onClick={handleCancelSubscription}
                                disabled={isCanceling}
                                className="flex-1 py-3 rounded-xl bg-red-500/20 hover:bg-red-500/30 border border-red-500/30 text-red-400 font-medium transition-colors disabled:opacity-50"
                            >
                                {isCanceling ? (
                                    <span className="flex items-center justify-center gap-2">
                                        <Loader2 className="w-4 h-4 animate-spin" />
                                        Canceling...
                                    </span>
                                ) : (
                                    'Cancel Subscription'
                                )}
                            </button>
                        </div>
                    </GlassCard>
                </div>
            )}
        </div>
    );
};

export default SubscriptionManagement;

