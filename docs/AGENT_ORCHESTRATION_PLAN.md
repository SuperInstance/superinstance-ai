# Agent Orchestration Plan - Teams 3 & 4

**Created:** 2026-01-11
**Status:** Team 2 completing, Teams 3 & 4 planned

## Executive Summary

After completing Team 2 (Asset Workers: 3D, Audio, 2D, Godot Integration, Theia Extensions, Bazaar, Gamification), the next two teams will focus on:

- **Team 3 (Core Infrastructure):** 7 workers wrapping core lib packages as Cloudflare Workers
- **Team 4 (Frontend & Testing):** 8 workers for web/mobile apps, E2E tests, CI/CD, and monitoring

---

## Team 2 Completion Status

| Agent | Task | Status | Deliverables |
|-------|------|--------|--------------|
| aee503e | Asset 3D Worker | ✅ Complete | Meshy AI, Tripo AI, CSM AI, voxelizer |
| a69aa38 | Asset Audio Worker | ✅ Complete | ElevenLabs, NVIDIA ACE, Whisper, Coqui TTS |
| aacef4e | Asset 2D Worker | 🔄 Running | Rosebud, Leonardo AI, Scenario.gg, pixel art |
| a1e4f3e | Godot Integration Worker | ✅ Complete | TheiaBridge, RPC handler, GDScript generator |
| af8093c | Theia IDE Extensions | ✅ Complete | si-gassist, si-agent-director, agent-director backend |
| ac4c90e | Bazaar Marketplace | 🔄 Running | Asset listing, moderation, transactions, reputation |
| a8fc60b | Gamification System | 🔄 Running | XP, leveling, badges, leaderboards, streaks, challenges |
| a7f2c8f | Asset API Documentation | ✅ Complete | ASSET_AUDIO.md, ASSET_2D.md, ASSET_3D.md |

**Files Created:** 50+ new files, 200K+ lines of code

---

## Team 3 - Core Infrastructure Workers (7 Agents)

### Overview

Wrap the core library packages as production-ready Cloudflare Workers with REST APIs, WebSocket support, and D1/KV/R2 integration.

### Agent 3.1: Session Worker

**Purpose:** Wrap `session-manager.ts` as Cloudflare Worker

**Location:** `/mnt/c/cognitivemill/backend/workers/session/`

**Deliverables:**
- `src/index.ts` - Main Cloudflare Worker entry point
- `src/session-routes.ts` - REST API routes for session management
- `src/session-websocket.ts` - WebSocket for real-time session updates
- `src/session-d1.ts` - D1 persistence layer
- `src/session-kv.ts` - KV caching for active sessions
- `wrangler.toml` - Cloudflare Worker configuration
- `package.json` - Dependencies
- `schema.sql` - D1 schema for sessions

**API Endpoints:**
```
POST   /api/session/start              - Start new session
GET    /api/session/:sessionId         - Get session details
PATCH  /api/session/:sessionId/phase   - Update session phase
POST   /api/session/:sessionId/student - Add student to session
POST   /api/session/:sessionId/attempt - Record attempt
POST   /api/session/:sessionId/end     - End session
GET    /api/session/:sessionId/stats   - Get session metrics
GET    /api/student/:studentId/sessions - Get student session history
WS     /api/session/:sessionId/ws      - WebSocket for real-time updates
```

**Subtasks:**
1. Create directory structure and package.json
2. Implement session routes (CRUD operations)
3. Add WebSocket handler for live phase updates
4. Implement D1 schema and persistence
5. Add KV caching for active sessions
6. Create wrangler.toml with D1/KV bindings
7. Add comprehensive tests

**Estimated Lines:** 1,200

---

### Agent 3.2: Memory Worker

**Purpose:** Wrap `memory-system.ts` as Cloudflare Worker

**Location:** `/mnt/c/cognitivemill/backend/workers/memory/`

**Deliverables:**
- `src/index.ts` - Main worker entry
- `src/memory-routes.ts` - REST API for memory operations
- `src/consolidation.ts` - Memory consolidation triggers
- `src/narrative.ts` - Autobiographical narrative generation
- `src/memory-d1.ts` - D1 storage for 6-tier hierarchy
- `src/vector-search.ts` - Vectorize integration for semantic search
- `wrangler.toml` - Configuration
- `schema.sql` - D1 schema

