# SuperInstance.AI - Adaptive AI Director Research
## Left 4 Dead-Style Dynamic Difficulty Adjustment

**Document Version**: 1.0
**Date**: 2026-01-11
**Research Focus**: Real-time difficulty adjustment based on player performance

---

## Executive Summary

The AI Director from Left 4 Dead revolutionized procedural games by introducing real-time difficulty adjustment. Instead of fixed difficulty, the Director monitors player state and adjusts enemy placement, resource availability, and pacing on the fly.

### Key Insight from Research

> "The goal of the AI Director is not to make the game easier or harder, but to maintain **flow state**—the sweet spot where players are challenged but not overwhelmed, engaged but not bored."

---

## The AI Director Model

### What the Director Monitors

```
┌─────────────────────────────────────────────────────────────┐
│                    AI Director Monitors                      │
├─────────────────────────────────────────────────────────────┤
│                                                             │
│  Player State:                    Environment State:         │
│  ├─ Health (0-100%)               ├─ Active enemies         │
│  ├─ Resources (ammo, health)      ├─ Available cover        │
│  ├─ Recent deaths                 ├─ Escape routes          │
│  ├─ Accuracy (hits/shots)         ├─ Lighting conditions    │
│  └─ Position (proximity)          └─ Resource spawns        │
│                                                             │
│  Behavioral Metrics:                                        │
│  ├─ Time since last combat         └─ Panic events         │
│  ├─ Movement speed (cautious?)                           │
│  ├─ Communication (chat/voice)                          │
│  └─ Progress rate (rushing?)                             │
│                                                             │
└─────────────────────────────────────────────────────────────┘
```

### The Pacing Curve

```
Intensity
   │
100%│           ╱╲                    ╱╲
    │          ╱  ╲                  ╱  ╲
 75%│         ╱    ╲                ╱    ╲
    │        ╱      ╲              ╱      ╲
 50%│       ╱        ╲            ╱        ╲
    │      ╱          ╲          ╱          ╲
 25%│     ╱            ╲        ╱            ╲
    │    ╱              ╲      ╱              ╲
  0%└───┬────────────────┬─────┬────────────────┬─────►
      Safe              Event Safe              Event
      (Relax)           (Combat)                (Boss)

Key Concepts:
- Tension builds, releases (safe room)
- Peaks should be unpredictable but fair
- Always give recovery time between peaks
```

---

## Games to Study

### 1. Left 4 Dead (Original Director)

| Metric | How Measured | Director Response |
|--------|--------------|-------------------|
| Health | Low → Trigger | Reduce spawned commons, add health kits |
| Ammo | Low → Trigger | More ammo piles, fewer tanks |
| Pace | Rushing → Trigger | Spawn zombies ahead, block paths |
| Skill | High accuracy → Trigger | More specials, fewer commons |
| Coordination | Staying together → Trigger | Split them up (smoker pulls) |

**Key Innovation:** Director doesn't just spawn enemies randomly—it creates **narrative moments**.

### 2. Left 4 Dead 2 (Director 2.0)

New features:
- **Dynamic Paths:** Alternate routes based on team performance
- **Real-time Path Modification:** Open/close doors mid-game
- **Weather System:** Storms that change visibility and audio
- **Event Variety:** Gauntlets vs. Crescendos

### 3. Deep Rock Galactic

**Mission Modifiers:**
- Low Oxygen → Movement penalty, urgency
- Double Damage → More lethal, careful play
- Swarmageddon → More enemies, chaos

**Adjustment:** If team struggling, reduce modifier intensity.

### 4. Risk of Rain 2

**Scaling Difficulty:**
- Time-based difficulty increase
- Item RNG affects difficulty
- Director chooses from available monster pool

**Player Control:** Can activate Artifact of Command to choose spawns.

### 5. Hades

**God Mode:**
- Death reduces damage taken by 2%
- Permanent across runs
- Lets anyone eventually complete

**Godly Boons:**
- Make abilities stronger
- Unlocked after clearing game
- For mastery/variety, not accessibility

---

## Application to StudyLoG.AI Stages

### Stage 1: Cognitive Mill

