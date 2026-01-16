#!/bin/bash

# SuperInstance.AI - Cloudflare Deployment Script
# This script deploys the AI integration web app to your Cloudflare account

set -e

echo "🚀 SuperInstance.AI - Cloudflare Deployment"
echo "============================================"
echo ""

# Check if wrangler is installed
if ! command -v wrangler &> /dev/null; then
    echo "📦 Installing Wrangler CLI..."
    npm install -g wrangler
fi

echo "✅ Wrangler CLI installed"
echo ""

# Login to Cloudflare
echo "🔐 Logging into Cloudflare..."
wrangler login
echo ""

echo "📦 Creating R2 bucket for web assets..."
wrangler r2 bucket create superinstance-web-assets || echo "Bucket may already exist"
echo ""

echo "📤 Uploading web app to R2..."
wrangler r2 object put superinstance-web-assets/web/index.html --file=web/index.html
echo ""

echo "🔧 Installing dependencies..."
npm install
echo ""

echo "🚀 Deploying to Cloudflare Workers..."
wrangler deploy
echo ""

echo "✅ Deployment complete!"
echo ""
echo "Your web app is now live at:"
echo "https://superinstance-ai-integration.YOUR_SUBDOMAIN.workers.dev"
echo ""
echo "🎉 Next steps:"
echo "1. Visit your worker URL"
echo "2. Enter your z.ai or MiniMax API key"
echo "3. Start chatting and see your savings!"
echo ""
echo "📊 View logs: npm run tail"
echo "🔄 Redeploy: npm run deploy"