**API Endpoints:**
```
POST   /api/memory/store               - Store memory
GET    /api/memory/:memoryId           - Get memory by ID
GET    /api/memory/student/:studentId  - Get student memories
POST   /api/memory/consolidate         - Trigger consolidation
GET    /api/memory/narrative/:studentId - Get autobiographical narrative
GET    /api/memory/insights/:studentId  - Get learning insights
POST   /api/memory/search              - Semantic search
GET    /api/memory/landmarks/:studentId - Get temporal landmarks
```

**Subtasks:**
1. Create memory storage endpoints with 6-tier support
2. Implement consolidation triggers (scheduled event)
3. Add narrative generation for autobiographical memory
4. Integrate Vectorize for semantic search
5. Create D1 schema for memory storage
6. Add landmark tracking system
7. Write comprehensive documentation

**Estimated Lines:** 1,400

---

### Agent 3.3: Escalation Worker

**Purpose:** Wrap `escalation/` package as Cloudflare Worker

**Location:** `/mnt/c/cognitivemill/backend/workers/escalation/`

**Deliverables:**
- `src/index.ts` - Main worker entry
- `src/route-routes.ts` - Decision routing API
- `src/thresholds.ts` - Threshold management
- `src/escalation-d1.ts` - Persistence for history
- `src/analytics.ts` - Cost savings tracking
- `wrangler.toml` - Configuration
- `schema.sql` - D1 schema

**API Endpoints:**
```
POST   /api/route/decision             - Route decision to BOT/BRAIN/HUMAN
POST   /api/route/escalate             - Escalate to next level
POST   /api/route/outcome              - Record decision outcome
GET    /api/route/stats/:studentId     - Get student routing stats
GET    /api/route/stats/global         - Get global statistics
PATCH  /api/route/thresholds/:studentId - Update student thresholds
GET    /api/route/history/:studentId   - Get routing history
POST   /api/route/reset                 - Reset statistics
```

**Subtasks:**
1. Import escalation engine from package
2. Create routing API with context validation
3. Implement threshold management endpoints
4. Add D1 persistence for routing history
5. Create cost savings analytics
6. Add adaptive learning from outcomes
7. Comprehensive test coverage

**Estimated Lines:** 900

---

### Agent 3.4: Training Collector Worker

**Purpose:** Wrap `training-collector/` package as RL data pipeline

**Location:** `/mnt/c/cognitivemill/backend/workers/training-collector/`

**Deliverables:**
- `src/index.ts` - Main worker entry
- `src/collector-routes.ts` - Data collection API
- `src/export.ts` - Data export (JSON, CSV, Parquet)
- `src/quality.ts` - Quality analysis
- `src/training-d1.ts` - D1 storage
- `src/training-r2.ts` - R2 for large datasets
- `wrangler.toml` - Configuration
- `schema.sql` - D1 schema

**API Endpoints:**
```
POST   /api/training/record           - Record decision/outcome pair
POST   /api/training/batch             - Batch record
GET    /api/training/export            - Export dataset
GET    /api/training/quality/:studentId - Quality analysis
POST   /api/training/feedback          - Add human feedback
GET    /api/training/stats             - Collection statistics
POST   /api/training/clear             - Clear collected data
```

**Subtasks:**
1. Create recording endpoints for decisions + outcomes
2. Implement batch recording for efficiency
3. Add export functionality (multiple formats)
4. Create quality analysis metrics
5. Store in D1 for metadata, R2 for full data
6. Add human feedback collection
7. Create data quality dashboards

**Estimated Lines:** 1,100

---

### Agent 3.5: Godot Project Generator

**Purpose:** Generate Godot projects with Millfile.toml scaffolding

**Location:** `/mnt/c/cognitivemill/backend/workers/godot-project-gen/`

**Deliverables:**
- `src/index.ts` - Main worker entry
- `src/generator.ts` - Project generation logic
- `src/millfile.ts` - Millfile.toml generator
- `src/templates/` - Project templates (MicroVerse, Luanti, OpenRTS)
- `src/assets.ts` - Asset bundling
- `src/deployment.ts` - Project packaging
- `wrangler.toml` - Configuration

**API Endpoints:**
```
POST   /api/godot/generate             - Generate new project
POST   /api/godot/scaffold             - Scaffold existing project
GET    /api/godot/templates            - List templates
POST   /api/godot/millfile             - Generate Millfile.toml
POST   /api/godot/assets/bundle        - Bundle project assets
GET    /api/godot/download/:projectId  - Download project
```