**Player Metrics:**
```typescript
interface CognitiveMillMetrics {
  // Progress
  tokensCollected: number;
  tokensRequired: number;
  currentLayer: number;
  totalLayers: number;

  // Performance
  timeInLevel: number;
  hintsUsed: number;
  mistakesMade: number;
  averageAttentionTime: number;

  // Engagement
  clicksPerSecond: number;
  idleTime: number;
  rageClicks: number;  // Frustration indicator

  // Learning
  conceptRetention: number;  // Remembered previous concepts?
  patternRecognition: number;
}
```

**Director Responses:**

| Situation | Director Action |
|-----------|-----------------|
| Player stuck 2+ minutes | Show subtle hint |
| Rage clicking (frustrated) | Reduce puzzle complexity |
| Speeding through | Add optional challenges |
| High accuracy | Increase token scatter |
| Low retention | Reintroduce previous concepts |

### Stage 2: Electronics Playground

**Player Metrics:**
```typescript
interface ElectronicsMetrics {
  // Circuit building
  componentsPlaced: number;
  wireLength: number;
  attemptsBeforeSuccess: number;

  // Understanding
  predictsOutcome: boolean;  // Does player test mentally first?
  usesMultimeter: boolean;
  readsSchematic: boolean;

  // Frustration
  rebuildsSameCircuit: number;  // Trying same thing repeatedly
  timeSinceProgress: number;
}
```

**Director Responses:**

| Situation | Director Action |
|-----------|-----------------|
| Rebuilds same circuit 3x | Highlight what's wrong |
| No multimeter use | Prompt "Have you measured...?" |
| Fast solver | Add hidden complexity |
| Struggles with concept | Add tutorial tooltip |
| Long idle time | Check if confused or away |

### Stage 3: Intelligence Ranch

**Player Metrics:**
```typescript
interface RanchMetrics {
  // Agent progress
  agentLevel: number;
  trainingSuccessRate: number;
  breedingAttempts: number;

  // Engagement
  namedAgents: number;  // Emotional attachment
  timeSpentPerSession: number;

  // Mastery
  efficientBreeding: boolean;
  eliteAgentsProduced: number;
}
```

**Director Responses:**

| Situation | Director Action |
|-----------|-----------------|
| No agent names | Suggest naming, add personality prompts |
| All agents same | Unlock new trait type |
| High success rate | Introduce breeding challenges |
| Poor breeding results | Offer "lucky" item |
| Long sessions | Suggest break with autosave reminder |

### Stage 4: Sitka Sound

**Player Metrics:**
```typescript
interface SitkaSoundMetrics {
  // Ecosystem interaction
  speciesObserved: number;
  predationEvents: number;
  migrationPredictions: number;

  // Understanding
  identifiedFoodWeb: boolean;
  explainedBehavior: boolean;

  // Enjoyment
  timeObserving: number;
  screenshotsTaken: number;
}
```

**Director Responses:**

| Situation | Director Action |
|-----------|-----------------|
| Just watching | Trigger interesting event |
| Trying to interact | Make system responsive |
| Confused by behavior | Add thought bubbles to agents |
| High engagement | Rare species event |
| Not observing | Add visual attractors |

---

## Implementation Recommendations

### Director Architecture

```typescript
class AIDirector {
  private metrics: Metrics;
  private currentState: DirectorState;
  readonly config: DirectorConfig;

  // Called every frame
  update(dt: number): void {
    // Update metrics
    this.metrics = this.collectMetrics();

    // Determine state
    this.currentState = this.evaluateState();

    // Apply adjustments
    this.applyAdjustments();
  }

  private evaluateState(): DirectorState {
    const intensity = this.calculateIntensity();
    const trend = this.calculateTrend();

    if (intensity > 0.8 && trend === 'increasing') {
      return 'OVERWHELMED';
    }
    if (intensity < 0.3 && trend === 'decreasing') {
      return 'BORED';
    }
    if (this.metrics.timeSinceProgress > 120000) { // 2 minutes
      return 'STUCK';
    }
    return 'FLOW';
  }

  private applyAdjustments(): void {
    switch (this.currentState) {
      case 'OVERWHELMED':
        this.reduceDifficulty();
        this.addRelief();
        break;
      case 'BORED':
        this.increaseDifficulty();
        this.addChallenge();
        break;
      case 'STUCK':
        this.offerHint();
        break;
      case 'FLOW':
        // Maintain current state
        break;
    }
  }
}
```

