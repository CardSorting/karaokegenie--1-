import React, { useState } from 'react';
import {
    Crown, Check, X, Loader2, Calendar, CreditCard, AlertCircle,
    Sparkles, Shield, ChevronRight, ExternalLink
} from 'lucide-react';
import { createBillingPortalSession, cancelSubscription } from '../services/payment/paymentService';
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

    const tierDisplay = subscription ? getTierDisplay(subscription.tier) : getTierDisplay('free');
    const statusDisplay = subscription ? getStatusDisplay(subscription.status) : { text: 'Free', color: 'text-slate-400', bg: 'bg-slate-500/10' };

    if (!subscription) {
        return (
            <div className="space-y-4">
                <GlassCard className="p-4 sm:p-6 md:p-8">
                    <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
                        <div>
                            <div className="flex items-center gap-3 mb-2">
                                <div className={`p-2 rounded-xl bg-white/5 border border-white/5`}>
                                    <Crown className={`w-6 h-6 ${tierDisplay.color}`} />
                                </div>
                                <h3 className={`text-xl sm:text-2xl md:text-3xl font-black uppercase tracking-tighter ${tierDisplay.color}`}>
                                    {tierDisplay.name} Plan
                                </h3>
                            </div>
                            <div className="flex flex-wrap items-center gap-2">
                                <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${statusDisplay.bg} ${statusDisplay.color}`}>
                                    {statusDisplay.text}
                                </span>
                            </div>
                        </div>
                    </div>

                    <div className="space-y-3 mb-8">
                        <div className="p-4 rounded-2xl bg-slate-900/50 border border-white/5">
                            <p className="text-slate-400 text-sm leading-relaxed">
                                You are currently on the {tierDisplay.name} plan. Upgrade to Artist or Superstar to unlock unlimited music, priority generation, and premium tools.
                            </p>
                        </div>
                    </div>

                    <div className="grid grid-cols-1 gap-3">
                        {onClose && (
                            <button
                                onClick={onClose}
                                className="w-full py-4 rounded-2xl btn-premium flex items-center justify-center gap-3 group shadow-xl shadow-indigo-500/10"
                            >
                                <Sparkles className="w-5 h-5 text-white group-hover:rotate-12 transition-transform" />
                                <span className="font-black text-xs tracking-widest text-white uppercase">Browse Upgrade Plans</span>
                            </button>
                        )}
                    </div>
                </GlassCard>
            </div>
        );
    }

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

            <GlassCard className="p-4 sm:p-6 md:p-8">
                {/* Subscription Header */}
                <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 mb-8">
                    <div>
                        <div className="flex items-center gap-3 mb-2">
                            <div className={`p-2 rounded-xl bg-white/5 border border-white/5`}>
                                <Crown className={`w-6 h-6 ${tierDisplay.color}`} />
                            </div>
                            <h3 className={`text-xl sm:text-2xl md:text-3xl font-black uppercase tracking-tighter ${tierDisplay.color}`}>
                                {tierDisplay.name} Plan
                            </h3>
                        </div>
                        <div className="flex flex-wrap items-center gap-2">
                            <span className={`px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider ${statusDisplay.bg} ${statusDisplay.color}`}>
                                {statusDisplay.text}
                            </span>
                            {subscription.cancelAtPeriodEnd && (
                                <span className="px-2.5 py-1 rounded-lg text-[10px] font-black uppercase tracking-wider bg-yellow-500/10 text-yellow-400">
                                    Expires {formatDate(subscription.currentPeriodEnd)}
                                </span>
                            )}
                        </div>
                    </div>
                </div>

                {/* Subscription Details */}
                <div className="space-y-3 mb-8">
                    <div className="flex flex-col md:flex-row md:items-center justify-between p-4 rounded-2xl bg-slate-900/50 border border-white/5 gap-3">
                        <div className="flex items-center gap-3">
                            <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center">
                                <Calendar className="w-5 h-5 text-slate-400" />
                            </div>
                            <div>
                                <p className="text-slate-500 text-[10px] font-black uppercase tracking-widest">Current Billing Cycle</p>
                                <p className="text-white text-sm font-bold">
                                    {formatDate(subscription.currentPeriodStart)} — {formatDate(subscription.currentPeriodEnd)}
                                </p>
                            </div>
                        </div>
                    </div>

                    {subscription.status === 'active' && !subscription.cancelAtPeriodEnd && (
                        <div className="p-4 rounded-2xl bg-indigo-500/10 border border-indigo-500/20">
                            <div className="flex items-start gap-3">
                                <Sparkles className="w-5 h-5 text-indigo-400 shrink-0" />
                                <div className="flex-1">
                                    <p className="text-white text-sm font-black uppercase tracking-wide mb-1">Premium Access Active</p>
                                    <p className="text-indigo-300/60 text-[11px] font-medium leading-relaxed">
                                        You are currently enjoying all {tierDisplay.name.toLowerCase()} tier benefits and features.
                                    </p>
                                </div>
                            </div>
                        </div>
                    )}
                </div>

                {/* Actions */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                    <button
                        onClick={handleManageBilling}
                        className="w-full p-4 rounded-2xl bg-slate-800/50 hover:bg-slate-700/50 border border-white/5 hover:border-white/10 transition-all flex items-center justify-between group"
                    >
                        <div className="flex items-center gap-3">
                            <CreditCard className="w-5 h-5 text-slate-400 group-hover:text-indigo-400 transition-colors" />
                            <span className="text-white text-xs font-black tracking-widest uppercase">Billing Portal</span>
                        </div>
                        <ExternalLink className="w-4 h-4 text-slate-500 group-hover:text-white transition-colors" />
                    </button>

                    {subscription.status === 'active' && !subscription.cancelAtPeriodEnd && (
                        <button
                            onClick={() => setShowCancelConfirm(true)}
                            className="w-full p-4 rounded-2xl bg-red-500/10 hover:bg-red-500/20 border border-red-500/20 hover:border-red-500/30 transition-all text-red-500 text-xs font-black tracking-widest uppercase"
                        >
                            End Subscription
                        </button>
                    )}

                    {subscription.cancelAtPeriodEnd && (
                        <div className="sm:col-span-2 p-4 rounded-2xl bg-yellow-500/5 border border-yellow-500/20">
                            <p className="text-yellow-500/80 text-[10px] font-black uppercase tracking-widest text-center leading-loose">
                                Your access remains active until {formatDate(subscription.currentPeriodEnd)}.
                                <br />Reactivate anytime to keep your benefits.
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

