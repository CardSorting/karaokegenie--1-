# Stripe Integration Architecture

## System Architecture Diagram

```
┌─────────────────────────────────────────────────────────────────┐
│                         USER INTERFACE                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │   Pricing    │  │   Profile    │  │  Navigation  │         │
│  │     Page     │  │     Page     │  │   (Crown)    │         │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘         │
│         │                 │                  │                  │
│         └─────────────────┴──────────────────┘                  │
│                           │                                     │
│                           ▼                                     │
│              ┌────────────────────────┐                         │
│              │  useSubscription Hook  │                         │
│              └────────────┬───────────┘                         │
│                           │                                     │
│                           ▼                                     │
│              ┌────────────────────────┐                         │
│              │   Payment Service      │                         │
│              │  (paymentService.ts)   │                         │
│              └────────────┬───────────┘                         │
└───────────────────────────┼─────────────────────────────────────┘
                            │
                            │ HTTPS Requests
                            │
┌───────────────────────────▼─────────────────────────────────────┐
│                  FIREBASE CLOUD FUNCTIONS                       │
│                    (us-central1)                                │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  createCheckoutSession                                   │  │
│  │  • Creates Stripe customer (if needed)                   │  │
│  │  • Creates checkout session                              │  │
│  │  • Returns session URL                                   │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  getSubscriptionStatus                                   │  │
│  │  • Fetches subscription from Stripe                      │  │
│  │  • Maps to app tier structure                            │  │
│  │  • Updates Firestore                                     │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  cancelSubscription                                      │  │
│  │  • Cancels immediately or at period end                  │  │
│  │  • Updates Firestore                                     │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  createPortalSession                                     │  │
│  │  • Creates Stripe billing portal session                 │  │
│  │  • Returns portal URL                                    │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
│  ┌──────────────────────────────────────────────────────────┐  │
│  │  stripeWebhook                                           │  │
│  │  • Verifies webhook signature                            │  │
│  │  • Handles subscription events                           │  │
│  │  • Syncs data to Firestore                               │  │
│  └──────────────────────────────────────────────────────────┘  │
│                                                                 │
└─────────────────┬───────────────────────┬───────────────────────┘
                  │                       │
                  │                       │ Webhook Events
                  │ API Calls             │
                  ▼                       ▼
┌─────────────────────────────┐  ┌──────────────────────┐
│      STRIPE API             │  │   STRIPE WEBHOOKS    │
│                             │  │                      │
│  • Customers                │  │  • checkout.session  │
│  • Subscriptions            │  │  • subscription.*    │
│  • Checkout Sessions        │  │  • invoice.*         │
│  • Billing Portal           │  │                      │
└─────────────────┬───────────┘  └──────────────────────┘
                  │
                  │ Data Sync
                  ▼
┌─────────────────────────────────────────────────────────────────┐
│                      FIRESTORE DATABASE                         │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  users/{userId}                                                 │
│  ├── stripeCustomerId: "cus_..."                               │
│  ├── subscription: {                                            │
│  │   ├── id: "sub_..."                                         │
│  │   ├── status: "active"                                      │
│  │   ├── tier: "pro"                                           │
│  │   ├── currentPeriodStart: 1234567890                        │
│  │   ├── currentPeriodEnd: 1234567890                          │
│  │   ├── cancelAtPeriodEnd: false                              │
│  │   ├── stripeSubscriptionId: "sub_..."                       │
│  │   └── stripeCustomerId: "cus_..."                           │
│  │}                                                             │
│  ├── subscriptionStatus: "active"                              │
│  └── subscriptionTier: "pro"                                   │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

## Data Flow Diagrams

### 1. Checkout Flow

```
User clicks "Upgrade Now"
        │
        ▼
Frontend calls createCheckoutSession()
        │
        ├─ priceId: "price_..."
        ├─ userId: "user123"
        ├─ successUrl: "/pricing?success=true"
        └─ cancelUrl: "/pricing?canceled=true"
        │
        ▼
Cloud Function creates/retrieves Stripe customer
        │
        ▼
Cloud Function creates Stripe checkout session
        │
        ▼
Returns session.url to frontend
        │
        ▼
