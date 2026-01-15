# UX Adaptation System - Complete Usage Guide

## Table of Contents

1. [Introduction](#introduction)
2. [Getting Started](#getting-started)
3. [Core Concepts](#core-concepts)
4. [Integration Examples](#integration-examples)
5. [Advanced Usage](#advanced-usage)
6. [Testing](#testing)
7. [Troubleshooting](#troubleshooting)

## Introduction

The UX Adaptation System creates interfaces that dynamically respond to user behavior, context, and preferences. It's designed to create a responsive partnership between user and interface.

**Key Benefits:**

- **Increased Productivity**: Interface adapts to task at hand
- **Reduced Frustration**: Proactive help when needed
- **Better Flow**: Protects focus and minimizes distractions
- **Personalization**: Learns individual preferences over time
- **Accessibility**: Adapts to different skill levels

## Getting Started

### Installation

```bash
pnpm install @superinstance/ux-adaptation
```

### Minimal Setup

```typescript
import { createAdaptationEngine } from '@superinstance/ux-adaptation';

// Create engine with default settings
const engine = createAdaptationEngine();

// Engine starts automatically
// It will now track behavior and adapt the interface
```

### React Integration

```tsx
import {
  createAdaptationEngine,
  setUXAdaptationEngine,
  useUXAdaptation
} from '@superinstance/ux-adaptation';

// In your app initialization
const engine = createAdaptationEngine();
setUXAdaptationEngine(engine);

// In your component
function MyComponent() {
  const { currentContext, trackBehavior } = useUXAdaptation();

  useEffect(() => {
    // Track when user enters coding mode
    trackBehavior({
      type: 'feature_use',
      data: { feature: 'editor' },
      context: { task: 'coding' }
    });
  }, []);

  return <div>Current task: {currentContext.task}</div>;
}
```

## Core Concepts

### 1. Behavior Tracking

The system continuously monitors user behavior:

```typescript
// Automatic tracking (via hooks)
const { startTracking } = useBehaviorTracker();
startTracking(); // Tracks mouse, keyboard, clicks

// Manual tracking
engine.trackBehavior({
  type: 'command',
  data: { command: 'save' },
  context: { task: 'coding' }
});
```

### 2. Context Detection

The system analyzes behavior to detect context:

```typescript
// Get current context
const context = engine.getCurrentContext();

console.log(context);
// {
//   task: 'coding',
//   skillLevel: 'intermediate',
//   flowState: 'focused',
//   frustrationLevel: 'none',
//   energyLevel: 'high',
//   collaborationState: 'solo'
// }
```

### 3. Adaptations

The system generates and applies adaptations:

```typescript
// Adaptations are applied automatically
// But you can also manually control them

// Accept an adaptation
await engine.acceptAdaptation('adapt_123');

// Reject an adaptation
await engine.rejectAdaptation('adapt_123');

// Override an adaptation type entirely
engine.overrideAdaptationType('layout', true); // Never adapt layout
```

### 4. Learning

The system learns from user feedback:

```typescript
// Learning happens automatically when you:
// 1. Accept adaptations - increases preference
// 2. Reject adaptations - decreases preference
// 3. Override types - disables that type entirely

// View learning stats
const stats = engine.getStats();
console.log(stats.userSatisfaction); // 0-1 score
```

## Integration Examples

### Example 1: Adaptive IDE Layout

```tsx
import { AdaptiveLayout } from '@superinstance/ux-adaptation';

function IDE() {
  const { currentContext } = useUXAdaptation();

  return (
    <AdaptiveLayout
      currentTask={currentContext.task}
      regions={[
        {
          id: 'editor',
          component: <CodeEditor />,
          priority: 1,
          tasks: ['coding', 'debugging', 'refactoring']
        },
        {
          id: 'terminal',
          component: <Terminal />,
          priority: 2,
          tasks: ['coding', 'debugging']
        },
        {
          id: 'debugger',
          component: <Debugger />,
          priority: 3,
          tasks: ['debugging']
        },
        {
          id: 'preview',
          component: <GamePreview />,
          priority: 4,
          tasks: ['playing', 'testing']
        }
      ]}
    />
  );
}
```

### Example 2: Adaptive Toolbar

```tsx
function AdaptiveToolbar() {
  const { currentContext, useAdaptiveFeatures } = useUXAdaptation();
  const { features, isFeatureEnabled } = useAdaptiveFeatures();

  const tools = [
    { id: 'autocomplete', icon: '⚡', task: 'coding' },
    { id: 'debugger', icon: '🐛', task: 'debugging' },
    { id: 'snippets', icon: '📦', task: 'coding' },
    { id: 'terminal', icon: '💻', task: 'coding' },
    { id: 'inspector', icon: '🔍', task: 'debugging' }
  ];

  return (
    <div className="toolbar">
      {tools
        .filter(tool => isFeatureEnabled(tool.id))
        .map(tool => (
          <button key={tool.id} title={tool.id}>
            {tool.icon}
          </button>
        ))}
    </div>
  );
}
```

### Example 3: Skill-Level Adaptation

```tsx
function Feature({ complexFeature }) {
  const { currentContext } = useUXAdaptation();

  // Hide complex features from beginners
  if (currentContext.skillLevel === 'beginner' && complexFeature) {
    return null;
  }

  // Show extra guidance for beginners
  if (context.skillLevel === 'beginner') {
    return (
      <div>
        <FeatureImplementation />
        <HelpText>
          This feature allows you to...
        </HelpText>
        <ShortcutsHint />
      </div>
    );
  }

  // Minimal UI for experts
  if (context.skillLevel === 'expert') {
    return <FeatureImplementation />;
  }

  return <FeatureImplementation />;
}
```

### Example 4: Flow State Protection

```tsx
function useFlowStateProtection() {
  const { currentContext } = useUXAdaptation();
  const [notificationsEnabled, setNotificationsEnabled] = useState(true);

  useEffect(() => {
    if (currentContext.flowState === 'deep_focus') {
      // Minimize notifications
      setNotificationsEnabled(false);
    } else if (currentContext.flowState === 'distracted') {
      // Re-enable notifications
      setNotificationsEnabled(true);
    }
  }, [currentContext.flowState]);

  return notificationsEnabled;
}
```

### Example 5: Frustration Response

```tsx
function FrustrationHandler() {
  const { currentContext } = useUXAdaptation();

  useEffect(() => {
    if (currentContext.frustrationLevel === 'high') {
      // Offer help
      showHelpModal();
      // Reduce complexity
      simplifyInterface();
      // Suggest alternatives
      suggestAlternativeApproaches();
    }
  }, [currentContext.frustrationLevel]);

  return null;
}
```

## Advanced Usage

### Custom Adaptation Rules

```typescript
import { Adaptation } from '@superinstance/ux-adaptation';

// Create custom adaptation generator
async function generateCustomAdaptations(context: BehaviorContext): Promise<Adaptation[]> {
  const adaptations: Adaptation[] = [];

  // Custom logic based on context
  if (context.task === 'game_design' && context.skillLevel === 'expert') {
    adaptations.push({
      id: 'custom_1',
      type: 'tools',
      priority: 'high',
      reason: {
        category: 'task_optimization',
        description: 'Enabling advanced game design tools',
        confidence: 0.9,
        triggers: ['custom_rule']
      },
      changes: [
        {
          target: 'advanced_tools',
          property: 'visible',
          value: true
        }
      ],
      timestamp: Date.now(),
      revertible: true
    });
  }

  return adaptations;
}

// Register custom generator
// (This would be done through engine configuration)
```

### Custom Behavior Tracking

```typescript
// Track custom behaviors
engine.trackBehavior({
  type: 'feature_use',
  data: {
    feature: 'level_editor',
    duration: 5000,
    success: true,
    // Custom data
    level: 'forest_1',
    entities_placed: 47
  },
  context: {
    task: 'designing',
    projectStage: 'development'
  }
});
```

### Protection Periods

```typescript
// Enable protection during critical tasks
engine.enableProtectionPeriod('critical_task', 60 * 60 * 1000); // 1 hour

// Enable protection during flow state
engine.enableProtectionPeriod('flow_state', 30 * 60 * 1000); // 30 minutes

// Custom protection period
engine.enableProtectionPeriod('user_defined', 15 * 60 * 1000); // 15 minutes

// During protection periods:
// - Minimal adaptations applied
// - Only assistance-related adaptations allowed
// - Focus preserved
```

### Preference Management

```typescript
// Import/export preferences
const preferences = engine.preferenceManager.exportPreferences();
console.log(preferences);

// Load preferences
engine.preferenceManager.importPreferences(jsonString);

// Reset all learning
engine.preferenceManager.resetPreferences();

// Get satisfaction score
const satisfaction = engine.preferenceManager.getSatisfactionScore();
console.log(`User satisfaction: ${(satisfaction * 100).toFixed(0)}%`);
```

## Testing

### Unit Testing

```typescript
import { UXAdaptationEngine } from '@superinstance/ux-adaptation';

describe('UX Adaptation', () => {
  let engine: UXAdaptationEngine;

  beforeEach(() => {
    engine = new UXAdaptationEngine({
      enableLearning: false,
      enablePredictions: false
    });
  });

  test('detects task from behavior', async () => {
    engine.trackBehavior({
      type: 'key_press',
      data: { key: 'a' },
      context: { task: 'coding' }
    });

    const context = engine.getCurrentContext();
    expect(context.task).toBe('coding');
  });
});
```

### Integration Testing

```typescript
describe('Adaptation Integration', () => {
  test('applies layout adaptation for coding task', async () => {
    const engine = createAdaptationEngine();

    // Simulate coding behavior
    for (let i = 0; i < 10; i++) {
      engine.trackBehavior({
        type: 'key_press',
        data: { key: 'a' }
      });
    }

    // Wait for context detection
    await new Promise(resolve => setTimeout(resolve, 1000));

    const context = engine.getCurrentContext();
    expect(context.task).toBe('coding');
  });
});
```

## Troubleshooting

### Issue: Adaptations not applying

**Solution:**

1. Check if engine is running:
```typescript
console.log(engine.isRunning); // Should be true
```

2. Check confidence threshold:
```typescript
// Lower threshold if needed
const config = engine.getConfig();
config.minConfidenceThreshold = 0.5;
```

3. Check for overrides:
```typescript
const prefs = engine.preferenceManager.getPreferences();
console.log(prefs.overrides);
```

### Issue: Too many adaptations

**Solution:**

1. Enable protection periods:
```typescript
engine.enableProtectionPeriod('user_defined', 60 * 60 * 1000);
```

2. Reduce sensitivity:
```typescript
const config = engine.getConfig();
config.adaptationSensitivity = 0.5; // Lower sensitivity
```

3. Override unwanted types:
```typescript
engine.overrideAdaptationType('animation', true);
```

### Issue: Poor context detection

**Solution:**

1. Increase behavior history:
```typescript
const config = engine.getConfig();
config.behaviorHistorySize = 10000; // More data
```

2. Manually specify context:
```typescript
engine.trackBehavior({
  type: 'feature_use',
  data: { feature: 'editor' },
  context: { task: 'coding' } // Explicit context
});
```

### Issue: Performance problems

**Solution:**

1. Reduce history sizes:
```typescript
const config = engine.getConfig();
config.behaviorHistorySize = 1000;
config.adaptationHistorySize = 500;
```

2. Disable predictions:
```typescript
const config = engine.getConfig();
config.enablePredictions = false;
```

3. Increase update intervals:
```typescript
const contextDetector = engine.contextDetector;
contextDetector.config.updateInterval = 2000; // Slower updates
```

## Best Practices

1. **Start Simple**: Begin with basic adaptations
2. **Test Thoroughly**: Validate adaptations don't break workflows
3. **Listen to Users**: Accept/reject signals are valuable
4. **Protect Focus**: Use protection periods during critical work
5. **Be Transparent**: Show what changed and why
6. **Provide Control**: Always allow overrides
7. **Monitor Performance**: Track adaptation effectiveness

## Resources

- [API Reference](./API_REFERENCE.md)
- [Examples](./examples/)
- [Migration Guide](./MIGRATION.md)
