import * as admin from 'firebase-admin';
import Stripe from 'stripe';
import { db } from '../../firebase';
import { stripeService } from './StripeService';
import { Logger } from '../../utils/observability';

export class SubscriptionService {
    private static instance: SubscriptionService;

    private constructor() { }

    public static getInstance(): SubscriptionService {
        if (!SubscriptionService.instance) {
            SubscriptionService.instance = new SubscriptionService();
        }
        return SubscriptionService.instance;
    }

    /**
     * Update user's subscription data in Firestore based on Stripe subscription object
     */
    public async handleSubscriptionUpdate(subscription: Stripe.Subscription): Promise<void> {
        const userId = subscription.metadata?.firebaseUserId;
        if (!userId) {
            Logger.event('subscription_update_skipped', { reason: 'no_user_id', subscriptionId: subscription.id });
            return;
        }

        Logger.event('subscription_update_handling', { userId, subscriptionId: subscription.id, status: subscription.status });

        const userRef = db.doc(`users/${userId}`);
        const privateRef = userRef.collection('private').doc('data');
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
            stripeCustomerId: subscription.customer as string,
        };

        // Store sensitive data in private subcollection
        await privateRef.set({
            subscription: subscriptionData,
            stripeCustomerId: subscriptionData.stripeCustomerId,
            lastSubscriptionUpdate: admin.firestore.FieldValue.serverTimestamp(),
        }, { merge: true });

        // Store only minimal non-sensitive status in root user doc for UI gating
        await userRef.update({
            subscriptionStatus: subscription.status,
            subscriptionTier: subscriptionData.tier,
        });
    }

    /**
     * Handle subscription deletion (cleanup)
     */
    public async handleSubscriptionDeleted(subscription: Stripe.Subscription): Promise<void> {
        const userId = subscription.metadata?.firebaseUserId;
        if (!userId) return;

        Logger.event('subscription_deleted_handling', { userId, subscriptionId: subscription.id });

        const userRef = db.doc(`users/${userId}`);
        const privateRef = userRef.collection('private').doc('data');

        await privateRef.update({
            subscription: admin.firestore.FieldValue.delete(),
        });

        await userRef.update({
            subscriptionStatus: 'canceled',
            subscriptionTier: 'free',
        });
    }

    /**
     * Handle payment failure events
     */
    public async handlePaymentFailed(invoice: Stripe.Invoice): Promise<void> {
        const subscriptionId = invoice.subscription as string;
        if (!subscriptionId) return;

        // Retrieve subscription to get metadata (userId)
        // We could also trust invoice metadata if we set it there, but subscription is safer
        const subscription = await stripeService.getSubscription(subscriptionId);
        const userId = subscription.metadata?.firebaseUserId;

        if (userId) {
            Logger.event('payment_failed_handling', { userId, invoiceId: invoice.id });

            const userRef = db.doc(`users/${userId}`);
            const privateRef = userRef.collection('private').doc('data');

            await privateRef.update({
                lastPaymentFailed: admin.firestore.FieldValue.serverTimestamp(),
            });

            // Update status immediately (Stripe might not send subscription.updated immediately on payment failure)
            await userRef.update({
                subscriptionStatus: subscription.status,
            });
        }
    }
}

export const subscriptionService = SubscriptionService.getInstance();
