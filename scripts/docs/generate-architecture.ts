/**
 * Architecture Diagram Generator
 *
 * Generates Mermaid diagrams for the SuperInstance.AI system architecture.
 * Creates flowcharts, sequence diagrams, class diagrams, state machines, and ER diagrams.
 *
 * Usage:
 *   pnpm tsx scripts/docs/generate-architecture.ts
 *   pnpm tsx scripts/docs/generate-architecture.ts --diagram system-overview
 *   pnpm tsx scripts/docs/generate-architecture.ts --format svg
 */

import { existsSync, writeFileSync, mkdirSync, readFileSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath } from 'url';
import { execSync } from 'child_process';

const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);
const ROOT_DIR = join(__dirname, '../..');
const OUTPUT_DIR = join(ROOT_DIR, 'docs/architecture/diagrams');

// ============================================================================
// Types
// ============================================================================

interface DiagramConfig {
  name: string;
  title: string;
  type: 'flowchart' | 'sequenceDiagram' | 'classDiagram' | 'stateDiagram' | 'erDiagram' | 'gitGraph';
  mermaid: string;
}

interface GenerateOptions {
  diagram?: string;
  format?: 'md' | 'svg' | 'png' | 'all';
  render?: boolean;
  verbose?: boolean;
}

// ============================================================================
// Diagram Definitions
// ============================================================================

