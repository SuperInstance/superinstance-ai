# Team 4: Frontend & Testing - Implementation Plan

## Overview

8 agents working in parallel to complete the frontend application layer and comprehensive testing infrastructure for StudyLoG.AI.

**Goal**: Deliver a complete, production-ready frontend with full test coverage for the SuperInstance.AI platform.

---

## Agent 1: si-gassist - Voice Assistant Extension

**Location**: `apps/theia-ide/extensions/si-gassist/`
**Agent ID**: `team4-si-gassist`
**Lines Target**: ~3,500

### Description
Theia IDE extension providing voice-controlled AI assistant with speech-to-text, natural language processing, and command execution.

### Key Features
- Speech-to-text using Web Speech API
- Natural language command parsing
- AI-powered response generation
- Voice command history
- Keyboard shortcut activation (Ctrl+Shift+V)
- Visual feedback during listening/processing
- Multi-language support

### Voice Commands
```
"Generate a function that sorts an array"
"Explain how transformers work"
"Create a new Godot scene"
"Run the tests"
"Refactor this code"
"Show me the cost analytics"
```

### Files to Create
1. `src/GassistExtension.ts` - Main extension entry point
2. `src/browser/VoiceAssistantPanel.tsx` - Main UI component
3. `src/browser/SpeechRecognition.ts` - Web Speech API wrapper
4. `src/browser/CommandParser.ts` - NLP command parsing
5. `src/browser/CommandHistory.tsx` - History viewer
6. `src/browser/VisualFeedback.tsx` - Audio visualization
7. `src/browser/VoiceCommands.ts` - Command definitions
8. `src/browser/style/gassist.css` - Styling
9. `package.json` - Extension manifest
10. `README.md` - Documentation

---

## Agent 2: si-agent-director - Multi-Agent Orchestration UI

**Location**: `apps/theia-ide/extensions/si-agent-director/`
**Agent ID**: `team4-si-agent-director`
**Lines Target**: ~4,000

### Description
Theia IDE extension providing visual orchestration of multiple AI agents with drag-and-drop workflow building.

### Key Features
- Visual agent canvas with drag-and-drop
- Agent library (Zooplankton, Herring, Deckhand, Captain, Whale)
- Workflow connection builder
- Real-time agent status monitoring
- Agent communication visualization
- Workflow templates
- Debug mode with step-through

### Agent Types
```typescript
enum AgentType {
  ZOOPLANKTON = 'zooplankton',  // Token-level processing
  HERRING = 'herring',           // Vector swarm
  DECKHAND = 'deckhand',         // SLM + LoRA
  CAPTAIN = 'captain',           // Director agent
  WHALE = 'whale',               // Orchestrator
  FLEET = 'fleet',               // A2A network
}

interface AgentNode {
  id: string;
  type: AgentType;
  position: { x: number; y: number };
  config: AgentConfig;
  inputs: Connection[];
  outputs: Connection[];
}
```

### Files to Create
1. `src/AgentDirectorExtension.ts` - Main extension
2. `src/browser/AgentCanvas.tsx` - Visual workflow canvas
3. `src/browser/AgentNode.tsx` - Individual agent node
4. `src/browser/AgentLibrary.tsx` - Draggable agent palette
5. `src/browser/ConnectionBuilder.tsx` - Wire connections
6. `src/browser/WorkflowTemplates.tsx` - Pre-built workflows
7. `src/browser/AgentMonitor.tsx` - Real-time status
8. `src/browser/DebugPanel.tsx` - Step-through debugging
9. `src/common/AgentTypes.ts` - Type definitions
10. `src/browser/style/director.css` - Canvas styling
11. `package.json` - Extension manifest
12. `README.md` - Documentation

---

## Agent 3: si-multi-model - Model Router Configuration Panel

**Location**: `apps/theia-ide/extensions/si-multi-model/`
**Agent ID**: `team4-si-multi-model`
**Lines Target**: ~3,000

### Description
Theia IDE extension for configuring and monitoring the multi-model AI router with provider management.

### Key Features
- Provider configuration panel
- API key management
- Fallback chain builder
- Cost per-request comparison
- Real-time latency monitoring
- Usage statistics dashboard
- Model testing playground
- Provider health status

