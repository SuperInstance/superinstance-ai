# Architecture Decision Records (ADRs) - Enterprise Guide

## Overview

Architecture Decision Records (ADRs) document significant architectural decisions made during the development of SuperInstance.AI. Each ADR captures the context, decision, and consequences of important architectural choices.

## ADR Template

```markdown
# ADR-[number]: [Title]

## Status
[Proposed | Accepted | Deprecated | Superseded]

## Context
[What is the issue that we're seeing that is motivating this decision or change?]

## Decision
[What is the change that we're proposing and/or doing?]

## Consequences
[What becomes easier or more difficult to do because of this change?]

## Alternatives Considered
[What other approaches did we consider and why did we reject them?]

## Related Decisions
[Links to related ADRs]

## References
[Links to external references]
```

---

## Index of ADRs

| # | Title | Status | Date |
|---|-------|--------|------|
| 001 | Cloudflare Workers as Primary Compute Platform | Accepted | 2024-01-10 |
| 002 | Hierarchical Memory Architecture | Accepted | 2024-01-11 |
| 003 | SLM Swarm for Collective Intelligence | Accepted | 2024-01-12 |
| 004 | Godot as Game Engine | Accepted | 2024-01-12 |
| 005 | Eclipse Theia as IDE Framework | Accepted | 2024-01-13 |
| 006 | In-Game Vibe-Coding Platform | Accepted | 2024-01-13 |

---

## ADR-001: Cloudflare Workers as Primary Compute Platform

### Status
**Accepted**

### Context
SuperInstance.AI requires a highly scalable, globally distributed compute platform to serve AI coding agents and related services. Traditional server-based infrastructure would be complex to manage and expensive to operate at global scale.

### Decision
We selected **Cloudflare Workers** as our primary compute platform because:

1. **Edge Computing**: Code runs close to users worldwide
2. **Auto-scaling**: No need to manage servers or capacity
3. **Cost Effective**: Pay only for actual compute time
4. **Integrated Services**: D1 (database), KV (key-value), R2 (storage), Vectorize (vector search)
5. **Developer Experience**: Fast deployment cycles, excellent TypeScript support

### Consequences

**Positive:**
- Zero cold starts with smart placement
- Automatic global distribution
- Simple pricing model
- Fast development iterations
- Excellent performance for AI workloads

**Negative:**
- Vendor lock-in to Cloudflare ecosystem
- Limited long-running process support (workers max 30 seconds CPU time)
- Smaller ecosystem compared to AWS/Azure
- Some advanced features still in beta

### Migration Path
If we need to migrate:
- Workers are essentially serverless functions
- Can be ported to AWS Lambda, Azure Functions, or Google Cloud Functions
- Databases can be exported and migrated to PostgreSQL, MongoDB, etc.
- Storage can be migrated to S3, Blob Storage, etc.

---

## ADR-002: Hierarchical Memory Architecture

### Status
**Accepted**

### Context
AI agents need to maintain context across long coding sessions while managing memory efficiently. A single monolithic memory store would be slow and expensive.

### Decision
We implemented a **6-tier hierarchical memory architecture**:

1. **Registers**: Immediate context (current operation)
2. **Working Memory**: Current session context (last 10 minutes)
3. **Short-term Memory**: Current session (lifetime of session)
4. **Long-term Memory**: Cross-session (user history)
5. **Semantic Memory**: Vector-based semantic search
6. **Archival Memory**: Compressed historical data

This architecture is inspired by:
- **Confucius AI patterns**: Distilled workspace, persistent notes
- **Spreader**: Local knowledge building for vector databases
- **Human cognitive models**: How human memory works

### Consequences

**Positive:**
- Fast access to recent context
- Efficient memory utilization
- Natural context window management
- Clear memory consolidation points
- Easy to reason about memory flow

**Negative:**
- Complex consolidation logic between tiers
- Need to monitor memory tier performance
- Potential data loss if consolidation fails
- More complex debugging

### Implementation Details
- Consolidation triggers: Time-based, size-based, semantic similarity
- Compression: Use semantic clustering for archival memory
- Retention policies: Different retention per tier
- Monitoring: Track memory access patterns

---

## ADR-003: SLM Swarm for Collective Intelligence

### Status
**Accepted**

### Context
Single large language models (LLMs) are expensive and can be unreliable. We need a way to achieve high-quality outputs while controlling costs and improving reliability.

### Decision
We implemented a **SLM (Small Language Model) Swarm** system:

1. **Multiple Small Models**: Use many small, specialized models
2. **Consensus Engine**: Combine outputs using voting algorithms
3. **Hypergraph Orchestration**: N-to-N connections (not just DAG)
4. **Path Optimizer**: A*/Dijkstra for optimal execution paths

This provides:
- **Cost Efficiency**: Small models are cheaper to run
- **Reliability**: Consensus reduces errors
- **Flexibility**: Easy to add/remove models
- **Scalability**: Can scale to hundreds of models

### Consensus Algorithms

| Algorithm | Description | Use Case |
|-----------|-------------|----------|
| Majority | Simple majority vote | General tasks |
| Weighted | Model weights based on performance | Specialized tasks |
| Quadratic | Quadratic voting for controversial decisions | Complex problems |
| Confidence | Vote based on model confidence | Critical decisions |

### Consequences

**Positive:**
- Lower cost per request
- More reliable outputs
- Easy to experiment with new models
- Can leverage domain-specific models
- Better parallelization