const DIAGRAMS: DiagramConfig[] = [
  // System Overview
  {
    name: 'system-overview',
    title: 'SuperInstance.AI System Overview',
    type: 'flowchart',
    mermaid: `flowchart TD
    subgraph Frontend["Frontend Layer"]
        T[Theia IDE]
        M[Mobile App]
        W[Web App]
    end

    subgraph Gateway["API Gateway"]
        GW[Gateway Worker]
        AUTH[Authentication]
        RL[Rate Limiting]
        CORS[CORS Handler]
    end

    subgraph Workers["Backend Workers"]
        SW[Session Worker]
        MW[Memory Worker]
        EW[Escalation Worker]
        TW[Training Worker]
        AW[Agent Director]
        GW3[Godot Worker]
        BW[Bazaar Worker]
    end

    subgraph Data["Data Layer"]
        D1[D1 Database]
        KV[KV Cache]
        R2[R2 Storage]
        V[Vectorize Index]
    end

    subgraph AI["AI Services"]
        WAI[Workers AI]
        OAI[OpenAI]
        ANT[Anthropic]
        ZHI[Zhipu]
        LOC[Local GPU]
    end

    T -->|HTTPS| GW
    M -->|HTTPS| GW
    W -->|HTTPS| GW

    GW --> AUTH
    AUTH --> RL
    RL --> CORS

    GW --> SW
    GW --> MW
    GW --> EW
    GW --> TW
    GW --> AW
    GW --> GW3
    GW --> BW

    SW --> D1
    SW --> KV
    MW --> D1
    MW --> V
    MW --> KV
    EW --> D1
    EW --> KV
    TW --> R2
    AW --> WAI
    GW3 --> R2

    WAI --> OAI
    WAI --> ANT
    WAI --> ZHI
    WAI --> LOC

    classDef frontend fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef gateway fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef workers fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef data fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px
    classDef ai fill:#fce4ec,stroke:#880e4f,stroke-width:2px

    class T,M,W frontend
    class GW,AUTH,RL,CORS gateway
    class SW,MW,EW,TW,AW,GW3,BW workers
    class D1,KV,R2,V data
    class WAI,OAI,ANT,ZHI,LOC ai`,
  },

  // Worker Architecture
  {
    name: 'worker-architecture',
    title: 'Cloudflare Worker Architecture',
    type: 'flowchart',
    mermaid: `flowchart LR
    subgraph Worker["Cloudflare Worker"]
        IN[Incoming Request]
        MW[Middleware Chain]
        R[Router]
        H[Handlers]
        S[Services]
        OUT[Response]
    end

    subgraph Middleware["Middleware"]
        CORS1[CORS]
        LOG[Logging]
        MET[Metrics]
        AUTH[Authentication]
        RATE[Rate Limiting]
    end

    subgraph Services["Service Layer"]
        D1S[D1 Service]
        KVS[KV Service]
        R2S[R2 Service]
        VECS[Vectorize Service]
    end

    IN --> MW
    MW --> CORS1
    CORS1 --> LOG
    LOG --> MET
    MET --> AUTH
    AUTH --> RATE
    RATE --> R

    R --> H
    H --> S

    S --> D1S
    S --> KVS
    S --> R2S
    S --> VECS

    H --> OUT
    OUT -.->|Error| ERR[Error Handler]

    classDef input fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef mw fill:#fff8e1,stroke:#ff8f00,stroke-width:2px
    classDef handler fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef svc fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef output fill:#fce4ec,stroke:#c2185b,stroke-width:2px
    classDef error fill:#ffebee,stroke:#c62828,stroke-width:2px

    class IN input
    class CORS1,LOG,MET,AUTH,RATE mw
    class R,H handler
    class D1S,KVS,R2S,VECS svc
    class OUT output
    class ERR error`,
  },

  // Data Flow
  {
    name: 'data-flow',
    title: 'System Data Flow',
    type: 'flowchart',
    mermaid: `flowchart LR
    subgraph Input["User Input"]
        ACT[User Action]
        REQ[API Request]
    end

    subgraph Processing["Processing"]
        GW[Gateway]
        ROUT[Router]
        AUTH[Auth Check]
        ESC[Escalation]
        AGT[Agent Orchestration]
    end

    subgraph Memory["Memory System"]
        WM[Working Memory]
        EM[Episodic Memory]
        SM[Semantic Memory]
        PM[Procedural Memory]
    end

    subgraph Storage["Persistence"]
        D1[(D1 DB)]
        KV[(KV Cache)]
        R2[(R2 Storage)]
        VEC[(Vectorize)]
    end

    subgraph Output["Response"]
        RES[API Response]
        UI[UI Update]
        NOT[Notification]
    end

    ACT --> REQ
    REQ --> GW
    GW --> AUTH
    AUTH --> ROUT
    ROUT --> ESC
    ESC --> AGT

    AGT --> WM
    WM --> EM
    EM --> SM
    SM --> PM

    WM <-->|Cache| KV
    EM <-->|Store| D1
    SM <-->|Index| VEC
    PM <-->|Assets| R2

    AGT --> RES
    RES --> UI
    RES --> NOT

    classDef input fill:#e3f2fd,stroke:#1565c0,stroke-width:2px
    classDef proc fill:#fff8e1,stroke:#ff8f00,stroke-width:2px
    classDef mem fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef store fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef out fill:#fce4ec,stroke:#c2185b,stroke-width:2px

    class ACT,REQ input
    class GW,ROUT,AUTH,ESC,AGT proc
    class WM,EM,SM,PM mem
    class D1,KV,R2,VEC store
    class RES,UI,NOT out`,
  },

  // Deployment Architecture
  {
    name: 'deployment',
    title: 'Deployment Architecture',
    type: 'flowchart',
    mermaid: `flowchart TD
    subgraph Edge["Cloudflare Edge Network"]
        POP1[PoP: US-East]
        POP2[PoP: US-West]
        POP3[PoP: Europe]
        POP4[PoP: Asia]
    end

    subgraph Workers["Workers Deployed"]
        GW[Gateway Worker]
        SW[Session Worker]
        MW[Memory Worker]
        EW[Escalation Worker]
        TW[Training Worker]
        AW[Agent Worker]
    end

    subgraph Data["Data Services"]
        D1N[(D1 Primary)]
        D1R[(D1 Replica)]
        KVN[(KV Global)]
        R2N[(R2 Storage)]
        VECN[(Vectorize Index)]
    end

    subgraph Frontend["Frontend Hosting"]
        PAGES[Cloudflare Pages]
        ASSETS[Static Assets]
    end

    subgraph DNS["DNS & Routing"]
        DNS1[api.superinstance.ai]
        DNS2[app.superinstance.ai]
        DNS3[*.workers.superinstance.ai]
    end

    USER[Global Users] --> DNS1
    USER --> DNS2
    USER --> DNS3

    DNS1 --> POP1
    DNS1 --> POP2
    DNS1 --> POP3
    DNS1 --> POP4

    POP1 --> GW
    POP2 --> GW
    POP3 --> GW
    POP4 --> GW

    GW --> SW
    GW --> MW
    GW --> EW
    GW --> TW
    GW --> AW

    SW --> D1N
    SW --> D1R
    MW --> VECN
    MW --> KVN
    TW --> R2N

    DNS2 --> PAGES
    PAGES --> ASSETS

    D1N -.->|Replicate| D1R

    classDef edge fill:#e1f5fe,stroke:#0277bd,stroke-width:2px
    classDef worker fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef data fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef front fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef dns fill:#ffebee,stroke:#c62828,stroke-width:2px

    class POP1,POP2,POP3,POP4 edge
    class GW,SW,MW,EW,TW,AW worker
    class D1N,D1R,KVN,R2N,VECN data
    class PAGES,ASSETS front
    class DNS1,DNS2,DNS3 dns`,
  },

  // Session Lifecycle Sequence
  {
    name: 'sequence-session',
    title: 'Session Lifecycle Sequence Diagram',
    type: 'sequenceDiagram',
    mermaid: `sequenceDiagram
    actor U as User
    participant T as Theia IDE
    participant G as Gateway
    participant S as Session Worker
    participant D as D1 Database
    participant K as KV Cache

    U->>T: Start Session
    T->>G: POST /api/session
    G->>S: Forward request
    S->>D: Create session record
    D-->>S: Session created
    S->>K: Cache session data
    S-->>G: Session response
    G-->>T: Return session
    T-->>U: Display session

    loop Session Active
        U->>T: Perform action
        T->>G: POST /api/session/:id/update
        G->>S: Update session
        S->>D: Persist update
        S->>K: Update cache
        S-->>G: Updated session
        G-->>T: Return update
        T-->>U: Update UI
    end

    U->>T: End Session
    T->>G: DELETE /api/session/:id
    G->>S: Close session
    S->>D: Mark as closed
    S->>K: Invalidate cache
    S-->>G: Session closed
    G-->>T: Confirm close
    T-->>U: Return to home`,
  },

  // Escalation Flow Sequence
  {
    name: 'sequence-escalation',
    title: 'Escalation Flow Sequence Diagram',
    type: 'sequenceDiagram',
    mermaid: `sequenceDiagram
    actor U as User
    participant T as Theia IDE
    participant G as Gateway
    participant E as Escalation Worker
    participant DB as D1 Database
    participant AI as AI Service

    U->>T: Request help
    T->>G: POST /api/escalation/route
    G->>E: Route decision
    E->>DB: Get student stats
    DB-->>E: Stats data

    alt High Confidence + Low Stakes
        E-->>G: Route to BOT
        G-->>T: Use automated response
        T-->>U: Show quick answer
    else Low Confidence + High Stakes
        E-->>G: Route to HUMAN
        G-->>T: Request human help
        T-->>U: Connect to tutor
    else Medium Confidence
        E->>AI: Get BRAIN response
        AI-->>E: AI response
        E-->>G: Route to BRAIN
        G-->>T: Use AI response
        T-->>U: Show AI answer
    end

    U->>T: Rate outcome
    T->>G: POST /api/escalation/outcome
    G->>E: Record outcome
    E->>DB: Update thresholds
    E-->>G: Outcome recorded
    G-->>T: Confirmation
    T-->>U: Thank you`,
  },

  // Memory Consolidation Sequence
  {
    name: 'sequence-memory',
    title: 'Memory Consolidation Sequence Diagram',
    type: 'sequenceDiagram',
    mermaid: `sequenceDiagram
    participant S as Session Worker
    participant M as Memory Worker
    participant WM as Working Memory
    participant EM as Episodic Memory
    participant SM as Semantic Memory
    participant PM as Procedural Memory
    participant V as Vectorize

    Note over S,M: Session Active
    S->>WM: Store working memory
    WM-->>S: Stored in KV

    Note over S,M: Session Ends
    S->>M: Trigger consolidation
    M->>EM: Get episodic memories
    EM-->>M: Return memories

    par Cluster similar memories
        M->>V: Vector similarity search
        V-->>M: Similarity scores
    and Analyze patterns
        M->>M: Pattern recognition
    end

    M->>SM: Extract semantic knowledge
    SM-->>M: Semantic nodes created
    M->>PM: Extract procedural patterns
    PM-->>M: Procedural rules created

    M->>EM: Mark consolidated
    M-->>S: Consolidation complete

    Note over S,M: Cross-Product Access
    S->>M: Query memory (different product)
    M->>SM: Search semantic memory
    SM-->>M: Transferable knowledge
    M-->>S: Return cross-product memory`,
  },

  // Class Hierarchy
  {
    name: 'class-hierarchy',
    title: 'Core Class Hierarchy',
    type: 'classDiagram',
    mermaid: `classDiagram
    class Worker {
        <<abstract>>
        +env: Env
        +fetch(request: Request): Response
        +scheduled(event: ScheduledEvent): void
    }

    class SessionWorker {
        +sessionRoutes()
        +sessionWebSocket()
        +handleSessionCreate()
        +handleSessionUpdate()
    }

    class MemoryWorker {
        +memoryRoutes()
        +consolidateMemories()
        +searchMemories()
        +storeMemory()
    }

    class EscalationWorker {
        +escalationRoutes()
        +routeDecision()
        +escalateDecision()
        +recordOutcome()
    }

    class TrainingWorker {
        +trainingRoutes()
        +recordTraining()
        +exportData()
        +assessQuality()
    }

    class AgentDirector {
        +orchestrate()
        +coordinateAgents()
        +handleAgentResponse()
    }

    Worker <|-- SessionWorker
    Worker <|-- MemoryWorker
    Worker <|-- EscalationWorker
    Worker <|-- TrainingWorker
    Worker <|-- AgentDirector

    class Session {
        +sessionId: string
        +userId: string
        +productId: string
        +phase: Phase
        +status: Status
        +metadata: Record
        +create()
        +update()
        +close()
    }

    class Memory {
        +memoryId: string
        +tier: MemoryTier
        +content: unknown
        +importance: number
        +embedding: number[]
        +store()
        +retrieve()
        +consolidate()
    }

    class Decision {
        +decisionId: string
        +source: DecisionSource
        +confidence: number
        +context: DecisionContext
        +execute()
        +escalate()
    }

    class Agent {
        <<abstract>>
        +agentId: string
        +type: AgentType
        +config: AgentConfig
        +execute()
        +observe()
    }

    class BotAgent {
        +execute()
        +quickResponse()
    }

    class BrainAgent {
        +execute()
        +deepThink()
    }

    Agent <|-- BotAgent
    Agent <|-- BrainAgent`,
  },

  // Session State Machine
  {
    name: 'state-machine',
    title: 'Session State Machine',
    type: 'stateDiagram',
    mermaid: `stateDiagram-v2
    [*] --> Initializing: User starts session

    Initializing --> Active: Session created
    Initializing --> Failed: Creation error

    Active --> Paused: User pauses
    Active --> Consolidating: Session ends
    Active --> Failed: Critical error

    Paused --> Active: User resumes
    Paused --> Consolidating: Timeout

    Consolidating --> Consolidated: Memories consolidated
    Consolidating --> PartialConsolidation: Partial failure

    Consolidated --> Closed: Archive complete
    PartialConsolidation --> Closed: Archive with warnings

    Closed --> [*]

    Failed --> [*]: Cleanup

    note right of Active
        User can interact
        Memory active
        Metrics collected
    end note

    note right of Consolidating
        Episodic → Semantic
        Episodic → Procedural
        Vector re-embedding
    end note`,
  },

  // Database Entity Relationships
  {
    name: 'er-diagram',
    title: 'Database Entity Relationships',
    type: 'erDiagram',
    mermaid: `erDiagram
    SESSION ||--o{ MEMORY : stores
    SESSION ||--o{ DECISION : records
    SESSION ||--o{ OUTCOME : tracks
    STUDENT ||--o{ SESSION : has
    STUDENT ||--o{ DECISION : makes
    STUDENT ||--o{ THRESHOLD : configures

    SESSION {
        string sessionId PK
        string studentId FK
        string productId
        string phase
        string status
        timestamp startedAt
        timestamp updatedAt
        json metadata
    }

    MEMORY {
        string memoryId PK
        string sessionId FK
        string tier
        json content
        float importance
        vector embedding
        timestamp createdAt
        timestamp accessedAt
        int accessCount
    }

    DECISION {
        string decisionId PK
        string sessionId FK
        string studentId FK
        string source
        string reason
        float confidenceRequired
        int stakes
        int timeBudgetMs
        timestamp createdAt
    }

    OUTCOME {
        string outcomeId PK
        string decisionId FK
        bool success
        json details
        timestamp recordedAt
    }

    STUDENT {
        string studentId PK
        string email
        json preferences
        timestamp createdAt
        timestamp lastActive
    }

    THRESHOLD {
        string studentId PK
        float botMinConfidence
        float brainMinConfidence
        float highStakesThreshold
        int urgentTimeMs
        string learningPhase
        timestamp updatedAt
    }`,
  },

  // Biological Agent Mapping
  {
    name: 'biological-agents',
    title: 'Biological Agent Mapping',
    type: 'flowchart',
    mermaid: `flowchart TD
    subgraph Biological["Biological Hierarchy"]
        ZO[Zooplankton]
        HE[Herring]
        DE[Deckhand]
        CA[Captain]
        WH[Whale]
        FL[Fleet]
        DO[Dog]
    end

    subgraph AI["AI Architecture"]
        TO[Token]
        VS[Vector Swarm]
        SL[SLM + LoRA]
        DI[Director Agent]
        OR[Orchestrator]
        A2A[A2A Network]
        LO[LoRA Adapter]
    end

    subgraph StudyLoG["StudyLoG.AI"]
        SM[Mill Processing]
        BO[Boids Sim]
        QC[Quick Checks]
        TG[Tutorial Guide]
        MA[Multi-Agent Coord]
        AE[Agent Ecosystem]
        FT[Fine-Tuning]
    end

    subgraph DMLoG["DMLoG.AI"]
        DP[Dialogue Parsing]
        HC[Horde Combat]
        FN[Fast NPCs]
        PL[Party Leader]
        DM[Dungeon Master]
        FS[Faction System]
        CP[Character Personalities]
    end

    ZO --> TO
    HE --> VS
    DE --> SL
    CA --> DI
    WH --> OR
    FL --> A2A
    DO --> LO

    TO --> SM
    TO --> DP
    VS --> BO
    VS --> HC
    SL --> QC
    SL --> FN
    DI --> TG
    DI --> PL
    OR --> MA
    OR --> DM
    A2A --> AE
    A2A --> FS
    LO --> FT
    LO --> CP

    classDef bio fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef ai fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef study fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px
    classDef dm fill:#fff3e0,stroke:#e65100,stroke-width:2px

    class ZO,HE,DE,CA,WH,FL,DO bio
    class TO,VS,SL,DI,OR,A2A,LO ai
    class SM,BO,QC,TG,MA,AE,FT study
    class DP,HC,FN,PL,DM,FS,CP dm`,
  },

  // Product Integration
  {
    name: 'product-integration',
    title: 'Product Integration Architecture',
    type: 'flowchart',
    mermaid: `flowchart TD
    subgraph Platform["SuperInstance.AI Platform"]
        GW[API Gateway]
        SM[Session Manager]
        MM[Memory System]
        EE[Escalation Engine]
        TC[Training Collector]
        AO[Agent Orchestrator]
    end

    subgraph StudyLoG["StudyLoG.AI"]
        FE1[Theia IDE - StudyLoG]
        WS1[Workspace Widget]
        AS[Agent Chat]
        ME[Mill Editor]
    end

    subgraph DMLoG["DMLoG.AI"]
        FE2[Theia IDE - DMLoG]
        BM[Battle Map]
        NC[NPC Panel]
        WT[World Builder]
    end

    subgraph Future["Future Products"]
        FE3[MakerLoG.AI]
        FE4[FishingLoG.AI]
        FE5[ActiveLoG.AI]
    end

    subgraph Mobile["Mobile Apps"]
        MA1[StudyLoG Mobile]
        MA2[DMLoG Mobile]
    end

    FE1 --> GW
    FE2 --> GW
    FE3 --> GW
    FE4 --> GW
    FE5 --> GW
    MA1 --> GW
    MA2 --> GW

    GW --> SM
    GW --> MM
    GW --> EE
    GW --> TC
    GW --> AO

    SM <-->|Cross-Product| MM
    EE <-->|Shared| TC
    AO <-->|Uses| MM

    classDef platform fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef product fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef future fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef mobile fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px

    class GW,SM,MM,EE,TC,AO platform
    class FE1,FE2,WS1,AS,ME,BM,NC,WT product
    class FE3,FE4,FE5 future
    class MA1,MA2 mobile`,
  },

  // Godot Integration
  {
    name: 'godot-integration',
    title: 'Godot Integration Architecture',
    type: 'flowchart',
    mermaid: `flowchart TD
    subgraph Theia["Theia IDE"]
        GP[Godot Panel]
        WS[WebSocket Client]
    end

    subgraph Gateway["Backend Gateway"]
        GW[API Gateway]
        WS2[WebSocket Server]
    end

    subgraph GodotWorker["Godot Worker"]
        PG[Project Generator]
        AS[Asset Service]
        WS3[Godot Bridge]
    end

    subgraph Godot["Godot Engine"]
        WS4[WebSocket Server]
        SCN[Scene Manager]
        AST[Asset Loader]
        SIG[Signal Handler]
    end

    subgraph Storage["Storage"]
        R2[(R2 Assets)]
        D1[(D1 Projects)]
    end

    GP -->|Commands| WS
    WS -->|WS Messages| GW
    GW --> WS2
    WS2 -->|Forward| WS3
    WS3 -->|Commands| WS4
    WS4 --> SIG
    SIG --> SCN
    SIG --> AST

    SCN -->|State Updates| WS4
    WS4 -->|WS Messages| WS3
    WS3 -->|Response| WS2
    WS2 --> WS
    WS --> GP

    PG --> D1
    AS --> R2
    AST --> AS

    classDef theia fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef gw fill:#fff3e0,stroke:#e65100,stroke-width:2px
    classDef worker fill:#f3e5f5,stroke:#4a148c,stroke-width:2px
    classDef godot fill:#e8f5e9,stroke:#1b5e20,stroke-width:2px
    classDef storage fill:#fce4ec,stroke:#880e4f,stroke-width:2px

    class GP,WS theia
    class GW,WS2 gw
    class PG,AS,WS3 worker
    class WS4,SCN,AST,SIG godot
    class R2,D1 storage`,
  },

  // CI/CD Pipeline
  {
    name: 'ci-cd-pipeline',
    title: 'CI/CD Pipeline',
    type: 'flowchart',
    mermaid: `flowchart TD
    subgraph Trigger["Trigger"]
        PR[Pull Request]
        PUSH[Push to Main]
        REL[Release Tag]
    end

    subgraph CI["Continuous Integration"]
        LINT[Linting]
        TYPE[Type Check]
        TEST[Unit Tests]
        INT[Integration Tests]
        BUILD[Build]
    end

    subgraph CD["Continuous Deployment"]
        DEV[Dev Deploy]
        STAGE[Staging Deploy]
        PROD[Production Deploy]
    end

    subgraph Environments["Environments"]
        DEV2[Development]
        STAGE2[Staging]
        PROD2[Production]
    end

    subgraph Monitoring["Monitoring"]
        HC[Health Checks]
        MET[Metrics Collection]
        ALERT[Alerting]
    end

    PR --> LINT
    PUSH --> LINT
    REL --> LINT

    LINT --> TYPE
    TYPE --> TEST
    TEST --> INT
    INT --> BUILD

    BUILD --> DEV
    DEV --> DEV2

    PUSH -->|Merge to Main| STAGE
    STAGE --> STAGE2

    REL -->|Manual Approval| PROD
    PROD --> PROD2

    DEV2 --> HC
    STAGE2 --> HC
    PROD2 --> HC

    HC --> MET
    MET --> ALERT

    classDef trig fill:#e1f5fe,stroke:#01579b,stroke-width:2px
    classDef ci fill:#fff8e1,stroke:#ff8f00,stroke-width:2px
    classDef cd fill:#f3e5f5,stroke:#7b1fa2,stroke-width:2px
    classDef env fill:#e8f5e9,stroke:#2e7d32,stroke-width:2px
    classDef mon fill:#fce4ec,stroke:#c2185b,stroke-width:2px

    class PR,PUSH,REL trig
    class LINT,TYPE,TEST,INT,BUILD ci
    class DEV,STAGE,PROD cd
    class DEV2,STAGE2,PROD2 env
    class HC,MET,ALERT mon`,
  },
];

