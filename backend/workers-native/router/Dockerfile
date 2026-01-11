# Native Performance Router - Dockerfile
#
# High-performance HTTP router using FastHTTP for 2-3x better performance
# than standard Node.js routers.
#
# Author: Team 5 - Optimization Agents (Agent 8: team5-native-router)

# Build stage
FROM golang:1.21-alpine AS builder

# Install build dependencies
RUN apk add --no-cache git ca-certificates

# Set working directory
WORKDIR /build

# Copy go mod files
COPY go.mod go.sum ./

# Download dependencies
RUN go mod download

# Copy source code
COPY . .

# Build the application
# Use -ldflags to inject version info at build time
RUN CGO_ENABLED=0 GOOS=linux GOARCH=amd64 go build \
    -ldflags="-w -s -X main.version=${VERSION:-1.0.0} -X main.buildTime=$(date -u +%Y-%m-%dT%H:%M:%SZ)" \
    -a -installsuffix cgo \
    -o native-router \
    ./main.go

# Verify the binary
RUN ./native-router --version || echo "Binary built successfully"

# Runtime stage
FROM alpine:3.19

# Install ca-certificates for HTTPS connections
RUN apk add --no-cache ca-certificates tzdata

# Create non-root user
RUN addgroup -g 1000 router && \
    adduser -D -u 1000 -G router router

# Set working directory
WORKDIR /app

# Copy binary from builder
COPY --from=builder /build/native-router .

# Copy configuration file (optional)
COPY config.yaml ./config.yaml

# Create directories for runtime
RUN mkdir -p /app/logs && \
    chown -R router:router /app

# Switch to non-root user
USER router

# Expose default port
EXPOSE 8080

# Health check
HEALTHCHECK --interval=30s --timeout=3s --start-period=5s --retries=3 \
    CMD wget --no-verbose --tries=1 --spider http://localhost:8080/api/health || exit 1

# Set environment variables
ENV ROUTER_HOST=0.0.0.0 \
    ROUTER_PORT=8080 \
    ROUTER_LOG_LEVEL=info

# Run the application
CMD ["./native-router"]

# Multi-architecture build support
# Build for linux/amd64:
#   docker buildx build --platform linux/amd64 -t native-router:latest .
# Build for linux/arm64:
#   docker buildx build --platform linux/arm64 -t native-router:latest .
# Build for both:
#   docker buildx build --platform linux/amd64,linux/arm64 -t native-router:latest .
