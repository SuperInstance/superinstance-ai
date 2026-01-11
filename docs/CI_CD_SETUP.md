# CI/CD Setup for SuperInstance.AI

This document describes the complete CI/CD pipeline setup for the SuperInstance.AI monorepo.

## Overview

The SuperInstance.AI project uses GitHub Actions for continuous integration and deployment. The pipeline supports:

- **Linting**: ESLint for TypeScript/JavaScript, clang-format for C++
- **Type Checking**: TypeScript validation across all packages
- **Testing**: Unit tests with Vitest/Jest, integration tests, coverage reporting
- **Building**: Production builds for workers, extensions, packages, and apps
- **Deployment**: Cloudflare Workers deployment with health checks

## Pipeline Files

### `.github/workflows/ci.yml`

Main CI workflow that runs on:
- Push to `main` or `develop` branches
- All pull requests
- Manual trigger via `workflow_dispatch`

#### Stages

| Stage | Description | Timeout |
|-------|-------------|----------|
| **setup** | Generate cache keys, detect changes | 10min |
| **lint** | ESLint, Prettier, clang-format checks | 15min |
| **typecheck** | TypeScript type validation | 20min |
| **unit-tests** | Vitest/Jest tests (4 shards parallel) | 30min |
| **integration-tests** | End-to-end integration tests | 45min |
| **build** | Build all packages (4 parallel groups) | 45min |
| **go-build** | Build and test Go components | 20min |
| **rust-build** | Build Rust/Wasm components | 30min |
| **wrangler-check** | Validate Cloudflare Worker configs | 10min |
| **deploy-workers** | Deploy to Cloudflare (main only) | 60min |
| **status** | Aggregate results, post to PR | 5min |

### `.github/workflows/deploy.yml`

Manual deployment workflow for production and staging environments.

#### Inputs

| Input | Description | Options |
|-------|-------------|---------|
| `environment` | Target environment | `staging`, `production` |
| `component` | Component to deploy | `all`, `workers`, `extensions`, or specific worker |
| `skip_tests` | Skip pre-deployment tests | boolean |
| `skip_health_check` | Skip post-deployment health checks | boolean |
| `version` | Version tag (e.g., v1.0.0) | string |

## Caching Strategy

The pipeline uses GitHub Actions caching for:

1. **pnpm store**: `~/.pnpm-store`, `node_modules`
2. **Build artifacts**: `dist/`, `lib/`, `build/`
3. **Cargo registry**: `~/.cargo/registry`, `~/.cargo/git`
4. **Go modules**: Go build cache

Cache key format: `{os}-node-v{version}-{hashFiles('**/pnpm-lock.yaml')}`

## Workers Deployment

### Available Workers

| Worker | Purpose |
|--------|---------|
| `gateway` | API gateway |
| `session` | Session lifecycle management |
| `memory` | 6-tier hierarchical memory |
| `escalation` | Decision routing (BOT/BRAIN/HUMAN) |
| `multi-model-router` | LLM routing with fallbacks |
| `training-collector` | RL data collection |
| `mcp-server` | Model Context Protocol |
| `godot-integration` | Godot bridge |
| `gamification` | Progress tracking |
| `bazaar-marketplace` | Community marketplace |
| `agent-director` | Agent orchestration |
| `smart-scheduler` | Task scheduling |
| `batch-processor` | Background processing |
| `gpu-orchestrator` | GPU routing |
| `asset-audio` | Audio generation |
| `asset-3d` | 3D asset generation |
| `asset-2d` | 2D asset generation |
| `godot-project-gen` | Godot project scaffolding |

### Deployment Script

Use `scripts/deploy-workers.sh` for local/manual deployments:

```bash
# Deploy all workers to staging
./scripts/deploy-workers.sh

# Deploy specific worker to production
./scripts/deploy-workers.sh -e production -w session

# Dry run
./scripts/deploy-workers.sh --dry-run

# Verbose output
./scripts/deploy-workers.sh -v
```

### Environment Variables Required

```bash
# Cloudflare Credentials
CLOUDFLARE_API_TOKEN=your_api_token_here
CLOUDFLARE_ACCOUNT_ID=your_account_id_here

# Optional
PRODUCTION_URL=https://api.studylog.ai
STAGING_URL=https://staging.studylog.ai
CODECOV_TOKEN=your_codecov_token
SLACK_WEBHOOK=your_slack_webhook_url
```

## Pull Request Status Checks

The CI workflow automatically posts status comments on pull requests:

```markdown
## CI Results ✅

| Check | Status |
|-------|--------|
| Lint | ✅ |
| Type Check | ✅ |
| Unit Tests | ✅ |
| Integration Tests | ✅ |
| Build | ✅ |

All checks passed! Ready for merge.
```

## Required GitHub Secrets

Configure these in your repository settings (Settings > Secrets and variables > Actions):

