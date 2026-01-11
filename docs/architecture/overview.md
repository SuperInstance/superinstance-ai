# Architecture Overview

This document provides a high-level overview of the SuperInstance.AI architecture.

---

## System Architecture

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                              CLIENT LAYER                                    │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │ Theia IDE    │  │ Web App      │  │ Mobile App   │  │ Godot Engine │   │
│  │ (Electron)   │  │ (React)      │  │ (RN)         │  │ (Plugin)     │   │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              API GATEWAY                                     │
├─────────────────────────────────────────────────────────────────────────────┤
│  • Authentication & Authorization                                            │
│  • Rate Limiting                                                             │
│  • Request Routing                                                           │
│  • Response Caching                                                          │
│  • Compression                                                               │
│  • Logging & Metrics                                                         │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
        ┌───────────────┬───────────────┼───────────────┬───────────────┐
        ▼               ▼               ▼               ▼               ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│   SESSION    │ │   MEMORY     │ │  ESCALATION  │ │  TRAINING    │ │   GODOT     │
│   WORKER     │ │   WORKER     │ │   WORKER     │ │  COLLECTOR   │ │ INTEGRATION  │
├──────────────┤ ├──────────────┤ ├──────────────┤ ├──────────────┤ ├──────────────┤
│• Session Mgmt│ │• Working     │ │• BOT Tier    │ │• Decision    │ │• WebSocket   │
│• Progress    │ │• Short-term  │ │• BRAIN Tier  │ │• Outcome     │ │• RPC Calls   │
│• Phase       │ │• Long-term   │ │• HUMAN Tier  │ │• Quality     │ │• Scene Sync  │
│  Tracking    │ │• Episodic    │ │• Learning    │ │• Export      │ │• Hot Reload  │
└──────────────┘ │• Semantic    │ │• Cost Sav.   │ └──────────────┘ └──────────────┘
                 │• Procedural  │ └──────────────┘
                 └──────────────┘
        ┌───────────────┬───────────────┬───────────────┬───────────────┐
        ▼               ▼               ▼               ▼               ▼
┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│   BAZAAR     │ │GAMIFICATION  │ │   MCP        │ │  SCHEDULER   │ │   BATCH      │
│ MARKETPLACE  │ │   WORKER     │ │  SERVER      │ │    WORKER    │ │  PROCESSOR   │
├──────────────┤ ├──────────────┤ ├──────────────┤ ├──────────────┤ ├──────────────┤
│• Listings   │ │• XP/Leveling │ │• Protocol    │ │• Task Queue  │ │• Jobs        │
│• Transact.   │ │• Achievements│ │• Tools       │ │• Batching    │ │• Aggregation │
│• Ratings     │ │• Streaks     │ │• VSCode      │ │• Estimation  │ │• Spot Mgmt   │
│• Licensing   │ │• Leaderboard │ │• Cursor      │ └──────────────┘ └──────────────┘
└──────────────┘ └──────────────┘ └──────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                              DATA LAYER                                      │
├─────────────────────────────────────────────────────────────────────────────┤
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐   │
│  │  D1 (SQLite) │  │     KV       │  │     R2       │  │  Vectorize   │   │
│  │  Relational  │  │   Key-Value  │  │   Object     │  │   Embeddings │   │
│  └──────────────┘  └──────────────┘  └──────────────┘  └──────────────┘   │
└─────────────────────────────────────────────────────────────────────────────┘
                                        │
                                        ▼
┌─────────────────────────────────────────────────────────────────────────────┐
│                            EXTERNAL SERVICES                                 │
├─────────────────────────────────────────────────────────────────────────────┤
│  OpenAI │ Anthropic │ Zhipu │ DeepSeek │ Cloudflare │ Vast.ai │ RunPod   │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Core Concepts

### The Mill Metaphor

Every layer in SuperInstance.AI is a "mill" - a processing unit that transforms inputs into outputs:

| Mill | Input | Output | Purpose |
|------|-------|--------|---------|
| Cognitive Mill | Raw information | Understanding | Learn how AI works |
| Intelligence Ranch | Agents | Trained models | Train and breed AI |
| Sitka Sound | Agents | Emergent behavior | Study multi-agent systems |
| Digital Twins | Models | Real-world deployments | Apply knowledge |

### Biological Agent Mapping

AI agents are mapped to biological entities for intuitive understanding:

| Biological | AI Agent | StudyLoG | DMLoG |
|------------|----------|----------|--------|
| Zooplankton | Token | Processing | Dialogue parsing |
| Herring | Vector Swarm | Boids sim | Horde combat |
| Deckhand | SLM + LoRA | Quick checks | Fast NPCs |
| Captain | Director Agent | Tutorial guide | Party leader |
| Whale | Orchestrator | Multi-agent coord | Dungeon Master |
| Fleet | A2A Network | Agent ecosystem | Faction system |
| Dog | LoRA Adapter | Fine-tuning | Character personalities |

---

## Component Deep Dives

### Gateway Worker

Single entry point for all API requests:

```typescript
// Middleware chain
Request → CORS → Logging → Metrics → Auth → Rate Limit → Compression → Response
```

**Key Features:**
- JWT authentication
- Per-user rate limiting
- Service account support
- Response compression (gzip, brotli)
- Request metrics

### Session Worker

Manages learning session lifecycle:

```typescript
Session Lifecycle: Start → Phase Updates → Attempts → End → Stats
```

**Phases:**
1. **Exploration** - Initial discovery
2. **Learning** - Active learning
3. **Practice** - Application
4. **Assessment** - Testing
5. **Reflection** - Review
6. **Complete** - Finished

### Memory Worker

Six-tier hierarchical memory system:

```
┌─────────────────────────────────────────────────────────┐
│                   PROCEDURAL (6)                       │
│              Skills and abilities                       │
├─────────────────────────────────────────────────────────┤
│                   SEMANTIC (5)                          │
│              Extracted concepts/facts                   │
├─────────────────────────────────────────────────────────┤
│                  EPISODIC (4)                           │
│               Event timeline                           │
├─────────────────────────────────────────────────────────┤
│                  LONG-TERM (3)                         │
│              Persistent knowledge                       │
├─────────────────────────────────────────────────────────┤
│                 SHORT-TERM (2)                         │
│              Recent session data                        │
├─────────────────────────────────────────────────────────┤
│                  WORKING (1)                           │
│              Current context (seconds)                  │
└─────────────────────────────────────────────────────────┘
```

**Consolidation Flow:**
- Working → Short-term: 30s inactivity
- Short-term → Long-term: Repeated access
- Long-term → Episodic: Tagged as episode
- Episodic → Semantic: Pattern detection
- Repeated action → Procedural: 10+ repetitions

### Escalation Worker

Three-tier decision routing:

```
                    ┌─────────────────────────────────────┐
                    │         Decision Context            │
                    │  (stakes, novelty, urgency, etc.)   │
                    └─────────────────┬───────────────────┘
                                      │
                        ┌─────────────┼─────────────┐
                        ▼             ▼             ▼
                   ┌─────────┐  ┌─────────┐  ┌─────────┐
                   │   BOT   │  │  BRAIN  │  │  HUMAN  │
                   │   Tier  │  │  Tier   │  │  Tier   │
                   │ (Free)  │  │ (Cheap) │  │ (Full)  │
                   └────┬────┘  └────┬────┘  └────┬────┘
                        │            │            │
                        └────────────┼────────────┘
                                     ▼
                               Decision Result
```

**Routing Factors:**
- **Stakes**: High stakes → HUMAN
- **Novelty**: New situations → Escalate
- **Urgency**: Time-critical → Fastest appropriate
- **Progress**: Beginners → More support
- **Failures**: Stuck students → Escalate

---

## Data Flows

### Learning Session Flow

```
1. User starts session
   ↓
2. Session worker creates session record
   ↓
3. Escalation worker determines assistance level
   ↓
4. AI response generated (BOT/BRAIN/HUMAN)
   ↓
5. User attempts activity
   ↓
6. Outcome recorded
   ↓
7. Memory consolidated
   ↓
8. XP awarded
   ↓
9. Session phase updated
   ↓
10. Repeat until session complete
```

### Decision Routing Flow

```
1. Request arrives
   ↓
2. Context analyzed (stakes, novelty, urgency)
   ↓
3. Thresholds checked (student-specific, phase-specific)
   ↓
4. Tier selected (BOT/BRAIN/HUMAN)
   ↓
5. Decision executed
   ↓
6. Outcome recorded
   ↓
7. Thresholds adjusted (learning)
   ↓
8. Cost calculated
```

---

## Technology Stack

| Layer | Technology | Purpose |
|-------|------------|---------|
| **Frontend** | Theia, React, React Native | User interface |
| **Backend** | TypeScript, Go, Rust | API and services |
| **Runtime** | Cloudflare Workers | Edge computing |
| **Database** | D1 (SQLite), KV, Vectorize | Data storage |
| **Storage** | R2 | Object storage |
| **AI** | OpenAI, Anthropic, Zhipu, DeepSeek | LLM providers |
| **3D** | Godot Engine | Visualization |
| **Infrastructure** | Terraform, Docker | IaC and containers |

---

## Scalability

### Horizontal Scaling

- **Workers**: Auto-scale with Cloudflare
- **Database**: D1 replication planned
- **Cache**: KV edge replication

### Performance Optimizations

- **Rust Wasm**: 10-50x faster embeddings
- **HNSW Index**: 100-1000x vector search
- **Go Native**: 2-3x faster routing
- **Smart Batching**: 50-90% cost savings

---

## Security

### Authentication

- JWT tokens with refresh
- Service account signatures
- OAuth integration (Google, GitHub, Discord)

### Authorization

- Role-based access control
- Resource-level permissions
- API key support

### Data Protection

- Encryption at rest (D1, R2)
- Encryption in transit (TLS 1.3)
- PII data minimization

---

## Monitoring

### Metrics Collection

- Request rate and latency
- Error rate by type
- Worker health status
- Cost tracking by tier

### Logging

- Structured JSON logs
- Log levels: DEBUG, INFO, WARN, ERROR
- Trace ID for request correlation

### Alerts

- Error rate thresholds
- Latency SLA breaches
- Cost budget alerts
- Worker down detection

---

## See Also

- [Platform Summary](../PLATFORM_SUMMARY.md)
- [Deployment Guide](../DEPLOYMENT_GUIDE.md)
- [Performance Optimization](../PERFORMANCE_OPTIMIZATION_PLAN.md)

---

*Last updated: 2026-01-11*