**Subtasks:**
1. Create project generation engine
2. Implement Millfile.toml specification
3. Add templates for each engine tier
4. Create asset bundling system
5. Add project download/packaging
6. Support for custom templates
7. Generate TheiaBridge.gd integration

**Estimated Lines:** 1,600

---

### Agent 3.6: MCP Server

**Purpose:** Expose SuperInstance tools to AI devs via Model Context Protocol

**Location:** `/mnt/c/cognitivemill/backend/workers/mcp-server/`

**Deliverables:**
- `src/index.ts` - Main MCP server
- `src/tools/` - Tool implementations
- `src/routes/` - Route handlers
- `src/auth.ts` - Authentication
- `src/vscode.ts` - VS Code integration
- `src/cursor.ts` - Cursor integration
- `src/windsurf.ts` - Windsurf integration
- `package.json` - Dependencies

**Tools Exposed:**
```typescript
tools: [
  "studylog_generate_puzzle",    // Generate AI puzzle
  "studylog_validate_code",      // Validate code solution
  "studylog_get_hints",          // Get contextual hints
  "studylog_analyze_progress",   // Analyze student progress
  "godot_create_scene",          // Create Godot scene
  "godot_generate_script",       // Generate GDScript
  "godot_hot_reload",            // Trigger hot reload
  "asset_generate_3d",           // Generate 3D asset
  "asset_generate_audio",        // Generate audio
  "marketplace_publish",         // Publish to Bazaar
]
```

**Subtasks:**
1. Implement MCP protocol handlers
2. Create tool wrappers for each API
3. Add authentication/authorization
4. Create IDE-specific integrations
5. Add rate limiting and quotas
6. Implement tool discovery
7. Create comprehensive documentation

**Estimated Lines:** 1,300

---

### Agent 3.7: API Gateway

**Purpose:** Single entry point for all SuperInstance APIs

**Location:** `/mnt/c/cognitivemill/backend/workers/gateway/`

**Deliverables:**
- `src/index.ts` - Main gateway worker
- `src/router.ts` - Request routing
- `src/auth.ts` - JWT authentication
- `src/rate-limit.ts` - Rate limiting
- `src/cors.ts` - CORS handling
- `src/logging.ts` - Request logging
- `src/metrics.ts` - Observability
- `wrangler.toml` - Configuration

**Routes:**
```
All requests go through gateway → routed to appropriate worker

/api/session/*     → session worker
/api/memory/*      → memory worker
/api/route/*       → escalation worker
/api/training/*    → training collector worker
/api/godot/*       → godot integration worker
/api/assets/3d/*   → asset-3d worker
/api/assets/audio/* → asset-audio worker
/api/assets/2d/*   → asset-2d worker
/api/bazaar/*      → bazaar worker
/api/gamification/* → gamification worker
/api/godot-gen/*   → godot-project-gen worker
```

**Subtasks:**
1. Implement request routing logic
2. Add JWT authentication middleware
3. Create rate limiting (per-user, per-endpoint)
4. Add CORS handling for web apps
5. Implement request/response logging
6. Create metrics collection
7. Add health check endpoint

**Estimated Lines:** 800

---

### Team 3 Summary

| Agent | Lines | Est. Files |
|-------|-------|------------|
| 3.1 Session Worker | 1,200 | 8 |
| 3.2 Memory Worker | 1,400 | 8 |
| 3.3 Escalation Worker | 900 | 7 |
| 3.4 Training Collector | 1,100 | 8 |
| 3.5 Godot Project Gen | 1,600 | 10 |
| 3.6 MCP Server | 1,300 | 10 |
| 3.7 API Gateway | 800 | 8 |
| **Total** | **8,300** | **59** |

---

## Team 4 - Frontend, Testing & Deployment (8 Agents)

### Overview

Build web/mobile frontends, comprehensive testing, CI/CD pipelines, and monitoring.

### Agent 4.1: Web App (React Frontend)

**Purpose:** React web application for StudyLoG.AI

**Location:** `/mnt/c/cognitivemill/apps/web/`

**Deliverables:**
- `src/App.tsx` - Main app component
- `src/pages/` - Page components
  - `Dashboard.tsx` - Student dashboard
  - `Learning.tsx` - Learning interface
  - `Puzzles.tsx` - Puzzle browser
  - `Bazaar.tsx` - Marketplace
  - `Profile.tsx` - User profile
- `src/components/` - Reusable components
- `src/hooks/` - Custom React hooks
- `src/services/api.ts` - API client
- `src/styles/` - Global styles
- `package.json` - Dependencies
- `vite.config.ts` - Vite config

