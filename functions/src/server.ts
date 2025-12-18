import express from 'express';
import * as admin from 'firebase-admin';
import Stripe from 'stripe';
import cors from 'cors';
import { renderVideo } from './controllers/videoController';
import { generateVideoAssets } from './controllers/assetController';
import { createVideo, updateProfile, incrementViewCount, checkUsername } from './controllers/dataController';
import { getFeed } from './controllers/feedController';

// Initialize App
const app = express();

// Initialize Firebase Admin (handled by controllers importing firebase.ts)
// But to be safe and explicit, let's ensure it's initialized before usage if we use it here.
// Actually, importing './controllers/dataController' triggers 'firebase.ts' execution which initializes app.
// So we can remove this block or keep it with a check (which is what it has).
// However, since we want to enforce the order, we should maybe import firebase.ts at the very top.
import './firebase';

// Middleware
const corsMiddleware = cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization'],
});

async function authenticate(req: express.Request, res: express.Response, next: express.NextFunction) {
    const authHeader = req.headers.authorization;
    if (!authHeader?.startsWith('Bearer ')) {
        console.error('Missing or invalid Authorization header');
        res.status(401).json({ error: 'Unauthorized: Missing or invalid token' });
        return;
    }

    const idToken = authHeader.split('Bearer ')[1];
    try {
        const decodedToken = await admin.auth().verifyIdToken(idToken);
        (req as any).user = decodedToken;
        next();
    } catch (error) {
        console.error('Error verifying ID token:', error);
        res.status(401).json({ error: 'Unauthorized: Invalid token' });
    }
}

app.use(corsMiddleware);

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
    const privateRef = userRef.collection('private').doc('data');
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
    const privateRef = userRef.collection('private').doc('data');

    await privateRef.update({
        subscription: admin.firestore.FieldValue.delete(),
    });

    await userRef.update({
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
        const privateRef = userRef.collection('private').doc('data');

        await privateRef.update({
            lastPaymentFailed: admin.firestore.FieldValue.serverTimestamp(),
        });

        await userRef.update({
            subscriptionStatus: subscription.status,
        });
    }
}

// Webhook endpoint (needs raw body) - NOT protected by 'authenticate' as it uses Stripe signature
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
app.use(express.json({ limit: '50mb' }));