User redirected to Stripe Checkout
        │
        ▼
User enters payment details
        │
        ▼
Stripe processes payment
        │
        ├─ Success ──────────────┐
        │                        │
        ▼                        ▼
Stripe sends webhook    User redirected to successUrl
        │                        │
        ▼                        ▼
stripeWebhook function   Success message displayed
        │
        ▼
Updates Firestore with subscription data
        │
        ▼
Frontend refetches subscription
        │
        ▼
Subscription appears in Profile
```

### 2. Subscription Status Check

```
Component mounts
        │
        ▼
useSubscription hook initializes
        │
        ▼
Calls getSubscriptionStatus(userId)
        │
        ▼
Frontend → Cloud Function
        │
        ▼
Cloud Function queries Stripe API
        │
        ▼
Stripe returns subscription data
        │
        ▼
Cloud Function maps to app structure
        │
        ▼
Cloud Function updates Firestore
        │
        ▼
Returns subscription to frontend
        │
        ▼
Hook updates state
        │
        ▼
Component re-renders with subscription data
```

### 3. Webhook Event Processing

```
Stripe event occurs (e.g., payment success)
        │
        ▼
Stripe sends POST to webhook URL
        │
        ├─ Event type
        ├─ Event data
        └─ Signature
        │
        ▼
stripeWebhook function receives request
        │
        ▼
Verifies webhook signature
        │
        ├─ Invalid ──> Return 400 error
        │
        ▼ Valid
Switch on event type
        │
        ├─ checkout.session.completed ──> handleCheckoutCompleted()
        ├─ subscription.created ────────> handleSubscriptionUpdate()
        ├─ subscription.updated ────────> handleSubscriptionUpdate()
        ├─ subscription.deleted ────────> handleSubscriptionDeleted()
        ├─ invoice.payment_succeeded ───> handlePaymentSucceeded()
        └─ invoice.payment_failed ──────> handlePaymentFailed()
        │
        ▼
Update Firestore with new data
        │
        ▼
Return 200 OK to Stripe
```

## Component Hierarchy

```
App
 ├── AuthProvider
 │    └── AppContent
 │         ├── Feed
 │         ├── DiscoveryPage
 │         ├── ProfilePage
 │         │    ├── Videos Tab
 │         │    ├── Images Tab
 │         │    ├── Bookmarks Tab
 │         │    └── Subscription Tab
 │         │         └── SubscriptionManagement
 │         │              ├── useSubscription()
 │         │              ├── Subscription Details
 │         │              ├── Manage Billing Button
 │         │              └── Cancel Button
 │         ├── PricingPage
 │         │    ├── Hero Section
 │         │    ├── Pricing Cards (Free/Pro/Premium)
 │         │    │    ├── Features List
 │         │    │    └── Upgrade Button
 │         │    ├── Trust Badges
 │         │    └── FAQ Section
 │         ├── CreateMode
 │         └── Navigation
 │              └── Crown Icon (Pricing)
 └── PaymentStatusIndicator (can be used anywhere)
```

## Environment Configuration Flow

```
Development (.env)
        │
        ├─ VITE_STRIPE_PUBLISHABLE_KEY ──> Frontend (Stripe.js)
        ├─ VITE_STRIPE_PRICE_ID_PRO ─────> config/pricing.ts
        └─ VITE_STRIPE_PRICE_ID_PREMIUM ─> config/pricing.ts
        
Production (Firebase Functions Config)
        │
        ├─ stripe.secret_key ────────────> Stripe API calls
        ├─ stripe.webhook_secret ────────> Webhook verification
        ├─ stripe.pro_price_ids ─────────> Tier mapping
        └─ stripe.premium_price_ids ─────> Tier mapping
```

## Security Layers

```
┌─────────────────────────────────────────────────────────┐
│  Layer 1: Frontend Validation                           │
│  • User authentication check                            │
│  • Basic input validation                               │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────┐
│  Layer 2: Cloud Functions Security                      │
│  • CORS validation                                      │
│  • User ID verification                                 │
│  • Firestore user existence check                       │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────┐
│  Layer 3: Stripe Security                               │
│  • API key authentication                               │
│  • Webhook signature verification                       │
│  • PCI compliance (Stripe handles)                      │
└─────────────────┬───────────────────────────────────────┘
                  │
                  ▼
