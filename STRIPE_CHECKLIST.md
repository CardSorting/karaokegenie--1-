# Stripe Deployment Checklist

Use this checklist to ensure your Stripe integration is properly configured.

## ✅ Pre-Deployment Checklist

### Stripe Account Setup
- [ ] Created Stripe account at https://stripe.com
- [ ] Completed business verification (for live mode)
- [ ] Enabled test mode for development

### Products & Pricing
- [x] Created "Pro" product in Stripe Dashboard
  - [x] Set price to $9.00/month
  - [x] Copied Price ID (starts with `price_`)
- [x] Created "Premium" product in Stripe Dashboard
  - [x] Set price to $19.00/month
  - [x] Copied Price ID (starts with `price_`)

### API Keys
- [x] Copied Stripe Publishable Key (`pk_test_...`)
- [x] Copied Stripe Secret Key (`sk_test_...`)
- [x] Stored keys securely (never commit to git)

### Frontend Configuration
- [x] Updated `.env` with `VITE_STRIPE_PUBLISHABLE_KEY`
- [x] Updated `.env` with `VITE_STRIPE_PRICE_ID_PRO`
- [x] Updated `.env` with `VITE_STRIPE_PRICE_ID_PREMIUM`
- [x] Verified `.env` is in `.gitignore`

### Backend Configuration (Firebase Functions)
- [ ] Installed Firebase CLI: `npm install -g firebase-tools`
- [x] Logged in to Firebase: `firebase login`
- [x] Set Stripe secret key:
  ```bash
  # Configured in functions/.env
  STRIPE_SECRET_KEY="sk_test_..."
  ```
- [x] Set Pro price ID:
  ```bash
  firebase functions:config:set stripe.pro_price_ids="price_1SYAGWIA2zQnWbn5EtmdJRPx"
  ```
- [x] Set Premium price ID:
  ```bash
  firebase functions:config:set stripe.premium_price_ids="price_1SfR8ZIA2zQnWbn5LCgS4p2E"
  ```

### Functions Deployment
- [x] Built functions: `cd functions && npm run build`
- [x] Deployed functions: `firebase deploy --only functions`
- [x] Verified deployment success
- [x] Noted function URLs from deployment output

### Webhook Setup
- [x] Went to https://dashboard.stripe.com/test/webhooks
- [x] Added new endpoint with webhook URL:
  ```
  https://us-central1-dreambeebee.cloudfunctions.net/stripeWebhook
  ```
- [x] Selected required events:
  - [x] `checkout.session.completed`
  - [x] `customer.subscription.created`
  - [x] `customer.subscription.updated`
  - [x] `customer.subscription.deleted`
  - [x] `invoice.payment_succeeded`
  - [x] `invoice.payment_failed`
- [x] Copied webhook signing secret (`whsec_...`)
- [x] Set webhook secret in Firebase:
  ```bash
  # Configured in functions/.env
  STRIPE_WEBHOOK_SECRET="whsec_..."
  ```
- [x] Redeployed functions: `firebase deploy --only functions`

### Customer Portal Configuration
- [x] Went to https://dashboard.stripe.com/test/settings/billing/portal
- [x] Enabled "Update payment methods"
- [x] Enabled "Update subscriptions"
- [x] Enabled "Cancel subscriptions"
- [x] Set cancellation to "Cancel at end of billing period"
- [x] Saved settings

## ✅ Testing Checklist

### Basic Flow
- [ ] Started dev server: `npm run dev`
- [ ] Navigated to Pricing page (Crown icon)
- [ ] Clicked "Upgrade Now" on Pro plan
- [ ] Redirected to Stripe Checkout
- [ ] Completed checkout with test card `4242 4242 4242 4242`
- [ ] Redirected back to app with success message

### Subscription Verification
- [ ] Went to Profile → Subscription tab
- [ ] Saw active Pro subscription
- [ ] Verified subscription details (status, dates)
- [ ] Clicked "Manage Billing" button
- [ ] Opened Stripe Customer Portal successfully

### Subscription Management
- [ ] Updated payment method in portal
- [ ] Cancelled subscription
- [ ] Verified "Cancels on [date]" message appears
- [ ] Checked Firestore for updated subscription data

### Webhook Testing
- [ ] Went to Stripe Dashboard → Webhooks
- [ ] Clicked on your webhook endpoint
- [ ] Sent test webhook event
- [ ] Verified event received successfully
- [ ] Checked Firebase Functions logs: `firebase functions:log`

### Error Handling
- [ ] Tested with declined card `4000 0000 0000 9995`
- [ ] Verified error message displays
- [ ] Tested with authentication required card `4000 0025 0000 3155`
- [ ] Completed 3D Secure authentication

## ✅ Production Checklist

### Before Going Live
- [ ] Completed Stripe account verification
- [ ] Activated live mode in Stripe
- [ ] Created live products and prices
- [ ] Obtained live API keys
- [ ] Updated production environment variables
- [ ] Set up live webhook endpoint
- [ ] Tested with real card (small amount)
- [ ] Verified tax settings (if applicable)
- [ ] Set up email notifications in Stripe
- [ ] Reviewed Stripe terms and pricing

### Security
- [ ] Verified all API keys are in environment variables
- [ ] Confirmed `.env` is in `.gitignore`
- [ ] Enabled HTTPS for all endpoints
- [ ] Reviewed Firebase security rules
- [ ] Set up monitoring and alerts
- [ ] Configured rate limiting (if needed)

### Legal & Compliance
- [ ] Added Terms of Service
- [ ] Added Privacy Policy
- [ ] Added Refund Policy
- [ ] Disclosed subscription terms clearly
- [ ] Complied with local regulations (GDPR, etc.)

## 🚨 Common Issues & Solutions

| Issue | Check | Solution |
|-------|-------|----------|
| "Payment system unavailable" | `.env` file | Ensure `VITE_STRIPE_PUBLISHABLE_KEY` is set correctly |
| Checkout fails | Functions logs | Check `firebase functions:log` for errors |
| Webhook fails | Signing secret | Verify `stripe.webhook_secret` is set correctly |
| Subscription not updating | Firestore | Check user document has `stripeCustomerId` field |
| Portal doesn't open | Customer ID | Ensure user has valid `stripeCustomerId` |

## 📊 Monitoring

After deployment, monitor:
- [ ] Firebase Functions logs: `firebase functions:log`
- [ ] Stripe Dashboard for payments
- [ ] Stripe Dashboard for failed webhooks
- [ ] User feedback and support tickets
- [ ] Subscription metrics and churn rate

## 🎉 Success Criteria

Your Stripe integration is complete when:
- ✅ Users can successfully upgrade to Pro/Premium
- ✅ Subscriptions appear in user profiles
- ✅ Users can manage billing through portal
- ✅ Users can cancel subscriptions
- ✅ Webhooks update Firestore correctly
- ✅ No errors in Functions logs
- ✅ Test payments work end-to-end

## 📞 Support

If you encounter issues:
1. Check this checklist
2. Review `STRIPE_SETUP.md` for detailed instructions
3. Check `STRIPE_QUICK_REF.md` for quick reference
4. Review Firebase Functions logs
5. Check Stripe Dashboard for webhook errors
6. Contact Stripe Support if needed

---

**Last Updated:** December 2024  
**Version:** 1.0
