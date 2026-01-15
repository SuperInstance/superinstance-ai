# Awakening System - Implementation Guide

**For Developers and Contributors**

---

## Quick Start

### 1. Install Dependencies

```bash
# Install awakening package
pnpm install @superinstance/awakening

# Install peer dependencies
pnpm install react react-dom framer-motion lucide-react
```

### 2. Basic Setup

```tsx
import { AwakeningProvider, useAwakening } from '@superinstance/awakening';

function App() {
  return (
    <AwakeningProvider config={{
      apiUrl: 'https://api.superinstance.ai/awakening',
      apiKey: process.env.AWAKENING_API_KEY,
    }}>
      <YourApp />
    </AwakeningProvider>
  );
}
```

### 3. Track First Creation

```tsx
function CreationComponent() {
  const { trackEvent } = useAwakening();

  const handleCreate = async (description: string) => {
    // Create the object
    await createObject(description);

    // Track the event
    await trackEvent({
      userId: 'user_123',
      eventType: 'first_creation',
      metadata: {
        description,
        timeSpent: 45,
        usedVoice: true,
      },
    });
  };
}
```

---

## Component Reference

### FirstWonder

The most important component in the awakening system.

```tsx
import { FirstWonder } from '@superinstance/awakening';

function MyApp() {
  const handleComplete = (data) => {
    console.log('User created:', data.description);
    console.log('Time spent:', data.timeSpent);
    console.log('Used voice:', data.usedVoice);
  };

  return (
    <FirstWonder
      onComplete={handleComplete}
      config={{
        welcomeMessage: 'Welcome to your creative journey!',
        firstCreationPrompt: 'What would you like to create?',
        firstCreationExamples: [
          'A red cube',
          'A blue sphere',
          'A green tree',
        ],
        celebrateFirstCreation: true,
        celebrationDuration: 5,
      }}
    />
  );
}
```

### Celebration

Trigger celebrations for achievements.

```tsx
import { Celebration, useCelebration } from '@superinstance/awakening';

function AchievementDisplay() {
  const { activeExperience, celebrate, clear } = useCelebration();

  const handleAchievement = () => {
    celebrate({
      id: 'achievement_10_creations',
      type: 'consecutive_creations',
      title: '10 Creations!',
      description: 'You\'ve created 10 times. Amazing!',
      triggerConditions: [{ type: 'creation_count', count: 10 }],
      celebrationType: 'confetti',
      celebrationIntensity: 3,
      learningMessage: 'Consistency is the key to mastery.',
      nextStepHint: 'Try a new technique',
      confidenceBoost: 15,
      experiencedAt: new Date().toISOString(),
    });
  };

  return (
    <>
      <button onClick={handleAchievement}>
        Unlock Achievement
      </button>

      {activeExperience && (
        <Celebration
          experience={activeExperience}
          onComplete={clear}
          duration={5}
        />
      )}
    </>
  );
}
```

### ProgressiveDiscovery

Guide users through learning paths.

```tsx
import { ProgressiveDiscovery } from '@superinstance/awakening';

function LearningPanel() {
  return (
    <ProgressiveDiscovery
      currentPersona="explorer"
      activePaths={[]}
      availablePaths={[
        {
          id: 'voice_commands',
          name: 'Voice Commands',
          description: 'Learn to create with your voice',
          forPersona: 'explorer',
          isCompleted: false,
          stages: [
            {
              id: 'basic_voice',
              name: 'Basic Voice Commands',
              description: 'Learn simple voice commands',
              learningObjectives: ['Speak to create', 'Modify with voice'],
              discoveryMethod: 'tutorial',
              content: {
                tutorial: {
                  steps: [
                    {
                      title: 'Say "Create a cube"',
                      instruction: 'Click the mic and say "Create a cube"',
                      voicePrompt: 'Click the microphone and say: Create a cube',
                      expectedAction: 'voice_command',
                      validationMethod: 'automatic',
                    },
                  ],
                  estimatedTime: 2,
                  difficulty: 1,
                  voiceGuided: true,
                },
              },
              completionCriteria: {
                type: 'action',
                requirements: { action: 'voice_command' },
              },
              rewards: {
                confidence: 10,
                badges: ['voice_basic'],
                unlocksFeature: 'voice_commands',
              },
              isStarted: false,
              isCompleted: false,
            },
          ],
        },
      ]}
      onStartPath={(pathId) => console.log('Starting:', pathId)}
      onCompleteStage={(pathId, stageId) => console.log('Completed:', stageId)}
      onDismiss={() => console.log('Dismissed')}
    />
  );
}
```

---

## Hook Reference

### useAwakening

Main hook for awakening system access.

