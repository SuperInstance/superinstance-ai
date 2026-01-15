# UX Adaptation System - Integration Guide

## Overview

The UX Adaptation System provides a comprehensive framework for creating interfaces that dynamically adapt to user behavior, context, and preferences. This guide explains how to integrate it into your application.

## Architecture

```
┌─────────────────────────────────────────────────────────────────┐
│                     Application Layer                           │
│  ┌──────────────┐  ┌──────────────┐  ┌──────────────┐         │
│  │   React UI   │  │  Vue UI      │  │  Vanilla JS  │         │
│  │  Components  │  │  Components  │  │  Application │         │
│  └──────┬───────┘  └──────┬───────┘  └──────┬───────┘         │
└─────────┼──────────────────┼──────────────────┼────────────────┘
          │                  │                  │
          └──────────────────┼──────────────────┘
                             │
┌────────────────────────────▼──────────────────────────────────┐
│                   UX Adaptation Layer                          │
│  ┌────────────────────────────────────────────────────────┐   │
│  │              React Hooks & Components                   │   │
│  │  • useUXAdaptation  • AdaptiveContainer  • AdaptiveLayout │   │
│  └────────────────────────────────────────────────────────┘   │
│  ┌────────────────────────────────────────────────────────┐   │
│  │              UX Adaptation Engine                        │   │
│  │  • Orchestrates all adaptation logic                    │   │
│  │  • Manages adaptation lifecycle                         │   │
│  └────────────────────────────────────────────────────────┘   │
│  ┌──────────┐  ┌──────────┐  ┌──────────┐  ┌──────────┐    │
│  │ Behavior │  │ Context  │  │Predictio │  │Adaptatio │    │
│  │ Tracker  │  │ Detector │  │  Engine  │  │ Manager  │    │
│  └──────────┘  └──────────┘  └──────────┘  └──────────┘    │
└──────────────────────────────────────────────────────────────┘
```

## Integration Steps

### Step 1: Installation

```bash
pnpm install @superinstance/ux-adaptation
```

### Step 2: Initialize Engine

```typescript
// app.ts or main.ts
import { createAdaptationEngine, setUXAdaptationEngine } from '@superinstance/ux-adaptation';

const engine = createAdaptationEngine({
  enableLearning: true,
  enablePredictions: true,
  adaptationSensitivity: 0.7,
  minConfidenceThreshold: 0.6,
  adaptationTransitionDuration: 300,
  maxConcurrentAdaptations: 5
});

setUXAdaptationEngine(engine);
```

### Step 3: React Integration

```tsx
// App.tsx
import { useUXAdaptation, useBehaviorTracker } from '@superinstance/ux-adaptation';

function App() {
  const { currentContext, activeAdaptations } = useUXAdaptation();
  const { startTracking } = useBehaviorTracker();

  useEffect(() => {
    startTracking();
  }, []);

  return (
    <YourApplication />
  );
}
```

### Step 4: Wrap Components

```tsx
import { AdaptiveContainer } from '@superinstance/ux-adaptation';

function MyComponent() {
  return (
    <AdaptiveContainer id="my-component" className="custom-class">
      {/* Your content */}
    </AdaptiveContainer>
  );
}
```

### Step 5: Manual Behavior Tracking (Optional)

```typescript
// Track custom behaviors
engine.trackBehavior({
  type: 'feature_use',
  data: {
    feature: 'level_editor',
    duration: 5000,
    success: true
  },
  context: {
    task: 'designing',
    projectStage: 'development'
  }
});
```

## Framework-Specific Integration

### React

```tsx
import {
  useUXAdaptation,
  useBehaviorTracker,
  AdaptiveContainer,
  AdaptiveLayout
} from '@superinstance/ux-adaptation';

function ReactApp() {
  const { currentContext } = useUXAdaptation();
  const { startTracking } = useBehaviorTracker();

  useEffect(() => {
    startTracking();
  }, []);

  return (
    <AdaptiveLayout
      currentTask={currentContext.task}
      currentSkillLevel={currentContext.skillLevel}
      regions={[
        { id: 'main', component: <MainPanel />, priority: 1 },
        { id: 'sidebar', component: <Sidebar />, priority: 2 }
      ]}
    />
  );
}
```

### Vue

```vue
<template>
  <div id="app">
    <adaptive-container id="main-container">
      <main-panel />
    </adaptive-container>
  </div>
</template>

<script>
import { getUXAdaptationEngine } from '@superinstance/ux-adaptation';

export default {
  name: 'App',
  mounted() {
    const engine = getUXAdaptationEngine();

    // Track behavior
    engine.trackBehavior({
      type: 'feature_use',
      data: { feature: 'app_mounted' }
    });
  }
}
</script>
```

### Vanilla JavaScript

