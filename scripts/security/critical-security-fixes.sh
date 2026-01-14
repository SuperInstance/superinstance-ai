#!/bin/bash
# ═══════════════════════════════════════════════════════════════════════════
# SuperInstance.AI - Critical Security Fixes Script
# ═══════════════════════════════════════════════════════════════════════════
# This script addresses CRITICAL security vulnerabilities identified in the audit
# Run this script IMMEDIATELY to secure the deployment
# ═══════════════════════════════════════════════════════════════════════════

set -e  # Exit on error

PROJECT_ROOT="/home/eileen/projects/cognitivemill"
cd "$PROJECT_ROOT"

echo "🔒 SuperInstance.AI - Critical Security Fixes"
echo "=============================================="
echo ""

# Color codes for output
RED='\033[0;31m'
GREEN='\033[0;32m'
YELLOW='\033[1;33m'
NC='\033[0m' # No Color

# Function to check if .env file exists
check_env_file() {
    if [ -f "$PROJECT_ROOT/.env" ]; then
        echo -e "${YELLOW}⚠️  .env file already exists${NC}"
        read -p "Do you want to overwrite it? (y/N): " -n 1 -r
        echo
        if [[ ! $REPLY =~ ^[Yy]$ ]]; then
            echo "Skipping .env creation"
            return 1
        fi
    fi
    return 0
}

# ============================================================================
# FIX 1: Generate Strong Passwords and Create .env File
# ============================================================================
echo -e "${GREEN}📋 FIX 1: Generating secure credentials...${NC}"

if check_env_file; then
    # Generate strong passwords
    POSTGRES_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/" | cut -c1-25)
    REDIS_PASSWORD=$(openssl rand -base64 32 | tr -d "=+/" | cut -c1-25)
    JWT_SECRET=$(openssl rand -base64 64 | tr -d "=+/" | cut -c1-50)
    API_SECRET=$(openssl rand -base64 48 | tr -d "=+/" | cut -c1-40)

    # Create .env file
    cat > "$PROJECT_ROOT/.env" << ENVFILE
# ═══════════════════════════════════════════════════════════════════════════
# SuperInstance.AI - Environment Configuration
# ═══════════════════════════════════════════════════════════════════════════
# ⚠️  WARNING: This file contains sensitive credentials
#     NEVER commit this file to version control
# ═══════════════════════════════════════════════════════════════════════════

# Database Credentials
POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
POSTGRES_USER=postgres
POSTGRES_DB=superinstance

# Redis Credentials
REDIS_PASSWORD=${REDIS_PASSWORD}

# JWT Authentication
JWT_SECRET=${JWT_SECRET}
JWT_ISSUER=superinstance-ai
JWT_EXPIRY=24h

# API Keys (generate your own from providers)
OPENAI_API_KEY=${OPENAI_API_KEY:-}
ANTHROPIC_API_KEY=${ANTHROPIC_API_KEY:-}
ELEVENLABS_API_KEY=${ELEVENLABS_API_KEY:-}

# Application Secrets
API_SECRET=${API_SECRET}
SESSION_SECRET=$(openssl rand -base64 48 | tr -d "=+/" | cut -c1-40)

# Environment
NODE_ENV=development
ENVFILE

    chmod 600 "$PROJECT_ROOT/.env"
    echo -e "${GREEN}✅ Created .env file with secure credentials${NC}"
else
    # Load existing passwords
    source "$PROJECT_ROOT/.env"
    POSTGRES_PASSWORD=${POSTGRES_PASSWORD:-$(openssl rand -base64 32)}
    REDIS_PASSWORD=${REDIS_PASSWORD:-$(openssl rand -base64 32)}
fi

# ============================================================================
# FIX 2: Update .gitignore
# ============================================================================
echo -e "${GREEN}📋 FIX 2: Updating .gitignore to protect secrets...${NC}"

if ! grep -q "^\.env$" "$PROJECT_ROOT/.gitignore" 2>/dev/null; then
    cat >> "$PROJECT_ROOT/.gitignore" << 'GITIGNORE'

# Environment variables with sensitive data
.env
.env.local
.env.production
.env.staging
*.key
*.pem
!.env.example
GITIGNORE
    echo -e "${GREEN}✅ Updated .gitignore${NC}"
else
    echo -e "${YELLOW}⚠️  .gitignore already protects .env files${NC}"
fi

# ============================================================================
# FIX 3: Create PostgreSQL pg_hba.conf
# ============================================================================
echo -e "${GREEN}📋 FIX 3: Creating PostgreSQL host-based authentication...${NC}"

cat > "$PROJECT_ROOT/docker/config/pg_hba.conf" << 'PGHBA'
# PostgreSQL Client Authentication Configuration File
# TYPE  DATABASE        USER            ADDRESS                 METHOD

# Local connections
local   all             postgres                                peer
local   all             all                                     scram-sha-256

# IPv4 local connections
host    all             all             127.0.0.1/32            scram-sha-256
host    all             all             172.16.0.0/12           scram-sha-256

