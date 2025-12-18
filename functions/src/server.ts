import express from 'express';
import cors from 'cors';
import { renderVideo } from './controllers/videoController';
import { generateVideoAssets } from './controllers/assetController';
import { createVideo, updateProfile, incrementViewCount, checkUsername } from './controllers/dataController';
import { getFeed } from './controllers/feedController';
import { generateImage } from './controllers/imageGenerationController';
import * as paymentController from './controllers/paymentController';
import { handleStripeWebhook } from './controllers/webhookController';
import { authenticate } from './middleware/authenticate';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
// Initialize Firebase
import './firebase';

const app = express();

// 1. CORS Middleware
const corsMiddleware = cors({
    origin: process.env.ALLOWED_ORIGINS?.split(',') || true,
    methods: ['GET', 'POST', 'OPTIONS'],
    allowedHeaders: ['Content-Type', 'Authorization', 'x-request-id'],
});
app.use(corsMiddleware);

// 2. Request Logging Middleware
app.use(requestLogger);

// 3. Webhooks (handle raw body before JSON parsing)
app.post('/stripeWebhook', express.raw({ type: 'application/json' }), handleStripeWebhook);

// 4. JSON Parsing
app.use(express.json({ limit: '50mb' }));

// 5. Payment Routes (Authenticated)
app.post('/createCheckoutSession', authenticate, paymentController.createCheckoutSession);
app.get('/getSubscriptionStatus', authenticate, paymentController.getSubscriptionStatus);
app.post('/cancelSubscription', authenticate, paymentController.cancelSubscription);
app.post('/createPortalSession', authenticate, paymentController.createPortalSession);

// 6. Video & Asset Routes (Authenticated)
app.post('/generateImage', authenticate, generateImage);
app.post('/generateVideoAssets', authenticate, generateVideoAssets);
app.post('/renderVideo', authenticate, renderVideo);
app.post('/createVideo', authenticate, createVideo);

// 7. Data & Profile Routes (Authenticated)
app.post('/updateProfile', authenticate, updateProfile);
app.post('/incrementViewCount', authenticate, incrementViewCount);
app.post('/checkUsername', authenticate, checkUsername);
app.get('/feed', authenticate, getFeed);

// 8. Health Check (Public)
app.get('/health', (req, res) => {
    res.status(200).json({ status: 'ok', timestamp: new Date().toISOString() });
});

// 9. Error Handling (Must be last)
app.use(errorHandler);

// Start server
const port = process.env.PORT || 8080;
app.listen(port, () => {
    console.log(`Server listening on port ${port}`);
});

export default app;