┌─────────────────────────────────────────────────────────┐
│  Layer 4: Data Security                                 │
│  • Firestore security rules                             │
│  • Environment variable isolation                       │
│  • No sensitive data in client                          │
└─────────────────────────────────────────────────────────┘
```

## Subscription State Machine

```
                    ┌──────────┐
                    │   FREE   │
                    └────┬─────┘
                         │
                         │ User clicks "Upgrade"
                         │
                         ▼
                  ┌─────────────┐
                  │  CHECKOUT   │
                  └──┬────────┬─┘
                     │        │
          Payment    │        │  Cancel
          Success    │        │
                     │        │
                     ▼        ▼
              ┌──────────┐  ┌──────┐
              │  ACTIVE  │  │ FREE │
              └────┬─────┘  └──────┘
                   │
                   │ User cancels
                   │
                   ▼
            ┌──────────────┐
            │ CANCEL_AT_   │
            │ PERIOD_END   │
            └──────┬───────┘
                   │
                   │ Period ends
                   │
                   ▼
              ┌──────────┐
              │ CANCELED │
              └────┬─────┘
                   │
                   │ User resubscribes
                   │
                   ▼
              ┌──────────┐
              │  ACTIVE  │
              └──────────┘
```

## Error Handling Flow

```
User Action
    │
    ▼
Try Payment Operation
    │
    ├─ Network Error ──────────────> "Unable to connect" message
    │
    ├─ Stripe Not Initialized ────> "Payment system unavailable"
    │
    ├─ Server Error (500) ─────────> "Server error" + status code
    │
    ├─ Validation Error (400) ─────> Specific error message
    │
    ├─ Card Declined ──────────────> "Card declined" message
    │
    └─ Success ────────────────────> Redirect to success page
```

## File Structure

```
karaokegenie/
├── components/
│   ├── PricingPage.tsx              # Main pricing UI
│   ├── SubscriptionManagement.tsx   # Subscription controls
│   ├── PaymentStatusIndicator.tsx   # Premium badge
│   └── Navigation.tsx               # Crown icon
├── services/
│   └── paymentService.ts            # Stripe integration
├── hooks/
│   └── useSubscription.ts           # Subscription state
├── config/
│   └── pricing.ts                   # Tier definitions
├── functions/
│   ├── src/
│   │   └── index.ts                 # Cloud Functions
│   └── package.json                 # Dependencies
├── .env                             # Frontend config
├── .env.example                     # Config template
├── setup-stripe.sh                  # Setup automation
├── STRIPE_SETUP.md                  # Setup guide
├── STRIPE_QUICK_REF.md              # Quick reference
├── STRIPE_CHECKLIST.md              # Deployment checklist
├── STRIPE_IMPLEMENTATION.md         # Implementation summary
└── STRIPE_ARCHITECTURE.md           # This file
```

## Technology Stack

```
┌─────────────────────────────────────────────────────────┐
│  Frontend                                               │
│  • React + TypeScript                                   │
│  • Vite (build tool)                                    │
│  • @stripe/stripe-js                                    │
│  • Firebase SDK (auth, firestore)                       │
│  • Lucide React (icons)                                 │
│  • Tailwind CSS (styling)                               │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│  Backend                                                │
│  • Firebase Cloud Functions (Node.js 18)                │
│  • TypeScript                                           │
│  • Stripe Node.js SDK v14                               │
│  • Firebase Admin SDK                                   │
│  • CORS middleware                                      │
└─────────────────────────────────────────────────────────┘

┌─────────────────────────────────────────────────────────┐
│  Infrastructure                                         │
│  • Firebase Hosting                                     │
│  • Firebase Firestore                                   │
│  • Firebase Authentication                              │
│  • Firebase Cloud Functions                             │
│  • Stripe API                                           │
└─────────────────────────────────────────────────────────┘
```

---

**Version:** 1.0  
**Last Updated:** December 2024  
**Status:** Production Ready
