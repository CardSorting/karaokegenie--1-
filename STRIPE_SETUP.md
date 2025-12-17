# Stripe Integration Setup Guide

This guide will help you complete the Stripe payment integration for KaraokeGenie.

## Overview

The Stripe integration is **95% complete**. Here's what's already implemented:

✅ **Frontend Components:**
- Payment service with checkout, subscription management, and billing portal
- Pricing page with beautiful UI and tier cards
- Subscription management component in user profile
- Payment status indicator showing premium badges
- Custom hook for subscription state management

✅ **Backend (Firebase Cloud Functions):**
- Checkout session creation
- Subscription status retrieval
- Subscription cancellation
- Billing portal session creation
- Webhook handler for Stripe events
- Customer creation and management

## What You Need to Complete

### 1. Set Up Stripe Account

1. **Create a Stripe Account** (if you haven't already)
   - Go to https://stripe.com and sign up
   - Complete account verification

2. **Get Your API Keys**
   - Go to https://dashboard.stripe.com/test/apikeys
   - Copy your **Publishable key** (starts with `pk_test_`)
   - Copy your **Secret key** (starts with `sk_test_`)

### 2. Create Products and Prices in Stripe

1. **Go to Products**
   - Navigate to https://dashboard.stripe.com/test/products
   - Click "Add product"

2. **Create Pro Plan**
   - Name: `Pro`
   - Description: `Unlimited video creations with premium features`
   - Pricing:
     - Price: `$9.00`
     - Billing period: `Monthly`
     - Currency: `USD`
   - Click "Save product"
   - **Copy the Price ID** (starts with `price_`)

3. **Create Premium Plan**
   - Name: `Premium`
   - Description: `Everything in Pro plus 4K export and advanced features`
   - Pricing:
     - Price: `$19.00`
     - Billing period: `Monthly`
     - Currency: `USD`
   - Click "Save product"
   - **Copy the Price ID** (starts with `price_`)

### 3. Configure Environment Variables

#### Frontend (.env)

Update your `.env` file with the Stripe keys:

```bash
# Replace these with your actual Stripe keys
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_your_actual_publishable_key
VITE_STRIPE_PRICE_ID_PRO=price_your_actual_pro_price_id
VITE_STRIPE_PRICE_ID_PREMIUM=price_your_actual_premium_price_id
```

#### Backend (Firebase Functions)

1.  **Configure Environment Variables:**
    The project uses a `functions/.env` file for configuration (modern approach).

    Open `functions/.env` and ensure it has your keys:

    ```bash
    STRIPE_PRO_PRICE_IDS=price_1SYAGWIA2zQnWbn5EtmdJRPx
    STRIPE_PREMIUM_PRICE_IDS=price_1SfR8ZIA2zQnWbn5LCgS4p2E
    STRIPE_SECRET_KEY=sk_test_your_secret_key
    STRIPE_WEBHOOK_SECRET=whsec_your_webhook_secret
    ```

    > **Note:** Do not use `firebase functions:config:set` as the code is configured to use `process.env` loaded from the `.env` file.

### 4. Set Up Stripe Webhook

1. **Deploy Your Cloud Functions First:**

```bash
cd functions
npm run build
firebase deploy --only functions
```

2. **Get Your Webhook URL:**
   - After deployment, you'll get URLs like:
   - `https://us-central1-dreambeebee.cloudfunctions.net/stripeWebhook`

3. **Configure Webhook in Stripe:**
   - Go to https://dashboard.stripe.com/test/webhooks
   - Click "Add endpoint"
   - Endpoint URL: `https://us-central1-dreambeebee.cloudfunctions.net/stripeWebhook`
   - Description: `KaraokeGenie Subscription Events`
   - Select events to listen to:
     - `checkout.session.completed`
     - `customer.subscription.created`
     - `customer.subscription.updated`
     - `customer.subscription.deleted`
     - `invoice.payment_succeeded`
     - `invoice.payment_failed`
   - Click "Add endpoint"
   - **Copy the Signing secret** (starts with `whsec_`)

4. **Update Webhook Secret:**

   Open `functions/.env` and paste your webhook secret:

   ```bash
   STRIPE_WEBHOOK_SECRET=whsec_your_actual_webhook_secret
   ```

   Then deploy again:
   ```bash
   firebase deploy --only functions
   ```

### 5. Configure Stripe Customer Portal

1. **Go to Customer Portal Settings**
   - Navigate to https://dashboard.stripe.com/test/settings/billing/portal
   
2. **Configure Portal Features:**
   - Enable "Customers can update payment methods"
   - Enable "Customers can update subscriptions"
   - Enable "Customers can cancel subscriptions"
   - Set cancellation behavior: "Cancel at end of billing period"
   
3. **Save changes**

### 6. Test the Integration

1. **Start your development server:**

```bash
npm run dev
```

2. **Test the flow:**
   - Navigate to the Pricing page (Crown icon in navigation)
   - Click "Upgrade Now" on Pro or Premium
   - Use Stripe test card: `4242 4242 4242 4242`
   - Any future expiry date
   - Any 3-digit CVC
   - Complete the checkout

3. **Verify subscription:**
   - Go to your Profile → Subscription tab
   - You should see your active subscription
   - Test "Manage Billing" button
   - Test "Cancel Subscription" button

### 7. Update Price IDs in config/pricing.ts

The pricing config currently has fallback values. Update it to use your actual price IDs:

```typescript
// In config/pricing.ts, the priceId fields will automatically use your env variables
// Just make sure they're set correctly in .env
```

## Environment Variables Reference

### Frontend (.env)
```bash
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
VITE_STRIPE_PRICE_ID_PRO=price_...
VITE_STRIPE_PRICE_ID_PREMIUM=price_...
```

### Backend (Firebase Functions Config)
```bash
stripe.secret_key=sk_test_...
stripe.webhook_secret=whsec_...
stripe.pro_price_ids=price_...
stripe.premium_price_ids=price_...
```

## Testing with Stripe Test Cards

- **Successful payment:** `4242 4242 4242 4242`
- **Requires authentication:** `4000 0025 0000 3155`
- **Declined card:** `4000 0000 0000 9995`
- **Insufficient funds:** `4000 0000 0000 9995`

Use any future expiry date and any 3-digit CVC.

## Going Live (Production)

When ready to go live:

1. **Switch to Live Mode in Stripe Dashboard**
2. **Get Live API Keys** from https://dashboard.stripe.com/apikeys
3. **Create Live Products and Prices**
4. **Update environment variables** with live keys
5. **Set up live webhook** endpoint
6. **Complete Stripe account verification**

## Troubleshooting

### "Payment system unavailable"
- Check that `VITE_STRIPE_PUBLISHABLE_KEY` is set correctly in `.env`
- Make sure the key doesn't contain placeholder 'xxxx' values

### "Failed to create checkout session"
- Verify Firebase Functions are deployed
- Check Firebase Functions logs: `firebase functions:log`
- Ensure Stripe secret key is configured in Functions

### "Webhook signature verification failed"
- Verify webhook secret is set correctly
- Make sure webhook URL matches deployed function URL
- Check that webhook is configured for correct events

### Subscription not showing in profile
- Check Firebase Functions logs for webhook errors
- Verify user document has `stripeCustomerId` field
- Test webhook manually in Stripe Dashboard

## Support

For Stripe-specific issues:
- Stripe Documentation: https://stripe.com/docs
- Stripe Support: https://support.stripe.com

For Firebase Functions issues:
- Firebase Documentation: https://firebase.google.com/docs/functions
- Check logs: `firebase functions:log`
