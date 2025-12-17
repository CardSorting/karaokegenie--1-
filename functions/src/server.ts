import express from 'express';
import * as admin from 'firebase-admin';
import Stripe from 'stripe';
import cors from 'cors';

// Initialize App
const app = express();

// Initialize Firebase Admin
if (!admin.apps.length) {
    admin.initializeApp();
}

// Initialize Stripe
const stripe = new Stripe(process.env.STRIPE_SECRET_KEY || '', {
    apiVersion: '2023-10-16',
});

// Helper function to map Stripe price ID to tier
function mapPriceIdToTier(priceId: string): 'free' | 'pro' | 'premium' {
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

// Internal Helper Functions for Webhooks
async function handleSubscriptionUpdate(subscription: Stripe.Subscription) {
    const userId = subscription.metadata?.firebaseUserId;
    if (!userId) return;

    const userRef = admin.firestore().doc(`users/${userId}`);
    const price = subscription.items.data[0]?.price;

    const subscriptionData = {
        id: subscription.id,
        userId,
        status: subscription.status,
        tier: mapPriceIdToTier(price?.id || ''),
        currentPeriodStart: subscription.current_period_start * 1000,
        currentPeriodEnd: subscription.current_period_end * 1000,
        cancelAtPeriodEnd: subscription.cancel_at_period_end,
        stripeSubscriptionId: subscription.id,
        stripeCustomerId: subscription.customer as string,
    };

    await userRef.update({
        subscription: subscriptionData,
        subscriptionStatus: subscription.status,
        subscriptionTier: subscriptionData.tier,
        lastSubscriptionUpdate: admin.firestore.FieldValue.serverTimestamp(),
    });
}

async function handleCheckoutCompleted(session: Stripe.Checkout.Session) {
    const userId = session.metadata?.firebaseUserId;
    if (!userId) return;

    const subscriptionId = session.subscription as string;
    if (!subscriptionId) return;

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    await handleSubscriptionUpdate(subscription);
}

async function handleSubscriptionDeleted(subscription: Stripe.Subscription) {
    const userId = subscription.metadata?.firebaseUserId;
    if (!userId) return;

    const userRef = admin.firestore().doc(`users/${userId}`);
    await userRef.update({
        subscription: admin.firestore.FieldValue.delete(),
        subscriptionStatus: 'canceled',
        subscriptionTier: 'free',
    });
}

async function handlePaymentSucceeded(invoice: Stripe.Invoice) {
    const subscriptionId = invoice.subscription as string;
    if (!subscriptionId) return;

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    await handleSubscriptionUpdate(subscription);
}

async function handlePaymentFailed(invoice: Stripe.Invoice) {
    const subscriptionId = invoice.subscription as string;
    if (!subscriptionId) return;

    const subscription = await stripe.subscriptions.retrieve(subscriptionId);
    const userId = subscription.metadata?.firebaseUserId;

    if (userId) {
        const userRef = admin.firestore().doc(`users/${userId}`);
        await userRef.update({
            subscriptionStatus: subscription.status,
            lastPaymentFailed: admin.firestore.FieldValue.serverTimestamp(),
        });
    }
}

// Middleware
const corsMiddleware = cors({ origin: true });
app.use(corsMiddleware);

// Webhook endpoint (needs raw body)
app.post('/stripeWebhook', express.raw({ type: 'application/json' }), async (req, res) => {
    const sig = req.headers['stripe-signature'] as string;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
        console.error('STRIPE_WEBHOOK_SECRET is not set');
        res.status(500).json({ error: 'Webhook secret not configured' });
        return;
    }

    let event: Stripe.Event;

    try {
        event = stripe.webhooks.constructEvent(req.body, sig, webhookSecret);
    } catch (err: any) {
        console.error('Webhook signature verification failed:', err.message);
        res.status(400).json({ error: `Webhook Error: ${err.message}` });
        return;
    }

    try {
        switch (event.type) {
            case 'checkout.session.completed': {
                const session = event.data.object as Stripe.Checkout.Session;
                await handleCheckoutCompleted(session);
                break;
            }
            case 'customer.subscription.created':
            case 'customer.subscription.updated': {
                const subscription = event.data.object as Stripe.Subscription;
                await handleSubscriptionUpdate(subscription);
                break;
            }
            case 'customer.subscription.deleted': {
                const subscription = event.data.object as Stripe.Subscription;
                await handleSubscriptionDeleted(subscription);
                break;
            }
            case 'invoice.payment_succeeded': {
                const invoice = event.data.object as Stripe.Invoice;
                await handlePaymentSucceeded(invoice);
                break;
            }
            case 'invoice.payment_failed': {
                const invoice = event.data.object as Stripe.Invoice;
                await handlePaymentFailed(invoice);
                break;
            }
            default:
                console.log(`Unhandled event type: ${event.type}`);
        }
        res.status(200).json({ received: true });
    } catch (error: any) {
        console.error('Error processing webhook:', error);
        res.status(500).json({ error: error.message });
    }
});

// JSON parsing for other routes
app.use(express.json());

