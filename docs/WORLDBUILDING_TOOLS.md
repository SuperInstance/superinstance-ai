# World-Building Tools Integration

## SuperInstance Tools for Spec-Driven World Building

### Murmur
**Repository:** https://github.com/SuperInstance/Murmur

Self-populating TensorDB wiki and bulletin board for knowledge management.

**Features:**
- **Self-Populating Wiki** - Automatically organizes information
- **Bulletin Board** - Community-driven updates
- **Knowledge Graph** - TensorDB-powered connections
- **Real-time Updates** - Live event streaming

**Tech Stack:**
- Next.js 15
- React 19
- TypeScript 5
- Tailwind CSS 4
- @superinstance/knowledge-tensor

**Quick Start:**
```bash
git clone https://github.com/SuperInstance/Murmur.git
cd Murmur
pnpm install
pnpm dev
# Visit http://localhost:3004
```

### Integration with StudyLoG.AI

#### 1. Knowledge Management Layer

Murmur provides the semantic knowledge layer that powers:

**Cognitive Mill (StudyLoG):**
- Concept definitions and explanations
- Tutorial progressions and dependencies
- Student-generated knowledge artifacts
- Community Q&A and discussions

**DMLoG:**
- Campaign lore and world history
- NPC backstories and relationships
- Location descriptions with semantic links
- House rules and homebrew content

#### 2. TensorDB Integration

The `@superinstance/knowledge-tensor` package enables:

```typescript
import { KnowledgeTensor, TensorNode } from '@superinstance/knowledge-tensor';

// Create semantic connections between concepts
const millConcept = new TensorNode({
  id: 'neural_network',
  type: 'concept',
  content: 'A computing system inspired by biological neural networks',
  embeddings: /* AI-generated vector */,
  metadata: {
    stage: 'cognitive_mill',
    difficulty: 3,
    prerequisites: ['layers', 'activation_functions']
  }
});

// Auto-connect related concepts
await tensorDb.connect(millConcept, {
  semantic: true,
  strength: 'strong'
});
```

#### 3. Real-Time World Updates

```typescript
// Murmur bulletin board for live world events
import { MurmurClient } from '@superinstance/murmur-sdk';

const murmur = new MurmurClient({
  url: 'http://localhost:3004',
  tensorDbUrl: 'http://localhost:3005'
});

// Post world event
await murmur.postEvent({
  type: 'discovery',
  world: 'studylog',
  data: {
    playerId: 'student_123',
    concept: 'attention_mechanism',
    milestone: 'first_visualization'
  }
});
```

### World-Building Workflow

```
┌─────────────────────────────────────────────────────────────────┐
│                    SPEC-DRIVEN WORLD BUILDING                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  1. SPEC INPUT                                                  │
│     ┌─────────────┐    ┌─────────────┐    ┌─────────────┐      │
│     │ StudyLoG    │    │   DMLoG     │    │  Future     │      │
│     │ Curriculum  │    │ Campaign    │    │  Products   │      │
│     └──────┬──────┘    └──────┬──────┘    └──────┬──────┘      │
│            │                  │                  │              │
│            └──────────────────┼──────────────────┘              │
│                               ▼                                 │
│  2. MURMUR PROCESSING                                            │
│     ┌─────────────────────────────────────────────────┐        │
│     │  • Parse spec into knowledge nodes              │        │
│     │  • Generate semantic embeddings                 │        │
│     │  • Create auto-connections                      │        │
│     │  • Populate TensorDB                            │        │
│     └───────────────────┬─────────────────────────────┘        │
│                         ▼                                       │
│  3. ENGINE RENDERING                                             │
│     ┌──────────┐  ┌──────────┐  ┌──────────┐                   │
│     │MicroVerse│  │ Luanti   │  │ OpenRTS  │                   │
│     │  2D      │  │ Voxel    │  │   3D    │                   │
│     └────┬─────┘  └────┬─────┘  └────┬─────┘                   │
│          └─────────────┼──────────────┘                         │
│                        ▼                                         │
│  4. ASSET GENERATION                                            │
│     ┌─────────────────────────────────────────────────┐        │
│     │  • 3D models (Meshy AI)                         │        │
│     │  • Textures (Leonardo)                          │        │
│     │  • Audio (ElevenLabs)                           │        │
│     │  • 2D art (Rosebud)                             │        │
│     └─────────────────────────────────────────────────┘        │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Spreader Tool

The spreader-tool (internal) helps distribute world-building specs across:
- Multiple engine formats (2D, voxel, 3D)
- Asset generation pipelines
- Localization and translation
- Platform-specific adaptations

### Implementation Tasks

- [ ] Clone and configure Murmur for local development
- [ ] Set up TensorDB instance for StudyLoG concepts
- [ ] Create knowledge schemas for each learning stage
- [ ] Implement Murmur client in backend workers
- [ ] Build semantic search for concept discovery
- [ ] Create bulletin board for student contributions

### Resources

- [TensorDB Documentation](https://github.com/SuperInstance/knowledge-tensor)
- [Murmur Repository](https://github.com/SuperInstance/Murmur)
- [Spec-Driven Development Guide](https://github.com/github/spec-kit)