// ============================================================================
// Utilities
// ============================================================================

function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true });
  }
}

function log(message: string): void {
  console.log(message);
}

function logStep(step: string): void {
  console.log(`\x1b[36m${step}\x1b[0m`);
}

function logSuccess(message: string): void {
  console.log(`\x1b[32m✓ ${message}\x1b[0m`);
}

function logError(message: string): void {
  console.error(`\x1b[31m✗ ${message}\x1b[0m`);
}

// ============================================================================
// Markdown Generation
// ============================================================================

function generateMarkdown(diagram: DiagramConfig): string {
  return `# ${diagram.title}

\`\`\`mermaid
${diagram.mermaid}
\`\`\`

---
*Generated by SuperInstance.AI Architecture Diagram Generator*
`;
}

// ============================================================================
// Rendering
// ============================================================================

async function renderDiagram(
  diagram: DiagramConfig,
  format: 'svg' | 'png',
  outputPath: string
): Promise<boolean> {
  try {
    // Check if mmdc (Mermaid CLI) is available
    const mmdcPath = join(ROOT_DIR, 'node_modules', '.bin', 'mmdc');
    const hasMmdc = existsSync(mmdcPath) || existsSync(mmdcPath + '.cmd');

    if (!hasMmdc) {
      log('Mermaid CLI not found. Skipping render.');
      log('Install with: npm install -g @mermaid-js/mermaid-cli');
      return false;
    }

    // Create temporary mermaid file
    const tempMmdPath = join(OUTPUT_DIR, `.${diagram.name}.mmd`);
    writeFileSync(tempMmdPath, diagram.mermaid, 'utf-8');

    const outputFilePath = join(outputPath, `${diagram.name}.${format}`);
    const cmd = `"${mmdcPath}" -i "${tempMmdPath}" -o "${outputFilePath}" -b transparent`;

    execSync(cmd, { cwd: ROOT_DIR });

    // Clean up temp file
    const fs = await import('fs/promises');
    await fs.unlink(tempMmdPath);

    return true;
  } catch (error) {
    logError(`Failed to render ${diagram.name}: ${error}`);
    return false;
  }
}