// Create Checkout Session
app.post('/createCheckoutSession', async (req, res) => {
    try {
        const { priceId, userId, successUrl, cancelUrl, metadata } = req.body;

        if (!priceId) {
            return res.status(400).json({ error: 'priceId is required' });
        }

        if (!userId) {
            return res.status(400).json({ error: 'userId is required' });
        }

        // Verify user exists in Firestore
        const userRef = admin.firestore().doc(`users/${userId}`);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get or create Stripe customer
        let customerId: string;
        const userData = userDoc.data();

        if (userData?.stripeCustomerId) {
            customerId = userData.stripeCustomerId;
        } else {
            // Create new Stripe customer
            const customer = await stripe.customers.create({
                email: userData?.email || undefined,
                name: userData?.displayName || undefined,
                metadata: {
                    firebaseUserId: userId,
                },
            });

            customerId = customer.id;

            // Save customer ID to Firestore
            await userRef.update({ stripeCustomerId: customerId });
        }

        // Create checkout session
        const session = await stripe.checkout.sessions.create({
            customer: customerId,
            payment_method_types: ['card'],
            line_items: [
                {
                    price: priceId,
                    quantity: 1,
                },
            ],
            mode: 'subscription',
            success_url: successUrl || `${req.headers.origin}/pricing?success=true`,
            cancel_url: cancelUrl || `${req.headers.origin}/pricing?canceled=true`,
            metadata: {
                firebaseUserId: userId,
                ...metadata,
            },
            subscription_data: {
                metadata: {
                    firebaseUserId: userId,
                    ...metadata,
                },
            },
            allow_promotion_codes: true,
        });

        return res.status(200).json({
            id: session.id,
            url: session.url,
        });
    } catch (error: any) {
        console.error('Error creating checkout session:', error);
        return res.status(500).json({
            error: error.message || 'Failed to create checkout session',
        });
    }
});

// Get Subscription Status
app.get('/getSubscriptionStatus', async (req, res) => {
    try {
        const userId = req.query.userId as string;

        if (!userId) {
            return res.status(400).json({ error: 'userId is required' });
        }

        // Get user from Firestore
        const userRef = admin.firestore().doc(`users/${userId}`);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).json({ error: 'User not found' });
        }

        const userData = userDoc.data();
        const stripeCustomerId = userData?.stripeCustomerId;

        if (!stripeCustomerId) {
            return res.status(200).json({ subscription: null });
        }

        // Get subscriptions from Stripe
        const subscriptions = await stripe.subscriptions.list({
            customer: stripeCustomerId,
            status: 'all',
            limit: 1,
        });

        if (subscriptions.data.length === 0) {
            return res.status(200).json({ subscription: null });
        }

        const subscription = subscriptions.data[0];
        const price = subscription.items.data[0]?.price;

        // Map to our subscription format
        const subscriptionData = {
            id: subscription.id,
            userId,
            status: subscription.status,
            tier: mapPriceIdToTier(price?.id || ''),
            currentPeriodStart: subscription.current_period_start * 1000,
            currentPeriodEnd: subscription.current_period_end * 1000,
            cancelAtPeriodEnd: subscription.cancel_at_period_end,
            stripeSubscriptionId: subscription.id,
            stripeCustomerId: stripeCustomerId,
        };

        // Update Firestore with subscription data
        await userRef.update({
            subscription: subscriptionData,
            subscriptionStatus: subscription.status,
            subscriptionTier: subscriptionData.tier,
        });

        return res.status(200).json({ subscription: subscriptionData });
    } catch (error: any) {
        console.error('Error getting subscription status:', error);
        return res.status(500).json({
            error: error.message || 'Failed to get subscription status',
        });
    }
});

// Cancel Subscription
app.post('/cancelSubscription', async (req, res) => {
    try {
        const { subscriptionId, cancelImmediately } = req.body;

        if (!subscriptionId) {
            return res.status(400).json({ error: 'subscriptionId is required' });
        }

        let subscription: Stripe.Subscription;

        if (cancelImmediately) {
            // Cancel immediately
            subscription = await stripe.subscriptions.cancel(subscriptionId);
        } else {
            // Cancel at period end
            subscription = await stripe.subscriptions.update(subscriptionId, {
                cancel_at_period_end: true,
            });
        }

        // Update Firestore
        const userId = subscription.metadata?.firebaseUserId;
        if (userId) {
            const userRef = admin.firestore().doc(`users/${userId}`);
            await userRef.update({
                subscriptionStatus: subscription.status,
                cancelAtPeriodEnd: subscription.cancel_at_period_end,
            });
        }

        return res.status(200).json({
            success: true,
            subscription: {
                id: subscription.id,
                status: subscription.status,
                cancelAtPeriodEnd: subscription.cancel_at_period_end,
            },
        });
    } catch (error: any) {
        console.error('Error canceling subscription:', error);
        return res.status(500).json({
            error: error.message || 'Failed to cancel subscription',
        });
    }
});

// Create Billing Portal Session
app.post('/createPortalSession', async (req, res) => {
    try {
        const { customerId, returnUrl } = req.body;

        if (!customerId) {
            return res.status(400).json({ error: 'customerId is required' });
        }

        const session = await stripe.billingPortal.sessions.create({
            customer: customerId,
            return_url: returnUrl || req.headers.origin || '',
        });

        return res.status(200).json({
            url: session.url,
        });
    } catch (error: any) {
        console.error('Error creating portal session:', error);
        return res.status(500).json({
            error: error.message || 'Failed to create portal session',
        });
    }
});

// Start server
const port = process.env.PORT || 8080;
app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});
