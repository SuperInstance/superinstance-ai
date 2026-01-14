#!/bin/bash

# SuperInstance.AI - Let's Encrypt SSL Setup
# This script helps obtain and configure Let's Encrypt certificates for production

echo "🔒 Let's Encrypt SSL Setup for SuperInstance.AI"
echo "=============================================="
echo ""

# Configuration variables
DOMAIN="superinstance.ai"
EMAIL="admin@superinstance.ai"
WEBROOT="/var/www/certbot"

echo "📋 Configuration:"
echo "   Domain: $DOMAIN"
echo "   Email: $EMAIL"
echo "   Webroot: $WEBROOT"
echo ""

# Check if Docker is running
if ! docker info >/dev/null 2>&1; then
    echo "❌ Docker is not running. Please start Docker first."
    exit 1
fi

# Create temporary webroot for Let's Encrypt
echo "📁 Creating webroot directory..."
mkdir -p $WEBROOT
chmod 755 $WEBROOT

# Create a simple web server for challenge verification
cat > $WEBROOT/index.html << EOF
<!DOCTYPE html>
<html>
<head>
    <title>SuperInstance.AI - SSL Challenge</title>
</head>
<body>
    <h1>SuperInstance.AI SSL Challenge</h1>
    <p>This directory is used for Let's Encrypt certificate verification.</p>
</body>
</html>
EOF

# Update nginx configuration temporarily for challenge
echo "🔄 Updating Nginx for Let's Encrypt challenge..."

# Create temporary nginx config for challenge
cat > docker/config/nginx-certbot.conf << EOF
events {
    worker_connections 1024;
}

http {
    server {
        listen 80;
        server_name $DOMAIN;

        location /.well-known/acme-challenge/ {
            root $WEBROOT;
        }

        location / {
            return 301 https://\$host\$request_uri;
        }
    }
}
EOF

# Create docker-compose for certbot
cat > docker-compose-certbot.yml << EOF
version: '3.9'

services:
  nginx:
    image: nginx:alpine
    container_name: si-nginx-certbot
    restart: unless-stopped
    ports:
      - "80:80"
    volumes:
      - ./docker/config/nginx-certbot.conf:/etc/nginx/nginx.conf:ro
      - $WEBROOT:/var/www/certbot:ro

  certbot:
    image: certbot/certbot
    volumes:
      - ./docker/ssl:/etc/letsencrypt
      - $WEBROOT:/var/www/certbot:rw
    entrypoint: "/bin/sh"
    command: >
      -c "certbot certonly --webroot --webroot-path=/var/www/certbot
          --email $EMAIL --agree-tos --no-eff-email -d $DOMAIN"
EOF

echo "🚀 Starting temporary web server for Let's Encrypt..."
docker compose -f docker-compose-certbot.yml up -d

echo "⏳ Waiting for certificate generation..."
sleep 10

# Check if certificates were obtained
if [ -f "docker/ssl/live/$DOMAIN/fullchain.pem" ]; then
    echo "✅ SSL certificates obtained successfully!"
    echo "   - Certificate: docker/ssl/live/$DOMAIN/fullchain.pem"
    echo "   - Private key: docker/ssl/live/$DOMAIN/privkey.pem"

    # Create symlink for production nginx
    mkdir -p docker/ssl/live/$DOMAIN
    ln -sf docker/ssl/live/$DOMAIN/fullchain.pem docker/ssl/production.crt
    ln -sf docker/ssl/live/$DOMAIN/privkey.pem docker/ssl/production.key

    echo "📁 Created production certificate links:"
    ls -la docker/ssl/

else
    echo "❌ Certificate generation failed."
    echo "Check the certbot logs for details:"
    docker compose -f docker-compose-certbot.yml logs certbot
fi

# Clean up
echo "🧹 Cleaning up..."
docker compose -f docker-compose-certbot.yml down
rm -rf $WEBROOT
rm docker-compose-certbot.yml
rm docker/config/nginx-certbot.conf

echo ""
echo "🎉 Let's Encrypt setup complete!"
echo ""
echo "📋 Next steps:"
echo "1. Update your Docker Compose to use production certificates:"
echo "   - Replace server.crt with: docker/ssl/live/$DOMAIN/fullchain.pem"
echo "   - Replace server.key with: docker/ssl/live/$DOMAIN/privkey.pem"
echo ""
echo "2. Set up automatic renewal:"
echo "   - Create a cron job: 0 12 * * * /path/to/renew-script.sh"
echo ""
echo "3. Test HTTPS configuration:"
echo "   - Visit: https://$DOMAIN"
echo ""
echo "🔧 For automatic renewal, create renew-cron.sh:"
cat << 'EOF'
#!/bin/bash
# Renew certificates and restart nginx
docker compose -f docker-compose.yml run --rm certbot renew
docker compose -f docker-compose.yml restart nginx
EOF

echo ""
echo "⚠️  Note: Make sure port 80 is accessible before running this setup."