```tsx
function Component() {
  const {
    state,
    loading,
    error,
    trackEvent,
    getState,
    startDiscoveryPath,
    completeDiscoveryStage,
    submitToShowcase,
    getInspirationFeed,
  } = useAwakening();

  // Track an event
  const handleEvent = async () => {
    await trackEvent({
      userId: 'user_123',
      eventType: 'first_creation',
      metadata: {},
    });
  };

  // Get user state
  const loadState = async () => {
    const userState = await getState('user_123');
    console.log('Current stage:', userState.currentStage);
    console.log('Confidence:', userState.metrics.creativeConfidence);
  };

  // Get recommendations
  const getRecommendations = async () => {
    const recs = await getRecommendations('user_123');
    console.log('Recommended actions:', recs);
  };
}
```

### useFirstWonder

Hook for First Wonder experience.

```tsx
function Component() {
  const { isActive, isCompleted, creationData, start, complete } = useFirstWonder();

  useEffect(() => {
    // Auto-start for new users
    if (!isCompleted) {
      start();
    }
  }, []);

  const handleComplete = (data) => {
    console.log('First wonder completed:', data);
    complete(data);
  };

  return (
    <>
      {isActive && (
        <FirstWonder onComplete={handleComplete} />
      )}
    </>
  );
}
```

### useCelebration

Hook for celebration system.

```tsx
function Component() {
  const { activeExperience, celebrate, clear } = useCelebration();

  const unlockAchievement = () => {
    celebrate({
      id: 'unique_id',
      type: 'first_creation',
      title: 'Achievement Unlocked!',
      description: 'You did something amazing',
      triggerConditions: [],
      celebrationType: 'fireworks',
      celebrationIntensity: 5,
      learningMessage: 'Keep up the great work!',
      nextStepHint: 'Try something new',
      confidenceBoost: 25,
      experiencedAt: new Date().toISOString(),
    });
  };

  return (
    <>
      <button onClick={unlockAchievement}>
        Celebrate!
      </button>

      {activeExperience && (
        <Celebration
          experience={activeExperience}
          onComplete={clear}
        />
      )}
    </>
  );
}
```

### useProgressiveDiscovery

Hook for discovery system.

```tsx
function Component() {
  const {
    isOpen,
    selectedPath,
    selectedStage,
    open,
    close,
    startPath,
  } = useProgressiveDiscovery();

  return (
    <>
      <button onClick={open}>
        Open Discovery
      </button>

      {isOpen && (
        <ProgressiveDiscovery
          currentPersona="explorer"
          activePaths={[]}
          availablePaths={paths}
          onStartPath={startPath}
          onCompleteStage={(pathId, stageId) => {}}
          onDismiss={close}
        />
      )}
    </>
  );
}
```

---

## Backend Integration

### Cloudflare Worker Setup

```typescript
import { AwakeningEngine } from '@superinstance/awakening';

export default {
  async fetch(request: Request, env: Env) {
    const engine = new AwakeningEngine(env);
    const url = new URL(request.url);

    // Handle event tracking
    if (url.pathname === '/event' && request.method === 'POST') {
      const data = await request.json();
      const result = await engine.trackEvent(data);
      return Response.json(result);
    }

    // Handle state requests
    if (url.pathname.startsWith('/state/') && request.method === 'GET') {
      const userId = url.pathname.split('/').pop();
      const state = await engine.getState(userId || '');
      return Response.json({ state });
    }

    // Handle recommendations
    if (url.pathname === '/recommendations' && request.method === 'GET') {
      const userId = url.searchParams.get('userId');
      const recommendations = await engine.getRecommendations(userId || '');
      return Response.json({ recommendations });
    }

    return new Response('Not found', { status: 404 });
  },
};
```

### Database Schema

```sql
-- Awakening state
CREATE TABLE awakening_state (
  user_id TEXT PRIMARY KEY,
  current_stage TEXT,
  current_persona TEXT,
  creative_confidence INTEGER,
  technical_confidence INTEGER,
  social_confidence INTEGER,
  total_creations INTEGER,
  total_experiments INTEGER,
  total_mistakes INTEGER,
  total_recoveries INTEGER,
  total_time_creating INTEGER,
  current_streak INTEGER,
  longest_streak INTEGER,
  shares_initiated INTEGER,
  shares_received INTEGER,
  collaborations INTEGER,
  inspired_others INTEGER,
  features_discovered INTEGER,
  features_mastered INTEGER,
  first_creation_at TEXT,
  last_active_at TEXT,
  awakened_at TEXT,
  created_at TEXT,
  updated_at TEXT
);

-- Experienced events
CREATE TABLE experienced_events (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  event_id TEXT,
  event_type TEXT,
  experienced_at TEXT,
  FOREIGN KEY (user_id) REFERENCES awakening_state(user_id)
);

-- Discovery progress
CREATE TABLE discovery_progress (
  id TEXT PRIMARY KEY,
  user_id TEXT,
  path_id TEXT,
  stage_id TEXT,
  is_completed INTEGER,
  started_at TEXT,
  completed_at TEXT,
  FOREIGN KEY (user_id) REFERENCES awakening_state(user_id)
);
```

