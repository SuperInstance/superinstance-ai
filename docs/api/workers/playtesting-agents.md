# Playtesting Agents Worker API Documentation

AI-powered playtesting agents that simulate diverse player types and automatically detect bugs/glitches.

**Base URL**: `https://api.superinstance.ai`

**Worker URL**: `/` (playtesting-agents-worker)

**Status**: Research/Prototype Phase

---

## Overview

This framework implements automated playtesting agents inspired by:

- **AlpaSim** (NVIDIA): Closed-loop agent training framework
- **V-MAGE**: Visual agent evaluation with Elo-based ranking
- **Antidote**: Engagement metrics and player behavior analysis
- **TestSprite/T-Plan**: AI-powered visual testing

---

## Authentication

All endpoints require authentication:

```
Authorization: Bearer <jwt_token>
```

---

## Player Types

| Type | Description | Use Case |
|------|-------------|----------|
| **Explorer** | Explores every corner, finds content bugs | Content testing |
| **Competitor** | Optimizes for winning, finds exploits | Balance testing |
| **Casual** | Plays slowly, represents average player | UX/Tutorial testing |
| **Intense** | Maximum intensity, pushes limits | Stress testing |
| **Socializer** | Focuses on social features | Multiplayer testing |
| **Achiever** | Completionist, unlocks everything | Progression testing |
| **Creator** | Experiments with systems | Emergent gameplay |
| **Breaker** | Intentionally tries to break | Bug hunting |

---

## Skill Levels

| Level | Description |
|-------|-------------|
| **Novice** | New to game, high error rate |
| **Intermediate** | Some experience, moderate skill |
| **Advanced** | Experienced, low error rate |
| **Expert** | Mastery, optimal strategies |

---

## TypeScript API

### Factory Functions

```typescript
import {
  createPlaytestingAgent,
  createAnalysisSuite,
  createDefaultSquad,
} from '@superinstance/playtesting-agents';
```

---

### createAgentConfig()

Create a custom agent configuration.

```typescript
function createAgentConfig(
  playerType: PlayerType,
  skillLevel: SkillLevel,
  overrides?: Partial<PlaytestingAgentConfig>
): PlaytestingAgentConfig
```

**PlaytestingAgentConfig:**

```typescript
{
  playerType: PlayerType;
  skillLevel: SkillLevel;

  // Play style parameters
  playStyle: {
    explorationTendency: number;    // 0-1
    reactionTimeMs: number;         // 50-500
    riskTolerance: number;          // 0-1
    optimizationFocus: number;      // 0-1
    cameraSensitivity: number;      // 0-1
    sessionDurationMin: number;     // 5-120
    apm: number;                    // Actions per minute
  };

  // Behavior configuration
  behavior: {
    useQ-learning: boolean;
    learningRate: number;
    explorationDecay: number;
  };

  // Bug detection
  bugDetection: {
    detectGlitches: boolean;
    detectCollisions: boolean;
    detectLogicErrors: boolean;
    detectPerformanceIssues: boolean;
  };
}
```

**Example:**

```typescript
import { createAgentConfig, PlayerType, SkillLevel } from '@superinstance/playtesting-agents';

// Create a "speedrunner" type agent
const speedrunner = createAgentConfig(PlayerType.COMPETITOR, SkillLevel.EXPERT, {
  play_style: {
    exploration_tendency: 0.1,
    reaction_time_ms: 80,
    risk_tolerance: 0.9,
    optimization_focus: 1.0,
    camera_sensitivity: 1.0,
    session_duration_min: 30,
    apm: 250,
  }
});
```

---

### createPlaytestingSquad()

Create a squad of playtesting agents.

```typescript
function createPlaytestingSquad(
  config?: Array<{ type: PlayerType; skill: SkillLevel; count?: number }>
): PlaytestingAgent[]
```

**Example:**

```typescript
import { createPlaytestingSquad, PlayerType, SkillLevel } from '@superinstance/playtesting-agents';

const squad = createPlaytestingSquad([
  { type: PlayerType.EXPLORER, skill: SkillLevel.ADVANCED, count: 2 },
  { type: PlayerType.COMPETITOR, skill: SkillLevel.EXPERT, count: 1 },
  { type: PlayerType.CASUAL, skill: SkillLevel.INTERMEDIATE, count: 3 },
]);
```

