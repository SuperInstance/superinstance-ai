# Merge Recommendations: GitHub StudyLog + Local CognitiveMill

## Executive Summary

**Strategy**: Adopt GitHub's modern structure, migrate local implementations to it.

**Estimated Effort**: 3-4 weeks for 1 developer

**Risk Level**: Medium (local has accumulated files to clean up)

---

## Phase 1: Foundation (Week 1) - DO FIRST

### 1.1 Clone GitHub Repository to New Location

```bash
cd /mnt/c/cognitivemill
git clone https://github.com/SuperInstance/StudyLog.git studylog-merge
cd studylog-merge
npm install
```

### 1.2 Adopt Build System

**Action**: Copy `turbo.json` from GitHub to local root

```json
{
  "$schema": "https://turbo.build/schema.json",
  "globalDependencies": ["**/.env.*local"],
  "pipeline": {
    "build": {
      "dependsOn": ["^build"],
      "outputs": [".next/**", "!.next/cache/**", "lib/**"]
    },
    "dev": {
      "cache": false,
      "persistent": true
    },
    "lint": {},
    "test": {
      "dependsOn": ["build"],
      "outputs": ["coverage/**"]
    }
  }
}
```

### 1.3 Restructure as Workspace

**Action**: Update root `package.json` to use workspaces

```json
{
  "name": "@studylog/monorepo",
  "private": true,
  "workspaces": [
    "packages/*",
    "backend",
    "apps/theia-ide/extensions/*"
  ],
  "scripts": {
    "dev": "turbo run dev",
    "build": "turbo run build",
    "test": "turbo run test",
    "lint": "turbo run lint"
  }
}
```

### 1.4 Migrate Extensions to GitHub Structure

**Current (Local)**:
```
extensions/
├── si-agent-dashboard/
├── si-godot-panel/
├── si-multi-model/
├── si-simulator/
└── si-sitka-sound/
```

**Target (GitHub)**:
```
apps/theia-ide/extensions/
├── si-cognitive-mill/      # (merge si-simulator here)
├── si-agent-director/      # (merge si-agent-dashboard here)
├── si-godot-embed/         # (merge si-godot-panel here)
├── si-intelligence-ranch/  # (new from GitHub)
├── si-a2ui-renderer/       # (new from GitHub)
└── si-sitka-sound/         # (keep local implementation)
```

---

## Phase 2: Backend Migration (Week 2)

### 2.1 Adopt D1 Schema

**Action**: Copy GitHub's D1 schema to local project

```bash
cp -r studylog-merge/backend/d1/* backend/d1/
```

**Key Tables to Implement**:
```sql
-- Students and progression
CREATE TABLE students (
    id TEXT PRIMARY KEY,
    email TEXT UNIQUE,
    display_name TEXT,
    learner_phase TEXT DEFAULT 'player', -- player → builder → mentor
    created_at INTEGER,
    last_active INTEGER
);

-- Module progress
CREATE TABLE module_progress (
    student_id TEXT,
    module_id TEXT,
    stage INTEGER,
    puzzles_completed INTEGER,
    PRIMARY KEY (student_id, module_id)
);

-- AI interactions for analytics
CREATE TABLE ai_interactions (
    id TEXT PRIMARY KEY,
    student_id TEXT,
    agent_id TEXT,
    model TEXT,
    tokens_used INTEGER,
    cost REAL,
    timestamp INTEGER
);
```

### 2.2 Reorganize Workers

**Current (Local)**:
```
workers/
├── multi-model-router/
├── sleep-trainer/
├── asset-pipeline/
└── skill-mill/
```

**Target (GitHub)**:
```
backend/workers/src/
├── api/                    # REST endpoints
├── auth/                   # OAuth
├── game/                   # Game state sync
├── student/                # Student progress
├── ai/                     # AI inference routing
└── assets/                 # Asset management
```

**Action**: Move local workers into GitHub structure
```bash
mv workers/multi-model-router backend/workers/src/ai/router
mv workers/sleep-trainer backend/workers/src/ai/training
mv workers/asset-pipeline backend/workers/src/assets
```

### 2.3 Update wrangler.toml

**Action**: Adopt GitHub's comprehensive configuration

```toml
name = "studylog-backend"
main = "workers/src/index.ts"
compatibility_date = "2024-01-01"

# D1 Database
[[d1_databases]]
binding = "DB"
database_name = "studylog"
database_id = "YOUR_D1_ID"

# Vectorize (embeddings)
[[vectorize]]
binding = "VECTORIZE"
index_name = "agent-memories"

# R2 (storage)
[[r2_buckets]]
binding = "R2"
bucket_name = "studylog-assets"

# KV (cache)
[[kv_namespaces]]
binding = "CACHE"
id = "YOUR_KV_ID"
```

---

## Phase 3: Extension Merge (Week 3-4)

### 3.1 si-cognitive-mill (New Structure)

**Action**: Merge `si-simulator` into `si-cognitive-mill`

**From Local** (keep):
- SimAVR integration
- Component palette
- Workbench visualization
- Export functionality (PlatformIO)
- Circuit simulation logic

**From GitHub** (adopt):
- Package structure
- Theia extension pattern
- TypeScript configuration
- React component patterns

### 3.2 si-agent-director

**Action**: Merge `si-agent-dashboard` features into `si-agent-director`

**From Local** (migrate):
- Cost tracking
- Token usage monitoring
- Mood indicators
- Stage progression UI
- Agent selection

