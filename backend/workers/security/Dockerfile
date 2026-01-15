# =============================================================================
# SuperInstance.AI - Security Worker Dockerfile
# Enhanced Security Stack for Phase 2 Implementation
#
# This Dockerfile creates a production-ready security worker container with:
# - Advanced penetration testing capabilities
# - Vulnerability disclosure program
# - Real-time threat intelligence
# - Compliance management
# - Security metrics collection
#
# Build:
#   docker build -f backend/workers/security/Dockerfile -t superinstance/security-worker:latest .
#
# Usage:
#   docker compose -f docker-compose.prod.yml -f docker-security-compose.yml up -d
# =============================================================================

# Multi-stage build for security and efficiency
FROM node:18-alpine AS base

# Install base dependencies for security tools
RUN apk add --no-cache \
    # Core dependencies
    curl \
    wget \
    git \
    # Security tools dependencies
    nmap \
    nikto \
    # Penetration testing dependencies
    python3 \
    py3-pip \
    # Package management
    npm \
    # Additional utilities
    tar \
    gzip \
    # Health check utilities
    curl

# Install security tools
RUN pip3 install --no-cache-dir \
    sqlmap \
    zap-cli

# Install OWASP ZAP (headless version)
RUN wget -O /tmp/zap-stable.tar.gz https://github.com/zaproxy/zap/releases/download/v2.14.0/ZAP_2.14.0_Linux.tar.gz && \
    tar -xf /tmp/zap-stable.tar.gz -C /opt && \
    ln -s /opt/zaproxy-2.14.0/ZAP_HEADLESS.sh /usr/local/bin/zap

# Install Burp Suite Community (headless)
RUN wget -O /tmp/burp_community.zip https://portswigger-cdn.net/burp/communitydownload && \
    unzip /tmp/burp_community.zip -d /opt && \
    chmod +x /opt/burp_community/burp.sh

# Create non-root user
RUN addgroup -g 1001 -S superinstance && \
    adduser -S superinstance -u 1001

# Create necessary directories
RUN mkdir -p /app /app/reports /app/data /app/logs /tmp/security && \
    chown -R superinstance:superinstance /app

# Set working directory
WORKDIR /app

# Copy package files
COPY package*.json ./

# Install dependencies
RUN npm ci --only=production && \
    npm cache clean --force && \
    chown -R superinstance:superinstance /app

# Copy source code
COPY src/ ./src/
COPY tsconfig.json ./

# Install production dependencies
RUN npm ci --production && \
    npm cache clean --force && \
    chown -R superinstance:superinstance /app

# Create health check script
RUN echo '#!/bin/sh' > /healthcheck.sh && \
    echo 'curl -f http://localhost:8795/health || exit 1' >> /healthcheck.sh && \
    chmod +x /healthcheck.sh

# Switch to non-root user
USER superinstance

# Expose port for health checks
EXPOSE 8795

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    /healthcheck.sh

# Start the security worker
CMD ["node", "dist/index.js"]

# =============================================================================
# Multi-stage build for smaller production image
# =============================================================================

FROM node:18-alpine AS dist

# Install production dependencies only
RUN apk add --no-cache \
    curl \
    wget

# Copy node_modules from base
COPY --from=base /app/node_modules /app/node_modules

# Copy application files
COPY --from=base /app/src /app/src
COPY --from=base /app/package*.json /app/

# Build TypeScript
RUN npm run build && \
    npm prune --production && \
    npm cache clean --force && \
    rm -rf /app/src

# Create non-root user
RUN addgroup -g 1001 -S superinstance && \
    adduser -S superinstance -u 1001

# Create directories
RUN mkdir -p /app/reports /app/data /app/logs /tmp/security && \
    chown -R superinstance:superinstance /app

# Switch to non-root user
USER superinstance

# Copy health check script
COPY --from=base /healthcheck.sh /healthcheck.sh

# Expose port
EXPOSE 8795

# Health check
HEALTHCHECK --interval=30s --timeout=5s --start-period=60s --retries=3 \
    /healthcheck.sh

# Start the application
CMD ["node", "dist/index.js"]

# =============================================================================
# Production stage with minimal footprint
# =============================================================================

FROM dist AS production

# Add security labels
LABEL \
    maintainer="SuperInstance.AI Security Team" \
    description="Enhanced Security Worker for SuperInstance.AI" \
    version="2.0.0" \
    com.docker.security.apparmor-profile="security-worker-profile" \
    com.docker.security.seccomp="/etc/docker/seccomp/security-worker.json"

# Add security annotations
ANNOTATION_VOLUMES="type=volume,source=security-worker-data,target=/app/data"
ANNOTATION_NETWORKS="network=superinstance,network=monitoring"

# Production entrypoint
ENTRYPOINT ["/bin/sh", "-c", "exec node dist/index.js $@"]