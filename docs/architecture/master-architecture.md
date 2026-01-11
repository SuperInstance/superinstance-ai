# SuperInstance.AI: Master Architecture Document

## System Philosophy

**Every component is a Mill**. The cognitive mill pattern (`Input → Energy → Operator → Work → Output`) is applied recursively from the UI widget to the distributed Worker cluster.

## Layer Cake
┌─────────────────────────────────────────────────────────────┐
│ Frontend: Theia IDE (React/TypeScript)                      │
│  ├── Stage 1: Simulator Widget (WebGL/WASM)                 │
│  ├── Stage 2: Agent Chat Panel (WebRTC/Workers AI)          │
│  ├── Stage 3: Millfile Editor (Monaco)                      │
│  └── Stage 4: Full IDE (Multi-panel, Bazaar)                │
├─────────────────────────────────────────────────────────────┤
│ API Gateway: Cloudflare Workers (Rust-like)                 │
│  ├── Skill Mill Router (D1, Vectorize, R2)                  │
│  ├── Vector Search (Hybrid: IVF + brute-force)              │
│  └── Hardware Sync (WebRTC signaling)                       │
├─────────────────────────────────────────────────────────────┤
│ Data Layer: Edge Storage (Global)                           │
│  ├── D1: Student state (SQL, relational)                    │
│  ├── Vectorize: Puzzle index (768-dim, similarity)          │
│  └── R2: Projects/assets (Git-like object store)            │
├─────────────────────────────────────────────────────────────┤
│ AI Services: Model Cascade (Cost-aware)                     │
│  ├── Cloudflare Workers AI (Free tier, primary)             │
│  ├── Local Jetson/RTX (NVIGI-Remote, private)               │
│  └── Broker: API router with cost+latency optimization      │
├─────────────────────────────────────────────────────────────┤
│ Hardware: Physical Mill                                     │
│  ├── simavr WASM (Arduino simulation)                       │
│  ├── PlatformIO CLI (firmware compilation)                  │
│  └── NVIGI (GPU remote execution)                           │
└─────────────────────────────────────────────────────────────┘
Copy

## Communication Patterns

### Pattern 1: Student Action → State Update
Student drags capacitor → Theia widget → POST /api/state/update → D1 UPSERT → Cache invalidation → Vectorize re-embedding (async)
Copy

### Pattern 2: Puzzle Generation
Gap vector → Vectorize query (500 candidates) → Reranker (ML model) → Filter (Datalog) → Adapt (prompt injection) → Return puzzle + ACE prompt
Copy

### Pattern 3: Hardware Export
Export button → Capability check (token) → Generate PlatformIO project → ZIP to R2 → WebRTC sync to Jetson → Compile → Flash → Verify (log back to D1)
Copy

## Scaling Strategy

### Horizontal: Edge Workers
- Each student request hits nearest Cloudflare PoP
- Stateless Workers → no connection pooling issues
- D1 read replicas (announced 2024) for global student reads

### Vertical: WASM Compilation
- `simavr` compiled with `emcc -O3 -flto` (Link Time Optimization)
- Puzzle compilation cached in R2 (hashed source → binary)
- Agent responses cached in KV (student+query → response, TTL 5 min)

### Financial: Cost-Plus Model
Student cost = (Cloudflare free tier) + (our 10% margin on paid APIs) - (ad revenue) - (GPU sharing credits)
Target: $0.03/student/day at scale
Copy

## Disaster Recovery

