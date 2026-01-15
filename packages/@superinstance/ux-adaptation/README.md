# @superinstance/ux-adaptation

Real-time UX adaptation system that dynamically adjusts interface based on user behavior, context, and preferences.

## Philosophy

**"The interface should mold itself to the user, not the other way around."**

This system creates a responsive partnership between user and interface, adapting in real-time to:

- **Task context** - What the user is trying to accomplish
- **Skill level** - Beginner to expert adjustments
- **Flow state** - Protecting focus and minimizing distractions
- **Frustration** - Proactive help when needed
- **Energy level** - Matching interface energy to user energy
- **Collaboration** - Enabling social features appropriately

## Features

### Real-Time Adaptation Dimensions

1. **Task-Based Adaptation**
   - Detects current task (coding, testing, playing, learning)
   - Adjusts UI layout for optimal task flow
   - Surfaces relevant tools and hides distractions
   - Anticipates next needed tools

2. **Skill-Level Adaptation**
   - Detects user expertise level
   - Adjusts complexity accordingly
   - Shows/hides advanced features
   - Adapts explanation depth

3. **Flow State Optimization**
   - Detects when user is "in the zone"
   - Minimizes interruptions
   - Provides subtle guidance
   - Protects focus

4. **Frustration Detection**
   - Detects signs of frustration
   - Offers help proactively
   - Suggests alternatives
   - Reduces complexity

5. **Energy/Engagement Adaptation**
   - Detects energy level
   - Adjusts interface energy
   - Modifies animation intensity
   - Adapts feedback frequency

6. **Context-Aware Assistance**
   - Understands what user is working on
   - Provides relevant suggestions
   - Shows context-appropriate tools
   - Adapts to project stage

7. **Social/Individual Adaptation**
   - Detects if working alone or collaboratively
   - Adjusts for social context
   - Enables collaboration features
   - Manages shared experiences

## Installation

```bash
pnpm install @superinstance/ux-adaptation
```

## Quick Start

### Basic Setup

```typescript
import { createAdaptationEngine } from '@superinstance/ux-adaptation';

// Create and start the engine
const engine = createAdaptationEngine({
  enableLearning: true,
  enablePredictions: true,
  adaptationSensitivity: 0.7
});

// The engine will automatically start tracking behavior
// and adapting the interface
```

### React Integration

```tsx
import { useUXAdaptation, AdaptiveContainer, AdaptiveLayout } from '@superinstance/ux-adaptation';

function MyApp() {
  const {
    currentContext,
    activeAdaptations,
    trackBehavior
  } = useUXAdaptation({
    enabled: true,
    onContextChange: (context) => {
      console.log('Context changed:', context);
    }
  });

  return (
    <AdaptiveLayout
      currentTask={currentContext.task}
      currentSkillLevel={currentContext.skillLevel}
      regions={[
        {
          id: 'editor',
          component: <Editor />,
          priority: 1,
          tasks: ['coding', 'debugging']
        },
        {
          id: 'preview',
          component: <GamePreview />,
          priority: 2,
          tasks: ['playing']
        }
      ]}
    />
  );
}
```

### Manual Behavior Tracking

```typescript
import { getUXAdaptationEngine } from '@superinstance/ux-adaptation';

// Track user behavior
const engine = getUXAdaptationEngine();

engine.trackBehavior({
  type: 'command',
  data: {
    command: 'save',
    args: { file: 'game.ts' }
  },
  context: {
    task: 'coding'
  }
});
```

## API Reference

### UXAdaptationEngine

Main orchestrator for the adaptation system.

```typescript
class UXAdaptationEngine extends EventEmitter {
  // Lifecycle
  async start(): Promise<void>
  async stop(): Promise<void>

  // Behavior tracking
  trackBehavior(behavior: Omit<UserBehavior, 'id' | 'timestamp'>): void

  // Context
  getCurrentContext(): BehaviorContext

  // Adaptations
  acceptAdaptation(adaptationId: string): Promise<void>
  rejectAdaptation(adaptationId: string): Promise<void>
  overrideAdaptationType(adaptationType: string, override: boolean): void

  // Protection periods
  enableProtectionPeriod(
    type: 'flow_state' | 'critical_task' | 'user_defined',
    duration?: number
  ): void

  // Statistics
  getStats(): AdaptationStats
  getActiveAdaptations(): Adaptation[]
}
```

### React Components

#### AdaptiveContainer

A container component that responds to UX adaptations.

```tsx
<AdaptiveContainer
  id="my-component"
  className="custom-class"
  onAdaptation={(changes) => console.log('Adapted:', changes)}
>
  {/* Your content */}
</AdaptiveContainer>
```

**Props:**
- `id` (required): Unique identifier for the component
- `children`: Content to be wrapped
- `className`: Additional CSS classes
- `style`: Inline styles
- `onAdaptation`: Callback when adaptation is applied
- `onRevert`: Callback when adaptation is reverted

#### AdaptiveLayout

Layout system that adapts to task and context.