// Create Checkout Session
app.post('/createCheckoutSession', authenticate, async (req, res) => {
    try {
        const { priceId, userId, successUrl, cancelUrl, metadata } = req.body;
        const authenticatedUser = (req as any).user;

        if (!priceId) {
            return res.status(400).json({ error: 'priceId is required' });
        }

        if (!userId) {
            return res.status(400).json({ error: 'userId is required' });
        }

        // AUTHORIZATION: Ensure user can only create session for themselves
        if (userId !== authenticatedUser.uid) {
            return res.status(403).json({ error: 'Forbidden: Cannot create session for another user' });
        }

        // Verify user exists in Firestore
        const userRef = admin.firestore().doc(`users/${userId}`);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get or create Stripe customer
        let customerId: string | undefined;
        const userData = userDoc.data();

        // 1. Check private subcollection first (New way)
        const privateRef = userRef.collection('private').doc('data');
        const privateDoc = await privateRef.get();
        if (privateDoc.exists) {
            customerId = privateDoc.data()?.stripeCustomerId;
        }

        // 2. Fallback to root doc (Migration support)
        if (!customerId && userData?.stripeCustomerId) {
            customerId = userData.stripeCustomerId;
            // Migrate to private subcollection
            await privateRef.set({ stripeCustomerId: customerId }, { merge: true });
            // Clean up root doc eventually (optional: await userRef.update({ stripeCustomerId: admin.firestore.FieldValue.delete() }))
        }

        if (customerId) {
            // Already have a customerId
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

            // Save customer ID to PRIVATE subcollection
            await privateRef.set({ stripeCustomerId: customerId }, { merge: true });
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
app.get('/getSubscriptionStatus', authenticate, async (req, res) => {
    try {
        const userId = req.query.userId as string;
        const authenticatedUser = (req as any).user;

        if (!userId) {
            return res.status(400).json({ error: 'userId is required' });
        }

        // AUTHORIZATION: Ensure user can only get status for themselves
        if (userId !== authenticatedUser.uid) {
            return res.status(403).json({ error: 'Forbidden: Cannot access another user\'s subscription status' });
        }

        // Get user from Firestore
        const userRef = admin.firestore().doc(`users/${userId}`);
        const userDoc = await userRef.get();

        if (!userDoc.exists) {
            return res.status(404).json({ error: 'User not found' });
        }

        // Get subscription info from PRIVATE subcollection or root (migration)
        const privateRef = userRef.collection('private').doc('data');
        const privateDoc = await privateRef.get();
        const userData = userDoc.data();

        let stripeCustomerId = privateDoc.data()?.stripeCustomerId || userData?.stripeCustomerId;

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

        // Update PRIVATE subcollection
        await privateRef.set({
            subscription: subscriptionData,
            stripeCustomerId: stripeCustomerId,
        }, { merge: true });

        // Update minimal public status
        await userRef.update({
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
app.post('/cancelSubscription', authenticate, async (req, res) => {
    try {
        const { subscriptionId, cancelImmediately } = req.body;
        const authenticatedUser = (req as any).user;

        if (!subscriptionId) {
            return res.status(400).json({ error: 'subscriptionId is required' });
        }

        // First, retrieve the subscription to check ownership
        const subscriptionToCancel = await stripe.subscriptions.retrieve(subscriptionId);
        if (subscriptionToCancel.metadata?.firebaseUserId !== authenticatedUser.uid) {
            return res.status(403).json({ error: 'Forbidden: Cannot cancel another user\'s subscription' });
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
            const privateRef = userRef.collection('private').doc('data');

            await privateRef.update({
                'subscription.status': subscription.status,
                'subscription.cancelAtPeriodEnd': subscription.cancel_at_period_end,
            });

            await userRef.update({
                subscriptionStatus: subscription.status,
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
app.post('/createPortalSession', authenticate, async (req, res) => {
    try {
        const { customerId, returnUrl } = req.body;
        const authenticatedUser = (req as any).user;

        if (!customerId) {
            res.status(400).json({ error: 'customerId is required' });
            return;
        }

        // AUTHORIZATION: Verify the customer belongs to the authenticated user
        const customer = await stripe.customers.retrieve(customerId);
        if ((customer as any).metadata?.firebaseUserId !== authenticatedUser.uid) {
            res.status(403).json({ error: 'Forbidden: Cannot access another user\'s billing portal' });
            return;
        }

        const session = await stripe.billingPortal.sessions.create({
            customer: customerId,
            return_url: returnUrl || req.headers.origin || '',
        });

        res.status(200).json({
            url: session.url,
        });
    } catch (error: any) {
        console.error('Error creating portal session:', error);
        res.status(500).json({
            error: error.message || 'Failed to create portal session',
        });
    }
});

// --- Modal ComfyUI Integration ---

const MODAL_API_URL = process.env.MODAL_API_URL || 'https://cardsorting--comfyui-api-v4-web.modal.run';

const createWorkflow = (prompt: string, width: number, height: number) => ({
    "1": {
        "class_type": "UNETLoader",
        "inputs": {
            "unet_name": "z_image_turbo_bf16.safetensors",
            "weight_dtype": "default"
        }
    },
    "2": {
        "class_type": "CLIPLoader",
        "inputs": {
            "clip_name": "qwen_3_4b.safetensors",
            "type": "lumina2",
            "device": "default"
        }
    },
    "3": {
        "class_type": "VAELoader",
        "inputs": {
            "vae_name": "ae.safetensors"
        }
    },
    "4": {
        "class_type": "EmptySD3LatentImage",
        "inputs": {
            "width": width,
            "height": height,
            "batch_size": 1
        }
    },
    "5": {
        "class_type": "CLIPTextEncode",
        "inputs": {
            "clip": ["2", 0],
            "text": prompt
        }
    },
    "6": {
        "class_type": "CLIPTextEncode",
        "inputs": {
            "clip": ["2", 0],
            "text": "low quality, blurry, distorted, low resolution"
        }
    },
    "7": {
        "class_type": "ModelSamplingAuraFlow",
        "inputs": {
            "model": ["1", 0],
            "shift": 3.0
        }
    },
    "8": {
        "class_type": "KSampler",
        "inputs": {
            "model": ["7", 0],
            "seed": Math.floor(Math.random() * 1000000000),
            "steps": 9,
            "cfg": 1.0,
            "sampler_name": "res_multistep",
            "scheduler": "simple",
            "denoise": 1.0,
            "positive": ["5", 0],
            "negative": ["6", 0],
            "latent_image": ["4", 0]
        }
    },
    "9": {
        "class_type": "VAEDecode",
        "inputs": {
            "samples": ["8", 0],
            "vae": ["3", 0]
        }
    },
    "10": {
        "class_type": "SaveImage",
        "inputs": {
            "images": ["9", 0],
            "filename_prefix": "DreamBeesAI"
        }
    }
});

// Generate Image Endpoint
app.post('/generateImage', authenticate, async (req, res) => {
    try {
        const { prompt, aspectRatio } = req.body;
        const authenticatedUser = (req as any).user;

        if (!prompt) {
            return res.status(400).json({ error: 'Prompt is required' });
        }

        // Convert aspect ratio to dimensions
        let width = 1024;
        let height = 1024;
        if (aspectRatio === '9:16') {
            width = 768;
            height = 1344;
        } else if (aspectRatio === '16:9') {
            width = 1344;
            height = 768;
        }

        const workflow = createWorkflow(prompt, width, height);

        // 1. Queue to Modal
        const queueResponse = await fetch(`${MODAL_API_URL}/prompt`, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({ prompt: workflow })
        });

        if (!queueResponse.ok) {
            const errorText = await queueResponse.text();
            throw new Error(`Failed to queue to Modal: ${errorText}`);
        }

        const { prompt_id } = await queueResponse.json() as { prompt_id: string };

        // 2. Poll for completion
        let filename: string | null = null;
        let attempts = 0;
        const maxAttempts = 60; // 5 minutes (5s * 60)

        while (!filename && attempts < maxAttempts) {
            attempts++;
            const historyResponse = await fetch(`${MODAL_API_URL}/history/${prompt_id}`);
            if (!historyResponse.ok) {
                console.error(`Poll attempt ${attempts} failed`);
                await new Promise(r => setTimeout(r, 5000));
                continue;
            }

            const history = await historyResponse.json() as any;
            if (history[prompt_id]) {
                const outputs = history[prompt_id].outputs;
                for (const nodeId in outputs) {
                    if (outputs[nodeId].images && outputs[nodeId].images.length > 0) {
                        filename = outputs[nodeId].images[0].filename;
                        break;
                    }
                }
            }

            if (!filename) {
                await new Promise(r => setTimeout(r, 5000));
            }
        }

        if (!filename) {
            return res.status(504).json({ error: 'Generation timed out' });
        }

        // 3. Download image from Modal and upload to GCS
        const modalImageUrl = `${MODAL_API_URL}/outputs/${filename}`;
        const imageResponse = await fetch(modalImageUrl);

        if (!imageResponse.ok) {
            throw new Error(`Failed to download image from Modal: ${imageResponse.status}`);
        }

        const arrayBuffer = await imageResponse.arrayBuffer();
        const buffer = Buffer.from(arrayBuffer);

        // Import GCS service
        const { gcsService } = await import('./services/storage/gcsService');

        // Generate unique filename with user ID for organization
        const timestamp = Date.now();
        const gcsFilename = `generated_images/${authenticatedUser.uid}/${timestamp}_${filename}`;

        // Upload to GCS and get public URL
        const imageUrl = await gcsService.uploadFromBuffer(buffer, gcsFilename, 'image/png');

        console.log(`[generateImage] Uploaded to GCS: ${imageUrl}`);

        res.status(200).json({ imageUrl, filename: gcsFilename });
        return;
    } catch (error: any) {
        console.error('Error in /generateImage:', error);
        res.status(500).json({ error: error.message || 'Internal server error' });
        return;
    }
});

// Proxy Image Output Endpoint
app.get('/image-output/:filename', async (req, res) => {
    try {
        const { filename } = req.params;
        const imageUrl = `${MODAL_API_URL}/outputs/${filename}`;

        const imageResponse = await fetch(imageUrl);
        if (!imageResponse.ok) {
            return res.status(imageResponse.status).send('Failed to fetch image from Modal');
        }

        // Forward headers
        const contentType = imageResponse.headers.get('content-type');
        if (contentType) res.setHeader('Content-Type', contentType);

        const cacheControl = imageResponse.headers.get('cache-control');
        if (cacheControl) res.setHeader('Cache-Control', cacheControl);

        // Stream the response
        if (imageResponse.body) {
            const reader = (imageResponse.body as any).getReader();
            while (true) {
                const { done, value } = await reader.read();
                if (done) break;
                res.write(value);
            }
        }
        res.end();
        return;
    } catch (error: any) {
        console.error('Error proxying image:', error);
        res.status(500).send('Internal server error');
        return;
    }
});

app.post('/generateVideoAssets', authenticate, generateVideoAssets);

// --- Server-Side Video Rendering ---

app.post('/renderVideo', authenticate, renderVideo);

// --- Secure Data Operations ---
app.post('/createVideo', authenticate, createVideo);
app.post('/updateProfile', authenticate, updateProfile);
app.post('/incrementViewCount', authenticate, incrementViewCount);
app.post('/checkUsername', authenticate, checkUsername);


// --- Feed ---
app.get('/feed', authenticate, getFeed);

// Update /generateImage to save to storage if we were to improve that too (user asked for media rendering improvement)
// I will keep the current proxy implementation for now unless specifically asked to change it, 
// as the Video Renderer is the big "video rendering" migration item.

// Start server
const port = process.env.PORT || 8080;
app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});