# IPv6 local connections  
host    all             all             ::1/128                 scram-sha-256

# Require SSL for all remote connections
hostssl all             all             0.0.0.0/0               scram-sha-256
hostssl all             all             ::/0                    scram-sha-256

# Reject all non-SSL connections
hostnossl all           all             0.0.0.0/0               reject
hostnossl all           all             ::/0                    reject
PGHBA

echo -e "${GREEN}✅ Created pg_hba.conf with SSL enforcement${NC}"

# ============================================================================
# FIX 4: Update Redis Configuration
# ============================================================================
echo -e "${GREEN}📋 FIX 4: Updating Redis configuration with authentication...${NC}"

cat > "$PROJECT_ROOT/docker/config/redis.conf" << 'REDISCONF'
# =============================================================================
# SuperInstance.AI - Redis Configuration
# Production security settings
# =============================================================================

# Network - Bind to localhost only
bind 127.0.0.1
protected-mode yes
port 6379
tcp-backlog 511
timeout 0
tcp-keepalive 300

# General
daemonize no
supervised no
pidfile /var/run/redis_6379.pid
loglevel notice
logfile ""
databases 16

# SECURITY - Require password authentication
requirepass ${REDIS_PASSWORD}

# Rename dangerous commands
rename-command FLUSHDB ""
rename-command FLUSHALL ""
rename-command CONFIG ""
rename-command SHUTDOWN ""
rename-command DEBUG ""

# Snapshotting
save 900 1
save 300 10
save 60 10000
stop-writes-on-bgsave-error yes
rdbcompression yes
rdbchecksum yes
dbfilename dump.rdb
dir /data

# Replication
replica-serve-stale-data yes
replica-read-only yes
repl-diskless-sync no
repl-diskless-sync-delay 5
repl-disable-tcp-nodelay no
replica-priority 100

# Limits
maxclients 10000
maxmemory 256mb
maxmemory-policy allkeys-lru
maxmemory-samples 5

# Append only mode
appendonly yes
appendfilename "appendonly.aof"
appendfsync everysec
no-appendfsync-on-rewrite no
auto-aof-rewrite-percentage 100
auto-aof-rewrite-min-size 64mb
aof-load-truncated yes
aof-use-rdb-preamble yes

# Lua scripting
lua-time-limit 5000

# Slow log
slowlog-log-slower-than 10000
slowlog-max-len 128

# Latency monitor
latency-monitor-threshold 100

# TLS/SSL (enable with certificates)
# tls-port 6380
# tls-cert-file /path/to/redis.crt
# tls-key-file /path/to/redis.key
# tls-ca-cert-file /path/to/ca.crt
REDISCONF

echo -e "${GREEN}✅ Updated Redis configuration with authentication${NC}"

# ============================================================================
# FIX 5: Create Secure Network Configuration
# ============================================================================
echo -e "${GREEN}📋 FIX 5: Creating secure docker-compose configuration...${NC}"

cat > "$PROJECT_ROOT/docker-compose.secure.yml" << 'DOCKERYAML'
# ═══════════════════════════════════════════════════════════════════════════
# SuperInstance.AI - Secure Docker Compose Configuration
# ═══════════════════════════════════════════════════════════════════════════
# This configuration implements network isolation and security best practices
# Use: docker-compose -f docker-compose.secure.yml up -d
# ═══════════════════════════════════════════════════════════════════════════

version: '3.9'

# ═══════════════════════════════════════════════════════════════════════════
# Networks - Isolated for security
# ═══════════════════════════════════════════════════════════════════════════
networks:
  public:
    driver: bridge
    # Only ingress/egress services go here
  
  backend:
    internal: true  # No internet access
    driver: bridge
    # Application services
  
  database:
    internal: true  # No internet access, isolated from backend
    driver: bridge
    # Data stores only

# ═══════════════════════════════════════════════════════════════════════════
# Services - Secure Configuration
# ═══════════════════════════════════════════════════════════════════════════
services:
  # PostgreSQL - Isolated database network only
  postgres:
    image: postgres:16-alpine
    container_name: si-postgres
    restart: unless-stopped
    networks:
      - database
    environment:
      - POSTGRES_USER=${POSTGRES_USER}
      - POSTGRES_PASSWORD=${POSTGRES_PASSWORD}
      - POSTGRES_DB=${POSTGRES_DB}
    volumes:
      - postgres_data:/var/lib/postgresql/data
      - ./docker/config/postgresql.conf:/etc/postgresql/postgresql.conf
      - ./docker/config/pg_hba.conf:/etc/postgresql/pg_hba.conf
    # NO PORTS EXPOSED - Internal only
    healthcheck:
      test: ["CMD-SHELL", "pg_isready -U ${POSTGRES_USER}"]
      interval: 30s
      timeout: 5s
      retries: 3

  # Redis - Isolated database network only
  redis:
    image: redis:7-alpine
    container_name: si-redis
    restart: unless-stopped
    networks:
      - database
    command: redis-server /usr/local/etc/redis/redis.conf --requirepass ${REDIS_PASSWORD}
    volumes:
      - redis_data:/data
      - ./docker/config/redis.conf:/usr/local/etc/redis/redis.conf
    # NO PORTS EXPOSED - Internal only
    healthcheck:
      test: ["CMD", "redis-cli", "--raw", "incr", "ping"]
      interval: 30s
      timeout: 5s
      retries: 3

  # Backend services - Backend network only
  # Add your application services here following the same pattern
  # Each service should only connect to the networks it needs