// ============================================================================
// CLI Parsing
// ============================================================================

function parseArgs(args: string[]): GenerateOptions {
  const options: GenerateOptions = { format: 'all' };

  for (const arg of args) {
    switch (arg) {
      case '--diagram':
      case '-d':
        const idx = args.indexOf(arg);
        if (idx + 1 < args.length) {
          options.diagram = args[idx + 1];
        }
        break;
      case '--format':
      case '-f':
        const fidx = args.indexOf(arg);
        if (fidx + 1 < args.length) {
          options.format = args[fidx + 1] as 'md' | 'svg' | 'png' | 'all';
        }
        break;
      case '--render':
      case '-r':
        options.render = true;
        break;
      case '--verbose':
      case '-v':
        options.verbose = true;
        break;
    }
  }

  return options;
}

// ============================================================================
// Index Generation
// ============================================================================

function generateIndex(): string {
  let content = `# Architecture Diagrams

This directory contains auto-generated Mermaid diagrams for the SuperInstance.AI system architecture.

## Diagrams

| Diagram | Type | Description |
|---------|------|-------------|
`;

  for (const diagram of DIAGRAMS) {
    content += `| [${diagram.title}](${diagram.name}.md) | ${diagram.type} | ${diagram.name} |\n`;
  }

  content += `
## Viewing

Diagrams are rendered as Markdown with Mermaid code blocks. They can be viewed:

- **GitHub/GitLab**: Automatically rendered in markdown files
- **VS Code**: Install the Mermaid Preview extension
- **Online**: Paste code into [Mermaid Live Editor](https://mermaid.live)
- **CLI**: Render to SVG/PNG using \`--render\` flag

## Rendering

To render diagrams as images:

\`\`\`bash
pnpm tsx scripts/docs/generate-architecture.ts --render
\`\`\`

To render specific format:

\`\`\`bash
pnpm tsx scripts/docs/generate-architecture.ts --render --format svg
pnpm tsx scripts/docs/generate-architecture.ts --render --format png
\`\`\`

## Regenerating

To regenerate all diagrams:

\`\`\`bash
pnpm docs:generate:architecture
\`\`\`

To generate a specific diagram:

\`\`\`bash
pnpm tsx scripts/docs/generate-architecture.ts --diagram system-overview
\`\`\`

---

*Generated on ${new Date().toISOString()}*
`;

  return content;
}

