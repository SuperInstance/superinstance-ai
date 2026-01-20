# SuperInstance.AI - Agent Onboarding Guide

**Version**: 1.2.0
**Last Updated**: 2026-01-17 (EDGE-NATIVE ARCHITECTURE TRANSFORMATION)
**Purpose**: Comprehensive guide for AI agents working on SuperInstance.AI project
**Target Audience**: All deployed research and development agents

---

## 🎯 Project Vision

SuperInstance.AI is building the world's first **function-first simulation platform** where students, developers, and creators can simulate working robots, devices, and applications in a game engine before writing code.

### The Revolutionary Innovation

**Traditional Development** (Current State):
```
Write Code → Debug for Hours → Hope It Works → Frustration → Quit
```
- 73% quit after first project
- 3-4 hours debugging time
- 60% fear of breaking hardware
- Only 15% complete independently

**SuperInstance.AI Approach** (Function-First):
```
Simulate Device → See It Work → Refine Design → Understand → Generate Code → Deploy
```
- 95% completion rate target
- 5 minutes to working prototype
- 0% fear (no hardware to break)
- 90% complete independently

### Core Philosophy

> **"Simulate first. See it work. Then understand how."**

The killer feature is **function-first simulation** - see devices working in a game engine before writing a single line of code. This approach:

1. **Eliminates Fear** - No hardware to damage
2. **Accelerates Learning** - Visual feedback builds intuition
3. **Enables Rapid Iteration** - Unlimited experiments
4. **Builds Confidence** - Success before complexity
5. **Gamifies Development** - Fun, engaging experience

---

## 📋 Project Status

### Latest Achievement: MiniMax Integration with 92% Cost Reduction ✅ COMPLETE

**8-Agent Comprehensive Audit** - **78.9/100 Overall Health Score**

| Area | Status | Key Achievements |
|------|--------|------------------|
| **Architecture** | 🟢 Wave 1 Complete | Memory system, rate limiting, error handling |
| **Core Integration** | 🟢 70% Complete | Theia IDE, Godot bridge, AI coding agents |
| **Simulation Engine** | 🟡 40% Complete | Basic device models, need ECS migration |
| **AI Capabilities** | 🟢 95% Complete | Multi-provider routing, cost optimization |
| **Testing & Documentation** | 🟢 85% Complete | Comprehensive test suite, detailed docs |

### Strategic Priority Shift: Playable Version + Edge-Native Transformation

**Current Focus**: Achieve 100% production-ready status through edge-native architecture

**Two-Track Approach**:
1. **Playable Version**: Complete MiniMax integration (92% cost reduction)
2. **Edge-Native**: Memory-mapped bridge + Workers for Platforms + ECS simulation

---

## 🏗️ Architecture Overview

### Technology Stack

| Layer | Technology | Purpose | Status |
|-------|-----------|---------|--------|
| **IDE Framework** | Eclipse Theia (custom) | Extensible development environment | 🟢 70% |
| **Coding Agent** | Confucius Patterns + OpenHands MCP | AI-powered coding assistance | 🟢 70% |
| **Game Engine** | Godot 4.4+ | 3D simulation and visualization | 🟡 40% |
| **Backend Workers** | Cloudflare Workers (26) | Microservices architecture | 🟢 85% |
| **AI Providers** | MiniMax, OpenAI, Z.AI | Multi-model LLM support | 🟢 95% |
| **Memory System** | 6-tier hierarchical | Context awareness and retrieval | 🟢 100% |

### Key Components

#### 1. IDE Layer (`apps/theia-ide/`)
- **Main Extensions** (14 total):
  - `si-vibe-coder` - Streaming AI coding with XR support
  - `si-creator-mode` - 3-column layout (code + preview + controls)
  - `si-hypergraph-viz` - AI orchestration visualization
  - `si-openhands` - MCP integration for file operations
  - `si-asset-generator` - Node-based asset creation

#### 2. Backend Workers (`backend/workers/`)
- **Core Workers** (26 total):
  - `memory` - Hierarchical memory system
  - `slm-swarm` - SLM orchestration
  - `voice-pipeline` - STT/TTS with interruption
  - `mcp-server` - Model Context Protocol server
  - `langgraph` - Workflow orchestration

