import { Request, Response } from 'express';
import Stripe from 'stripe';
import { stripeService } from '../services/payment/StripeService';
import { subscriptionService } from '../services/payment/SubscriptionService';
import { Logger } from '../utils/observability';

/**
 * Handle Stripe Webhooks
 * Expects raw body for signature verification
 */
export const handleStripeWebhook = async (req: Request, res: Response) => {
    const sig = req.headers['stripe-signature'] as string;
    const webhookSecret = process.env.STRIPE_WEBHOOK_SECRET;

    if (!webhookSecret) {
        Logger.error('STRIPE_WEBHOOK_SECRET is not set');
        res.status(500).json({ error: 'Webhook secret not configured' });
        return;
    }

    let event: Stripe.Event;

    try {
        event = stripeService.constructWebhookEvent(req.body, sig, webhookSecret);
    } catch (err: any) {
        Logger.error('Webhook signature verification failed', err);
        res.status(400).json({ error: `Webhook Error: ${err.message}` });
        return;
    }

    try {
        switch (event.type) {
            case 'checkout.session.completed': {
                const session = event.data.object as Stripe.Checkout.Session;
                if (session.subscription) {
                    const subId = typeof session.subscription === 'string' ? session.subscription : session.subscription.id;
                    const sub = await stripeService.getSubscription(subId);
                    await subscriptionService.handleSubscriptionUpdate(sub);
                }
                break;
            }
            case 'customer.subscription.created':
            case 'customer.subscription.updated': {
                const subscription = event.data.object as Stripe.Subscription;
                await subscriptionService.handleSubscriptionUpdate(subscription);
                break;
            }
            case 'customer.subscription.deleted': {
                const subscription = event.data.object as Stripe.Subscription;
                await subscriptionService.handleSubscriptionDeleted(subscription);
                break;
            }
            case 'invoice.payment_succeeded': {
                const invoice = event.data.object as Stripe.Invoice;
                if (invoice.subscription) {
                    const subId = typeof invoice.subscription === 'string' ? invoice.subscription : invoice.subscription.id;
                    const sub = await stripeService.getSubscription(subId);
                    await subscriptionService.handleSubscriptionUpdate(sub);
                }
                break;
            }
            case 'invoice.payment_failed': {
                const invoice = event.data.object as Stripe.Invoice;
                await subscriptionService.handlePaymentFailed(invoice);
                break;
            }
            default:
                Logger.event('webhook_event_ignored', { type: event.type });
        }
        res.status(200).json({ received: true });
    } catch (error: any) {
        Logger.error('Error processing webhook', error);
        res.status(500).json({ error: error.message });
    }
};
