export type ProcessStatus = 'idle' | 'loading' | 'success' | 'error';
export type AspectRatio = '16:9' | '9:16';
export type AppStep = 'upload' | 'processing' | 'studio' | 'export';
export type AppView = 'feed' | 'discovery' | 'profile' | 'create' | 'pricing';

export interface LyricLine {
  time: number;
  text: string;
}

export interface Scene {
  id: string;
  time: number;
  description: string;
  prompt: string;
  imageUrl: string | null;
  status: 'pending' | 'generating' | 'completed' | 'error';
}

export type GenerationPhase = 'uploading' | 'generating' | 'processing_images' | 'finalizing';

export interface ProcessingState {
  status: ProcessStatus;
  phase: GenerationPhase;
  message: string;
}

export enum RecorderState {
  IDLE = 'IDLE',
  RECORDING = 'RECORDING',
  PROCESSING = 'PROCESSING',
  COMPLETED = 'COMPLETED',
}

export interface VisualizerState {
  lyrics: LyricLine[];
  scenes: Scene[];
  currentTime: number;
  isPlaying: boolean;
  analyser: AnalyserNode | null;
  aspectRatio: AspectRatio;
}

// User profile
export interface User {
  id: string;
  username: string;
  displayName: string;
  avatarUrl: string | null;
  bio: string;
  createdAt: number;
  subscriptionTier?: 'free' | 'pro' | 'premium';
  subscriptionStatus?: 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete' | 'incomplete_expired' | 'unpaid';
}

// A published karaoke video
export interface KaraokeVideo {
  id: string;
  userId: string;
  user: User;
  audioUrl: string;
  thumbnailUrl: string | null;
  title: string;
  lyrics: LyricLine[];
  scenes: Scene[];
  duration: number;
  viewCount: number;
  createdAt: number;
  genre: string;
}

// Subscription and Payment Types
export type SubscriptionTier = 'free' | 'pro' | 'premium';
export type SubscriptionStatus = 'active' | 'canceled' | 'past_due' | 'trialing' | 'incomplete' | 'incomplete_expired' | 'unpaid';

export interface PricingTier {
  id: string;
  name: string;
  tier: SubscriptionTier;
  price: number;
  priceId: string;
  currency: string;
  interval: 'month' | 'year';
  features: PricingFeature[];
  popular?: boolean;
  savings?: string;
}

export interface PricingFeature {
  text: string;
  included: boolean;
  highlight?: boolean;
  tooltip?: string;
}

export interface Subscription {
  id: string;
  userId: string;
  status: SubscriptionStatus;
  tier: SubscriptionTier;
  currentPeriodStart: number;
  currentPeriodEnd: number;
  cancelAtPeriodEnd: boolean;
  stripeSubscriptionId?: string;
  stripeCustomerId?: string;
}

export interface CheckoutSessionResult {
  success: boolean;
  sessionId?: string;
  url?: string;
  error?: string;
  errorCode?: string;
}