---

### createAnalysisSuite()

Create a full playtesting analysis suite.

```typescript
function createAnalysisSuite(): {
  visual: {
    regression: VisualRegressionDetector;
    artifacts: ArtifactDetector;
  };
  analysis: PlaytestingAnalysisPipeline;
}
```

---

## Visual Regression Detection

### VisualRegressionDetector

```typescript
import { VisualRegressionDetector } from '@superinstance/playtesting-agents';

const detector = new VisualRegressionDetector({
  pixel_difference_threshold: 10,
  regression_threshold: 0.01,
  ignore_anti_aliasing: true,
});
```

**Methods:**

```typescript
// Set baseline image
detector.setBaseline(name: string, image: ArrayBuffer): void;

// Compare frame against baseline
detector.compareFrame(
  name: string,
  currentFrame: ArrayBuffer
): Promise<VisualRegressionResult>;

// Clear baseline
detector.clearBaseline(name: string): void;
```

**VisualRegressionResult:**

```typescript
{
  has_regression: boolean;
  difference_score: number;  // 0-1
  diff_regions: DiffRegion[];
  metadata: {
    baselineTimestamp: number;
    comparedAt: number;
  };
}
```

**DiffRegion:**

```typescript
{
  x: number;
  y: number;
  width: number;
  height: number;
  intensity: number;
}
```

**Example:**

```typescript
// Set baseline
detector.setBaseline("main_menu", baselineImage);

// Compare new frame
const result = await detector.compareFrame("main_menu", currentFrame);

if (result.has_regression) {
  console.log(`Visual regression: ${result.difference_score * 100}% different`);
  console.log(`Affected regions:`, result.diff_regions);
}
```

---

## Artifact Detection

### ArtifactDetector

```typescript
import { ArtifactDetector } from '@superinstance/playtesting-agents';

const detector = new ArtifactDetector();
```

**Methods:**

```typescript
// Detect visual artifacts in frame
detector.detectArtifacts(frame: ArrayBuffer): Promise<ArtifactDetectionResult>;

// Detect missing textures
detector.detectMissingTextures(frame: ArrayBuffer): Promise<TextureArtifact[]>;

// Detect tearing
detector.detectTearing(frame: ArrayBuffer): Promise<TearingArtifact[]>;

// Detect flickering
detector.detectFlickering(frames: ArrayBuffer[]): Promise<FlickerArtifact[]>;
```

**ArtifactDetectionResult:**

```typescript
{
  hasArtifacts: boolean;
  artifactTypes: VisualArtifactType[];
  artifacts: DetectedArtifact[];
}
```

**VisualArtifactType:**

```typescript
type VisualArtifactType =
  | 'missing_texture'
  | 'screen_tearing'
  | 'flickering'
  | 'clipping'
  | 'geometry_error'
  | 'lighting_glitch';
```

---

## Analysis Pipeline

### PlaytestingAnalysisPipeline

```typescript
import { PlaytestingAnalysisPipeline } from '@superinstance/playtesting-agents';

const pipeline = new PlaytestingAnalysisPipeline();
```

**Methods:**

```typescript
// Analyze a playtesting session
pipeline.analyzeSession(
  session: PlaytestingSession,
  events: GameEvent[],
  frames: ArrayBuffer[],
  bugs: BugReport[]
): Promise<AnalysisReport>;

// Get gameplay statistics
pipeline.getStatistics(session: PlaytestingSession): GameplayStats;

// Get bug categorization
pipeline.categorizeBugs(bugs: BugReport[]): BugCategorization;
```

**PlaytestingSession:**

```typescript
{
  sessionId: string;
  agentConfigs: PlaytestingAgentConfig[];
  startTime: number;
  endTime: number;
  scene: string;
  objectives: string[];
}
```

**GameEvent:**

```typescript
{
  timestamp: number;
  agentId: string;
  eventType: string;
  data: Record<string, unknown>;
}
```

**BugReport:**

```typescript
{
  bugId: string;
  timestamp: number;
  agentId: string;
  classification: BugClassification;
  severity: BugSeverity;
  title: string;
  description: string;
  screenshot?: ArrayBuffer;
  reproduction: string[];
}
```