### Supported Providers
- OpenAI (GPT-4, o1)
- Anthropic (Claude 3.5/4)
- Zhipu (GLM-4.7)
- DeepSeek (V3/Reasoner)
- Groq (fast inference)
- Cloudflare Workers AI
- Ollama (local)

### Files to Create
1. `src/MultiModelExtension.ts` - Main extension
2. `src/browser/ProviderConfigPanel.tsx` - Provider management
3. `src/browser/FallbackBuilder.tsx` - Fallback chain UI
4. `src/browser/CostComparison.tsx` - Cost visualization
5. `src/browser/LatencyMonitor.tsx` - Real-time latency
6. `src/browser/UsageStats.tsx` - Usage dashboard
7. `src/browser/ModelPlayground.tsx` - Test interface
8. `src/browser/HealthStatus.tsx` - Provider health
9. `src/common/ProviderTypes.ts` - Provider definitions
10. `src/browser/style/multi-model.css` - Styling
11. `package.json` - Extension manifest
12. `README.md` - Documentation

---

## Agent 4: si-outcome-tracker - Progress Tracking Dashboard

**Location**: `apps/theia-ide/extensions/si-outcome-tracker/`
**Agent ID**: `team4-si-outcome-tracker`
**Lines Target**: ~3,500

### Description
Theia IDE extension for tracking student progress, outcomes, and reward signals across all learning stages.

### Key Features
- Student progress overview
- Learning stage progress (Cognitive Mill → Ranch → Sitka → Twins)
- Skill tree visualization
- Achievement badges
- Reward history
- Outcome analysis
- Progress predictions
- Export progress report

### Learning Stages
```
Cognitive Mill → Learn how AI models work
Intelligence Ranch → Train and breed AI agents
Sitka Sound → Multi-agent systems and game theory
Digital Twins → Hardware deployment
```

### Files to Create
1. `src/OutcomeTrackerExtension.ts` - Main extension
2. `src/browser/ProgressDashboard.tsx` - Main dashboard
3. `src/browser/StageProgress.tsx` - Stage-by-stage progress
4. `src/browser/SkillTree.tsx` - Interactive skill tree
5. `src/browser/Achievements.tsx` - Badge showcase
6. `src/browser/RewardHistory.tsx` - Reward timeline
7. `src/browser/OutcomeAnalysis.tsx` - Analytics
8. `src/browser/ProgressPrediction.tsx` - ML-based predictions
9. `src/browser/ExportReport.tsx` - Report generation
10. `src/browser/style/tracker.css` - Styling
11. `package.json` - Extension manifest
12. `README.md` - Documentation

---

## Agent 5: si-bazaar - Community Marketplace Integration

**Location**: `apps/theia-ide/extensions/si-bazaar/`
**Agent ID**: `team4-si-bazaar`
**Lines Target**: ~3,800

### Description
Theia IDE extension for accessing the Bazaar community marketplace with content publishing, browsing, and installation.

### Key Features
- Marketplace browser
- Search and filtering
- Content preview
- One-click installation
- Publish to marketplace
- Rating and reviews
- Creator profile
- Download history
- Version management

### Content Types
- Godot scenes
- GDScript scripts
- Shaders
- 3D assets
- Audio assets
- Tutorials
- Agent configurations
- Learning modules

### Files to Create
1. `src/BazaarExtension.ts` - Main extension
2. `src/browser/MarketplaceBrowser.tsx` - Main browser
3. `src/browser/SearchPanel.tsx` - Search and filters
4. `src/browser/ContentPreview.tsx` - Item preview
5. `src/browser/InstallDialog.tsx` - Installation UI
6. `src/browser/PublishWizard.tsx` - Publishing flow
7. `src/browser/ReviewsPanel.tsx` - Ratings and reviews
8. `src/browser/CreatorProfile.tsx` - Profile view
9. `src/browser/DownloadHistory.tsx` - Download manager
10. `src/browser/VersionManager.tsx` - Version control
11. `src/common/MarketplaceTypes.ts` - Type definitions
12. `src/browser/style/bazaar.css` - Styling
13. `package.json` - Extension manifest
14. `README.md` - Documentation

---

## Agent 6: si-digital-tutor - AI Tutor Widget Extension

**Location**: `apps/theia-ide/extensions/si-digital-tutor/`
**Agent ID**: `team4-si-digital-tutor`
**Lines Target**: ~3,200

