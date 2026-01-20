# SuperInstance.AI - Restart & Continuation Procedures

**Purpose**: Quick reference for resuming work after computer restart or context loss
**Version**: 1.2.0
**Last Updated**: 2026-01-17 (EDGE-NATIVE ARCHITECTURE TRANSFORMATION)

---

## 🚀 Quick Restart (5 Minutes)

### Step 1: Restore Context (2 minutes)

```bash
# Navigate to project
cd /home/eileen/projects/cognitivemill

# Check git status
git status

# View recent commits
git log --oneline -5

# Read current status
cat CLAUDE.md | head -100
```

### Step 2: Understand Current Phase (2 minutes)

**Read These Documents In Order**:
1. `CLAUDE.md` - Complete project manifest (this file)
2. `/docs/WAVE2_INTEGRATION_ROADMAP.md` - Wave 2 implementation plan
3. `/docs/research/ACTIONABLE_RECOMMENDATIONS.md` - Week 1 checklist

### Step 3: Check Current Round Status (1 minute)

```bash
# Check current agent assignments
grep -A 20 "Current Round Status" CLAUDE.md

# Check for active testing
cd packages/@superinstance/minimax-integration
node test-basic.mjs  # Quick structure check
```

---

## 📋 Current Status Summary

### Latest Achievement: MiniMax Integration Complete ✅

**What's Working**:
- ✅ MiniMax API with 92% cost reduction
- ✅ Rate limiting with <100μs overhead
- ✅ Comprehensive error handling system
- ✅ Integration facade with all essential methods
- ✅ Complete test infrastructure

**Current Priority**: Edge-Native Transformation
- 🎯 Target: <100ms hot-reload, 60Hz simulation, MCP function calling
- 📅 Timeline: Week 1-4 implementation ready
- 👥 Agents: 9 per round, continuous deployment

### Active Agent Assignments

**Current Round**: Edge-Native Transformation (Round 1)

| Agent | Assignment | Priority | Status |
|-------|------------|----------|--------|
| **R1-Exploration** | Memory-mapped bridge research | High | Active |
| **R2-Validation** | Cloudflare Workers Platforms validation | High | Active |
| **B1-Core** | SharedArrayBuffer hot-reload implementation | High | Active |
| **B2-Integration** | Ephemeral device worker creation | High | Active |
| **B3-Testing** | Edge-native test coverage | Medium | Active |
| **B4-Documentation** | Architecture documentation updates | Medium | Active |
| **B5-Optimization** | Theia Concurrent Mode optimization | Medium | Active |
| **B6-Security** | Input validation and sanitization | Medium | Active |
| **B7-BugFix** | TypeScript compilation error fixes | Low | Active |

---

## 🔧 Environment Setup

### Dependencies Check

```bash
# Check if all dependencies are installed
pnpm --version
node --version

# Install if needed
pnpm install
cd apps/theia-ide && yarn install
```

### Development Server Start

```bash
# Start all development servers
pnpm dev

# Or start specific services
pnpm backend:dev        # Cloudflare workers
cd apps/theia-ide && yarn watch  # IDE development
```

### MiniMax Integration Testing

```bash
# Navigate to MiniMax integration
cd packages/@superinstance/minimax-integration

# Run tests (requires API key)
export MINIMAX_API_KEY="your-api-key-here"

node test-basic.mjs      # Structure validation (always works)
node test-functional.mjs # Interface testing (always works)
node test-live.mjs       # Live API testing (requires API key)
```

---

## 📁 Key Files to Review After Restart

### Core Documentation
1. **`CLAUDE.md`** - Complete project manifest and current status
2. **`/docs/WAVE2_INTEGRATION_ROADMAP.md`** - Wave 2 implementation plan
3. **`/docs/research/ACTIONABLE_RECOMMENDATIONS.md`** - Week 1 tasks
4. **`/docs/AGENT_ONBOARDING.md`** - Agent-specific guidance

### Architecture Components
1. **`packages/@superinstance/minimax-integration/`** - Latest completed work
2. **`backend/workers/`** - 26 Cloudflare workers
3. **`apps/theia-ide/extensions/`** - 14 IDE extensions
4. **`godot-microverse/`** - Simulation engine (40% complete)

### Testing Infrastructure
1. **`packages/@superinstance/minimax-integration/test-*.mjs`** - Test scripts
2. **`packages/@superinstance/minimax-integration/TEST_SUMMARY.md`** - Testing results