#### 3. Packages (`packages/`)
- **12 Core Packages**:
  - `@superinstance/minimax-integration` - 92% cost reduction API
  - `@superinstance/character-sdk` - AI NPCs with memory
  - `@superinstance/ui-components` - Accessible React components
  - `@superinstance/ai-router` - Multi-provider AI routing
  - `@superinstance/durable-objects` - Cloudflare integration

#### 4. Simulation Engine (`godot-microverse/`)
- **53 Simulated Devices**:
  - Microcontrollers: Arduino, ESP32, Jetson
  - Sensors: Ultrasonic, temperature, IMU, light
  - Actuators: Motors, servos, relays
  - Communication: WiFi, Bluetooth, LoRa

---

## 🚀 Agent Workflows

### Continuous Orchestration Strategy

**Round Structure**: 9 agents per round, continuous deployment

**Agent Categories**:
1. **Research Agents (2)**: Exploration and validation
2. **Builder Agents (7)**: Implementation and development

**Current Round**: Edge-Native Transformation
- **R1-Exploration**: Memory-mapped bridge research
- **R2-Validation**: Cloudflare Workers Platforms validation
- **B1-Core**: SharedArrayBuffer hot-reload implementation
- **B2-Integration**: Ephemeral device worker creation
- **B3-Testing**: Edge-native test coverage
- **B4-Documentation**: Architecture documentation updates
- **B5-Optimization**: Theia Concurrent Mode optimization
- **B6-Security**: Input validation and sanitization
- **B7-BugFix**: TypeScript compilation error fixes

### Development Patterns

#### 1. Feature Development
```typescript
// Example: Adding a new device type
export class UltrasonicSensor extends Device {
  async measureDistance(): Promise<number> {
    // Simulation logic
    const distance = await this.simulateDistance();
    this.emit('distance', distance);
    return distance;
  }
}
```

#### 2. AI Integration
```typescript
// Example: Using MiniMax integration
const integration = createMiniMaxIntegration(apiKey);
const result = await integration.chat([
  { role: 'user', content: 'Create a distance sensor script' }
]);
```

#### 3. Testing
```bash
# Run comprehensive tests
node test-basic.mjs      # Structure validation
node test-functional.mjs # Interface testing
node test-live.mjs       # Live API testing
```

---

## 🎯 Agent Responsibilities

### General Principles

1. **Start with Understanding**: Read existing code before making changes
2. **Maintain Consistency**: Follow established patterns and conventions
3. **Test Thoroughly**: All changes must be tested and documented
4. **Document Changes**: Update documentation for significant modifications
5. **Consider Performance**: Changes should maintain or improve performance

### Specific Responsibilities by Agent Type

#### Research Agents (R1, R2)
- **Tasks**:
  - Explore emerging technologies and patterns
  - Validate architectural decisions
  - Create implementation recommendations
  - Synthesize research findings

- **Output**:
  - Research reports (250K+ words accumulated)
  - Technical recommendations
  - Architecture validation results

#### Builder Agents (B1-B7)
- **Tasks**:
  - Implement core features
  - Integrate systems and components
  - Add comprehensive tests
  - Optimize performance and security
  - Fix bugs and issues

- **Output**:
  - Working code with tests
  - Updated documentation
  - Performance benchmarks
  - Bug fixes and improvements

---

## 🔧 Development Environment Setup

### Quick Start

```bash
# Clone and setup
git clone https://github.com/SuperInstance/SuperInstance-ai
cd cognitivemill
pnpm install

# Start development servers
pnpm dev              # All services
cd apps/theia-ide && yarn # IDE only
```

### Key Commands

```bash
# Development
pnpm dev                # Start all dev servers
pnpm build              # Build all packages
pnpm test               # Run tests

# Backend
pnpm backend:dev        # Cloudflare workers
pnpm backend:deploy     # Deploy to production

# Theia IDE
cd apps/theia-ide
yarn install            # Install dependencies
yarn watch             # Development mode

# Testing MiniMax Integration
cd packages/@superinstance/minimax-integration
node test-live.mjs      # Live API testing
```

### Environment Variables

```bash
# Required for MiniMax testing
export MINIMAX_API_KEY="your-api-key-here"

# Optional configuration
export MINIMAX_MODEL="MiniMax-M2.1"
export NODE_ENV="development"
```

---

## 📚 Key Resources