### Description
Theia IDE extension providing an AI tutor widget with contextual help, explanations, and interactive learning.

### Key Features
- Inline code explanations
- Context-aware help
- Interactive quizzes
- Step-by-step tutorials
- Code annotation
- Concept definitions
- Progress tracking
- Personalized learning path

### Tutor Capabilities
```typescript
interface TutorCapabilities {
  explainCode: (code: string, focus?: string) => Promise<Explanation>;
  suggestImprovement: (code: string) => Promise<Suggestion>;
  generateQuiz: (topic: string, difficulty: string) => Promise<Quiz>;
  annotateErrors: (errors: Diagnostic[]) => Promise<Annotation[]>;
  recommendTutorial: (skillLevel: string) => Promise<Tutorial>;
  trackProgress: (userId: string) => Promise<Progress>;
}
```

### Files to Create
1. `src/DigitalTutorExtension.ts` - Main extension
2. `src/browser/TutorWidget.tsx` - Main tutor widget
3. `src/browser/CodeExplainer.tsx` - Code explanation panel
4. `src/browser/QuizPanel.tsx` - Interactive quizzes
5. `src/browser/TutorialView.tsx` - Step-by-step tutorials
6. `src/browser/CodeAnnotation.tsx` - Inline annotations
7. `src/browser/ConceptViewer.tsx` - Concept definitions
8. `src/browser/LearningPath.tsx` - Personalized path
9. `src/browser/style/tutor.css` - Widget styling
10. `package.json` - Extension manifest
11. `README.md` - Documentation

---

## Agent 7: Mobile UI - React Native Components

**Location**: `apps/mobile/src/components/`
**Agent ID**: `team4-mobile-ui`
**Lines Target**: ~4,500

### Description
React Native components for the StudyLoG.AI mobile application with cross-platform support (iOS/Android).

### Key Features
- Cognitive Mill visualization components
- Agent training UI
- Progress tracking
- Interactive tutorials
- Offline support
- Push notifications
- Biometric authentication
- Dark mode support

### Component Structure
```
components/
├── cognitive-mill/
│   ├── TokenFlowVisualization.tsx
│   ├── AttentionHeatmap.tsx
│   ├── NeuralNetworkView.tsx
│   └── InteractiveExplanation.tsx
├── agents/
│   ├── AgentCard.tsx
│   ├── TrainingProgress.tsx
│   ├── BreedingSelector.tsx
│   └── AgentInventory.tsx
├── learning/
│   ├── LessonViewer.tsx
│   ├── QuizComponent.tsx
│   ├── ProgressChart.tsx
│   └── AchievementBadge.tsx
├── common/
│   ├── Button.tsx
│   ├── Card.tsx
│   ├── Input.tsx
│   └── Modal.tsx
└── navigation/
    ├── AppNavigator.tsx
    ├── TabNavigator.tsx
    └── Link.tsx
```

### Files to Create
1. `cognitive-mill/TokenFlowVisualization.tsx` - Token flow animation
2. `cognitive-mill/AttentionHeatmap.tsx` - Attention visualization
3. `cognitive-mill/NeuralNetworkView.tsx` - Network diagram
4. `cognitive-mill/InteractiveExplanation.tsx` - Expandable explanations
5. `agents/AgentCard.tsx` - Agent info card
6. `agents/TrainingProgress.tsx` - Training progress bar
7. `agents/BreedingSelector.tsx` - Agent breeding UI
8. `agents/AgentInventory.tsx` - Agent collection
9. `learning/LessonViewer.tsx` - Lesson content viewer
10. `learning/QuizComponent.tsx` - Interactive quiz
11. `learning/ProgressChart.tsx` - Progress visualization
12. `learning/AchievementBadge.tsx` - Achievement display
13. `common/Button.tsx` - Reusable button
14. `common/Card.tsx` - Reusable card
15. `common/Input.tsx` - Reusable input
16. `common/Modal.tsx` - Reusable modal
17. `navigation/AppNavigator.tsx` - App navigation
18. `navigation/TabNavigator.tsx` - Tab navigation
19. `navigation/Link.tsx` - Navigation link
20. `styles/theme.ts` - Theme configuration
21. `styles/common.ts` - Common styles
22. `hooks/useOffline.ts` - Offline mode hook
23. `hooks/useBiometrics.ts` - Biometric auth hook
24. `README.md` - Documentation