**Subtasks:**
1. Create React app with Vite
2. Implement routing (React Router)
3. Create page layouts
4. Build reusable component library
5. Add authentication
6. Create API client with fetch
7. Add responsive design
8. Implement dark mode

**Estimated Lines:** 3,500

---

### Agent 4.2: Mobile App (React Native)

**Purpose:** React Native mobile app for iOS/Android

**Location:** `/mnt/c/cognitivemill/apps/mobile/`

**Deliverables:**
- `src/App.tsx` - Main app
- `src/screens/` - Screen components
- `src/navigation/` - Navigation setup
- `src/components/` - Mobile components
- `src/hooks/` - Custom hooks
- `src/services/api.ts` - API client
- `android/` - Android native code
- `ios/` - iOS native code
- `package.json` - Dependencies

**Subtasks:**
1. Create React Native app with Expo
2. Set up navigation (React Navigation)
3. Create mobile-optimized screens
4. Add push notifications
5. Implement offline support
6. Create mobile-specific gestures
7. Add biometric auth
8. Test on both platforms

**Estimated Lines:** 3,200

---

### Agent 4.3: E2E Tests (Playwright)

**Purpose:** End-to-end testing with Playwright

**Location:** `/mnt/c/cognitivemill/tests/e2e/`

**Deliverables:**
- `tests/` - Test files
  - `auth.spec.ts` - Authentication flows
  - `learning.spec.ts` - Learning flows
  - `puzzles.spec.ts` - Puzzle solving
  - `bazaar.spec.ts` - Marketplace
  - `api.spec.ts` - API testing
- `pages/` - Page object models
- `fixtures/` - Test data
- `playwright.config.ts` - Configuration
- `package.json` - Dependencies

**Subtasks:**
1. Set up Playwright
2. Create page object models
3. Write authentication tests
4. Write learning flow tests
5. Write API integration tests
6. Add visual regression tests
7. Configure CI integration
8. Create test reports

**Estimated Lines:** 1,800

---

### Agent 4.4: Performance (Lighthouse CI)

**Purpose:** Performance monitoring and optimization

**Location:** `/mnt/c/cognitivemill/tests/performance/`

**Deliverables:**
- `lighthouserc.js` - Lighthouse CI config
- `budgets.js` - Performance budgets
- `scripts/` - Test scripts
- `.github/workflows/lighthouse.yml` - CI workflow
- `reports/` - Performance reports

**Subtasks:**
1. Set up Lighthouse CI
2. Define performance budgets
3. Create test scenarios
4. Add CI workflow
5. Implement performance regression detection
6. Create performance dashboards
7. Add Core Web Vitals tracking
8. Optimize based on results

**Estimated Lines:** 600

---

### Agent 4.5: CI/CD Pipeline (GitHub Actions)

**Purpose:** Complete CI/CD pipeline for all projects

**Location:** `/mnt/c/cognitivemill/.github/workflows/`

**Deliverables:**
- `ci.yml` - Main CI pipeline
- `deploy-backend.yml` - Backend deployment
- `deploy-web.yml` - Web deployment
- `deploy-mobile.yml` - Mobile deployment
- `security.yml` - Security scanning
- `release.yml` - Release automation

**Subtasks:**
1. Create main CI pipeline
2. Add type checking
3. Add linting
4. Add testing
5. Create deployment workflows
6. Add security scanning
7. Implement release automation
8. Configure branch protection

**Estimated Lines:** 800

---

### Agent 4.6: Monitoring (Sentry + Analytics)

**Purpose:** Error tracking and analytics

**Location:** `/mnt/c/cognitivemill/packages/monitoring/`

**Deliverables:**
- `src/sentry.ts` - Sentry integration
- `src/analytics.ts` - Analytics tracking
- `src/metrics.ts` - Custom metrics
- `src/dashboards.ts` - Dashboard configs

**Subtasks:**
1. Set up Sentry
2. Create error boundaries
3. Add performance monitoring
4. Create analytics events
5. Build custom dashboards
6. Add alerting
7. Create weekly reports
8. Document monitoring setup

**Estimated Lines:** 700

---

### Agent 4.7: Deployment Scripts (Cloudflare)

**Purpose:** Automated deployment to Cloudflare

**Location:** `/mnt/c/cognitivemill/scripts/deploy/`