---

## 🎯 Immediate Next Steps

### If You're an Agent

#### Research Agent (R1 or R2)
1. **Review research priorities** in current round
2. **Read relevant documentation** for assigned task
3. **Begin exploration** with targeted research
4. **Document findings** and create recommendations

#### Builder Agent (B1-B7)
1. **Review assigned task** and requirements
2. **Check existing code** in related areas
3. **Implement solution** following established patterns
4. **Test thoroughly** and document changes

### If You're Coordinating

#### Wave 2 Coordination
1. **Monitor agent progress** in current round
2. **Resolve dependencies** between agent tasks
3. **Update documentation** with progress
4. **Plan next round** based on completion

#### Quality Assurance
1. **Run test suite** to ensure no regressions
2. **Review code quality** and performance
3. **Check documentation** accuracy
4. **Validate integration** between components

---

## 🚀 Common Restart Tasks

### Task 1: Continue Edge-Native Implementation

```bash
# Navigate to current implementation
cd packages/@superinstance/minimax-integration

# Check current progress
ls -la src/
cat src/integration.ts | head -50

# Continue assigned work
# (Based on your agent assignment)
```

### Task 2: Test MiniMax Integration

```bash
# Test the latest MiniMax implementation
cd packages/@superinstance/minimax-integration

# Set environment variable
export MINIMAX_API_KEY="your-api-key-here"

# Run comprehensive tests
node test-live.mjs

# Check test results
cat TEST_SUMMARY.md
```

### Task 3: Update Documentation

```bash
# Review documentation needs
grep -r "TODO\|FIXME\|UPDATE" docs/

# Update relevant sections
# Based on current changes made
```

---

## 🔄 Continuation Procedures

### After Computer Restart

1. **Quick Context Check** (2 minutes):
   ```bash
   cd /home/eileen/projects/cognitivemill
   git status
   git log --oneline -3
   ```

2. **Read Current Status** (3 minutes):
   - `CLAUDE.md` (first 100 lines)
   - Current round assignments section

3. **Verify Environment** (5 minutes):
   ```bash
   pnpm dev > /dev/null 2>&1 &
   cd apps/theia-ide && yarn install > /dev/null 2>&1 &
   ```

4. **Resume Work** (ongoing):
   - Based on current agent assignment
   - Follow established patterns
   - Test and document changes

### After Context Loss

1. **Full Review** (15 minutes):
   - Read `CLAUDE.md` completely
   - Review `/docs/WAVE2_INTEGRATION_ROADMAP.md`
   - Check `/docs/research/` for recent work

2. **System Check** (10 minutes):
   ```bash
   # Verify all systems
   pnpm test
   cd packages/@superinstance/minimax-integration && node test-functional.mjs
   ```

3. **Resume Assigned Work** (ongoing):
   - Based on current round priorities
   - Follow agent-specific guidelines

---

## 📞 Support & Resources

### Immediate Help

1. **CLAUDE.md** - Always start here for current status
2. **Agent Assignments** - Check current round in CLAUDE.md
3. **Test Results** - Review test outputs for issues

### Documentation

1. **Architecture Docs** - `/docs/developer/DEVELOPERS_GUIDE.md`
2. **API Reference** - `/docs/api/API_REFERENCE.md`
3. **Research Reports** - `/docs/research/` (250K+ words)

### Communication

1. **Agent Coordination** - Update CLAUDE.md with progress
2. **Memory Updates** - Document key findings in memory MCP
3. **Issue Tracking** - Use GitHub issues for feature development

---

## 🎯 Success Indicators

### Good Restart Signs
- ✅ Git status shows clean working directory
- ✅ Recent commits show active development
- ✅ All tests pass (especially test-basic.mjs)
- ✅ Documentation is up-to-date
- ✅ Agent assignments are clear

### Issues to Address
- ❌ Broken dependencies (run `pnpm install`)
- ❌ Failing tests (check test outputs)
- ❌ Outdated documentation (update with changes)
- ❌ Conflicting agent work (coordinate assignments)
- ❌ Performance regressions (run benchmarks)

---

**Remember**: This is an edge-native development environment. The "Simulate First" mantra applies to our own code - we test and validate before deploying to production.

**Quick restart mantra**: "Check git, read CLAUDE, test basic, continue work." 🚀