**Negative:**
- Increased complexity
- Need to manage many model deployments
- Consensus computation overhead
- More monitoring required

---

## ADR-004: Godot as Game Engine

### Status
**Accepted**

### Context
SuperInstance.AI needs a game engine that is:
- Free and open source
- Supports 2D and 3D
- Easy to integrate with web technologies
- Family-friendly
- Has good performance on modest hardware

### Decision
We selected **Godot 4.4+** as our game engine with a **3-tier progressive quality system**:

| Engine | Technology | Visual Style | Hardware |
|--------|-----------|--------------|----------|
| MicroVerse | Godot 2D | Pixel art (NES-SNES) | Mobile/Tablet |
| Luanti | Minetest | Voxel blocks (Minecraft) | Desktop |
| OpenRTS | Godot 3D + Flecs | Cinematic RTX | RTX AI PC |

### Consequences

**Positive:**
- No licensing fees (MIT license)
- Excellent 2D support
- Growing community
- GDScript is easy to learn
- Good for families and children
- Can run on modest hardware

**Negative:**
- Smaller asset market than Unity/Unreal
- Less enterprise support
- Fewer tutorials for advanced features
- C# support is good but not as mature as Unity

### Integration
- **WebSocket Bridge**: Real-time communication between Godot and web services
- **Hot Reload**: Changes appear instantly while in game
- **Asset Pipeline**: Direct integration with asset generation APIs

---

## ADR-005: Eclipse Theia as IDE Framework

### Status
**Accepted**

### Context
We need to build a world-class coding agent that rivals Cursor and Cline. Starting from scratch would take too long and result in a inferior product.

### Decision
We selected **Eclipse Theia** as our IDE framework because:

1. **Extensible**: Built for extensions and customization
2. **Modern**: Web-based, VS Code-compatible
3. **Open Source**: No licensing fees
4. **Enterprise-Ready**: Used by large companies
5. **Language Support**: TypeScript, which we already use

### Architecture

```
Theia IDE
├── Core Framework
├── Extensions (14)
│   ├── si-vibe-coder (main coding agent)
│   ├── si-openhands (MCP integration)
│   ├── si-creator-mode (3-column layout)
│   └── ... (11 more extensions)
└── Custom Features
    ├── Streaming code generation
    ├── Diff-based editing
    ├── Multi-agent coordination
    └── In-game voice commands
```

### Consequences

**Positive:**
- Faster time to market
- Extensible architecture
- VS Code compatibility
- Strong community support
- Enterprise-ready

**Negative:**
- Learning curve for Theia extension development
- More complex than a simple code editor
- Need to maintain custom extensions
- Some features require workarounds

---

## ADR-006: In-Game Vibe-Coding Platform

### Status
**Accepted**

### Context
The core differentiator of SuperInstance.AI is the ability to code while inside the game. This requires tight integration between the game engine, IDE, and AI agents.

### Decision
We implemented a **native in-game vibe-coding platform**:

1. **Speech-to-Text**: Capture voice commands in-game
2. **AI Agent Processing**: Send commands to coding agent
3. **Code Generation**: Generate or modify code
4. **Asset Generation**: Create 2D/3D/audio assets
5. **Hot Reload**: Instantly see changes in-game
6. **Text-to-Speech**: Confirm actions with voice

### Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                    IN-GAME VIBE-CODING                        │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐         ┌──────────────┐                     │
│  │              │  STT    │              │                     │
│  │  GAME WORLD  │◄──────►│  CODING AGENT │                     │
│  │              │ ──────►│              │                     │
│  │   "Make this │  TTS    │   (Confucius  │                     │
│  │    forest"   │         │   Patterns)   │                     │
│  │              │         │              │                     │
│  │    [POOF]    │         │  ├──read()    │                     │
│  │              │         │  ├──write()   │                     │
│  │    FOREST    │         │  └──reload()   │                     │
│  │              │         │              │                     │
│  └──────────────┘         └──────────────┘                     │
│         │                         │                               │
│         └─────────────────────────┘                               │
│                    HOT RELOAD                                   │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Consequences

**Positive:**
- Unique market position
- Immersive creative experience
- Family-friendly (voice control)
- Real-time feedback
- Powerful differentiation

**Negative:**
- Technically complex
- Requires good STT/TTS
- Network latency can be noticeable
- Hot reload is challenging
- More difficult to test

---

## Writing ADRs

### When to Write an ADR

Write an ADR when:
1. Making a significant architectural decision
2. Choosing between major technology alternatives
3. Changing a previously accepted decision
4. Documenting the rationale for future teams

### ADR Review Process

1. **Draft**: Create the ADR using the template
2. **Review**: Share with team for feedback
3. **Revise**: Incorporate feedback
4. **Accept**: Mark as accepted
5. **Share**: Communicate to stakeholders

### ADR Maintenance

- **Review Quarterly**: Check if ADRs are still accurate
- **Update**: Mark deprecated or superseded decisions
- **Archive**: Keep old ADRs for historical reference

---

## References

- [Michael Nygard's ADR Template](https://thinkrelevance.com/blog/2011/11/15/documenting-architecture-decisions)
- [Cloudflare Workers Documentation](https://developers.cloudflare.com/workers/)
- [Godot Engine Documentation](https://docs.godotengine.org/)
- [Eclipse Theia Documentation](https://theia-ide.org/docs/)

---

Last updated: 2026-01-13