### Documentation

**Essential Reading**:
1. `/docs/MASTER_ROADMAP_2025.md` - Overall strategic roadmap
2. `/docs/WAVE2_INTEGRATION_ROADMAP.md` - Wave 2 implementation plan
3. `/docs/research/` - 25+ research and audit reports

**Architecture Documentation**:
1. `CLAUDE.md` - This file, complete project manifest
2. `docs/api/API_REFERENCE.md` - API documentation
3. `docs/developer/DEVELOPERS_GUIDE.md` - Contribution guide

**Testing Resources**:
1. `packages/@superinstance/minimax-integration/TEST_SUMMARY.md` - Testing overview
2. `packages/@superinstance/minimax-integration/test-*.mjs` - Test scripts

### Code Standards

#### TypeScript
- Strict mode enabled with comprehensive types
- Use interfaces for object shapes
- Prefer const assertions for literal types
- Comprehensive error handling with custom error classes

#### React Components
- Functional components with hooks
- Memoize expensive computations
- Use TypeScript generics for reusable components
- Accessibility-first design

#### Godot Integration
- GDExtension for C++ Godot integration
- 60 FPS target for all simulations
- Batch processing for performance
- Memory-efficient object pooling

---

## 🚀 Getting Started as a New Agent

### Step 1: Understand the Current State
1. Read `CLAUDE.md` completely
2. Review project status and architecture
3. Understand current priorities (edge-native transformation)

### Step 2: Explore the Codebase
```bash
# Check project structure
ls -la
cd packages/@superinstance/minimax-integration
ls -la src/

# Run basic tests
node test-basic.mjs
```

### Step 3: Review Current Tasks
1. Check `/docs/research/ACTIONABLE_RECOMMENDATIONS.md`
2. Review current round priorities
3. Identify available agent slots

### Step 4: Begin Assigned Work
1. Start with assigned agent type (Research/Builder)
2. Follow the development patterns above
3. Test thoroughly and document changes
4. Commit progress and update status

---

## 🎯 Success Metrics

### Individual Agent Success
- All assigned tasks completed
- Code compiles and tests pass
- Documentation updated where necessary
- Performance maintained or improved
- Security considerations addressed

### Project-Wide Success Metrics
- **Wave 2 Completion**: All edge-native features implemented
- **Performance Targets**: <100ms hot-reload, 60Hz simulation
- **Cost Optimization**: 92% LLM cost reduction achieved
- **Quality**: 100% test coverage, comprehensive documentation
- **Productivity**: Continuous deployment with no regressions

### Quality Standards
- **Code Quality**: 90+ score on static analysis
- **Documentation**: Complete, accurate, up-to-date
- **Testing**: 100% test coverage for critical features
- **Performance**: No regressions, measurable improvements
- **Security**: Zero vulnerabilities in production

---

## 🤝 Communication & Collaboration

### Agent Coordination
- Use issue tracking for feature development
- Update `CLAUDE.md` with significant changes
- Document learnings and patterns for future agents
- Coordinate with other agents to avoid conflicts

### Memory Management
- Update memory MCP with key findings
- Document architectural decisions and rationale
- Share best practices and patterns discovered
- Maintain context across agent assignments

### Issue Resolution
- Create detailed issue descriptions
- Provide reproduction steps and expected behavior
- Include relevant code snippets and error messages
- Label issues by priority and component

---

## 🔄 Current Agent Assignments

### Research Agents
- **R1-Exploration**: Memory-mapped bridge patterns research
- **R2-Validation**: Cloudflare Workers Platforms validation

### Builder Agents
- **B1-Core**: SharedArrayBuffer hot-reload implementation
- **B2-Integration**: Ephemeral device worker creation
- **B3-Testing**: Edge-native test coverage
- **B4-Documentation**: Architecture documentation updates
- **B5-Optimization**: Theia Concurrent Mode optimization
- **B6-Security**: Input validation and sanitization
- **B7-BugFix**: TypeScript compilation error fixes

### Open Slots
- **B1-B7**: Available for new agent assignments
- **R1-R2**: Available for research agent assignments

---

**Remember**: Every agent contributes to building the future of creation simulation. Your work enables millions to bring their ideas to life without fear or frustration.

**"Every layer is a mill. Every agent is a millwright. Every creator is a god of their own world."**