import { PricingTier } from '../types';
import { Zap, Sparkles, Crown, Check, Infinity, Star, Rocket, Shield, Palette, Video, Music, Layers } from 'lucide-react';

export const PRICING_TIERS: PricingTier[] = [
    {
        id: 'free',
        name: 'Free',
        tier: 'free',
        price: 0,
        priceId: '',
        currency: 'USD',
        interval: 'month',
        features: [
            { text: '5 video creations per month', included: true },
            { text: 'Standard visual styles', included: true },
            { text: '720p video export', included: true },
            { text: 'Watermarked videos', included: true },
            { text: 'Community support', included: true },
            { text: 'Unlimited video creations', included: false },
            { text: 'Premium visual styles', included: false },
            { text: 'HD video export', included: false },
            { text: 'Priority processing', included: false },
        ],
    },
    {
        id: 'pro',
        name: 'Pro',
        tier: 'pro',
        price: 9,
        priceId: (import.meta as any).env?.VITE_STRIPE_PRICE_ID_PRO || 'price_pro_monthly',
        currency: 'USD',
        interval: 'month',
        popular: true,
        features: [
            { text: 'Unlimited video creations', included: true, highlight: true },
            { text: 'Premium visual styles', included: true, highlight: true },
            { text: 'HD video export (1080p)', included: true, highlight: true },
            { text: 'No watermarks', included: true },
            { text: 'Priority processing', included: true },
            { text: 'Early access to features', included: true },
            { text: 'Email support', included: true },
            { text: 'Advanced customization', included: false },
            { text: '4K video export', included: false },
        ],
    },
    {
        id: 'premium',
        name: 'Premium',
        tier: 'premium',
        price: 19,
        priceId: (import.meta as any).env?.VITE_STRIPE_PRICE_ID_PREMIUM || 'price_premium_monthly',
        currency: 'USD',
        interval: 'month',
        savings: 'Save 22%',
        features: [
            { text: 'Everything in Pro', included: true, highlight: true },
            { text: '4K video export', included: true, highlight: true },
            { text: 'Advanced customization tools', included: true, highlight: true },
            { text: 'Custom branding options', included: true },
            { text: 'API access', included: true },
            { text: 'Priority support', included: true },
            { text: 'Commercial license', included: true },
            { text: 'Dedicated account manager', included: true },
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

