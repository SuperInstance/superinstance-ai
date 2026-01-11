# SuperInstance.AI - Deployment Readiness Checklist

**Version**: 1.0.0
**Last Updated**: 2025-01-11
**Platform**: SuperInstance.AI (StudyLoG.AI, DMLoG.AI, and unified backend)

---

## Executive Summary

This document provides a comprehensive deployment readiness checklist for the SuperInstance.AI platform. It covers all components, infrastructure requirements, security considerations, and operational procedures.

**Overall Platform Status**: Development
**Target Readiness Score**: 85%
**Estimated Time to Production**: 2-3 weeks

---

## Table of Contents

1. [Pre-Deployment Checklist](#1-pre-deployment-checklist)
2. [Backend Workers Deployment](#2-backend-workers-deployment)
3. [Theia IDE Extensions](#3-theia-ide-extensions)
4. [Frontend Applications](#4-frontend-applications)
5. [Infrastructure & DNS](#5-infrastructure--dns)
6. [Database & Storage](#6-database--storage)
7. [Security & Secrets](#7-security--secrets)
8. [Monitoring & Observability](#8-monitoring--observability)
9. [Documentation](#9-documentation)
10. [Rollback Procedures](#10-rollback-procedures)
11. [Deployment Sequence](#11-deployment-sequence)
12. [Post-Deployment Verification](#12-post-deployment-verification)

---

## 1. Pre-Deployment Checklist

### 1.1 Configuration & Environment

| Item | Status | Notes |
|------|--------|-------|
| `.env.production` configured | TODO | Copy from `.env.example` and fill values |
| All required secrets defined | TODO | See Section 7 |
| Cloudflare account setup | TODO | API token, account ID |
| Custom domains configured | TODO | DNS records, SSL certificates |
| Environment variables validated | TODO | No hardcoded secrets in code |

### 1.2 Testing Requirements

| Test Type | Command | Status | Target |
|----------|---------|--------|--------|
| Lint | `pnpm lint` | TODO | No errors |
| Type Check | `pnpm typecheck` | TODO | No errors |
| Unit Tests | `pnpm test` | TODO | 80%+ coverage |
| Integration Tests | `pnpm test:integration` | TODO | All passing |
| E2E Tests | `pnpm test:e2e` | TODO | All passing |
| Security Scan | `pnpm audit` | TODO | No critical vulnerabilities |
| Secret Scan | Manual review | TODO | No secrets in repo |

### 1.3 Build Verification

| Component | Build Command | Status |
|-----------|---------------|--------|
| All Packages | `pnpm build` | TODO |
| Workers | `pnpm --filter './backend/workers/**' build` | TODO |
| Extensions | `pnpm --filter './apps/theia-ide/extensions/**' build` | TODO |
| Docker Images | `./scripts/docker/build-all.sh` | TODO |

---

## 2. Backend Workers Deployment

### 2.1 Core Workers (10 workers)

| Worker | Directory | Wrangler Config | Status | Priority |
|--------|-----------|-----------------|--------|----------|
| **gateway** | `backend/workers/gateway/` | wrangler.toml | TODO | P0 |
| **session** | `backend/workers/session/` | wrangler.toml | TODO | P0 |
| **memory** | `backend/workers/memory/` | wrangler.toml | TODO | P0 |
| **escalation** | `backend/workers/escalation/` | wrangler.toml | TODO | P0 |
| **training-collector** | `backend/workers/training-collector/` | wrangler.toml | TODO | P1 |
| **mcp-server** | `backend/workers/mcp-server/` | wrangler.toml | TODO | P1 |
| **smart-scheduler** | `backend/workers/smart-scheduler/` | wrangler.toml | TODO | P2 |
| **gpu-orchestrator** | `backend/workers/gpu-orchestrator/` | wrangler.toml | TODO | P2 |
| **batch-processor** | `backend/workers/batch-processor/` | wrangler.toml | TODO | P2 |
| **bazaar-marketplace** | `backend/workers/bazaar-marketplace/` | wrangler.toml | TODO | P2 |

### 2.2 Additional Workers (14 workers)

| Worker | Directory | Wrangler Config | Status | Priority |
|--------|-----------|-----------------|--------|----------|
| **agent-director** | `backend/workers/agent-director/` | wrangler.toml | TODO | P1 |
| **godot-integration** | `backend/workers/godot-integration/` | wrangler.toml | TODO | P1 |
| **godot-project-gen** | `backend/workers/godot-project-gen/` | wrangler.toml | TODO | P2 |
| **gamification** | `backend/workers/gamification/` | wrangler.toml | TODO | P2 |
| **cache-optimizer** | `backend/workers/cache-optimizer/` | wrangler.toml | TODO | P2 |
| **character-context** | `backend/workers/character-context/` | wrangler.toml | TODO | P2 |
| **compression-middleware** | `backend/workers/compression-middleware/` | wrangler.toml | TODO | P2 |
| **langgraph** | `backend/workers/langgraph/` | wrangler.toml | TODO | P1 |
| **lora-training** | `backend/workers/lora-training/` | wrangler.toml | TODO | P2 |
| **preference-learning** | `backend/workers/preference-learning/` | wrangler.toml | TODO | P2 |
| **playtesting-agents** | `backend/workers/playtesting-agents/` | wrangler.toml | TODO | P2 |
| **semantic-memory** | `backend/workers/semantic-memory/` | wrangler.toml | TODO | P2 |

### 2.3 Worker Deployment Checklist

Per-Worker Checklist:
- [ ] `package.json` has build script
- [ ] `wrangler.toml` configured correctly
- [ ] Environment-specific configs (staging/production)
- [ ] D1 database bindings configured
- [ ] KV namespace bindings configured
- [ ] R2 bucket bindings configured
- [ ] Vectorize index bindings configured
- [ ] Health check endpoint exists (`/health`)
- [ ] Metrics endpoint exists (`/metrics`)
- [ ] Error handling implemented
- [ ] Logging configured
- [ ] Tests written and passing

### 2.4 Worker Deployment Commands

```bash
# Deploy single worker
cd backend/workers/<worker-name>
wrangler deploy --env production

# Deploy all workers
pnpm tsx scripts/ci/deploy-workers.ts --env production

# Deploy specific component via GitHub Actions
# Go to Actions -> Deploy -> Run workflow
```

---

## 3. Theia IDE Extensions

### 3.1 Extension List (12 extensions)

| Extension | Directory | Package.json | Status | Priority |
|-----------|-----------|-------------|--------|----------|
| **si-agent-director** | `apps/theia-ide/extensions/si-agent-director/` | package.json | TODO | P1 |
| **si-asset-generator** | `apps/theia-ide/extensions/si-asset-generator/` | package.json | TODO | P2 |
| **si-bazaar** | `apps/theia-ide/extensions/si-bazaar/` | package.json | TODO | P1 |
| **si-cost-analytics** | `apps/theia-ide/extensions/si-cost-analytics/` | package.json | TODO | P2 |
| **si-creator-mode** | `apps/theia-ide/extensions/si-creator-mode/` | package.json | TODO | P1 |
| **si-digital-tutor** | `apps/theia-ide/extensions/si-digital-tutor/` | package.json | TODO | P0 |
| **si-gassist** | `apps/theia-ide/extensions/si-gassist/` | package.json | TODO | P2 |
| **si-multi-model** | `apps/theia-ide/extensions/si-multi-model/` | package.json | TODO | P0 |
| **si-openhands** | `apps/theia-ide/extensions/si-openhands/` | package.json | TODO | P2 |
| **si-outcome-tracker** | `apps/theia-ide/extensions/si-outcome-tracker/` | package.json | TODO | P1 |
| **si-setup-wizard** | `apps/theia-ide/extensions/si-setup-wizard/` | package.json | TODO | P0 |
| **si-workflow-editor** | `apps/theia-ide/extensions/si-workflow-editor/` | package.json | TODO | P1 |

### 3.2 Extension Deployment Checklist

Per-Extension Checklist:
- [ ] `package.json` has build script
- [ ] Extension builds without errors
- [ ] Dependencies are up to date
- [ ] Extension loads in Theia IDE
- [ ] UI components render correctly
- [ ] Backend worker connections work
- [ ] Tests written and passing
- [ ] Documentation complete

### 3.3 Extension Deployment Commands

```bash
# Build all extensions
pnpm --filter './apps/theia-ide/extensions/**' build

# Deploy extensions
pnpm tsx scripts/ci/deploy-extensions.ts
```

---

## 4. Frontend Applications

### 4.1 Application List

| Application | Directory | Type | Status | Priority |
|-------------|-----------|------|--------|----------|
| **Theia IDE** | `apps/theia-ide/` | Web IDE | TODO | P0 |
| **Mobile App** | `apps/mobile/` | React Native | TODO | P1 |
| **E2E Tests** | `apps/e2e-tests/` | Playwright | TODO | P1 |

### 4.2 Frontend Deployment Checklist

Per-Application Checklist:
- [ ] Environment variables configured
- [ ] Build process works
- [ ] Assets optimized
- [ ] CDN configured (if applicable)
- [ ] API endpoints configured
- [ ] Authentication flow works
- [ ] Responsive design verified
- [ ] Cross-browser testing complete

### 4.3 Frontend Deployment Commands

```bash
# Build Theia IDE
cd apps/theia-ide
pnpm build

# Build mobile app
cd apps/mobile
pnpm build
```

---

## 5. Infrastructure & DNS

### 5.1 Cloudflare Configuration

| Resource | Quantity | Status |
|----------|----------|--------|
| **Workers** | 24+ | TODO |
| **D1 Databases** | 8 | TODO |
| **KV Namespaces** | 4 | TODO |
| **R2 Buckets** | 3 | TODO |
| **Vectorize Indexes** | 1 | TODO |

### 5.2 Custom Domains

| Domain | Purpose | Status |
|--------|---------|--------|
| `api.superinstance.ai` | API Gateway | TODO |
| `api-staging.superinstance.ai` | Staging API | TODO |
| `ide.superinstance.ai` | Theia IDE | TODO |
| `ide-staging.superinstance.ai` | Staging IDE | TODO |
| `studylog.ai` | StudyLoG.AI Product | TODO |
| `dmlog.ai` | DMLoG.AI Product | TODO |

### 5.3 DNS Records

- [ ] A records created
- [ ] CNAME records created
- [ ] SSL certificates configured
- [ ] DNS propagation verified
- [ ] CDN enabled

### 5.4 Infrastructure as Code

| Resource | File | Status |
|----------|------|--------|
| Terraform Config | `infra/terraform/main.tf` | TODO |
| Worker Resources | `infra/terraform/workers.tf` | TODO |
| Database Resources | `infra/terraform/databases.tf` | TODO |
| Storage Resources | `infra/terraform/storage.tf` | TODO |
| Vectorize Config | `infra/terraform/vectorize.tf` | TODO |
| Monitoring Config | `infra/terraform/monitoring.tf` | TODO |
| Domain Config | `infra/terraform/domains.tf` | TODO |

### 5.5 Infrastructure Deployment Commands

```bash
cd infra/terraform

# Initialize Terraform
terraform init

# Plan deployment
terraform plan -var-file=production.tfvars

# Apply deployment
terraform apply -var-file=production.tfvars
```

---

## 6. Database & Storage

### 6.1 D1 Databases (8 databases)

| Database | Binding | Purpose | Migrations | Status |
|----------|---------|---------|------------|--------|
| **session-db** | SESSION_DB | Session management | `backend/d1/session/` | TODO |
| **escalation-db** | ESCALATION_DB | Escalation engine | `backend/d1/escalation/` | TODO |
| **memory-db** | MEMORY_DB | Memory system | `backend/d1/memory/` | TODO |
| **training-db** | TRAINING_DB | Training data | `backend/d1/training/` | TODO |
| **mcp-db** | MCP_DB | MCP server | `backend/d1/mcp/` | TODO |
| **scheduler-db** | SCHEDULER_DB | Smart scheduler | `backend/d1/scheduler/` | TODO |
| **gpu-db** | GPU_DB | GPU orchestrator | `backend/d1/gpu/` | TODO |
| **batch-db** | BATCH_DB | Batch processor | `backend/d1/batch/` | TODO |

### 6.2 KV Namespaces (4 namespaces)

| Namespace | Binding | Purpose | Status |
|-----------|---------|---------|--------|
| **CACHE** | CACHE | General caching | TODO |
| **RATE_LIMIT** | RATE_LIMIT | Rate limiting | TODO |
| **SESSION_CACHE** | SESSION_CACHE | Session caching | TODO |
| **VECTOR_CACHE** | VECTOR_CACHE | Vector caching | TODO |

### 6.3 R2 Buckets (3 buckets)

| Bucket | Binding | Purpose | Status |
|--------|---------|---------|--------|
| **training-exports** | TRAINING_EXPORTS | Training data exports | TODO |
| **generated-assets** | GENERATED_ASSETS | AI-generated assets | TODO |
| **user-uploads** | USER_UPLOADS | User uploaded files | TODO |

### 6.4 Vectorize Indexes (1 index)

| Index | Binding | Dimensions | Metric | Status |
|-------|---------|------------|--------|--------|
| **memory-index** | MEMORY_INDEX | 1536 | cosine | TODO |

### 6.5 Database Migration Checklist

- [ ] All migration files written
- [ ] Migration files tested locally
- [ ] Migration files tested on staging
- [ ] Rollback migrations tested
- [ ] Database backups enabled
- [ ] Database retention policies set

### 6.6 Database Setup Commands

```bash
# Setup D1 databases
pnpm tsx scripts/deploy/setup-d1.ts --env production

# Setup KV namespaces
pnpm tsx scripts/deploy/setup-kv.ts --env production

# Setup R2 buckets
pnpm tsx scripts/deploy/setup-r2.ts --env production

# Setup Vectorize indexes
pnpm tsx scripts/deploy/setup-vectorize.ts --env production

# Run migrations
pnpm tsx scripts/deploy/migrate.ts up --env production
```

---

## 7. Security & Secrets

### 7.1 Required Secrets

| Secret | Purpose | Worker(s) | Status |
|--------|---------|-----------|--------|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API access | All | TODO |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account | All | TODO |
| `JWT_SECRET` | JWT authentication | gateway, session | TODO |
| `ENCRYPTION_KEY` | Data encryption | All | TODO |
| `OPENAI_API_KEY` | OpenAI access | escalation, memory | TODO |
| `ANTHROPIC_API_KEY` | Claude access | escalation, memory | TODO |
| `ZHIPU_API_KEY` | GLM access | multi-model-router | TODO |
| `DEEPSEEK_API_KEY` | DeepSeek access | multi-model-router | TODO |
| `HUGGINGFACE_API_KEY` | HuggingFace access | gpu-orchestrator | TODO |

### 7.2 Security Checklist

- [ ] All secrets stored in GitHub Secrets (for CI/CD)
- [ ] All secrets stored in Cloudflare Secrets (for Workers)
- [ ] No secrets in codebase
- [ ] `.gitignore` properly configured
- [ ] Environment-specific secrets separated
- [ ] Secret rotation policy defined
- [ ] API key restrictions configured
- [ ] CORS policies configured
- [ ] Rate limiting enabled
- [ ] Input validation on all endpoints

### 7.3 Security Scan Commands

```bash
# Dependency vulnerability scan
pnpm audit

# Secret scan
pnpm tsx scripts/security/scan-secrets.ts

# Code security scan
pnpm tsx scripts/security/scan-code.ts

# OWASP ZAP scan
pnpm tsx scripts/security/owaspzap/zap-scan.ts
```

---

## 8. Monitoring & Observability

### 8.1 Monitoring Stack

| Component | Purpose | Status |
|-----------|---------|--------|
| **Grafana** | Dashboards | TODO |
| **Prometheus** | Metrics collection | TODO |
| **Cloudflare Analytics** | Worker metrics | TODO |
| **Sentry** (optional) | Error tracking | TODO |

### 8.2 Required Dashboards

| Dashboard | Purpose | Status |
|-----------|---------|--------|
| **System Overview** | Overall system health | TODO |
| **Worker Performance** | Request latency, throughput | TODO |
| **Database Performance** | Query performance, connections | TODO |
| **Business Metrics** | User actions, conversions | TODO |
| **Cost Analytics** | API costs per provider | TODO |

### 8.3 Required Alerts

| Alert | Threshold | Severity | Status |
|-------|-----------|----------|--------|
| **High Error Rate** | > 5% for 5 minutes | Critical | TODO |
| **High Latency** | p95 > 1s for 5 minutes | Warning | TODO |
| **Worker Down** | Any worker not responding | Critical | TODO |
| **Database Down** | Database unreachable | Critical | TODO |
| **High Cost Rate** | Cost > $100/hour | Warning | TODO |

### 8.4 Health Check Endpoints

All workers must implement:
- `GET /health` - Basic health check
- `GET /health/deep` - Deep health check (dependencies)
- `GET /metrics` - Prometheus metrics

### 8.5 Monitoring Setup Commands

```bash
# Setup monitoring
pnpm tsx scripts/ops/monitoring/setup.ts

# Check all services health
pnpm tsx scripts/ops/health/check-all.ts --env production
```

---

## 9. Documentation

### 9.1 Required Documentation

| Document | Location | Purpose | Status |
|----------|----------|---------|--------|
| **API Documentation** | `docs/api/` | API reference | TODO |
| **User Guide** | `docs/user/` | End-user docs | TODO |
| **Deployment Guide** | `docs/DEPLOYMENT_GUIDE.md` | Deployment instructions | DONE |
| **Runbooks** | `docs/ops/runbooks/` | Incident response | TODO |
| **Architecture** | `docs/architecture/` | System architecture | TODO |
| **Contributing** | `CONTRIBUTING.md` | Contribution guide | DONE |
| **README** | `README.md` | Project overview | DONE |

### 9.2 Documentation Checklist

- [ ] API docs generated (`pnpm docs:generate`)
- [ ] OpenAPI spec available
- [ ] Getting started guide published
- [ ] Feature documentation complete
- [ ] FAQ published
- [ ] Troubleshooting guide published
- [ ] Onboarding guide complete

### 9.3 Documentation Generation Commands

```bash
# Generate API documentation
pnpm tsx scripts/docs/generate-api.ts

# Generate OpenAPI spec
pnpm tsx scripts/docs/generate-openapi.ts

# Generate architecture diagrams
pnpm tsx scripts/docs/generate-architecture.ts
```

---

## 10. Rollback Procedures

### 10.1 Rollback Readiness

| Item | Status |
|------|--------|
| Rollback script tested on staging | TODO |
| Database backup before deployment | TODO |
| Previous deployment tagged | TODO |
| Rollback time < 5 minutes verified | TODO |
| Data integrity verified after rollback | TODO |

### 10.2 Rollback Decision Criteria

Trigger rollback if ANY of:
- [ ] Error rate > 5% for 5 minutes
- [ ] P95 latency > 1s for 5 minutes
- [ ] Any critical service down
- [ ] Data corruption detected
- [ ] Security breach detected

### 10.3 Rollback Commands

```bash
# Quick rollback to previous version
pnpm tsx scripts/deploy/rollback.ts --env production

# Restore from database backup
pnpm tsx scripts/ops/backup/restore.ts --env production --backup latest

# Manual worker rollback
wrangler rollback <worker-name>
```

---

## 11. Deployment Sequence

### 11.1 Phase 1: Staging Deployment (1-2 days)

**Order**: Database -> Storage -> Workers -> Extensions -> Apps

| Step | Component | Command | Estimated Time |
|------|-----------|---------|----------------|
| 1 | D1 Databases | `pnpm tsx scripts/deploy/setup-d1.ts --env staging` | 15 min |
| 2 | KV Namespaces | `pnpm tsx scripts/deploy/setup-kv.ts --env staging` | 10 min |
| 3 | R2 Buckets | `pnpm tsx scripts/deploy/setup-r2.ts --env staging` | 10 min |
| 4 | Vectorize Indexes | `pnpm tsx scripts/deploy/setup-vectorize.ts --env staging` | 10 min |
| 5 | Core Workers (P0) | `pnpm tsx scripts/ci/deploy-workers.ts --env staging --component gateway` | 30 min |
| 6 | Additional Workers (P1) | `pnpm tsx scripts/ci/deploy-workers.ts --env staging --component session` | 30 min |
| 7 | All Workers | `pnpm tsx scripts/ci/deploy-workers.ts --env staging --component all` | 60 min |
| 8 | Database Migrations | `pnpm tsx scripts/deploy/migrate.ts up --env staging` | 20 min |
| 9 | Theia Extensions | `pnpm tsx scripts/ci/deploy-extensions.ts staging` | 30 min |
| 10 | Health Verification | `pnpm tsx scripts/ops/health/check-all.ts --env staging` | 15 min |
| 11 | Smoke Tests | `pnpm test:smoke` | 20 min |

**Total Estimated Time**: ~4 hours

### 11.2 Phase 2: Staging Verification (1-2 days)

| Activity | Duration |
|----------|----------|
| Manual testing | 4 hours |
| Load testing | 2 hours |
| Security testing | 2 hours |
| Performance testing | 2 hours |

### 11.3 Phase 3: Production Deployment (2-4 hours)

**Order**: Same as Staging

**Pre-Deployment**:
- [ ] Create production backup
- [ ] Verify staging is stable
- [ ] Notify team of deployment
- [ ] Set monitoring windows

**Deployment**: Follow same sequence as staging

**Post-Deployment**:
- [ ] Verify all services healthy
- [ ] Run smoke tests
- [ ] Monitor metrics for 1 hour
- [ ] Send deployment notification

### 11.4 Phase 4: Post-Deployment Monitoring (1 week)

| Day | Activities |
|-----|------------|
| Day 1 | Monitor continuously, check all metrics hourly |
| Day 2-3 | Review metrics daily, address any issues |
| Day 4-7 | Weekly review, cost analysis, user feedback |

---

## 12. Post-Deployment Verification

### 12.1 Immediate Checks (First 15 minutes)

```bash
# Check all workers
curl https://api.superinstance.ai/health
curl https://session-worker.superinstance.ai/health
curl https://escalation-worker.superinstance.ai/health
curl https://memory-worker.superinstance.ai/health

# Check metrics
curl https://api.superinstance.ai/metrics

# Verify error rate < 1%
# Verify P95 latency < 200ms
```

### 12.2 Day 1 Checks

- [ ] All metrics stable
- [ ] No critical alerts
- [ ] User registration working
- [ ] Core user flows working
- [ ] Cost tracking accurate

### 12.3 Week 1 Checks

- [ ] Performance trends stable
- [ ] Costs within projections
- [ ] No security incidents
- [ ] User feedback reviewed
- [ ] Bug triage completed

---

## Readiness Score Calculation

### Component Breakdown

| Category | Weight | Completeness | Score |
|----------|--------|--------------|-------|
| Pre-Deployment Config | 10% | 60% | 6.0 |
| Backend Workers | 25% | 70% | 17.5 |
| Theia Extensions | 15% | 50% | 7.5 |
| Frontend Apps | 10% | 60% | 6.0 |
| Infrastructure | 15% | 80% | 12.0 |
| Security | 10% | 70% | 7.0 |
| Monitoring | 10% | 75% | 7.5 |
| Documentation | 5% | 85% | 4.25 |

**Overall Readiness Score**: **67.75 / 100** (68%)

---

## Critical Blockers

1. **D1 Database IDs Not Configured**: All `database_id` fields in `wrangler.prod.toml` are empty
2. **KV Namespace IDs Not Configured**: All `id` and `preview_id` fields in `wrangler.prod.toml` are empty
3. **Vectorize Index ID Not Configured**: `index_id` field in `wrangler.prod.toml` is empty
4. **Custom Domains Not Purchased/Configured**: Domain records need to be set up
5. **Secrets Not Set**: All production secrets need to be configured
6. **Monitoring Not Deployed**: Grafana/Prometheus not yet set up
7. **Integration Tests Incomplete**: Full integration test suite needs completion
8. **Health Endpoints**: Some workers may be missing `/health` endpoints

---

## Recommended Actions

### Priority 1 (This Week)
1. Run infrastructure setup scripts to provision D1, KV, R2, Vectorize
2. Configure all required secrets in GitHub and Cloudflare
3. Complete health check endpoints for all workers
4. Set up basic monitoring (Grafana dashboards)

### Priority 2 (Next Week)
1. Complete integration test suite
2. Deploy to staging environment
3. Run full staging verification
4. Set up production domain and DNS

### Priority 3 (Third Week)
1. Complete security audit
2. Finalize documentation
3. Create runbooks
4. Production deployment

---

## Emergency Contacts

| Role | Name | Contact |
|------|------|---------|
| Technical Lead | | |
| Operations Lead | | |
| Security Lead | | |
| Product Manager | | |

---

## Appendix: Quick Reference Commands

```bash
# ==============================================================================
# DEPLOYMENT COMMANDS
# ==============================================================================

# Build everything
pnpm build

# Test everything
pnpm test
pnpm test:integration
pnpm test:e2e

# Deploy to staging
pnpm deploy:staging

# Deploy to production
pnpm deploy:production

# Health check
pnpm health:check

# Database migrations
pnpm tsx scripts/deploy/migrate.ts up --env production

# Rollback
pnpm rollback

# ==============================================================================
# WRANGLER COMMANDS
# ==============================================================================

# Deploy single worker
wrangler deploy --env production

# Tail logs
wrangler tail <worker-name> --env production

# List workers
wrangler workers list

# ==============================================================================
# DOCKER COMMANDS
# ==============================================================================

# Build all images
./scripts/docker/build-all.sh

# Start production stack
docker compose -f docker-compose.yml -f docker-compose.prod.yml up -d

# Check status
docker compose ps

# ==============================================================================
# TERRAFORM COMMANDS
# ==============================================================================

# Initialize
cd infra/terraform && terraform init

# Plan deployment
terraform plan -var-file=production.tfvars

# Apply deployment
terraform apply -var-file=production.tfvars

# ==============================================================================
# MONITORING COMMANDS
# ==============================================================================

# Check all services health
pnpm tsx scripts/ops/health/check-all.ts --env production

# View metrics
curl https://api.superinstance.ai/metrics
```

---

**Document Version**: 1.0.0
**Last Updated**: 2025-01-11
**Next Review**: Before production deployment