---

## Agent 8: E2E Tests - Playwright Test Suite

**Location**: `apps/e2e-tests/`
**Agent ID**: `team4-e2e-tests`
**Lines Target**: ~3,000

### Description
Comprehensive end-to-end test suite using Playwright covering all major user flows.

### Test Coverage Areas

#### Cognitive Mill Tests
- Learn about neural networks
- Interactive token visualization
- Complete quiz with passing score
- View attention heatmap
- Progress tracking

#### Agent Training Tests
- Create new agent
- Configure agent parameters
- Train agent on dataset
- Breed two agents
- View agent performance

#### Bazaar Tests
- Browse marketplace
- Search for content
- Preview asset
- Install content
- Publish content
- Rate and review

#### Settings Tests
- Configure API keys
- Set up model router
- Configure cost alerts
- Export/import settings
- Toggle dark mode

#### Cross-Product Tests
- StudyLoG → DMLoG memory transfer
- Cross-session persistence
- Multi-device sync

### Files to Create
1. `tests/cognitive-mill/learning.spec.ts` - Learning flow tests
2. `tests/cognitive-mill/visualization.spec.ts` - Visualization tests
3. `tests/agents/training.spec.ts` - Agent training tests
4. `tests/agents/breeding.spec.ts` - Breeding tests
5. `tests/bazaar/browse.spec.ts` - Marketplace browsing
6. `tests/bazaar/publish.spec.ts` - Publishing tests
7. `tests/settings/config.spec.ts` - Settings configuration
8. `tests/cross-product/memory-transfer.spec.ts` - Cross-product tests
9. `tests/auth/login.spec.ts` - Authentication tests
10. `tests/mobile/mobile.spec.ts` - Mobile-specific tests
11. `pages/CognitiveMillPage.ts` - Page object model
12. `pages/AgentsPage.ts` - Agent page object
13. `pages/BazaarPage.ts` - Bazaar page object
14. `pages/SettingsPage.ts` - Settings page object
15. `utils/test-helpers.ts` - Test utilities
16. `utils/api-mocks.ts` - API mocking
17. `playwright.config.ts` - Playwright configuration
18. `README.md` - Test documentation

### Test Structure
```typescript
import { test, expect } from '@playwright/test';

test.describe('Cognitive Mill Learning', () => {
  test.beforeEach(async ({ page }) => {
    await page.goto('/learn/cognitive-mill');
    await login(page);
  });

  test('complete neural network lesson', async ({ page }) => {
    await page.click('[data-testid="lesson-neural-networks"]');
    await expect(page).toHaveURL(/.*neural-networks/);

    await completeLesson(page);
    await expect(page.locator('[data-testid="completion-badge"]')).toBeVisible();
  });

  test('view token flow visualization', async ({ page }) => {
    await page.click('[data-testid="token-flow-btn"]');
    await expect(page.locator('.token-flow-canvas')).toBeVisible();

    const tokens = await page.locator('.token').count();
    expect(tokens).toBeGreaterThan(0);
  });
});
```

---

## Summary

| Agent | Location | Lines | Key Deliverable |
|-------|----------|-------|-----------------|
| si-gassist | `apps/theia-ide/extensions/si-gassist/` | ~3,500 | Voice assistant with speech-to-text |
| si-agent-director | `apps/theia-ide/extensions/si-agent-director/` | ~4,000 | Visual multi-agent orchestration |
| si-multi-model | `apps/theia-ide/extensions/si-multi-model/` | ~3,000 | Model router configuration |
| si-outcome-tracker | `apps/theia-ide/extensions/si-outcome-tracker/` | ~3,500 | Progress tracking dashboard |
| si-bazaar | `apps/theia-ide/extensions/si-bazaar/` | ~3,800 | Community marketplace |
| si-digital-tutor | `apps/theia-ide/extensions/si-digital-tutor/` | ~3,200 | AI tutor widget |
| Mobile UI | `apps/mobile/src/components/` | ~4,500 | React Native components |
| E2E Tests | `apps/e2e-tests/` | ~3,000 | Playwright test suite |

**Total**: ~28,500 lines of frontend code and tests

**Expected Outcome**: Complete, production-ready frontend with comprehensive test coverage for the SuperInstance.AI platform.