| Secret | Description | Required |
|--------|-------------|----------|
| `CLOUDFLARE_API_TOKEN` | Cloudflare API token for Workers deployment | Yes |
| `CLOUDFLARE_ACCOUNT_ID` | Cloudflare account ID | Yes |
| `CODECOV_TOKEN` | Codecov token for coverage reporting | No |
| `SLACK_WEBHOOK` | Slack webhook for notifications | No |
| `PRODUCTION_URL` | Production API URL | No |
| `STAGING_URL` | Staging API URL | No |
| `PRODUCTION_AUTH_TOKEN` | Auth token for production health checks | No |

## Setting Up Secrets

1. Go to repository Settings > Secrets and variables > Actions
2. Click "New repository secret"
3. Add each secret with its value

### Cloudflare API Token Setup

1. Go to [Cloudflare Dashboard](https://dash.cloudflare.com/)
2. Navigate to: My Profile > API Tokens
3. Create a custom token with:
   - **Account** > Cloudflare Workers > Edit
   - **Account** > Account Settings > Read
   - Include: Your specific account
4. Copy the token and add to GitHub secrets

## Environment-Specific Configuration

### Wrangler Configuration Files

- `wrangler.toml` - Base configuration
- `wrangler.dev.toml` - Development environment overrides
- `wrangler.staging.toml` - Staging environment overrides
- `wrangler.prod.toml` - Production environment overrides

### Deployment Environments

| Environment | URL | Auto-deploy |
|-------------|-----|-------------|
| `dev` | `*.dev.workers.dev` | No |
| `staging` | `staging.studylog.ai` | On push to main |
| `production` | `api.studylog.ai` | Manual only |

## Parallel Execution

The CI pipeline uses parallel execution for faster feedback:

- **Unit tests**: 4 shards running in parallel
- **Build**: 4 groups (workers, extensions, packages, apps)
- **Worker deployment**: Up to 10 workers deployed concurrently

## Rollback Procedure

If a deployment fails:

1. Check the deployment logs in GitHub Actions
2. For worker deployments, use Wrangler's built-in rollback:
   ```bash
   cd backend/workers/<worker-name>
   wrangler rollback --env production
   ```
3. Or redeploy a previous commit via the Deploy workflow

## Monitoring and Notifications

### Slack Notifications

Configure `SLACK_WEBHOOK` secret to receive deployment notifications:

```bash
# Format for Slack webhook URL
https://hooks.slack.com/services/T00000000/B00000000/XXXXXXXXXXXXXXXXXXXX
```

### Health Checks

Post-deployment health checks verify:
- Worker endpoint availability (`/health`)
- Response time < 5 seconds
- Correct HTTP status codes

## Troubleshooting

### Common Issues

#### 1. Cache miss on pnpm install

**Solution**: The cache will be rebuilt on the next run. No action needed.

#### 2. Wrangler deployment fails

**Possible causes**:
- Invalid or expired `CLOUDFLARE_API_TOKEN`
- Incorrect `CLOUDFLARE_ACCOUNT_ID`
- Worker exceeds size limits

**Solution**:
```bash
# Test credentials locally
wrangler whoami

# Validate wrangler config
wrangler validate
```

#### 3. Type check fails in CI but passes locally

**Possible causes**:
- Different Node.js versions
- Cache corruption

**Solution**:
1. Check Node.js version matches (Node 20)
2. Clear CI cache: Re-run workflow with clean cache

#### 4. Tests timeout

**Possible causes**:
- Database connection issues
- External service dependency

**Solution**:
- Increase timeout in workflow
- Mock external dependencies

## Local Development Testing

Before pushing, test locally:

```bash
# Run all checks
pnpm lint
pnpm typecheck
pnpm test

# Build all packages
pnpm build

# Test deployment (dry run)
./scripts/deploy-workers.sh --dry-run
```

## Branch Protection Rules

Recommended branch protection rules for `main`:

1. **Require pull request reviews before merging**
   - Required approvers: 1
   - Dismiss stale reviews

2. **Require status checks to pass**
   - CI: lint
   - CI: typecheck
   - CI: unit-tests
   - CI: integration-tests
   - CI: build

3. **Require branches to be up to date**
   - Ensure matching branches

## Pipeline Status

| Component | Status | Notes |
|-----------|--------|-------|
| CI Workflow | Configured | `.github/workflows/ci.yml` |
| Deploy Workflow | Configured | `.github/workflows/deploy.yml` |
| Deploy Script | Configured | `scripts/deploy-workers.sh` |
| Status Checks | Configured | Auto-comments on PRs |
| Caching | Configured | pnpm, build artifacts |
| Health Checks | Configured | Post-deployment verification |

## Next Steps

1. **Configure Secrets**: Add required secrets to GitHub repository
2. **Enable Branch Protection**: Set up required status checks
3. **Test Pipeline**: Create a test PR to verify workflow
4. **Configure Slack**: Add webhook for deployment notifications
5. **Set Up Codecov**: Configure coverage reporting (optional)

## Related Documentation

- [CLAUDE.md](/CLAUDE.md) - Project overview and architecture
- [SETUP.md](/SETUP.md) - Local development setup
- [CONTRIBUTING.md](/CONTRIBUTING.md) - Contribution guidelines
- [Cloudflare Workers Docs](https://developers.cloudflare.com/workers/)
