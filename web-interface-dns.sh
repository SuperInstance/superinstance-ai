#!/bin/bash
# DNS Record for Web Interface
# Add this CNAME record in Cloudflare Dashboard: DNS → Records → Add record

echo "🌐 Web Interface DNS Record to Add:"
echo ""
echo "Name: test"
echo "Type: CNAME"
echo "Target: superinstance-web-interface-production.casey-digennaro.workers.dev"
echo "Proxy: 🟠 Proxied (orange cloud)"
echo "TTL: 300"
echo ""
echo "📋 Instructions:"
echo "   - Go to: DNS → Records → Add record"
echo "   - Name: test"
echo "   - Type: CNAME"
echo "   - Target: superinstance-web-interface-production.casey-digennaro.workers.dev"
echo "   - Proxy: 🟠 Proxied (orange cloud)"
echo "   - TTL: 300"
echo "   - Click 'Save'"
echo ""
echo "🎯 After adding DNS, access at:"
echo "   https://test.superinstance.ai/test/web-interface.html"