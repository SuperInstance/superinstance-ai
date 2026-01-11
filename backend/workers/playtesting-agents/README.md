# Playtesting Agents Framework

AI-powered playtesting agents that simulate diverse player types and automatically detect bugs/glitches.

**Status**: Research/Prototype Phase

## Overview

This framework implements automated playtesting agents inspired by cutting-edge research:

- **AlpaSim** (NVIDIA): Closed-loop agent training framework
- **V-MAGE**: Visual agent evaluation with Elo-based ranking
- **Antidote**: Engagement metrics and player behavior analysis
- **TestSprite/T-Plan**: AI-powered visual testing

## Features

### 1. Player Type Simulation

Bot agents with distinct play styles:

| Type | Description | Use Case |
|------|-------------|----------|
| Explorer | Explores every corner, finds content bugs | Content testing |
| Competitor | Optimizes for winning, finds exploits | Balance testing |
| Casual | Plays slowly, represents average player | UX/Tutorial testing |
| Intense | Maximum intensity, pushes limits | Stress testing |
| Socializer | Focuses on social features | Multiplayer testing |
| Achiever | Completionist, unlocks everything | Progression testing |
| Creator | Experiments with systems | Emergent gameplay |
| Breaker | Intentionally tries to break | Bug hunting |

### 2. Behavioral Mimicry

- **Big Five personality traits**: openness, conscientiousness, extraversion, agreeableness, neuroticism
- **Skill levels**: novice, intermediate, advanced, expert
- **Reaction times**: realistic delays based on player type
- **APM variation**: actions per minute matched to archetype
- **Reinforcement learning**: Q-learning for adaptive behavior

### 3. Automated Bug Detection

Detects and classifies:
- Visual glitches (missing textures, tearing, flickering)
- Collision bugs (stuck, clipping)
- Logic errors (impossible states)
- Performance issues (frame drops)
- UI/UX problems

### 4. Visual Regression

Computer vision based comparison:
- Pixel-perfect difference detection
- Region-based diff analysis
- Anti-aliasing aware
- Configurable thresholds

### 5. Engagement Metrics

Inspired by Antidote platform:
- Attention level tracking
- Frustration detection
- Flow state analysis
- Peak engagement moments

### 6. Analysis Pipeline

Automated analysis generating:
- Gameplay statistics
- Bug categorization
- Severity assessment
- Actionable recommendations

## Installation

```bash
cd backend/workers/playtesting-agents
pnpm install
pnpm build
```

## Quick Start

### TypeScript Backend

```typescript
import {
  createPlaytestingSquad,
  createAnalysisSuite,
  PlayerType,
  SkillLevel,
} from '@superinstance/playtesting-agents';

// Create a squad of playtesting agents
const squad = createPlaytestingSquad();

// Or create custom agents
const customAgent = createAgentConfig(PlayerType.EXPLORER, SkillLevel.EXPERT);

// Run analysis
const analysisSuite = createAnalysisSuite();
const results = await analysisSuite.analysis.analyzeSession(session, events, frames, bugs);
```

### Godot Integration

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

## Architecture

```
backend/workers/playtesting-agents/
├── src/
│   ├── types.ts              # Core type definitions
│   ├── player-archetypes.ts  # Player type configurations
│   ├── agent-behavior.ts     # Behavior engine with Q-learning
│   ├── visual-detection.ts   # Computer vision glitch detection
│   ├── analysis-pipeline.ts  # Results analysis and recommendations
│   └── index.ts              # Main entry point
├── package.json
├── tsconfig.json
├── README.md
└── PRIVACY.md

godot-microverse/modules/si_playtesting/
├── playtesting_agent.gd      # Individual agent implementation
├── playtesting_orchestrator.gd  # Multi-agent coordination
└── plugin.gd                 # Module registration
```

## Research References

### Frameworks Studied