```javascript
import { getUXAdaptationEngine } from '@superinstance/ux-adaptation';

const engine = getUXAdaptationEngine();

// Track events
document.addEventListener('click', (e) => {
  engine.trackBehavior({
    type: 'mouse_click',
    data: {
      x: e.clientX,
      y: e.clientY,
      target: e.target.tagName
    }
  });
});

// Listen for adaptations
engine.on('adaptation', (event) => {
  const { adaptation } = event;
  console.log('Adaptation applied:', adaptation);

  // Apply changes to your UI
  applyAdaptation(adaptation);
});

function applyAdaptation(adaptation) {
  for (const change of adaptation.changes) {
    const element = document.getElementById(change.target);
    if (element) {
      element.style[change.property] = change.value;
    }
  }
}
```

## Event Integration

### Custom Events

```typescript
// Emit custom events that the system will track
const event = new CustomEvent('ux-behavior', {
  detail: {
    type: 'feature_use',
    data: { feature: 'my-feature' }
  }
});
window.dispatchEvent(event);
```

### Listen to Adaptations

```typescript
engine.on('adaptation', (event) => {
  console.log('Adaptation:', event.adaptation);
});

engine.on('context_changed', (context) => {
  console.log('Context:', context);
});

engine.on('prediction', (prediction) => {
  console.log('Prediction:', prediction);
});
```

## Styling Integration

### CSS Variables

```css
:root {
  --adaptation-transition-duration: 300ms;
  --adaptation-easing: ease-out;
}

.adaptive-container {
  transition: all var(--adaptation-transition-duration) var(--adaptation-easing);
}

/* Complexity levels */
.complexity-full {
  opacity: 1;
}

.complexity-reduced {
  opacity: 0.8;
}

.complexity-minimal {
  opacity: 0.6;
}

/* Animation intensity */
.animation-high {
  animation-duration: 0.3s;
}

.animation-medium {
  animation-duration: 0.5s;
}

.animation-low {
  animation-duration: 0.7s;
}

.animation-minimal {
  animation-duration: 1s;
}
```

### Tailwind Integration

```tsx
<AdaptiveContainer
  id="my-component"
  className={`
    transition-all duration-300 ease-out
    ${isAdapting ? 'transitioning' : ''}
    ${complexity === 'reduced' ? 'opacity-80' : ''}
    ${complexity === 'minimal' ? 'opacity-60' : ''}
  `}
>
  {/* Content */}
</AdaptiveContainer>
```

## Testing Integration

### Unit Tests

```typescript
import { UXAdaptationEngine } from '@superinstance/ux-adaptation';

describe('My Component', () => {
  let engine: UXAdaptationEngine;

  beforeEach(() => {
    engine = new UXAdaptationEngine({
      enableLearning: false,
      enablePredictions: false
    });
  });

  test('adapts to context', () => {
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

### Integration Tests

```typescript
describe('Integration', () => {
  test('full adaptation flow', async () => {
    const engine = createAdaptationEngine();

    // Track behaviors
    for (let i = 0; i < 10; i++) {
      engine.trackBehavior({
        type: 'key_press',
        data: { key: 'a' }
      });
    }

    // Wait for detection
    await new Promise(resolve => setTimeout(resolve, 1000));

    // Verify context
    const context = engine.getCurrentContext();
    expect(context.task).toBe('coding');

    // Verify adaptations
    const adaptations = engine.getActiveAdaptations();
    expect(adaptations.length).toBeGreaterThan(0);
  });
});
```

## Performance Considerations

### Optimize Behavior Tracking

```typescript
// Throttle expensive operations
import { throttle } from 'lodash';

const throttledTrack = throttle((behavior) => {
  engine.trackBehavior(behavior);
}, 100);

// Use throttled version
document.addEventListener('mousemove', (e) => {
  throttledTrack({
    type: 'mouse_move',
    data: { x: e.clientX, y: e.clientY }
  });
});
```

### Reduce History Size

```typescript
const engine = createAdaptationEngine({
  behaviorHistorySize: 1000, // Reduced from 5000
  adaptationHistorySize: 500 // Reduced from 1000
});
```

### Disable Predictions

```typescript
const engine = createAdaptationEngine({
  enablePredictions: false // If not needed
});
```

## Troubleshooting

### Adaptations Not Applying

1. Check engine is running
2. Verify confidence threshold
3. Check for overrides
4. Ensure event listeners are attached

### Poor Performance

1. Reduce history sizes
2. Disable predictions
3. Increase update intervals
4. Throttle behavior tracking

### Context Not Updating

1. Verify behavior tracking is working
2. Check update intervals
3. Ensure sufficient behavior history
4. Manually specify context if needed

## Best Practices

1. **Start Simple**: Begin with basic adaptations
2. **Test Thoroughly**: Validate all adaptations
3. **Listen to Users**: Use accept/reject signals
4. **Protect Focus**: Use protection periods
5. **Be Transparent**: Show what changed and why
6. **Provide Control**: Always allow overrides
7. **Monitor Performance**: Track adaptation effectiveness

## Resources

- [API Reference](./API_REFERENCE.md)
- [Usage Guide](./USAGE_GUIDE.md)
- [Examples](../examples/)