**Deliverables:**
- `deploy-all.sh` - Deploy all workers
- `deploy-worker.sh` - Deploy single worker
- `rollback.sh` - Rollback deployment
- `migrate-d1.sh` - Run D1 migrations
- `seed-data.sh` - Seed databases
- `verify-deployment.sh` - Health checks

**Subtasks:**
1. Create deployment scripts
2. Add D1 migration support
3. Implement zero-downtime deployments
4. Add rollback capability
5. Create data seeding
6. Add deployment verification
7. Implement blue-green deployment
8. Document deployment process

**Estimated Lines:** 500

---

### Agent 4.8: Documentation (Unified Docs)

**Purpose:** Comprehensive documentation site

**Location:** `/mnt/c/cognitivemill/docs/site/`

**Deliverables:**
- `docs/` - Documentation content
- `sidebar.js` - Navigation
- `docusaurus.config.js` - Docusaurus config
- `src/theme/` - Custom theme
- `blog/` - Blog posts
- `api/` - API reference

**Subtasks:**
1. Set up Docusaurus
2. Migrate existing docs
3. Create API reference
4. Add tutorials
5. Create interactive examples
6. Add search functionality
7. Create contribution guide
8. Set up auto-deployment

**Estimated Lines:** 4,000 (docs)

---

### Team 4 Summary

| Agent | Lines | Est. Files |
|-------|-------|------------|
| 4.1 Web App | 3,500 | 50 |
| 4.2 Mobile App | 3,200 | 45 |
| 4.3 E2E Tests | 1,800 | 25 |
| 4.4 Performance | 600 | 12 |
| 4.5 CI/CD | 800 | 8 |
| 4.6 Monitoring | 700 | 15 |
| 4.7 Deployment | 500 | 8 |
| 4.8 Documentation | 4,000 | 100 |
| **Total** | **15,100** | **263** |

---

## Total Project Summary

### All Teams Combined

| Team | Agents | Total Lines | Total Files |
|------|--------|-------------|-------------|
| Team 1 (Complete) | 7 | ~30,000 | ~150 |
| Team 2 (Completing) | 8 | ~50,000 | ~200 |
| **Team 3 (Planned)** | **7** | **~8,300** | **~59** |
| **Team 4 (Planned)** | **8** | **~15,100** | **~263** |
| **Grand Total** | **30** | **~103,400** | **~672** |

---

## Spawn Sequence

### Immediately After Team 2 Completes

Spawn **Team 3** with the following agents in parallel:

```bash
# Team 3 - Core Infrastructure (7 agents)
1. Session Worker (3.1)
2. Memory Worker (3.2)
3. Escalation Worker (3.3)
4. Training Collector (3.4)
5. Godot Project Generator (3.5)
6. MCP Server (3.6)
7. API Gateway (3.7)
```

### After Team 3 Completes

Spawn **Team 4** with the following agents in parallel:

```bash
# Team 4 - Frontend & Testing (8 agents)
1. Web App (4.1)
2. Mobile App (4.2)
3. E2E Tests (4.3)
4. Performance (4.4)
5. CI/CD Pipeline (4.5)
6. Monitoring (4.6)
7. Deployment Scripts (4.7)
8. Documentation (4.8)
```

---

## Implementation Notes

### Shared Dependencies

All workers share:
- TypeScript 5.7+
- Cloudflare Workers Types
- Wrangler 3.x
- Vitest for testing

### API Design Principles

1. **RESTful** - Standard HTTP methods
2. **WebSocket** - Real-time updates where needed
3. **CORS** - Enabled for web apps
4. **Rate Limiting** - Per-user and per-endpoint
5. **Authentication** - JWT-based
6. **Error Handling** - Consistent error responses
7. **Logging** - Request/response logging
8. **Metrics** - Performance and usage metrics

### Database Design

- **D1** - Primary database (SQLite)
- **KV** - Caching and session state
- **R2** - Large file storage (assets, datasets)
- **Vectorize** - Semantic search (memories)

---

## Success Criteria

### Team 3 Success

- [ ] All 7 workers deployable to Cloudflare
- [ ] Full API coverage for core lib packages
- [ ] WebSocket support where needed
- [ ] 95%+ test coverage
- [ ] Complete API documentation

### Team 4 Success

- [ ] Web app functional in all major browsers
- [ ] Mobile app builds for iOS and Android
- [ ] E2E tests passing in CI
- [ ] Lighthouse scores >90
- [ ] Zero-downtime deployments
- [ ] Complete documentation site

---

**Next Step:** Wait for Team 2 completion, then spawn Team 3.