volumes:
  postgres_data:
    driver: local
  redis_data:
    driver: local
DOCKERYAML

echo -e "${GREEN}✅ Created secure docker-compose configuration${NC}"

# ============================================================================
# FIX 6: Create HTTP to HTTPS Redirect
# ============================================================================
echo -e "${GREEN}📋 FIX 6: Creating HTTP to HTTPS redirect configuration...${NC}"

cat > "$PROJECT_ROOT/docker/config/nginx-redirect.conf" << 'NGINXREDIRECT'
# HTTP Server - Redirect all to HTTPS
server {
    listen 80;
    server_name superinstance.ai www.superinstance.ai localhost;
    
    # Allow Let's Encrypt challenges
    location /.well-known/acme-challenge/ {
        root /var/www/certbot;
    }
    
    # Redirect everything else to HTTPS
    location / {
        return 301 https://$server_name$request_uri;
    }
}

# HTTPS Server
server {
    listen 443 ssl http2;
    server_name superinstance.ai www.superinstance.ai;
    
    # SSL Certificate (use Let's Encrypt in production)
    ssl_certificate /etc/nginx/ssl/server.crt;
    ssl_certificate_key /etc/nginx/ssl/server.key;
    
    # SSL Configuration
    ssl_protocols TLSv1.2 TLSv1.3;
    ssl_prefer_server_ciphers on;
    ssl_ciphers ECDHE-RSA-AES128-GCM-SHA256:ECDHE-RSA-AES256-GCM-SHA384:ECDHE-RSA-AES128-SHA256:ECDHE-RSA-AES256-SHA384;
    ssl_session_cache shared:SSL:10m;
    ssl_session_timeout 1d;
    ssl_session_tickets off;
    
    # Security Headers
    add_header Strict-Transport-Security "max-age=31536000; includeSubDomains; preload" always;
    add_header X-Frame-Options "DENY" always;
    add_header X-Content-Type-Options "nosniff" always;
    add_header X-XSS-Protection "1; mode=block" always;
    add_header Referrer-Policy "strict-origin-when-cross-origin" always;
    
    # Your application configuration here
    location / {
        proxy_pass http://backend:8080;
        proxy_set_header Host $host;
        proxy_set_header X-Real-IP $remote_addr;
        proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
        proxy_set_header X-Forwarded-Proto $scheme;
    }
}
NGINXREDIRECT

echo -e "${GREEN}✅ Created HTTP to HTTPS redirect configuration${NC}"

# ============================================================================
# SUMMARY
# ============================================================================
echo ""
echo -e "${GREEN}╔══════════════════════════════════════════════════════════════╗${NC}"
echo -e "${GREEN}║          ✅ CRITICAL SECURITY FIXES COMPLETED              ║${NC}"
echo -e "${GREEN}╚══════════════════════════════════════════════════════════════╝${NC}"
echo ""
echo "📋 Changes made:"
echo "   ✅ Generated strong passwords and created .env file"
echo "   ✅ Updated .gitignore to protect sensitive files"
echo "   ✅ Created PostgreSQL pg_hba.conf with SSL enforcement"
echo "   ✅ Updated Redis configuration with authentication"
echo "   ✅ Created secure docker-compose with network isolation"
echo "   ✅ Created HTTP to HTTPS redirect configuration"
echo ""
echo -e "${YELLOW}⚠️  IMPORTANT NEXT STEPS:${NC}"
echo "   1. Review the generated passwords in .env"
echo "   2. Update docker-compose.yml to use environment variables:"
echo "      - Replace POSTGRES_PASSWORD=postgres with POSTGRES_PASSWORD=\${POSTGRES_PASSWORD}"
echo "      - Replace REDIS_PASSWORD configuration"
echo "   3. Test the secure configuration:"
echo "      docker-compose -f docker-compose.secure.yml up -d"
echo "   4. Obtain production SSL certificate:"
echo "      bash docker/ssl/setup-letsencrypt.sh"
echo "   5. Update your production deployment with these changes"
echo ""
echo -e "${RED}🔒 SECURITY REMINDER:${NC}"
echo "   - NEVER commit .env to version control"
echo "   - Rotate passwords regularly (90 days)"
echo "   - Use different passwords for each environment"
echo "   - Enable SSL/TLS for all database connections"
echo "   - Monitor access logs for suspicious activity"
echo ""
echo "📄 Full security audit report:"
echo "   docs/infrastructure/SECURITY_AUDIT_REPORT.md"
echo ""
