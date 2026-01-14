#!/bin/bash

# SuperInstance.AI - SSL Certificate Renewal Script
# This script renews Let's Encrypt certificates and restarts services

echo "🔄 Renewing SSL certificates for SuperInstance.AI"

# Check if Docker is running
if ! docker info >/dev/null 2>&1; then
    echo "❌ Docker is not running. Skipping renewal."
    exit 1
fi

# Renew certificates using Docker
docker run --rm \
    -v $(pwd)/docker/ssl:/etc/letsencrypt \
    certbot/certbot renew \
    --webroot --webroot-path=/var/www/certbot

# Check renewal status
RENEWAL_STATUS=$?

if [ $RENEWAL_STATUS -eq 0 ]; then
    echo "✅ Certificates renewed successfully!"

    # Restart nginx to load new certificates
    if docker compose -f docker-compose.simple.yml restart nginx; then
        echo "🔄 Nginx restarted successfully"
    else
        echo "⚠️  Failed to restart Nginx"
    fi
else
    echo "❌ Certificate renewal failed or no renewals needed"
fi

# Clean up old certificates (keep last 5 renewal cycles)
find docker/ssl/live -name "*.log" -mtime +30 -delete 2>/dev/null

echo "🎉 Renewal process complete"

# Optional: Send notification (configure your email/Slack webhook)
# echo "SSL certificates renewed" | mail -s "SSL Renewal Alert" admin@superinstance.ai