---

## Testing

### Unit Tests

```typescript
import { AwakeningEngine } from '@superinstance/awakening';

describe('AwakeningEngine', () => {
  let engine: AwakeningEngine;

  beforeEach(() => {
    engine = new AwakeningEngine();
  });

  test('should track first creation event', async () => {
    const result = await engine.trackEvent({
      userId: 'test_user',
      eventType: 'first_creation',
      metadata: {
        description: 'Test creation',
        timeSpent: 45,
      },
    });

    expect(result.success).toBe(true);
    expect(result.experience).toBeDefined();
    expect(result.newStage).toBe('discovery');
  });

  test('should progress to flow stage', async () => {
    // Create 5 items, discover 2 features, share once
    for (let i = 0; i < 5; i++) {
      await engine.trackEvent({
        userId: 'test_user',
        eventType: 'first_creation',
      });
    }

    const state = await engine.getState('test_user');
    expect(state.currentStage).toBe('flow');
  });
});
```

### Integration Tests

```typescript
describe('First Wonder Flow', () => {
  test('should complete first wonder in under 60 seconds', async () => {
    const startTime = Date.now();

    // Trigger first wonder
    await triggerFirstWonder();

    // Complete creation
    await completeCreation('A red cube');

    const duration = (Date.now() - startTime) / 1000;
    expect(duration).toBeLessThan(60);
  });
});
```

---

## Performance Optimization

### Caching Strategy

```typescript
// Cache user state for 5 minutes
const stateCache = new Map<string, { state: AwakeningState; expiry: number }>();

async function getCachedState(userId: string): Promise<AwakeningState> {
  const cached = stateCache.get(userId);

  if (cached && cached.expiry > Date.now()) {
    return cached.state;
  }

  const state = await fetchState(userId);
  stateCache.set(userId, {
    state,
    expiry: Date.now() + 5 * 60 * 1000,
  });

  return state;
}
```

### Batch Event Tracking

```typescript
// Batch multiple events
const eventBatch = [
  { userId: 'user1', eventType: 'first_creation' },
  { userId: 'user1', eventType: 'feature_discovery' },
  { userId: 'user1', eventType: 'first_share' },
];

await Promise.all(eventBatch.map(event => trackEvent(event)));
```

---

## Deployment

### Environment Variables

```bash
# Awakening API
AWAKENING_API_URL=https://api.superinstance.ai/awakening
AWAKENING_API_KEY=your_api_key_here

# Database
DATABASE_URL=your_database_url

# Feature Flags
ENABLE_FIRST_WONDER=true
ENABLE_CELEBRATIONS=true
ENABLE_DISCOVERY=true
ENABLE_SHOWCASE=true
```

### Docker Configuration

```dockerfile
FROM node:20-alpine

WORKDIR /app

COPY package*.json ./
RUN npm ci --only=production

COPY . .
RUN npm run build

EXPOSE 3000

CMD ["npm", "start"]
```

---

## Troubleshooting

### Common Issues

**Celebration not displaying**
```typescript
// Ensure portal container exists
<div id="celebration-portal"></div>

// Check for React errors
console.error('Celebration error:', error);
```

**Events not tracking**
```typescript
// Verify API connection
const response = await fetch('/awakening/event', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify(eventData),
});

console.log('Response status:', response.status);
```

**State not persisting**
```typescript
// Check database connection
const dbState = await db.query('SELECT * FROM awakening_state WHERE user_id = ?', [userId]);
console.log('Database state:', dbState);
```

---

## Contributing

### Adding New Awakening Experiences

```typescript
// In AwakeningEngine.ts
private initializeExperiences(): void {
  this.addExperience({
    id: 'new_experience',
    type: 'new_event_type',
    title: 'New Achievement!',
    description: 'You did something new',
    triggerConditions: [{ type: 'your_condition', value: 1 }],
    celebrationType: 'confetti',
    celebrationIntensity: 3,
    learningMessage: 'Great job!',
    confidenceBoost: 10,
    experiencedAt: '',
  });
}
```

### Adding New Discovery Paths

```typescript
// In AwakeningEngine.ts
private initializeDiscoveryPaths(): void {
  this.addDiscoveryPath({
    id: 'new_path',
    name: 'New Learning Path',
    description: 'Learn something new',
    forPersona: 'explorer',
    isCompleted: false,
    stages: [
      // Your stages here
    ],
  });
}
```

---

## Resources

- **Architecture Docs**: `/docs/awakening/AWAKENING_ARCHITECTURE.md`
- **API Reference**: `/docs/awakening/API_REFERENCE.md`
- **GitHub**: https://github.com/SuperInstance/SuperInstance-ai
- **Community**: https://community.superinstance.ai

---

**Remember: We're not just building tools — we're building a new way to create.**