### Subtle vs Overt Adjustments

**Subtle (Player shouldn't notice):**
- Spawn enemies slightly further away
- Add one more health pickup
- Reduce enemy accuracy by 5%
- Extend timer by 10 seconds

**Overt (Player knows something changed):**
- "Director noticed you're struggling..."
- Added item appears with glow effect
- Music change for intensity
- Environmental clue

**Rule of Thumb:** 80% subtle, 20% overt. Player should feel challenged, not managed.

### Player Profiling

```typescript
interface PlayerProfile {
  sessionId: string;
  skillLevel: 'beginner' | 'intermediate' | 'expert';
  playStyle: 'cautious' | 'balanced' | 'aggressive';
  frustration: number;  // 0-1
  engagement: number;   // 0-1
  preferredDifficulty: number;  // 0-1

  // Learning from past sessions
  history: {
    totalPlayTime: number;
    completionRate: number;
    averageAttempts: number;
    favoriteStages: string[];
  };
}

class PlayerProfiler {
  private profiles: Map<string, PlayerProfile> = new Map();

  getOrCreate(sessionId: string): PlayerProfile {
    if (!this.profiles.has(sessionId)) {
      this.profiles.set(sessionId, this.createProfile());
    }
    return this.profiles.get(sessionId)!;
  }

  update(sessionId: string, metrics: Metrics): void {
    const profile = this.getOrCreate(sessionId);

    // Update based on recent behavior
    if (metrics.rageClicks > 5) {
      profile.frustration = Math.min(1, profile.frustration + 0.1);
    }
    if (metrics.timeSinceProgress < 30000) {
      profile.engagement = Math.min(1, profile.engagement + 0.05);
    }

    // Classify skill level
    profile.skillLevel = this.classifySkill(metrics);
  }

  private classifySkill(metrics: Metrics): 'beginner' | 'intermediate' | 'expert' {
    if (metrics.accuracy > 0.8 && metrics.deaths < 1) return 'expert';
    if (metrics.accuracy > 0.5 && metrics.deaths < 3) return 'intermediate';
    return 'beginner';
  }
}
```

---

## Pacing Curve Design

### Cognitive Mill Pacing

```
Intensity
   │
   │     Tutorial    Puzzle    Challenge    Boss
   │        ├────────┤────────┤────────┤
   │        │        │        │        │
100│  Token │  Find  │ Route  │ Fight │
    │  spawn│  path  │ find  │  core  │
 75│    ╱  │   ╱    │   ╱    │   ╱   │
    │   ╱   │  ╱     │  ╱     │  ╱    │
 50│  ╱    │ ╱      │ ╱      │ ╱     │
    │ ╱     │╱       │╱       │╱      │
 25│╱      ╱         ╱         ╱       │
    │       ╱         ╱         ╱       │
  0└───────┴─────────┴─────────┴───────►
      30s      60s      90s     120s

Each stage builds on previous concepts.
```

---

## Priority Implementation Order

| Priority | Feature | Complexity | Impact |
|----------|---------|------------|--------|
| 1 | Metric collection system | Medium | Critical |
| 2 | Basic state machine | Low | High |
| 3 | Hint system (stuck detection) | Medium | High |
| 4 | Resource adjustment | Medium | Medium |
| 5 | Player profiling | High | High |
| 6 | Pacing curves | Low | Medium |

---

## Design Principles

1. **Maintain Flow State**: Goal is engagement, not victory
2. **Subtle Over Overt**: 80% of adjustments should be unnoticeable
3. **Respect Player Agency**: Don't take control away
4. **Learn from Behavior**: Profile players for better recommendations
5. **Provide Options**: Let players opt-out of Director assistance

---

## References

- Left 4 Dead - Valve
- Left 4 Dead 2 - Valve
- Deep Rock Galactic - Ghost Ship Games
- Risk of Rain 2 - Hopoo Games
- Hades - Supergiant Games
