#!/bin/bash

# SuperInstance.AI - SSL Certificate Generator
# Creates self-signed SSL certificates for development/testing

SSL_DIR="$(dirname "$0")"

echo "🔒 Generating SSL certificates for SuperInstance.AI"

# Create private key
openssl genrsa -out $SSL_DIR/server.key 2048

# Create certificate signing request
openssl req -new -key $SSL_DIR/server.key -out $SSL_DIR/server.csr -subj "/C=US/ST=California/L=San Francisco/O=SuperInstance.AI/OU=IT Department/CN=localhost"

# Generate self-signed certificate
openssl x509 -req -in $SSL_DIR/server.csr -signkey $SSL_DIR/server.key -out $SSL_DIR/server.crt -days 365

# Create combined certificate file
cat $SSL_DIR/server.crt $SSL_DIR/server.key > $SSL_DIR/server.pem

echo "✅ SSL certificates generated successfully:"
echo "   - Private key: $SSL_DIR/server.key"
echo "   - Certificate: $SSL_DIR/server.crt"
echo "   - Combined PEM: $SSL_DIR/server.pem"
echo ""
echo "📋 Certificate Details:"
openssl x509 -in $SSL_DIR/server.crt -text -noout | grep -E "(Subject:|Issuer:|Not Before|Not After)"
echo ""
echo "⚠️  Note: These are self-signed certificates for development only."
echo "   For production, obtain proper certificates from Let's Encrypt:"