```tsx
<AdaptiveLayout
  currentTask="coding"
  currentSkillLevel="intermediate"
  regions={[
    {
      id: 'editor',
      component: <Editor />,
      priority: 1,
      tasks: ['coding', 'debugging']
    }
  ]}
/>
```

**Props:**
- `regions`: Array of layout regions
- `currentTask`: Current task context
- `currentSkillLevel`: Current skill level context
- `className`: Additional CSS classes

### React Hooks

#### useUXAdaptation

Main hook for UX adaptation integration.

```typescript
const {
  isInitialized,
  currentContext,
  activeAdaptations,
  trackBehavior,
  acceptAdaptation,
  rejectAdaptation,
  overrideAdaptationType
} = useUXAdaptation({
  enabled: true,
  onAdaptation: (adaptation) => {},
  onContextChange: (context) => {}
});
```

#### useBehaviorTracker

Hook for automatic behavior tracking.

```typescript
const { startTracking, stopTracking, isTracking } = useBehaviorTracker();

useEffect(() => {
  startTracking();
  return () => stopTracking();
}, []);
```

#### useContextAwareUI

Hook for context-aware UI props.

```typescript
const { context, isAdapting, getUIProps } = useContextAwareUI();

<div {...getUIProps()}>
  {/* Content that responds to context */}
</div>
```

#### useAdaptiveFeatures

Hook for adaptive feature toggles.

```typescript
const { features, isFeatureEnabled } = useAdaptiveFeatures();

{isFeatureEnabled('autocomplete') && <Autocomplete />}
```

## Configuration

```typescript
interface AdaptationConfig {
  // Enable learning from user feedback
  enableLearning: boolean;

  // Enable predictive adaptations
  enablePredictions: boolean;

  // How sensitive the system is to context changes (0-1)
  adaptationSensitivity: number;

  // Minimum confidence for applying adaptations (0-1)
  minConfidenceThreshold: number;

  // Default transition duration for UI changes (ms)
  adaptationTransitionDuration: number;

  // Maximum concurrent adaptations
  maxConcurrentAdaptations: number;

  // Size of adaptation history
  adaptationHistorySize: number;

  // Size of behavior history
  behaviorHistorySize: number;

  // Protection periods for minimizing interruptions
  protectionPeriods: ProtectionPeriod[];
}
```

## Behavior Tracking

The system tracks various user behaviors:

- **Mouse movement** - Speed and patterns
- **Clicks** - Frequency and targets
- **Keyboard input** - Typing patterns and shortcuts
- **Commands** - Frequency and sequences
- **Errors** - Frequency and types
- **Feature usage** - Which features are used
- **Idle time** - Periods of inactivity

## Adaptation Types

The system can adapt various aspects of the UI:

1. **Layout** - Reorganize interface elements
2. **Complexity** - Show/hide advanced features
3. **Assistance** - Offer guidance and help
4. **Feedback** - Adjust feedback frequency
5. **Animation** - Modify animation intensity
6. **Tools** - Surface relevant tools
7. **Shortcuts** - Show keyboard shortcuts
8. **Theme** - Adjust visual theme

## Performance Targets

- **Detect context change**: <100ms
- **Apply adaptation**: <200ms
- **Learn preferences**: 5-10 interactions
- **Predict next need**: 70%+ accuracy

## Best Practices

1. **Start Simple**: Begin with basic adaptations and gradually add more
2. **Respect User Autonomy**: Always allow users to override adaptations
3. **Provide Feedback**: Show what changed and why
4. **Learn from Feedback**: Use accept/reject signals to improve
5. **Protect Flow State**: Minimize interruptions during focused work
6. **Be Subtle**: Adaptations should be smooth and gradual
7. **Test Thoroughly**: Validate adaptations don't break workflows

## Examples

### Task-Specific Layout

```typescript
// Automatically switch layouts based on task
const taskAdaptations = await engine.generateTaskAdaptations('coding');

// Will create a focused coding layout with:
// - Maximized editor area
// - Relevant tools (autocomplete, snippets)
// - Minimized distractions
```

### Skill-Level Adjustment

```typescript
// Detect beginner user and provide extra guidance
const skillAdaptations = await engine.generateSkillAdaptations('beginner');

// Will enable:
// - Verbose explanations
// - Hints and tooltips
// - Keyboard shortcut hints
// - Simplified interface
```

### Frustration Detection

```typescript
// Detect high frustration and offer help
const frustrationAdaptations = await engine.generateFrustrationAdaptations('high');

// Will trigger:
// - Proactive help offer
// - Reduced interface complexity
// - Alternative approaches
// - Guidance suggestions
```

### Protection Periods

```typescript
// Enable protection during focused work
engine.enableProtectionPeriod('flow_state', 30 * 60 * 1000);

// Minimizes all but critical adaptations
// Preserves user's focus
```

## License

MIT

## Contributing

Contributions are welcome! Please see our contributing guidelines.

## Support

For issues and questions, please use our issue tracker.
