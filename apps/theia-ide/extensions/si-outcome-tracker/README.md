# si-outcome-tracker - Outcome Tracker Extension

A Theia IDE extension for tracking student progress, outcomes, and reward signals across all StudyLoG.AI learning stages.

## Features

### Progress Tracking
- **Student Progress Overview** - Complete dashboard showing current level, XP, streak days, and overall progress
- **Learning Stage Progress** - Track progress through the four learning stages:
  - **Cognitive Mill** - Learn how AI models work
  - **Intelligence Ranch** - Train and breed AI agents
  - **Sitka Sound** - Multi-agent systems and game theory
  - **Digital Twins** - Hardware deployment with NVIDIA
- **Skill Tree Visualization** - Interactive tree showing all skills with unlock paths and progress
- **Achievement System** - Badge showcase with rarity tiers (common, uncommon, rare, epic, legendary)
- **Reward History Timeline** - Complete history of all earned rewards with filtering options

### Analytics
- **Outcome Analysis** - Detailed insights including:
  - Skill breakdown by category
  - Strengths and areas for improvement
  - Personalized recommendations
  - Activity heatmap
- **Progress Predictions** - ML-based forecasts for:
  - Stage completion dates
  - XP projections
  - What-if scenario comparisons
  - Confidence intervals

### Export
- **Progress Reports** - Generate reports in multiple formats:
  - PDF - Formatted document for sharing
  - JSON - Raw data for developers
  - CSV - Spreadsheet compatible

## Components

### Main Components

1. **ProgressDashboard** - Main dashboard widget with overview cards, stage journey, and quick actions
2. **StageProgress** - Detailed stage-by-stage progress with modules and lessons
3. **SkillTree** - Interactive skill tree visualization with unlock requirements
4. **Achievements** - Badge showcase with filtering and rarity display
5. **RewardHistory** - Timeline view of all earned rewards
6. **OutcomeAnalysis** - Analytics dashboard with insights and recommendations
7. **ProgressPrediction** - ML-based completion forecasts
8. **ExportReport** - Report generation in PDF/JSON/CSV formats

### Type Definitions

All types are defined in `src/common/TrackerTypes.ts`:

- `StudentProgress` - Complete student profile with progress data
- `LearningStage` - Learning stage configuration
- `Skill` - Skill definition with prerequisites and XP requirements
- `Achievement` - Achievement definition with rarity and rewards
- `Reward` - Reward record with type and source
- `OutcomeAnalysis` - Analytics data structure
- `ProgressPrediction` - ML prediction results

## Usage

### Installation

The extension is automatically loaded when Theia IDE starts with the proper configuration.

### Opening the Dashboard

1. Go to **View** → **Open Progress Tracker**
2. Or use the command palette: `Ctrl+Shift+P` → `Open Progress Tracker`

### Navigation

The dashboard has multiple views accessible via the navigation tabs:

- **Overview** - Main dashboard with summary cards and quick stats
- **Stages** - Detailed stage progress view
- **Skills** - Interactive skill tree
- **Achievements** - Badge showcase
- **Rewards** - Reward history timeline
- **Analytics** - Detailed insights and recommendations
- **Predictions** - ML-based progress forecasts

## Learning Stages

### Cognitive Mill
Learn how AI models work through visualization and interactive exploration.

**Modules:**
- Foundations of AI
- Neural Network Basics
- Attention Mechanisms
- Token Processing
- Model Architecture

### Intelligence Ranch
Train and breed AI agents with skill trees and personality systems.

**Modules:**
- Agent Fundamentals
- Training Basics
- Personality Systems
- Breeding Mechanics
- Advanced Techniques

### Sitka Sound
Multi-agent systems and game theory with flocking simulations.

**Modules:**
- Boids Simulation
- Game Theory Basics
- Coalition Formation
- Emergent Behavior
- Advanced Strategies

### Digital Twins
Hardware deployment with NVIDIA acceleration and physics simulation.

**Modules:**
- Hardware Setup
- RTX Integration
- Physics Simulation
- Jetson Deployment
- Performance Optimization

## Achievement System

Achievements are organized by rarity:

| Rarity | Color | Points |
|--------|-------|--------|
| Common | Gray | 10 |
| Uncommon | Green | 25 |
| Rare | Blue | 50 |
| Epic | Purple | 100 |
| Legendary | Orange | 250 |

### Achievement Categories

- **Completion** - Complete lessons, modules, and stages
- **Exploration** - Discover new content
- **Mastery** - Achieve high skill levels
- **Social** - Help and interact with others
- **Speed** - Complete challenges quickly
- **Streak** - Maintain learning streaks
- **Secret** - Hidden achievements

## XP and Leveling

### Level Progression

Players earn XP through:
- Completing lessons (+50-200 XP)
- Passing quizzes (+25-100 XP)
- Unlocking skills (+100-500 XP)
- Earning achievements (+10-250 XP)
- Maintaining streaks (+10-50 XP/day)

### Level Requirements

Higher levels require more XP:
- Level 1-2: 100 XP
- Level 2-3: 250 XP
- Level 3-4: 500 XP
- Level 4-5: 1,000 XP
- Level 5-6: 1,750 XP
- Level 6-7: 3,000 XP
- Level 7-8: 5,000 XP
- Level 8-9: 8,000 XP
- Level 9-10: 12,500 XP

## Development

### Project Structure

```
si-outcome-tracker/
├── src/
│   ├── browser/
│   │   ├── style/
│   │   │   └── tracker.css          # Complete styling
│   │   ├── ProgressDashboard.tsx   # Main dashboard widget
│   │   ├── StageProgress.tsx       # Stage progress view
│   │   ├── SkillTree.tsx           # Skill tree visualization
│   │   ├── Achievements.tsx        # Achievement showcase
│   │   ├── RewardHistory.tsx       # Reward timeline
│   │   ├── OutcomeAnalysis.tsx     # Analytics dashboard
│   │   ├── ProgressPrediction.tsx  # ML predictions
│   │   ├── ExportReport.tsx        # Report generation
│   │   ├── OutcomeTrackerExtension.ts
│   │   └── OutcomeTrackerFrontendService.ts
│   ├── common/
│   │   ├── TrackerTypes.ts         # Type definitions
│   │   ├── AchievementRegistry.ts  # Achievement definitions
│   │   └── index.ts
│   └── node/
│       ├── outcome-tracker-backend-module.ts
│       └── OutcomeTrackerBackendService.ts
├── package.json
└── README.md
```

### Building

```bash
# Install dependencies
npm install

# Build the extension
npm run build

# Watch for changes during development
npm run watch
```

## License

MIT

---

**SuperInstance.AI** - Building the Minecraft of generative agent-based open worlds.