1. **AlpaSim (NVIDIA)**
   - Open-source simulation for closed-loop training
   - Enables training on rare/edge cases
   - [Source](https://developer.nvidia.com/blog/open-models-data-tools-accelerate-ai/)

2. **V-MAGE**
   - Game evaluation framework for MLLMs
   - Elo-based dynamic ranking system
   - [Paper](https://arxiv.org/html/2504.06148v2)
   - [GitHub](https://github.com/CSU-JPG/V-MAGE)

3. **Antidote**
   - Playtesting platform with engagement tracking
   - Facial expression and gameplay monitoring
   - [Website](https://antidote.gg/)

4. **Isaac Lab-Arena**
   - Robot policy evaluation in simulation
   - Large-scale benchmarking
   - [GitHub](https://github.com/isaac-sim/IsaacLab-Arena)

### Visual Regression Tools

1. **TestSprite** - AI-powered testing agent
2. **T-Plan** - Visual testing for games
3. **BackstopJS** - Open-source visual regression
4. **AyeSpy** - High-performance comparison
5. **Visual Regression Tracker** - Self-hosted solution

## Usage Examples

### Creating Custom Agents

```typescript
import { createAgentConfig, PlayerType, SkillLevel } from '@superinstance/playtesting-agents';

// Create a "speedrunner" type agent
const speedrunner = createAgentConfig(PlayerType.COMPETITOR, SkillLevel.EXPERT, {
  play_style: {
    exploration_tendency: 0.1,  // Skip exploration
    reaction_time_ms: 80,       // Very fast
    risk_tolerance: 0.9,        // High risk
    optimization_focus: 1.0,    // Pure optimization
    camera_sensitivity: 1.0,
    session_duration_min: 30,
    apm: 250,                   // Very high APM
  }
});
```

### Visual Regression

```typescript
import { VisualRegressionDetector } from '@superinstance/playtesting-agents';

const detector = new VisualRegressionDetector({
  pixel_difference_threshold: 10,
  regression_threshold: 0.01,
  ignore_anti_aliasing: true,
});

// Set baseline
detector.setBaseline("main_menu", baselineImage);

// Compare new frame
const result = await detector.compareFrame("main_menu", currentFrame);

if (result.has_regression) {
  console.log(`Visual regression: ${result.difference_score * 100}% different`);
  console.log(`Affected regions:`, result.diff_regions);
}
```

## Privacy & Ethics

This framework is designed with privacy-first principles:

- **Opt-in only**: Playtesting must be explicitly enabled
- **No camera usage**: We do not capture real player video
- **Simulation focus**: Tests use bot agents, not real players
- **Data minimization**: Only collect necessary technical data
- **Auto-deletion**: Data automatically deleted after 30 days

See [PRIVACY.md](./PRIVACY.md) for full details.

## Roadmap

### Phase 1: Prototype (Current)
- [x] Core type definitions
- [x] Player archetype system
- [x] Behavior engine with Q-learning
- [x] Visual detection framework
- [x] Analysis pipeline
- [x] Godot integration

### Phase 2: Enhanced Detection
- [ ] OpenCV.js integration for robust CV
- [ ] Tensorflow.js for ML-based anomaly detection
- [ ] Frame-by-frame performance profiling
- [ ] Memory leak detection

### Phase 3: Advanced Features
- [ ] V-MAGE style Elo ranking for agents
- [ ] Multi-agent coordination scenarios
- [ ] Real human player comparison studies
- [ ] Automated report generation

### Phase 4: Production
- [ ] Cloudflare Workers deployment
- [ ] R2 storage for screenshots/footage
- [ ] D1 database for bug tracking
- [ ] Theia IDE integration

## Contributing

This is a research prototype. Contributions welcome in:

- Additional player archetypes
- Enhanced bug detection algorithms
- New analysis metrics
- Godot integration improvements

## License

Copyright 2026 SuperInstance.AI. All rights reserved.

## Acknowledgments

Research inspired by:
- NVIDIA AlpaSim and Isaac Lab teams
- V-MAGE researchers at Colorado State University
- Antidote platform team
- Open source visual regression tools community