**From GitHub** (keep):
- Cleaner widget structure
- Service injection patterns
- Message handling
- Conversation history

### 3.3 si-godot-embed

**Action**: Merge `si-godot-panel` WebSocket functionality into `si-godot-embed`

**From Local** (migrate):
- WebSocket bridge implementation
- Hot-reload functionality
- Process manager for headless Godot
- Backend service for Godot control

**From GitHub** (keep):
- Extension naming
- Package structure
- Frontend module pattern

### 3.4 Add Missing Extensions from GitHub

**Action**: Copy these extensions as-is (local doesn't have them)

```bash
cp -r studylog-merge/apps/theia-ide/extensions/si-intelligence-ranch apps/theia-ide/extensions/
cp -r studylog-merge/apps/theia-ide/extensions/si-a2ui-renderer apps/theia-ide/extensions/
```

### 3.5 si-sitka-sound

**Action**: Keep local implementation (has murmuration, game theory)

**Local has**:
- Murmuration logic
- Fleet communication
- Game theory payoffs
- Asymmetrical info simulation

**Add from GitHub**:
- Package structure
- Clean naming

---

## Phase 4: Shared Packages (Week 4)

### 4.1 Create Packages Structure

**Action**: Set up workspace packages from GitHub

```bash
mkdir -p packages/{agents,hardware,ollama}
cp -r studylog-merge/packages/agents/* packages/agents/
cp -r studylog-merge/packages/hardware/* packages/hardware/
cp -r studylog-merge/packages/ollama/* packages/ollama/
```

### 4.2 Refactor Local Code into Packages

**Actions**:
1. Move agent code to `packages/agents/`
2. Move hardware detection to `packages/hardware/`
3. Consolidate Ollama integration to `packages/ollama/`

**From Local**:
- `a2ui/` → `packages/agents/ui-components`
- `mappings/biological-to-ai.ts` → `packages/agents/mappings`
- `hardware/` → `packages/hardware/`

---

## Phase 5: Documentation Consolidation

### 5.1 Clean Up Accumulated Files

**DELETE these files** (accumulated prompts):
```bash
rm Kimi*.md
rm kimi*.md
rm architecture1.md
rm Prompts-new.md  # (after extracting useful content)
```

### 5.2 Consolidate Documentation

**Single Source of Truth**:
```
docs/
├── ARCHITECTURE.md          # From GitHub master.md
├── API.md                   # API documentation
├── DEVELOPMENT.md           # Development guide
└── MIGRATION.md             # This file
```

### 5.3 Update CLAUDE.md

**Action**: Merge best of both CLAUDE.md files

- Keep local ecosystem vision (StudyLoG.AI, DMLoG.AI, etc.)
- Adopt GitHub's technical clarity
- Include workspace structure
- Reference new package locations

---

## Phase 6: Configuration Updates

### 6.1 TypeScript Configuration

**Adopt GitHub's ESM approach**:

```json
{
  "compilerOptions": {
    "target": "ES2022",
    "module": "ES2022",
    "moduleResolution": "bundler",
    "strict": true,
    "esModuleInterop": true,
    "skipLibCheck": true,
    "resolveJsonModule": true
  }
}
```

### 6.2 Update Dependencies

**Key Version Updates**:
```json
{
  "devDependencies": {
    "@theia/cli": "1.54.0",
    "typescript": "^5.7.3",
    "turbo": "^2.3.3"
  },
  "dependencies": {
    "@theia/core": "1.54.0",
    "inversify": "^6.2.2",
    "react": "^18.3.1"
  }
}
```

---

## Phase 7: Testing & Validation

### 7.1 Build Verification

```bash
# Should complete in <30s with Turbo
turbo run build

# Should pass all tests
turbo run test

# Should have no lint errors
turbo run lint
```

### 7.2 Extension Verification

```bash
# Each extension should build
cd apps/theia-ide/extensions/si-*
npm run build

# IDE should start
npm start
```

### 7.3 Backend Verification

```bash
# Deploy to Cloudflare
cd backend
wrangler publish

# Test API endpoints
curl https://your-worker.workers.dev/api/v1/health
```

---

## Migration Checklist

### Must-Have (P0)
- [ ] Turbo build system configured
- [ ] npm workspaces set up
- [ ] D1 schema implemented
- [ ] Extensions reorganized
- [ ] Workers reorganized
- [ ] Documentation cleaned up

### Should-Have (P1)
- [ ] Shared packages created
- [ ] ESM modules adopted
- [ ] TypeScript updated to 5.7.3
- [ ] Theia updated to 1.54.0
- [ ] Local implementations ported

### Nice-to-Have (P2)
- [ ] Lerna integration
- [ ] Hardware detection scripts
- [ ] Vectorize integration
- [ ] R2 storage configured

---

## Post-Merge Tasks

1. **Update GitHub repository** with merged code
2. **Create new branch** for migration
3. **Run full test suite**
4. **Deploy to staging** for validation
5. **Update documentation** with new structure
6. **Archive old files** (don't delete yet)
7. **Team training** on new structure

---

## Rollback Plan

If merge fails:
1. Keep local `cognitivemill` untouched during merge
2. Work in `studylog-merge` directory
3. Git branch for easy rollback
4. Document each merge step for replayability

---

## Success Criteria

Merge is successful when:
- [ ] `turbo run build` completes in <30s
- [ ] All tests pass
- [ ] IDE starts and loads extensions
- [ ] Backend API responds
- [ ] No duplicate code
- [ ] Documentation is consolidated
- [ ] Team can develop in new structure
