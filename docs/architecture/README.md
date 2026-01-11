# Architecture Documentation

This section contains documentation about the SuperInstance.AI system architecture, design decisions, and technical specifications.

## Overview

SuperInstance.AI is built on a distributed, edge-first architecture using Cloudflare Workers. The system is designed to be:

- **Globally Distributed**: Workers run at the edge close to users
- **Serverless**: No infrastructure management, auto-scaling
- **Product Agnostic**: Backend serves all products (StudyLoG, DMLoG, etc.)
- **Memory First**: Shared memory system across products

## Key Architecture Documents

### [Master Architecture](../architecture/master-architecture.md)
Complete system architecture documentation including the cognitive mill pattern, layer cake design, and communication patterns.

### [Diagrams](diagrams/README.md)
Mermaid diagrams showing:
- System Overview
- Worker Architecture
- Data Flow
- Deployment Architecture
- Sequence Diagrams
- Class Hierarchy
- State Machines
- Entity Relationships

### [Decision Records](decisions/README.md)
Architecture Decision Records (ADRs) documenting significant architectural choices.

## Architecture Principles

### 1. Every Layer is a Mill
The cognitive mill pattern (`Input → Energy → Operator → Work → Output`) is applied recursively from UI widgets to distributed workers.

### 2. Biological Agent Mapping
Agents follow a biological hierarchy:
- Zooplankton → Token processing
- Herring → Vector swarm (boids)
- Deckhand → SLM + LoRA
- Captain → Director Agent
- Whale → Orchestrator
- Fleet → A2A Network

### 3. Progressive Disclosure
Beginners see simple interfaces; experts see full power. The system reveals complexity as needed.

### 4. Cross-Product Memory
The 6-tier memory system (Working → Episodic → Semantic → Procedural → Reflection → Identity) is shared across all products.

## Technology Stack

| Layer | Technology |
|-------|-----------|
| Frontend | Theia IDE (React/TypeScript) |
| Gateway | Cloudflare Workers (itty-router) |
| Workers | Cloudflare Workers (TypeScript) |
| Database | D1 (SQLite) |
| Cache | KV |
| Storage | R2 |
| Vector Search | Vectorize |
| AI | Workers AI, OpenAI, Anthropic, Zhipu |

## Communication Patterns

### Pattern 1: User Action → State Update
```
User Action → Theia Widget → POST /api/state/update → D1 UPSERT → Cache Invalidation
```

### Pattern 2: Agent Decision Making
```
Request → Escalation Worker → Route Decision (BOT/BRAIN/HUMAN) → Execute → Record Outcome
```

### Pattern 3: Memory Consolidation
```
Session End → Episodic Memories → Pattern Detection → Semantic/Procedural Extraction
```

## Scaling Strategy

### Horizontal: Edge Workers
- Each request hits nearest Cloudflare PoP
- Stateless design enables any worker to handle any request
- D1 read replicas for global reads

### Vertical: WASM Compilation
- `simavr` compiled with `emcc -O3 -flto`
- Puzzle compilation cached in R2
- Agent responses cached in KV

### Financial: Cost-Plus Model
- Target: $0.03/student/day at scale
- Escalation engine reduces AI costs by routing to cheapest appropriate source

---

*Last updated: 2026-01-11*
