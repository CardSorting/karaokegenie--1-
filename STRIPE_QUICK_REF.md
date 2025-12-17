# Stripe Integration Quick Reference

## 🚀 Quick Start

```bash
# 1. Run the setup script
./setup-stripe.sh

# 2. Follow the prompts to enter your Stripe keys

# 3. Set up webhook (after deployment)
firebase functions:config:set stripe.webhook_secret="whsec_your_secret"
firebase deploy --only functions
```

## 🔑 Required Keys

Get these from [Stripe Dashboard](https://dashboard.stripe.com/test/apikeys):

- **Publishable Key** (`pk_test_...`) → `.env`
- **Secret Key** (`sk_test_...`) → Firebase Functions config
- **Pro Price ID** (`price_...`) → Create in Products
- **Premium Price ID** (`price_...`) → Create in Products
- **Webhook Secret** (`whsec_...`) → After creating webhook

## 📦 What's Already Implemented

✅ Payment service with Stripe integration  
✅ Pricing page with Pro ($9/mo) and Premium ($19/mo) tiers  
✅ Subscription management in user profile  
✅ Firebase Cloud Functions for backend  
✅ Webhook handler for subscription events  
✅ Billing portal integration  
✅ Payment status indicators  

## 🧪 Test Cards

| Card Number | Purpose |
|------------|---------|
| `4242 4242 4242 4242` | Successful payment |
| `4000 0025 0000 3155` | Requires authentication |
| `4000 0000 0000 9995` | Declined |

Use any future date for expiry and any 3-digit CVC.

## 📍 Key Files

```
├── services/paymentService.ts       # Frontend payment logic
├── components/PricingPage.tsx       # Pricing UI
├── components/SubscriptionManagement.tsx  # Manage subscription
├── functions/src/index.ts           # Backend Cloud Functions
├── config/pricing.ts                # Tier configuration
├── .env                             # Frontend config
└── STRIPE_SETUP.md                  # Detailed setup guide
```

## 🔧 Manual Configuration

### Frontend (.env)
```bash
VITE_STRIPE_PUBLISHABLE_KEY=pk_test_...
VITE_STRIPE_PRICE_ID_PRO=price_...
VITE_STRIPE_PRICE_ID_PREMIUM=price_...
```

### Backend (Firebase Functions)
```bash
firebase functions:config:set stripe.secret_key="sk_test_..."
firebase functions:config:set stripe.webhook_secret="whsec_..."
firebase functions:config:set stripe.pro_price_ids="price_..."
firebase functions:config:set stripe.premium_price_ids="price_..."
```

### Deploy Functions
```bash
cd functions
npm run build
firebase deploy --only functions
```

## 🐛 Troubleshooting

| Issue | Solution |
|-------|----------|
| "Payment system unavailable" | Check `VITE_STRIPE_PUBLISHABLE_KEY` in `.env` |
| "Failed to create checkout" | Verify Functions are deployed |
| "Webhook verification failed" | Set correct `webhook_secret` in Functions config |
| Subscription not showing | Check Functions logs: `firebase functions:log` |

## 📚 Resources

- [Full Setup Guide](./STRIPE_SETUP.md)
- [Stripe Dashboard](https://dashboard.stripe.com)
- [Stripe Docs](https://stripe.com/docs)
- [Firebase Functions](https://firebase.google.com/docs/functions)

## 🎯 User Flow

1. User clicks "Upgrade Now" on Pricing page
2. Frontend calls `createCheckoutSession` Cloud Function
3. Function creates Stripe Checkout session
4. User redirected to Stripe Checkout
5. User completes payment
6. Stripe sends webhook to `stripeWebhook` function
7. Function updates user's subscription in Firestore
8. User sees active subscription in Profile → Subscription tab

## 💡 Features

- **Subscription Management**: Users can upgrade, downgrade, or cancel
- **Billing Portal**: Stripe-hosted portal for payment method updates
- **Automatic Sync**: Webhooks keep Firestore in sync with Stripe
- **Tier-based Access**: Check `useSubscription` hook for feature gating
- **Beautiful UI**: Premium design with animations and gradients
