import { Request, Response } from 'express';
import { db } from '../firebase';
import { stripeService } from '../services/payment/StripeService';
import { Logger } from '../utils/observability';

/**
 * createCheckoutSession
 */
export const createCheckoutSession = async (req: Request, res: Response): Promise<void> => {
    try {
        const { priceId, userId, successUrl, cancelUrl, metadata } = req.body;
        const authenticatedUser = (req as any).user;

        if (!priceId) {
            res.status(400).json({ error: 'priceId is required' });
            return;
        }
        if (!userId) {
            res.status(400).json({ error: 'userId is required' });
            return;
        }
        // Authorization check
        if (userId !== authenticatedUser?.uid) {
            res.status(403).json({ error: 'Forbidden: Cannot create session for another user' });
            return;
        }

        const userRef = db.doc(`users/${userId}`);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        // Get or Create Customer
        let customerId: string | undefined;
        const userData = userDoc.data();
        const privateRef = userRef.collection('private').doc('data');
        const privateDoc = await privateRef.get();

        // Check private doc, then root doc (migration)
        if (privateDoc.exists) {
            customerId = privateDoc.data()?.stripeCustomerId;
        }
        if (!customerId && userData?.stripeCustomerId) {
            customerId = userData.stripeCustomerId;
            await privateRef.set({ stripeCustomerId: customerId }, { merge: true });
        }

        if (!customerId) {
            const customer = await stripeService.createCustomer({
                email: userData?.email,
                name: userData?.displayName,
                metadata: { firebaseUserId: userId },
            });
            customerId = customer.id;
            await privateRef.set({ stripeCustomerId: customerId }, { merge: true });
        }

        const session = await stripeService.createCheckoutSession({
            customer: customerId,
            payment_method_types: ['card'],
            line_items: [{ price: priceId, quantity: 1 }],
            mode: 'subscription',
            success_url: successUrl || `${req.headers.origin}/pricing?success=true`,
            cancel_url: cancelUrl || `${req.headers.origin}/pricing?canceled=true`,
            metadata: { firebaseUserId: userId, ...metadata },
            subscription_data: {
                metadata: { firebaseUserId: userId, ...metadata },
            },
            allow_promotion_codes: true,
        });

        res.status(200).json({ id: session.id, url: session.url });
    } catch (error: any) {
        Logger.error('Error creating checkout session', error);
        res.status(500).json({ error: error.message || 'Failed to create checkout session' });
    }
};

/**
 * getSubscriptionStatus
 */
export const getSubscriptionStatus = async (req: Request, res: Response): Promise<void> => {
    try {
        const userId = req.query.userId as string;
        const authenticatedUser = (req as any).user;

        if (!userId) {
            res.status(400).json({ error: 'userId is required' });
            return;
        }
        if (userId !== authenticatedUser?.uid) {
            res.status(403).json({ error: 'Forbidden' });
            return;
        }

        const userRef = db.doc(`users/${userId}`);
        const privateRef = userRef.collection('private').doc('data');

        const [userDoc, privateDoc] = await Promise.all([userRef.get(), privateRef.get()]);

        if (!userDoc.exists) {
            res.status(404).json({ error: 'User not found' });
            return;
        }

        let stripeCustomerId = privateDoc.data()?.stripeCustomerId || userDoc.data()?.stripeCustomerId;

        if (!stripeCustomerId) {
            res.status(200).json({ subscription: null });
            return;
        }

        const subscriptions = await stripeService.getSubscriptions(stripeCustomerId);

        if (subscriptions.length === 0) {
            res.status(200).json({ subscription: null });
            return;
        }

        const subscription = subscriptions[0];
        const price = subscription.items.data[0]?.price;

        const subscriptionData = {
            id: subscription.id,
            userId,
            status: subscription.status,
            tier: stripeService.mapPriceIdToTier(price?.id || ''),
            currentPeriodStart: subscription.current_period_start * 1000,
            currentPeriodEnd: subscription.current_period_end * 1000,
            cancelAtPeriodEnd: subscription.cancel_at_period_end,
            stripeSubscriptionId: subscription.id,
            stripeCustomerId,
        };

        // Sync back to Firestore lazily on read
        await privateRef.set({
            subscription: subscriptionData,
            stripeCustomerId,
        }, { merge: true });

        await userRef.update({
            subscriptionStatus: subscription.status,
            subscriptionTier: subscriptionData.tier,
        });

        res.status(200).json({ subscription: subscriptionData });
    } catch (error: any) {
        Logger.error('Error getting subscription status', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * cancelSubscription
 */
export const cancelSubscription = async (req: Request, res: Response): Promise<void> => {
    try {
        const { subscriptionId, cancelImmediately } = req.body;
        const authenticatedUser = (req as any).user;

        if (!subscriptionId) {
            res.status(400).json({ error: 'subscriptionId is required' });
            return;
        }

        const subToCheck = await stripeService.getSubscription(subscriptionId);
        if (subToCheck.metadata?.firebaseUserId !== authenticatedUser?.uid) {
            res.status(403).json({ error: 'Forbidden' });
            return;
        }

        const subscription = await stripeService.cancelSubscription(subscriptionId, cancelImmediately);

        // Update Firestore
        const userId = subscription.metadata?.firebaseUserId;
        if (userId) {
            const userRef = db.doc(`users/${userId}`);
            const privateRef = userRef.collection('private').doc('data');

            await privateRef.update({
                'subscription.status': subscription.status,
                'subscription.cancelAtPeriodEnd': subscription.cancel_at_period_end,
            });
            await userRef.update({
                subscriptionStatus: subscription.status,
            });
        }

        res.status(200).json({
            success: true,
            subscription: {
                id: subscription.id,
                status: subscription.status,
                cancelAtPeriodEnd: subscription.cancel_at_period_end,
            }
        });
    } catch (error: any) {
        Logger.error('Error canceling subscription', error);
        res.status(500).json({ error: error.message });
    }
};

/**
 * createPortalSession
 */
export const createPortalSession = async (req: Request, res: Response): Promise<void> => {
    try {
        const { customerId, returnUrl } = req.body;
        const authenticatedUser = (req as any).user;

        if (!customerId) {
            res.status(400).json({ error: 'customerId is required' });
            return;
        }

        // Retrieve customer to verify ownership (metadata check)
        const userRef = db.doc(`users/${authenticatedUser?.uid}`);
        const privateRef = userRef.collection('private').doc('data');
        const privateDoc = await privateRef.get();
        const storedCustomerId = privateDoc.data()?.stripeCustomerId;

        // Fallback to searching user doc if not in private (migration)
        let authorized = storedCustomerId === customerId;
        if (!authorized) {
            const userDoc = await userRef.get();
            authorized = userDoc.data()?.stripeCustomerId === customerId;
        }

        if (!authorized) {
            res.status(403).json({ error: 'Forbidden: Invalid customer ID for this user' });
            return;
        }

        const session = await stripeService.createPortalSession(customerId, returnUrl || req.headers.origin || '');

        res.status(200).json({ url: session.url });
    } catch (error: any) {
        Logger.error('Error creating portal session', error);
        res.status(500).json({ error: error.message });
    }
};
