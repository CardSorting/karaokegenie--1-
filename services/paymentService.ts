import { loadStripe, Stripe } from '@stripe/stripe-js';
import { auth } from '../firebaseConfig';

// Define the environment variable type for safety
declare global {
    interface ImportMetaEnv {
        readonly VITE_STRIPE_PUBLISHABLE_KEY: string;
        readonly VITE_STRIPE_PRICE_ID_PRO?: string;
        readonly VITE_STRIPE_PRICE_ID_PREMIUM?: string;
        readonly VITE_FIREBASE_PROJECT_ID: string;
        readonly VITE_FIREBASE_REGION?: string;
        readonly VITE_API_URL?: string;
    }
}

let stripePromise: Promise<Stripe | null>;

export const getStripe = (): Promise<Stripe | null> => {
    if (!stripePromise) {
        const publishableKey = (import.meta as any).env?.VITE_STRIPE_PUBLISHABLE_KEY || '';
        if (!publishableKey || publishableKey.includes('xxxx')) {
            console.warn('Stripe publishable key not configured');
            return Promise.resolve(null);
        }
        stripePromise = loadStripe(publishableKey);
    }
    return stripePromise;
};

// Helper to get authentication headers
const getAuthHeaders = async () => {
    const user = auth.currentUser;
    if (!user) return { 'Content-Type': 'application/json' };
    const token = await user.getIdToken();
    return {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
    };
};

// Helper to get Firebase Functions URL
const getFunctionsUrl = (functionName: string): string => {
    // Check for explicit API URL first (Cloud Run)
    const apiUrl = (import.meta as any).env?.VITE_API_URL;
    if (apiUrl) {
        return `${apiUrl.replace(/\/$/, '')}/${functionName}`;
    }

    const projectId = (import.meta as any).env?.VITE_FIREBASE_PROJECT_ID || 'dreambeebee';
    const region = (import.meta as any).env?.VITE_FIREBASE_REGION || 'us-central1';

    // Check if we're using emulator
    if ((import.meta as any).env?.VITE_USE_FUNCTIONS_EMULATOR === 'true') {
        return `http://localhost:5001/${projectId}/${region}/${functionName}`;
    }

    return `https://${region}-${projectId}.cloudfunctions.net/${functionName}`;
};

export interface CheckoutSessionResult {
    success: boolean;
    sessionId?: string;
    url?: string;
    error?: string;
    errorCode?: string;
}

export interface CreateCheckoutSessionParams {
    priceId: string;
    userId?: string;
    successUrl?: string;
    cancelUrl?: string;
    metadata?: Record<string, string>;
}

/**
 * Creates a Stripe Checkout Session
 * Industry best practice: Server-side session creation for security
 */
export const createCheckoutSession = async (
    params: CreateCheckoutSessionParams
): Promise<CheckoutSessionResult> => {
    try {
        const stripe = await getStripe();
        if (!stripe) {
            return {
                success: false,
                error: 'Payment system unavailable. Please try again later.',
                errorCode: 'STRIPE_NOT_INITIALIZED',
            };
        }

        const endpoint = getFunctionsUrl('createCheckoutSession');

        // Best practice: Create session on backend for security
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: await getAuthHeaders(),
            body: JSON.stringify({
                priceId: params.priceId,
                userId: params.userId,
                successUrl: params.successUrl || `${window.location.origin}/?success=true`,
                cancelUrl: params.cancelUrl || `${window.location.origin}/?canceled=true`,
                metadata: params.metadata || {},
            }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Server error: ${response.status}`);
        }

        const session = await response.json();

        if (!session.id || !session.url) {
            throw new Error('Invalid session response from server');
        }

        // Redirect to Stripe Checkout URL
        window.location.href = session.url;

        return {
            success: true,
            sessionId: session.id,
            url: session.url,
        };
    } catch (error: any) {
        console.error('Checkout session creation failed:', error);

        // Handle network errors gracefully
        if (error.name === 'TypeError' && error.message.includes('fetch')) {
            return {
                success: false,
                error: 'Unable to connect to payment server. Please check your connection and try again.',
                errorCode: 'NETWORK_ERROR',
            };
        }

        return {
            success: false,
            error: error.message || 'An unexpected error occurred. Please try again.',
            errorCode: error.code || 'UNKNOWN_ERROR',
        };
    }
};

/**
 * Retrieves subscription status for a user
 */
export const getSubscriptionStatus = async (userId: string): Promise<{
    success: boolean;
    subscription?: any;
    error?: string;
}> => {
    try {
        const endpoint = getFunctionsUrl('getSubscriptionStatus');
        const response = await fetch(`${endpoint}?userId=${userId}`, {
            method: 'GET',
            headers: await getAuthHeaders(),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Failed to fetch subscription: ${response.status}`);
        }

        const data = await response.json();
        return {
            success: true,
            subscription: data.subscription,
        };
    } catch (error: any) {
        console.error('Failed to get subscription status:', error);
        return {
            success: false,
            error: error.message || 'Failed to fetch subscription status',
        };
    }
};

/**
 * Cancels a subscription
 */
export const cancelSubscription = async (
    subscriptionId: string,
    cancelImmediately: boolean = false
): Promise<{
    success: boolean;
    error?: string;
}> => {
    try {
        const endpoint = getFunctionsUrl('cancelSubscription');
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: await getAuthHeaders(),
            body: JSON.stringify({
                subscriptionId,
                cancelImmediately,
            }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Failed to cancel subscription: ${response.status}`);
        }

        return { success: true };
    } catch (error: any) {
        console.error('Failed to cancel subscription:', error);
        return {
            success: false,
            error: error.message || 'Failed to cancel subscription',
        };
    }
};

/**
 * Creates a billing portal session for subscription management
 */
export const createBillingPortalSession = async (
    customerId: string,
    returnUrl: string
): Promise<{
    success: boolean;
    url?: string;
    error?: string;
}> => {
    try {
        const endpoint = getFunctionsUrl('createPortalSession');
        const response = await fetch(endpoint, {
            method: 'POST',
            headers: await getAuthHeaders(),
            body: JSON.stringify({
                customerId,
                returnUrl,
            }),
        });

        if (!response.ok) {
            const errorData = await response.json().catch(() => ({}));
            throw new Error(errorData.error || `Failed to create portal session: ${response.status}`);
        }

        const session = await response.json();
        return {
            success: true,
            url: session.url,
        };
    } catch (error: any) {
        console.error('Failed to create billing portal session:', error);
        return {
            success: false,
            error: error.message || 'Failed to open billing portal',
        };
    }
};
