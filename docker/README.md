# SuperInstance.AI - Docker Documentation

Complete containerization setup for the SuperInstance.AI platform with multi-stage builds, docker-compose for local development, and production-ready images.

## Table of Contents

- [Overview](#overview)
- [Quick Start](#quick-start)
- [Services](#services)
- [Dockerfiles](#dockerfiles)
- [Docker Compose Files](#docker-compose-files)
- [Configuration](#configuration)
- [Development Workflow](#development-workflow)
- [Production Deployment](#production-deployment)
- [Troubleshooting](#troubleshooting)

## Overview

The Docker setup provides containerization for all SuperInstance.AI services including:

- **Go Native Router** - High-performance HTTP router using FastHTTP
- **Session Worker** - Session management with D1 and KV simulation
- **Escalation Worker** - BOT/BRAIN/HUMAN decision routing
- **Memory Worker** - 6-tier hierarchical memory system
- **Training Collector** - Decision/outcome data collection
- **MCP Server** - Model Context Protocol server
- **Smart Scheduler** - Intelligent task scheduling
- **GPU Orchestrator** - GPU resource management
- **Batch Processor** - Background job processing
- **Theia IDE** - AI-native development environment
- **Redis** - In-memory caching
- **PostgreSQL** - Relational database

## Quick Start

### Prerequisites

- Docker Engine 20.10+
- Docker Compose 2.0+
- (Optional) NVIDIA Docker for GPU support
- (Optional) Make for convenience commands

### Start All Services

```bash
# Start all services in development mode
docker compose up -d

# Or with development overrides (hot-reload, debugging)
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d

# View logs
docker compose logs -f

# Stop all services
docker compose down
```

### Start Specific Services

```bash
# Start router and Redis only
docker compose up -d router redis

# Start Theia IDE
docker compose up -d theia

# Start all workers
docker compose up -d session-worker escalation-worker memory-worker training-collector
```

## Services

### Router (Port 8080)

High-performance Go router with 2-3x better performance than Node.js.

```bash
docker compose up -d router
curl http://localhost:8080/api/health
```

**Health Check:** `http://localhost:8080/api/health`
**Metrics:** `http://localhost:8181/metrics`

### Session Worker (Port 8787)

Session management with Redis caching.

```bash
docker compose up -d session-worker
curl http://localhost:8787/health
```

### Escalation Worker (Port 8788)

BOT/BRAIN/HUMAN decision routing.

```bash
docker compose up -d escalation-worker
curl http://localhost:8788/health
```

### Memory Worker (Port 8789)

6-tier hierarchical memory with PostgreSQL.

```bash
docker compose up -d memory-worker
curl http://localhost:8789/health
```

### Theia IDE (Port 3000)

AI-native development environment with Godot integration.

```bash
docker compose up -d theia
# Access at http://localhost:3000
```

### Redis (Port 6379)

In-memory cache for session data and KV simulation.

```bash
docker compose up -d redis
redis-cli -h localhost ping
```

### PostgreSQL (Port 5432)

Relational database with pgvector extension.

```bash
docker compose up -d postgres
psql -h localhost -U postgres -d superinstance_dev
```

## Dockerfiles

### Dockerfile.router

Multi-stage build for the Go Native Router.

**Targets:**
- `distroless` - Minimal production image
- `production` - Production with Alpine
- `development` - Development with hot-reload
- `test` - Test environment

```bash
# Build for production
docker build -f docker/Dockerfile.router --target production -t superinstance/router:latest .

# Build for development
docker build -f docker/Dockerfile.router --target development -t superinstance/router:dev .
```

### Dockerfile.worker

Template for Node.js Cloudflare Workers.

**Arguments:**
- `WORKER_NAME` - Worker name (session, escalation, memory, etc.)

```bash
# Build session worker
docker build -f docker/Dockerfile.worker \
  --build-arg WORKER_NAME=session \
  -t superinstance/session-worker:latest .

# Build escalation worker
docker build -f docker/Dockerfile.worker \
  --build-arg WORKER_NAME=escalation \
  -t superinstance/escalation-worker:latest .
```

### Dockerfile.theia

Theia IDE with all SuperInstance extensions.

**Targets:**
- `production` - Production build
- `development` - Development with watch mode
- `with-godot` - Includes Godot Headless

```bash
docker build -f docker/Dockerfile.theia --target production -t superinstance/theia:latest .
```

### Dockerfile.mobile

Mobile development environment with Android SDK.

```bash
docker build -f docker/Dockerfile.mobile --target development -t superinstance/mobile:latest .
```

### Dockerfile.redis

Redis with custom configuration.

**Targets:**
- `production` - Production with persistence
- `development` - Development without persistence
- `with-modules` - With Redis modules

```bash
docker build -f docker/Dockerfile.redis --target production -t superinstance/redis:latest .
```

### Dockerfile.postgres

PostgreSQL with pgvector extension.

**Targets:**
- `production` - Production optimized
- `development` - Development with logging
- `testing` - Test optimized (fsync off)

```bash
docker build -f docker/Dockerfile.postgres --target production -t superinstance/postgres:latest .
```

## Docker Compose Files

### docker-compose.yml

Base configuration for local development.

```bash
docker compose up -d
```

### docker-compose.prod.yml

Production overrides with resource limits and security.

```bash
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

**Environment Variables:**
- `POSTGRES_PASSWORD` - PostgreSQL password (required)
- `LOG_LEVEL` - Log level (default: warn)
- `RATE_LIMIT_RPM` - Rate limit per minute (default: 1000)
- `WORKER_POOL_SIZE` - Worker pool size (default: 4)

### docker-compose.test.yml

Isolated testing environment.

```bash
docker compose -f docker-compose.test.yml up -d
docker compose -f docker-compose.test.yml run --rm test-runner
```

### docker-compose.dev.yml

Development overrides with hot-reload and debugging.

```bash
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d
```

**Features:**
- Hot-reload for all services
- Source code mounting
- Debugging ports exposed
- Jaeger tracing
- Mailhog for email testing

## Configuration

### Environment Variables

Create a `.env` file in the project root:

```bash
# Router
ROUTER_HOST=0.0.0.0
ROUTER_PORT=8080
ROUTER_LOG_LEVEL=info

# Workers
NODE_ENV=development
LOG_LEVEL=debug

# PostgreSQL
POSTGRES_DB=superinstance_dev
POSTGRES_USER=postgres
POSTGRES_PASSWORD=postgres

# Redis
REDIS_HOST=redis
REDIS_PORT=6379

# API Keys
OPENAI_API_KEY=sk-...
ANTHROPIC_API_KEY=sk-ant-...
```

### Volume Mounts

The following volumes are created:

- `si-redis-data` - Redis persistence
- `si-postgres-data` - PostgreSQL data
- `si-session-data` - Session worker data
- `si-memory-data` - Memory worker data
- `si-theia-plugins` - Theia plugins
- `si-nginx-logs` - Nginx logs

### Networks

- `si-superinstance` - Internal service network
- `si-public` - Public-facing network (router, theia, nginx)

## Development Workflow

### Building Images

Use the build script for convenience:

```bash
# Build all images
./scripts/docker/build-all.sh

# Build for development
./scripts/docker/build-all.sh --target=development

# Build specific worker
./scripts/docker/build-all.sh --worker=session

# Build with custom tag
./scripts/docker/build-all.sh --tag=v1.0.0
```

### Pushing Images

```bash
# Push to registry
./scripts/docker/push-all.sh --registry=ghcr.io --tag=latest

# Push all tags
./scripts/docker/push-all.sh --registry=ghcr.io --all-tags
```

### Cleaning Up

```bash
# Clean all resources
./scripts/docker/clean.sh --all

# Clean only containers
./scripts/docker/clean.sh --containers

# Dry run to see what would be removed
./scripts/docker/clean.sh --dry-run

# Prune Docker system
./scripts/docker/clean.sh --prune
```

## Production Deployment

### Build for Production

```bash
# Build all production images
docker build -f docker/Dockerfile.router --target production -t superinstance/router:latest .
docker build -f docker/Dockerfile.worker --target production --build-arg WORKER_NAME=session -t superinstance/session-worker:latest .
# ... etc
```

### Deploy with Docker Compose

```bash
# Set environment variables
export POSTGRES_PASSWORD=secure_password
export LOG_LEVEL=warn

# Deploy
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d
```

### Deploy to Kubernetes

```bash
# Create secrets
kubectl create secret generic postgres-password --from-literal=password=secure_password
kubectl create secret generic api-keys --from-literal=openai=sk-...

# Deploy
kubectl apply -f infra/k8s/
```

### Health Checks

All services include health checks:

```bash
# Check all services
docker compose ps

# Check specific service health
curl http://localhost:8080/api/health
curl http://localhost:8787/health
curl http://localhost:8788/health
curl http://localhost:8789/health
```

## Troubleshooting

### Container Won't Start

```bash
# Check logs
docker compose logs router

# Check for port conflicts
netstat -tuln | grep 8080

# Check Docker disk space
docker system df
```

### Database Connection Issues

```bash
# Check PostgreSQL is ready
docker compose exec postgres pg_isready

# Connect to PostgreSQL
docker compose exec postgres psql -U postgres -d superinstance_dev

# Check logs
docker compose logs postgres
```

### Redis Connection Issues

```bash
# Check Redis is ready
docker compose exec redis redis-cli ping

# Connect to Redis
docker compose exec redis redis-cli

# Check logs
docker compose logs redis
```

### GPU Support

For GPU Orchestrator with NVIDIA support:

```bash
# Install nvidia-docker2
distribution=$(. /etc/os-release;echo $ID$VERSION_ID)
curl -s -L https://nvidia.github.io/nvidia-docker/gpgkey | sudo apt-key add -
curl -s -L https://nvidia.github.io/nvidia-docker/$distribution/nvidia-docker.list | sudo tee /etc/apt/sources.list.d/nvidia-docker.list

# Restart Docker
sudo systemctl restart docker

# Test GPU access
docker run --rm --gpus all nvidia/cuda:11.0-base nvidia-smi
```

### Hot Reload Not Working

```bash
# Make sure you're using the dev compose file
docker compose -f docker-compose.yml -f docker-compose.dev.yml up -d

# Check volume mounts
docker compose inspect session-worker | grep -A 10 Mounts

# Rebuild if needed
docker compose up -d --build session-worker
```

### Clean Restart

```bash
# Stop and remove all containers and volumes
./scripts/docker/clean.sh --all

# Rebuild and start
./scripts/docker/build-all.sh
docker compose up -d
```

## Service Ports

| Service | Port | Description |
|---------|------|-------------|
| Router | 8080 | Main HTTP API |
| Router Metrics | 8181 | Prometheus metrics |
| Router pprof | 6060 | Profiling (dev only) |
| Session Worker | 8787 | Session API |
| Escalation Worker | 8788 | Escalation API |
| Memory Worker | 8789 | Memory API |
| Training Collector | 8790 | Training API |
| MCP Server | 8791 | MCP API |
| Smart Scheduler | 8792 | Scheduler API |
| GPU Orchestrator | 8793 | GPU API |
| Batch Processor | 8794 | Batch API |
| Theia IDE | 3000 | IDE Web UI |
| Redis | 6379 | Redis |
| PostgreSQL | 5432 | PostgreSQL |
| Nginx | 80/443 | Reverse proxy |
| Jaeger UI | 16686 | Tracing UI (dev) |
| Mailhog | 8025 | Email testing (dev) |

## Additional Resources

- [Team 6 Integration Plan](../docs/TEAM6_INTEGRATION_DEPLOYMENT_PLAN.md)
- [Project README](../README.md)
- [CLAUDE.md](../CLAUDE.md)