### Worker Failure
```typescript
// Workers have built-in retries with exponential backoff
// Critical: Stateless design means any Worker can handle any request
Data Loss
TypeScript
Copy
// R2 versioning enabled: projects automatically versioned
// D1 point-in-time recovery: 30-day window
// Student state cached locally in Theia: syncs on reconnect
AI Model Downtime
TypeScript
Copy
// Fallback cascade:
// 1. Primary: Cloudflare Workers AI (99.9% uptime)
// 2. Secondary: Local Jetson (if available)
// 3. Tertiary: Cached generic hints from KV
Future Evolution
Q2 2024: Swarm Intelligence
Replace single ACE with 3-agent swarm (Tinker, Librarian, Critic)
Students learn agent orchestration as a skill
Q4 2024: Physical Mill Certification
Partner with high schools: "SuperInstance Certified Technician" diploma
Verification: Student must build 10 Fuse Grade 4 components, pass safety exam
2025: Open Hardware
Release reference designs for "Mill-compatible" Arduino shields
Community manufactures → sold in Bazaar → 5% royalty to student designer
Copy

---

## **7. Claude Code-Specific Build Prompts**

### **`prompts/build-simulator-e2e.md`**
```markdown
# E2E: Build Complete Simulator (Stage 1)

## Commands to Run (In Order)

1. **File Structure**
```bash
mkdir -p extensions/si-simulator/src/{browser,common,node}
mkdir -p workers/skill-mill/{handlers,lib}
Write Core Files
extensions/si-simulator/package.json (use template from config/package.json)
extensions/si-simulator/src/browser/si-simulator-frontend-module.ts (copy from docs)
extensions/si-simulator/src/browser/simulator-widget.tsx (copy from implementation)
Dependencies
bash
Copy
npm install --save-dev electron-builder wrangler
npm install react-flow-renderer simavr-wasm
Test it
bash
Copy
npm run dev
# Open http://localhost:3000
# Drag servo, drag capacitor, wire them, click Play
Verify Output
Should see smooth servo animation
No errors in console
ZIP export works (even if empty)
If any step fails, stop and ask for help. Do not proceed.
Success Criteria
Student can complete "Stop Servo Jitter" puzzle
Export button produces downloadable ZIP
No errors in browser console or terminal
Copy

---

### **`prompts/test-coverage.md`**
```markdown
# Testing: Achieve 80% Coverage

## Critical Paths to Cover

### Unit Tests
- `test/unit/vector-math.test.ts` → 100% coverage of `workers/skill-mill/lib/vector-math.ts`
- `test/unit/capability-token.test.ts` → Sign/verify tokens
- `test/unit/millfile-parse.test.ts` → Parse .mill TOML

### Integration Tests
- `test/integration/curriculum-flow.test.ts` → Maya → Dolphin detector flow
- `test/integration/hardware-export.test.ts` → Sim → ZIP → PlatformIO

### E2E Tests (Playwright)
```typescript
// test/e2e/puzzle-servo.spec.ts
test('Complete servo jitter puzzle', async ({ page }) => {
  await page.goto('http://localhost:3000');
  await page.dragTo('#servo', '#workspace');
  await page.dragTo('#capacitor', '#workspace');
  await page.dragConnect('#capacitor-positive', '#servo-power');
  await page.click('text=Play');
  await expect(page.locator('.servo-visual')).toHaveClass('smooth');
});
Run Tests
bash
Copy
npm run test:unit
npm run test:integration
npm run test:e2e
Coverage Gate
Do NOT proceed to Phase 2 until npm run test:coverage shows ≥ 80%
Copy

---

## **8. Deployment Automation**

### **`deploy/deploy.sh`** *(One-Command Production)*
```bash
#!/bin/bash
# deploy/deploy.sh

set -e

echo "🚀 Deploying SuperInstance.AI to production..."

# 1. Build Theia
echo "Building Theia frontend..."
npm run build

# 2. Deploy Worker
echo "Deploying Workers..."
wrangler deploy --env production

# 3. Deploy Pages
echo "Deploying to Cloudflare Pages..."
wrangler pages deploy dist --project-name superinstance-theia --branch=main

# 4. Invalidate caches
echo "Purging caches..."
wrangler cache purge --everything

# 5. Health check
echo "Running health check..."
curl -f https://api.superinstance.ai/api/health || exit 1

# 6. Notify Discord
curl -X POST "$DISCORD_WEBHOOK" \
  -d "content=✅ SuperInstance deployed to production!"

echo "✅ Deploy complete!"