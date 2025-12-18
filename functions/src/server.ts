import express from 'express';
import cors from 'cors';
import * as assetController from './controllers/assetController';
import * as uploadController from './controllers/uploadController';
import * as videoController from './controllers/videoController';
import * as videoDataController from './controllers/videoDataController';
import * as userController from './controllers/userController';
import * as jobController from './controllers/jobController';
import { getFeed } from './controllers/feedController';
import { generateImage } from './controllers/imageGenerationController';
import { createCheckoutSession, getSubscriptionStatus, cancelSubscription, createPortalSession } from './controllers/paymentController';
import { handleStripeWebhook } from './controllers/webhookController';
import { authenticate } from './middleware/authenticate';
import { requestLogger } from './middleware/requestLogger';
import { errorHandler } from './middleware/errorHandler';
// Initialize Firebase
import './firebase';
import { requireCloudTaskAuth } from './middleware/cloudTaskAuthenticate';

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
app.post('/createCheckoutSession', authenticate, createCheckoutSession);
app.get('/getSubscriptionStatus', authenticate, getSubscriptionStatus);
app.post('/cancelSubscription', authenticate, cancelSubscription);
app.post('/createPortalSession', authenticate, createPortalSession);

// 6. Video & Asset Routes (Authenticated)
app.post('/generateImage', authenticate, generateImage);
// Video creation flow
// Video creation flow
app.post('/get-upload-url', authenticate, uploadController.getUploadUrl);

// Async Job Submission Routes
app.post('/jobs/video-assets', authenticate, assetController.submitVideoAssetsJob);
app.post('/jobs/render-video', authenticate, videoController.submitVideoRenderJob);
app.get('/jobs/:jobId', authenticate, jobController.getJobStatus);

// Webhook for Modal Callbacks
app.post('/webhooks/video-completed', videoController.handleVideoCompletion);

// Worker Routes (Protected: Cloud Tasks Only)
app.post('/worker/process-assets', requireCloudTaskAuth, assetController.processVideoAssetsJob);
app.post('/worker/process-render', requireCloudTaskAuth, videoController.processVideoRenderJob);

// Legacy/Compat Routes (Keep or redirect)

// Legacy/Compat Routes (Keep or redirect)
app.post('/generateVideoAssets', authenticate, assetController.generateVideoAssets); // Now wraps submit logic
app.post('/renderVideo', authenticate, videoController.renderVideo); // Now wraps submit logic
app.post('/createVideo', authenticate, videoDataController.createVideo);

// 7. Data & Profile Routes (Authenticated)
app.post('/updateProfile', authenticate, userController.updateProfile);
app.post('/incrementViewCount', authenticate, videoDataController.incrementViewCount);
app.post('/checkUsername', authenticate, userController.checkUsername);
app.get('/feed', getFeed);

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
