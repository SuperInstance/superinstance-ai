#!/bin/bash
# Test SuperInstance.ai Domain Setup

echo "🧪 Testing SuperInstance.ai Custom Domain"
echo "========================================="

echo ""
echo "🌐 Testing Endpoints:"
echo ""

# Test Production API
echo "Testing Production API health..."
curl -s https://api.superinstance.ai/health || echo "❌ Production API not ready yet"
echo ""

# Test Development
echo "Testing Development environment health..."
curl -s https://dev.superinstance.ai/health || echo "❌ Development not ready yet"
echo ""

# Test Authentication
echo "Testing Authentication..."
curl -s -X POST https://api.superinstance.ai/login \
  -H "Content-Type: application/json" \
  -d '{"username":"admin","password":"admin123"}' | head -c 200 || echo "❌ Authentication not ready"
echo ""

echo "✅ Test script created: test-final-setup.sh"
echo ""
echo "🎯 Expected Results:"
echo "   • Production API: {'status':'healthy'}"
echo "   • Development: {'status':'healthy'}"
echo "   • Authentication: {'success':true}"
echo ""
echo "⏳ If tests fail, wait 2-5 minutes for DNS propagation"