**BugClassification:**

```typescript
type BugClassification =
  | 'visual_glitch'
  | 'collision_bug'
  | 'logic_error'
  | 'performance_issue'
  | 'ui_problem'
  | 'audio_bug'
  | 'network_issue'
  | 'other';
```

**BugSeverity:**

```typescript
type BugSeverity = 'critical' | 'high' | 'medium' | 'low' | 'cosmetic';
```

**AnalysisReport:**

```typescript
{
  sessionId: string;
  summary: {
    totalAgents: number;
    totalEvents: number;
    totalBugs: number;
    duration: number;
  };
  bugs: BugReport[];
  gameplay: GameplayStats;
  recommendations: Recommendation[];
}
```

**Recommendation:**

```typescript
{
  type: RecommendationType;
  priority: 'high' | 'medium' | 'low';
  title: string;
  description: string;
  affectedAgents: string[];
}
```

---

## Godot Integration

### Godot Module

```gdscript
# Add PlaytestingOrchestrator to your scene
var orchestrator = PlaytestingOrchestrator.new()

# Configure player types
orchestrator.player_types = "explorer,competitor,casual,breaker"
orchestrator.num_agents = 4

# Start playtesting
orchestrator.start()

# Connect to signals
orchestrator.all_agents_completed.connect(_on_testing_complete)
orchestrator.bug_detected.connect(_on_bug_found)

func _on_testing_complete(results):
    print("Testing complete! Found ", results.size(), " bugs")

func _on_bug_found(agent_id, bug_data):
    print("Bug: ", bug_data.title)
```

---

## Data Models

### PlayerType

```typescript
enum PlayerType {
  EXPLORER = 'explorer',
  COMPETITOR = 'competitor',
  CASUAL = 'casual',
  INTENSE = 'intense',
  SOCIALIZER = 'socializer',
  ACHIEVER = 'achiever',
  CREATOR = 'creator',
  BREAKER = 'breaker',
}
```

### SkillLevel

```typescript
enum SkillLevel {
  NOVICE = 'novice',
  INTERMEDIATE = 'intermediate',
  ADVANCED = 'advanced',
  EXPERT = 'expert',
}
```

### SessionStatus

```typescript
enum SessionStatus {
  IDLE = 'idle',
  RUNNING = 'running',
  PAUSED = 'paused',
  COMPLETED = 'completed',
  ERROR = 'error',
}
```

---

## Privacy & Ethics

- **Opt-in only**: Playtesting must be explicitly enabled
- **No camera usage**: We do not capture real player video
- **Simulation focus**: Tests use bot agents, not real players
- **Data minimimization**: Only collect necessary technical data
- **Auto-deletion**: Data automatically deleted after 30 days

---

## Performance Targets

| Operation | Target |
|-----------|--------|
| Agent creation | < 50ms |
| Frame comparison | < 100ms |
| Artifact detection | < 200ms |
| Full session analysis | < 5s |

---

## Roadmap

### Phase 1: Prototype (Current)
- Core type definitions
- Player archetype system
- Behavior engine with Q-learning
- Visual detection framework
- Analysis pipeline
- Godot integration

### Phase 2: Enhanced Detection
- OpenCV.js integration
- Tensorflow.js for ML-based anomaly detection
- Frame-by-frame performance profiling
- Memory leak detection

### Phase 3: Advanced Features
- V-MAGE style Elo ranking for agents
- Multi-agent coordination scenarios
- Real human player comparison studies
- Automated report generation

### Phase 4: Production
- Cloudflare Workers deployment
- R2 storage for screenshots/footage
- D1 database for bug tracking
- Theia IDE integration

---

## Error Handling

All functions handle errors gracefully:

```typescript
try {
  const result = await detector.compareFrame("level_1", frame);
  if (result.has_regression) {
    // Handle regression
  }
} catch (error) {
  // Log error and continue
  console.error('Detection error:', error);
}
```

---

## See Also

- [Godot Integration Worker](./godot-integration.md) - Godot bridge
- [MCP Server](./mcp-server.md) - Model Context Protocol

---

*Last updated: 2026-01-11*
