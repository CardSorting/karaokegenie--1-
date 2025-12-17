import React, { useState, useEffect } from 'react';
import {
    Crown, Check, Sparkles, Zap, ArrowLeft, Loader2, Shield, ChevronDown,
    Star, Infinity, Video, Rocket, Palette, Layers, TrendingUp, X
} from 'lucide-react';
import { createCheckoutSession } from '../services/paymentService';
import { PRICING_TIERS } from '../config/pricing';
import { PricingTier } from '../types';
import GlassCard from './ui/GlassCard';
import { useAuth } from '../contexts/AuthContext';

interface PricingPageProps {
    onBack: () => void;
}

const PricingPage: React.FC<PricingPageProps> = ({ onBack }) => {
    const { currentUser } = useAuth();
    const [isLoading, setIsLoading] = useState<string | null>(null);
    const [error, setError] = useState<string | null>(null);
    const [faqOpen, setFaqOpen] = useState<number | null>(null);
    const [selectedTier, setSelectedTier] = useState<PricingTier | null>(null);
    const [showSuccess, setShowSuccess] = useState(false);

    // Check for success/cancel parameters in URL
    useEffect(() => {
        const params = new URLSearchParams(window.location.search);
        if (params.get('success') === 'true') {
            setShowSuccess(true);
            // Clean URL
            window.history.replaceState({}, '', window.location.pathname);
        }
    }, []);

    const handleUpgrade = async (tier: PricingTier) => {
        if (tier.tier === 'free') {
            return;
        }

        if (!currentUser) {
            setError('Please sign in to upgrade');
            return;
        }

        setIsLoading(tier.id);
        setError(null);
        setSelectedTier(tier);

        try {
            const result = await createCheckoutSession({
                priceId: tier.priceId,
                userId: currentUser.id,
                successUrl: `${window.location.origin}${window.location.pathname}?success=true`,
                cancelUrl: `${window.location.origin}${window.location.pathname}?canceled=true`,
                metadata: {
                    tier: tier.tier,
                    userId: currentUser.id,
                },
            });

            if (!result.success) {
                setError(result.error || 'Something went wrong. Please try again.');
            }
            // If successful, Stripe will redirect, so we don't need to handle success here
        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred');
        } finally {
            setIsLoading(null);
        }
    };

    const features = [
        { icon: Zap, text: 'Unlimited video creations', highlight: true },
        { icon: Sparkles, text: 'Premium visual styles', highlight: true },
        { icon: Crown, text: 'Priority processing', highlight: false },
        { icon: Check, text: 'No watermarks', highlight: false },
        { icon: Video, text: 'HD video export', highlight: false },
        { icon: Rocket, text: 'Early access to features', highlight: false },
    ];

    const faqs = [
        {
            question: 'Can I cancel anytime?',
            answer: 'Yes! You can cancel your subscription at any time from your account settings. No questions asked. Your subscription will remain active until the end of your billing period.',
        },
        {
            question: 'What payment methods do you accept?',
            answer: 'We accept all major credit cards (Visa, Mastercard, American Express), debit cards, and digital wallets (Apple Pay, Google Pay) through our secure payment partner, Stripe. All payments are processed securely with 256-bit SSL encryption.',
        },
        {
            question: 'Is there a free trial?',
            answer: 'We offer a generous free tier so you can try the app before upgrading. Pro features unlock immediately upon subscription. No credit card required for the free tier.',
        },
        {
            question: 'Can I switch plans later?',
            answer: 'Absolutely! You can upgrade or downgrade your plan at any time. Upgrades take effect immediately, and downgrades will apply at the start of your next billing cycle. We\'ll prorate any charges accordingly.',
        },
        {
            question: 'What happens if I exceed my plan limits?',
            answer: 'Free tier users will be prompted to upgrade when they reach their monthly limit. Pro and Premium users have unlimited creations, so you\'ll never hit a limit.',
        },
        {
            question: 'Do you offer refunds?',
            answer: 'We offer a 30-day money-back guarantee for all paid plans. If you\'re not satisfied, contact us within 30 days of your purchase for a full refund, no questions asked.',
        },
    ];

    const getTierIcon = (tier: PricingTier) => {
        switch (tier.tier) {
            case 'free':
                return <Star className="w-6 h-6" />;
            case 'pro':
                return <Crown className="w-6 h-6" />;
            case 'premium':
                return <Sparkles className="w-6 h-6" />;
        }
    };

    const getTierGradient = (tier: PricingTier) => {
        switch (tier.tier) {
            case 'free':
                return 'from-slate-500/20 to-slate-600/20';
            case 'pro':
                return 'from-indigo-500/30 via-purple-500/30 to-pink-500/30';
            case 'premium':
                return 'from-amber-500/30 via-orange-500/30 to-yellow-500/30';
        }
    };

    if (showSuccess) {
        return (
            <div className="h-full flex flex-col bg-slate-950 overflow-hidden">
                <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/95 backdrop-blur-xl sticky top-0 z-20">
                    <button
                        onClick={onBack}
                        className="p-2 hover:bg-slate-800 rounded-full transition-all duration-200 active:scale-95"
                        aria-label="Go back"
                    >
                        <ArrowLeft className="w-5 h-5 text-white" />
                    </button>
                    <h1 className="text-white font-bold text-lg">Payment Successful</h1>
                    <div className="w-9" />
                </div>
                <div className="flex-1 flex items-center justify-center p-6">
                    <GlassCard className="max-w-md w-full p-8 text-center">
                        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-emerald-500 to-green-600 flex items-center justify-center shadow-2xl shadow-emerald-500/40">
                            <Check className="w-10 h-10 text-white" />
                        </div>
                        <h2 className="text-3xl font-black text-white mb-4">Welcome to Pro!</h2>
                        <p className="text-slate-300 mb-8 leading-relaxed">
                            Your subscription is now active. Start creating unlimited videos with premium features!
                        </p>
                        <button
                            onClick={() => {
                                setShowSuccess(false);
                                onBack();
                            }}
                            className="w-full py-4 rounded-2xl bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white font-bold text-lg shadow-2xl shadow-indigo-500/40 hover:shadow-indigo-500/60 transition-all duration-300"
                        >
                            Start Creating
                        </button>
                    </GlassCard>
                </div>
            </div>
        );
    }

    return (
        <div className="h-full flex flex-col bg-slate-950 overflow-hidden">
            {/* Header */}
            <div className="flex items-center justify-between p-4 border-b border-slate-800 bg-slate-950/95 backdrop-blur-xl sticky top-0 z-20">
                <button
                    onClick={onBack}
                    className="p-2 hover:bg-slate-800 rounded-full transition-all duration-200 active:scale-95"
                    aria-label="Go back"
                >
                    <ArrowLeft className="w-5 h-5 text-white" />
                </button>
                <h1 className="text-white font-bold text-lg">Upgrade to Pro</h1>
                <div className="w-9" />
            </div>

            <div className="flex-1 overflow-y-auto">
                {/* Hero Section with Animated Background */}
                <div className="relative px-6 pt-12 pb-8 text-center overflow-hidden">
                    {/* Animated gradient background */}
                    <div className="absolute inset-0 bg-gradient-to-br from-indigo-600/20 via-purple-600/15 to-pink-600/20 animate-pulse-slow" />
                    <div className="absolute inset-0 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-indigo-900/40 via-transparent to-transparent" />

                    {/* Floating elements for depth */}
                    <div className="absolute top-20 left-10 w-32 h-32 bg-purple-500/10 rounded-full blur-2xl animate-float" />
                    <div className="absolute bottom-10 right-10 w-40 h-40 bg-indigo-500/10 rounded-full blur-3xl animate-float-delayed" />

                    <div className="relative z-10">
                        {/* Crown icon with shadow */}
                        <div className="w-20 h-20 mx-auto mb-6 rounded-full bg-gradient-to-br from-amber-400 via-yellow-400 to-orange-500 flex items-center justify-center shadow-2xl shadow-amber-500/40 animate-float-slow relative">
                            <div className="absolute inset-0 rounded-full bg-gradient-to-br from-amber-300 to-orange-400 blur-xl opacity-60" />
                            <Crown className="w-10 h-10 text-white relative z-10" />
                        </div>

                        <h2 className="text-4xl md:text-5xl font-black text-transparent bg-clip-text bg-gradient-to-r from-amber-200 via-yellow-300 to-amber-200 tracking-tighter mb-3 animate-gradient">
                            Choose Your Plan
                        </h2>
                        <p className="text-slate-300 max-w-sm mx-auto text-base md:text-lg leading-relaxed">
                            Unlock the full power of KaraokeGenie with plans designed for every creator.
                        </p>
                    </div>
                </div>

                {/* Pricing Cards */}
                <div className="px-6 pb-8">
                    <div className="grid grid-cols-1 md:grid-cols-3 gap-6 max-w-6xl mx-auto">
                        {PRICING_TIERS.map((tier) => {
                            const isPopular = tier.popular;
                            const isLoadingTier = isLoading === tier.id;

                            return (
                                <div
                                    key={tier.id}
                                    className={`relative transition-all duration-300 ${
                                        isPopular
                                            ? 'md:scale-105 md:-mt-4 z-10'
                                            : 'hover:scale-[1.02]'
                                    }`}
                                >
                                    {/* Popular Badge */}
                                    {isPopular && (
                                        <div className="absolute -top-4 left-1/2 -translate-x-1/2 z-20">
                                            <div className="bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 text-white text-xs font-bold px-4 py-1.5 rounded-full shadow-lg flex items-center gap-1.5">
                                                <TrendingUp className="w-3.5 h-3.5" />
                                                Most Popular
                                            </div>
                                        </div>
                                    )}

                                    {/* Savings Badge */}
                                    {tier.savings && (
                                        <div className="absolute -top-4 right-4 z-20">
                                            <div className="bg-emerald-500 text-white text-xs font-bold px-3 py-1 rounded-full shadow-lg">
                                                {tier.savings}
                                            </div>
                                        </div>
                                    )}

                                    <GlassCard
                                        className={`h-full shadow-2xl ${
                                            isPopular
                                                ? 'shadow-indigo-500/30 border-indigo-500/50'
                                                : 'shadow-slate-900/50'
                                        }`}
                                        glowColor={isPopular ? 'indigo' : 'purple'}
                                    >
                                        <div className="p-6 md:p-8 flex flex-col h-full">
                                            {/* Tier Header */}
                                            <div className="text-center mb-6">
                                                <div
                                                    className={`w-16 h-16 mx-auto mb-4 rounded-2xl bg-gradient-to-br ${getTierGradient(
                                                        tier
                                                    )} flex items-center justify-center shadow-lg`}
                                                >
                                                    {getTierIcon(tier)}
                                                </div>
                                                <h3 className="text-2xl font-black text-white mb-2">{tier.name}</h3>
                                                {tier.tier !== 'free' && (
                                                    <div className="flex items-baseline justify-center gap-1">
                                                        <span className="text-slate-400 text-lg font-medium">$</span>
                                                        <span className="text-5xl font-black text-white">
                                                            {tier.price}
                                                        </span>
                                                        <span className="text-slate-400 text-lg font-medium">
                                                            /{tier.interval}
                                                        </span>
                                                    </div>
                                                )}
                                                {tier.tier === 'free' && (
                                                    <div className="text-3xl font-black text-white">Free</div>
                                                )}
                                            </div>

                                            {/* Features List */}
                                            <div className="flex-1 space-y-3 mb-8">
                                                {tier.features.map((feature, index) => (
                                                    <div
                                                        key={index}
                                                        className={`flex items-start gap-3 p-2.5 rounded-xl transition-all duration-200 ${
                                                            feature.highlight
                                                                ? 'bg-indigo-500/10 border border-indigo-500/20'
                                                                : ''
                                                        }`}
                                                    >
                                                        <div
                                                            className={`w-5 h-5 rounded-lg flex items-center justify-center shrink-0 mt-0.5 ${
                                                                feature.included
                                                                    ? 'bg-emerald-500/20'
                                                                    : 'bg-slate-700/50'
                                                            }`}
                                                        >
                                                            {feature.included ? (
                                                                <Check className="w-3.5 h-3.5 text-emerald-400" />
                                                            ) : (
                                                                <X className="w-3.5 h-3.5 text-slate-500" />
                                                            )}
                                                        </div>
                                                        <span
                                                            className={`text-sm ${
                                                                feature.included
                                                                    ? feature.highlight
                                                                        ? 'text-white font-semibold'
                                                                        : 'text-slate-200'
                                                                    : 'text-slate-500 line-through'
                                                            }`}
                                                        >
                                                            {feature.text}
                                                        </span>
                                                    </div>
                                                ))}
                                            </div>

                                            {/* CTA Button */}
                                            {tier.tier === 'free' ? (
                                                <div className="w-full py-4 rounded-2xl bg-slate-800/50 text-slate-400 font-semibold text-center border border-slate-700/50">
                                                    Current Plan
                                                </div>
                                            ) : (
                                                <button
                                                    onClick={() => handleUpgrade(tier)}
                                                    disabled={isLoadingTier}
                                                    className={`w-full py-4 rounded-2xl text-white font-bold text-lg shadow-2xl transition-all duration-300 disabled:opacity-60 disabled:cursor-not-allowed relative overflow-hidden group ${
                                                        isPopular
                                                            ? 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500 shadow-indigo-500/40 hover:shadow-indigo-500/60'
                                                            : 'bg-gradient-to-r from-slate-700 to-slate-800 hover:from-slate-600 hover:to-slate-700'
                                                    }`}
                                                >
                                                    {/* Button shine effect */}
                                                    <div className="absolute inset-0 bg-gradient-to-r from-transparent via-white/20 to-transparent translate-x-[-100%] group-hover:translate-x-[100%] transition-transform duration-1000" />

                                                    <span className="flex items-center justify-center gap-2 relative z-10">
                                                        {isLoadingTier ? (
                                                            <>
                                                                <Loader2 className="w-5 h-5 animate-spin" />
                                                                Processing...
                                                            </>
                                                        ) : (
                                                            <>
                                                                <Sparkles className="w-5 h-5" />
                                                                Upgrade Now
                                                            </>
                                                        )}
                                                    </span>
                                                </button>
                                            )}
                                        </div>
                                    </GlassCard>
                                </div>
                            );
                        })}
                    </div>
                </div>

                {/* Error Message */}
                {error && (
                    <div className="px-6 pb-4">
                        <div className="max-w-6xl mx-auto p-4 rounded-xl bg-red-500/10 border border-red-500/20 backdrop-blur-sm">
                            <div className="flex items-start gap-3">
                                <X className="w-5 h-5 text-red-400 shrink-0 mt-0.5" />
                                <div className="flex-1">
                                    <p className="text-red-400 text-sm font-medium">{error}</p>
                                    {!currentUser && (
                                        <p className="text-red-300/80 text-xs mt-1">
                                            Please sign in to continue with your purchase.
                                        </p>
                                    )}
                                </div>
                                <button
                                    onClick={() => setError(null)}
                                    className="text-red-400 hover:text-red-300 transition-colors"
                                >
                                    <X className="w-4 h-4" />
                                </button>
                            </div>
                        </div>
                    </div>
                )}

                {/* Trust badges */}
                <div className="px-6 pb-8">
                    <div className="flex items-center justify-center gap-6 text-slate-400 text-sm flex-wrap max-w-6xl mx-auto">
                        <span className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
                                <Shield className="w-4 h-4 text-emerald-400" />
                            </div>
                            Secure payment
                        </span>
                        <span className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
                                <Check className="w-4 h-4 text-emerald-400" />
                            </div>
                            Cancel anytime
                        </span>
                        <span className="flex items-center gap-2">
                            <div className="w-6 h-6 rounded-full bg-emerald-500/20 flex items-center justify-center">
                                <Star className="w-4 h-4 text-emerald-400" />
                            </div>
                            30-day guarantee
                        </span>
                    </div>
                </div>

                {/* FAQ Section */}
                <div className="px-6 pb-12">
                    <h3 className="text-white text-2xl font-bold mb-6 text-center">Frequently Asked Questions</h3>
                    <div className="space-y-3 max-w-3xl mx-auto">
                        {faqs.map((faq, index) => (
                            <div
                                key={index}
                                className="border border-slate-700/50 rounded-2xl overflow-hidden backdrop-blur-sm bg-slate-800/30 transition-all duration-300 hover:border-slate-600/50"
                            >
                                <button
                                    onClick={() => setFaqOpen(faqOpen === index ? null : index)}
                                    className="w-full p-5 flex items-center justify-between text-left hover:bg-slate-700/20 transition-colors"
                                >
                                    <span className="text-slate-200 font-medium pr-4">{faq.question}</span>
                                    <ChevronDown
                                        className={`w-5 h-5 text-slate-400 transition-transform duration-300 shrink-0 ${
                                            faqOpen === index ? 'rotate-180' : ''
                                        }`}
                                    />
                                </button>
                                <div
                                    className={`overflow-hidden transition-all duration-300 ${
                                        faqOpen === index ? 'max-h-96' : 'max-h-0'
                                    }`}
                                >
                                    <p className="px-5 pb-5 text-slate-400 leading-relaxed">{faq.answer}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>

                {/* Bottom spacing for mobile */}
                <div className="h-8" />
            </div>
        </div>
    );
};

export default PricingPage;
