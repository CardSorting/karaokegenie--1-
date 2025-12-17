import { PricingTier } from '../types';
import { Zap, Sparkles, Crown, Check, Infinity, Star, Rocket, Shield, Palette, Video, Music, Layers } from 'lucide-react';

export const PRICING_TIERS: PricingTier[] = [
    {
        id: 'free',
        name: 'Starter',
        tier: 'free',
        price: 0,
        priceId: '',
        currency: 'USD',
        interval: 'month',
        features: [
            { text: '3 songs per month', included: true },
            { text: '30-second duration limit', included: true },
            { text: 'Standard audio quality', included: true },
            { text: 'Watermarked videos', included: true },
            { text: 'Public profile', included: true },
            { text: 'Full song duration', included: false },
            { text: 'High-fidelity audio', included: false },
            { text: 'Commercial rights', included: false },
        ],
    },
    {
        id: 'pro',
        name: 'Artist',
        tier: 'pro',
        price: 9,
        priceId: (import.meta as any).env?.VITE_STRIPE_PRICE_ID_PRO || 'price_pro_monthly',
        currency: 'USD',
        interval: 'month',
        popular: true,
        features: [
            { text: 'Unlimited song generation', included: true, highlight: true },
            { text: 'Full song duration (3 mins)', included: true, highlight: true },
            { text: 'High-quality audio (320kbps)', included: true },
            { text: 'No watermarks', included: true },
            { text: 'HD Video export (1080p)', included: true },
            { text: 'Lyrics synchronization', included: true },
            { text: 'Priority generation queue', included: true },
            { text: 'Commercial rights', included: false },
            { text: 'Lossless audio (WAV)', included: false },
        ],
    },
    {
        id: 'premium',
        name: 'Superstar',
        tier: 'premium',
        price: 19,
        priceId: (import.meta as any).env?.VITE_STRIPE_PRICE_ID_PREMIUM || 'price_premium_monthly',
        currency: 'USD',
        interval: 'month',
        savings: 'Save 22%',
        features: [
            { text: 'Everything in Artist', included: true, highlight: true },
            { text: 'Extended duration (5 mins)', included: true, highlight: true },
            { text: 'Lossless audio export (WAV)', included: true, highlight: true },
            { text: '4K Ultra-HD Video', included: true },
            { text: 'Commercial usage rights', included: true },
            { text: 'Custom style prompts', included: true },
            { text: 'Dedicated support', included: true },
            { text: 'Verified profile badge', included: true },
        ],
    },
];

export const PRICING_FEATURES_ICONS = {
    unlimited: Infinity,
    premium: Sparkles,
    hd: Video,
    watermark: Shield,
    priority: Zap,
    early: Rocket,
    support: Star,
    custom: Palette,
    api: Layers,
    commercial: Crown,
    manager: Star,
};

export const getTierByPriceId = (priceId: string): PricingTier | undefined => {
    return PRICING_TIERS.find(tier => tier.priceId === priceId);
};

export const getTierById = (tierId: string): PricingTier | undefined => {
    return PRICING_TIERS.find(tier => tier.id === tierId);
};