// ============================================================================
// Main
// ============================================================================

async function main(): Promise<void> {
  const args = process.argv.slice(2);
  const options = parseArgs(args);

  console.log('\x1b[1m\x1b[36mSuperInstance.AI Architecture Diagram Generator\x1b[0m\n');

  ensureDir(OUTPUT_DIR);

  const diagramsToGenerate = options.diagram
    ? DIAGRAMS.filter((d) => d.name === options.diagram)
    : DIAGRAMS;

  if (diagramsToGenerate.length === 0) {
    logError(`Diagram '${options.diagram}' not found`);
    log('Available diagrams:');
    for (const d of DIAGRAMS) {
      log(`  - ${d.name}`);
    }
    process.exit(1);
  }

  let generated = 0;

  for (const diagram of diagramsToGenerate) {
    logStep(`Generating ${diagram.title}...`);

    // Generate markdown
    const mdPath = join(OUTPUT_DIR, `${diagram.name}.md`);
    writeFileSync(mdPath, generateMarkdown(diagram), 'utf-8');
    logSuccess(`Generated ${mdPath}`);

    // Render if requested
    if (options.render && (options.format === 'svg' || options.format === 'all' || options.format === 'png')) {
      if (options.format === 'svg' || options.format === 'all') {
        const success = await renderDiagram(diagram, 'svg', OUTPUT_DIR);
        if (success) {
          logSuccess(`Rendered ${diagram.name}.svg`);
        }
      }
      if (options.format === 'png' || options.format === 'all') {
        const success = await renderDiagram(diagram, 'png', OUTPUT_DIR);
        if (success) {
          logSuccess(`Rendered ${diagram.name}.png`);
        }
      }
    }

    generated++;
  }

  // Generate index
  logStep('\nGenerating index...');
  const indexPath = join(OUTPUT_DIR, 'README.md');
  writeFileSync(indexPath, generateIndex(), 'utf-8');
  logSuccess(`Generated ${indexPath}`);

  console.log('\n' + '='.repeat(50));
  logStep('Summary');
  log(`Diagrams generated: ${generated}`);
  log(`Output directory: ${OUTPUT_DIR}`);
  console.log('='.repeat(50));
}

main().catch((error) => {
  logError(`Generation failed: ${error.message}`);
  process.exit(1);
});
