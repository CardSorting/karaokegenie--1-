#!/bin/bash

# Stripe Setup Helper Script
# This script helps you configure Stripe for KaraokeGenie

echo "🎤 KaraokeGenie Stripe Setup Helper"
echo "===================================="
echo ""

# Check if we're in the right directory
if [ ! -f "package.json" ]; then
    echo "❌ Error: Please run this script from the project root directory"
    exit 1
fi

# Check if Firebase CLI is installed
if ! command -v firebase &> /dev/null; then
    echo "❌ Firebase CLI not found. Installing..."
    npm install -g firebase-tools
fi

echo "📋 This script will help you set up Stripe integration."
echo ""
echo "Before proceeding, make sure you have:"
echo "  1. Created a Stripe account at https://stripe.com"
echo "  2. Created Pro and Premium products in Stripe Dashboard"
echo "  3. Your Stripe API keys ready"
echo ""
read -p "Press Enter to continue or Ctrl+C to exit..."

# Prompt for Stripe Publishable Key
echo ""
echo "🔑 Enter your Stripe Publishable Key (pk_test_...):"
read -r STRIPE_PK

# Prompt for Stripe Secret Key
echo ""
echo "🔐 Enter your Stripe Secret Key (sk_test_...):"
read -r STRIPE_SK

# Prompt for Pro Price ID
echo ""
echo "💎 Enter your Pro Plan Price ID (price_...):"
read -r PRO_PRICE_ID

# Prompt for Premium Price ID
echo ""
echo "👑 Enter your Premium Plan Price ID (price_...):"
read -r PREMIUM_PRICE_ID

# Update .env file
echo ""
echo "📝 Updating .env file..."

# Backup existing .env
if [ -f ".env" ]; then
    cp .env .env.backup
    echo "   ✓ Backed up existing .env to .env.backup"
fi

# Update or add Stripe keys in .env
if grep -q "VITE_STRIPE_PUBLISHABLE_KEY" .env; then
    sed -i.bak "s|VITE_STRIPE_PUBLISHABLE_KEY=.*|VITE_STRIPE_PUBLISHABLE_KEY=$STRIPE_PK|" .env
else
    echo "VITE_STRIPE_PUBLISHABLE_KEY=$STRIPE_PK" >> .env
fi

if grep -q "VITE_STRIPE_PRICE_ID_PRO" .env; then
    sed -i.bak "s|VITE_STRIPE_PRICE_ID_PRO=.*|VITE_STRIPE_PRICE_ID_PRO=$PRO_PRICE_ID|" .env
else
    echo "VITE_STRIPE_PRICE_ID_PRO=$PRO_PRICE_ID" >> .env
fi

if grep -q "VITE_STRIPE_PRICE_ID_PREMIUM" .env; then
    sed -i.bak "s|VITE_STRIPE_PRICE_ID_PREMIUM=.*|VITE_STRIPE_PRICE_ID_PREMIUM=$PREMIUM_PRICE_ID|" .env
else
    echo "VITE_STRIPE_PRICE_ID_PREMIUM=$PREMIUM_PRICE_ID" >> .env
fi

rm -f .env.bak
echo "   ✓ Updated .env file"

# Configure Firebase Functions
echo ""
echo "⚙️  Configuring Firebase Functions..."

cd functions || exit

firebase functions:config:set \
    stripe.secret_key="$STRIPE_SK" \
    stripe.pro_price_ids="$PRO_PRICE_ID" \
    stripe.premium_price_ids="$PREMIUM_PRICE_ID"

echo "   ✓ Firebase Functions configured"

# Build and deploy functions
echo ""
echo "🚀 Building and deploying Firebase Functions..."
npm run build

if [ $? -eq 0 ]; then
    echo "   ✓ Build successful"
    
    read -p "Deploy functions now? (y/n): " -r DEPLOY
    if [[ $DEPLOY =~ ^[Yy]$ ]]; then
        firebase deploy --only functions
        
        if [ $? -eq 0 ]; then
            echo ""
            echo "✅ Deployment successful!"
            echo ""
            echo "📌 Next Steps:"
            echo "   1. Copy your webhook URL from the deployment output above"
            echo "   2. Go to https://dashboard.stripe.com/test/webhooks"
            echo "   3. Add a new endpoint with your webhook URL"
            echo "   4. Select these events:"
            echo "      - checkout.session.completed"
            echo "      - customer.subscription.created"
            echo "      - customer.subscription.updated"
            echo "      - customer.subscription.deleted"
            echo "      - invoice.payment_succeeded"
            echo "      - invoice.payment_failed"
            echo "   5. Copy the webhook signing secret (whsec_...)"
            echo "   6. Run: firebase functions:config:set stripe.webhook_secret=\"whsec_...\""
            echo "   7. Deploy again: firebase deploy --only functions"
            echo ""
            echo "📖 See STRIPE_SETUP.md for detailed instructions"
        else
            echo "❌ Deployment failed. Check the error messages above."
        fi
    fi
else
    echo "❌ Build failed. Check the error messages above."
fi

cd ..

echo ""
echo "✨ Setup complete! Check STRIPE_SETUP.md for testing instructions."
