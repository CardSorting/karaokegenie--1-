#!/bin/bash
# functions/deploy-cloudrun.sh

# Exit on error
set -e

# Load .env variables
if [ -f .env ]; then
  echo "Loading environment variables from .env..."
  export $(grep -v '^#' .env | xargs)
  export $(grep -v '^#' .env | xargs)
fi

# Fallback for STORAGE_BUCKET_NAME if not explicitly set
if [ -z "$STORAGE_BUCKET_NAME" ] && [ -n "$VITE_FIREBASE_STORAGE_BUCKET" ]; then
  echo "Setting STORAGE_BUCKET_NAME from VITE_FIREBASE_STORAGE_BUCKET..."
  export STORAGE_BUCKET_NAME=$VITE_FIREBASE_STORAGE_BUCKET
fi

PROJECT_ID="dreambeebee"
SERVICE_NAME="dreambeesai-backend"
REGION="us-central1"

echo "Deploying $SERVICE_NAME to project $PROJECT_ID in $REGION..."

# Check if required env vars are set
if [ -z "$STRIPE_SECRET_KEY" ]; then
    echo "Error: STRIPE_SECRET_KEY is missing via .env or environment."
    exit 1
fi

if [ -z "$REPLICATE_API_TOKEN" ]; then
    echo "Error: REPLICATE_API_TOKEN is missing via .env or environment."
    exit 1
fi

# Deploy
gcloud run deploy $SERVICE_NAME \
  --source . \
  --project $PROJECT_ID \
  --region $REGION \
  --allow-unauthenticated \
  --memory 4Gi \
  --cpu 2 \
  --concurrency 1 \
  --timeout 300s \
  --set-env-vars STRIPE_SECRET_KEY="$STRIPE_SECRET_KEY",STRIPE_WEBHOOK_SECRET="$STRIPE_WEBHOOK_SECRET",STRIPE_PRO_PRICE_IDS="$STRIPE_PRO_PRICE_IDS",STRIPE_PREMIUM_PRICE_IDS="$STRIPE_PREMIUM_PRICE_IDS",REPLICATE_API_TOKEN="$REPLICATE_API_TOKEN",GOOGLE_GENAI_API_KEY="$GOOGLE_GENAI_API_KEY",GCLOUD_PROJECT="$GCLOUD_PROJECT",STORAGE_BUCKET_NAME="$STORAGE_BUCKET_NAME",SERVICE_ACCOUNT_EMAIL="$SERVICE_ACCOUNT_EMAIL",SERVICE_URL="$SERVICE_URL",API_BASE_URL="$API_BASE_URL",MODAL_RENDER_WEBHOOK_URL="$MODAL_RENDER_WEBHOOK_URL",WEBHOOK_SECRET="$WEBHOOK_SECRET"

echo "Deployment successful!"