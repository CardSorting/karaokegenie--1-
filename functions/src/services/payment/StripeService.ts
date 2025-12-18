import Stripe from 'stripe';
import { Logger } from '../../utils/observability';

export class StripeService {
    private stripe: Stripe;
    private static instance: StripeService;

    private constructor() {
        const stripeKey = process.env.STRIPE_SECRET_KEY;
        if (!stripeKey) {
            Logger.error('STRIPE_SECRET_KEY is not set');
            throw new Error('STRIPE_SECRET_KEY is not set');
        }

        this.stripe = new Stripe(stripeKey, {
            apiVersion: '2023-10-16',
        });
    }

    public static getInstance(): StripeService {
        if (!StripeService.instance) {
            StripeService.instance = new StripeService();
        }
        return StripeService.instance;
    }

    public getClient(): Stripe {
        return this.stripe;
    }

    /**
     * Map a Stripe price ID to our internal tier enum
     */
    public mapPriceIdToTier(priceId: string): 'free' | 'pro' | 'premium' {
        const proPriceIds = process.env.STRIPE_PRO_PRICE_IDS?.split(',') || [];
        const premiumPriceIds = process.env.STRIPE_PREMIUM_PRICE_IDS?.split(',') || [];

        if (proPriceIds.includes(priceId)) {
            return 'pro';
        }
        if (premiumPriceIds.includes(priceId)) {
            return 'premium';
        }
        return 'free';
    }

    /**
     * Create or retrieve a customer
     */
    public async createCustomer(params: Stripe.CustomerCreateParams): Promise<Stripe.Customer> {
        return this.stripe.customers.create(params);
    }

    /**
     * Create a checkout session
     */
    public async createCheckoutSession(params: Stripe.Checkout.SessionCreateParams): Promise<Stripe.Checkout.Session> {
        return this.stripe.checkout.sessions.create(params);
    }

    /**
     * Get subscriptions for a customer
     */
    public async getSubscriptions(customerId: string): Promise<Stripe.Subscription[]> {
        const subscriptions = await this.stripe.subscriptions.list({
            customer: customerId,
            status: 'all',
            limit: 1,
        });
        return subscriptions.data;
    }

    /**
     * Retrieve a specific subscription
     */
    public async getSubscription(subscriptionId: string): Promise<Stripe.Subscription> {
        return this.stripe.subscriptions.retrieve(subscriptionId);
    }

    /**
     * Cancel a subscription
     */
    public async cancelSubscription(subscriptionId: string, immediately: boolean = false): Promise<Stripe.Subscription> {
        if (immediately) {
            return this.stripe.subscriptions.cancel(subscriptionId);
        } else {
            return this.stripe.subscriptions.update(subscriptionId, {
                cancel_at_period_end: true,
            });
        }
    }

    /**
     * Create a billing portal session
     */
    public async createPortalSession(customerId: string, returnUrl: string): Promise<Stripe.BillingPortal.Session> {
        return this.stripe.billingPortal.sessions.create({
            customer: customerId,
            return_url: returnUrl,
        });
    }

    /**
     * Construct a webhook event from raw body and signature
     */
    public constructWebhookEvent(body: string | Buffer, signature: string, secret: string): Stripe.Event {
        return this.stripe.webhooks.constructEvent(body, signature, secret);
    }
}

export const stripeService = StripeService.getInstance();
