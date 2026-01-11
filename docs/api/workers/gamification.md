# Gamification Worker API Documentation

The Gamification Worker provides a comprehensive gamification system with achievements, badges, XP, leveling, streaks, challenges, leaderboards, and rewards.

**Base URL**: `https://api.superinstance.ai`

---

## Overview

The gamification system includes:

- **XP & Leveling**: Earn experience points and level up
- **Achievements**: Unlock achievements for various accomplishments
- **Badges**: Collect badges for specific achievements
- **Streaks**: Maintain daily activity streaks
- **Challenges**: Participate in daily and weekly challenges
- **Leaderboards**: Compete on global and friends leaderboards
- **Rewards**: Redeem points for rewards
- **Multipliers**: Boost XP gains with special multipliers

---

## Authentication

```
Authorization: Bearer <jwt_token>
X-User-ID: <user_id>
```

The user ID can also be passed via query parameter or request body.

---

## Endpoints

### GET /profile

Get user's complete gamification profile.

**Response:**

```typescript
{
  userId: string;
  username: string;
  level: number;
  totalXP: number;
  currentLevelXP: number;
  nextLevelXP: number;
  progress: number;  // 0-1
  streak: {
    currentStreak: number;
    longestStreak: number;
    lastActivity: string;
    streakBonus: number;
  };
  achievements: {
    total: number;
    unlocked: number;
    progress: Record<string, {
      unlocked: boolean;
      progress: number;
      target: number;
    }>;
  };
  badges: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    earnedAt: string;
  }>;
  challenges: Array<{
    challengeId: string;
    name: string;
    progress: number;
    target: number;
    completed: boolean;
  }>;
  rewards: {
    grainBalance: number;
    availableRewards: number;
  };
  stats: UserStats;
  lastActiveAt: string;
  createdAt: string;
}
```

**Example:**

```bash
curl https://api.superinstance.ai/profile \
  -H "Authorization: Bearer <token>" \
  -H "X-User-ID: user_abc123"
```

---

### POST /xp

Award XP to a user.

**Request Body:**

```typescript
{
  userId: string;
  type: XPType;
  amount: number;
  source: string;
  metadata?: Record<string, unknown>;
}
```

**XPType values:**
- `session_complete` - Completed a learning session
- `puzzle_solve` - Solved a puzzle
- `puzzle_create` - Created a puzzle
- `tutorial_complete` - Finished a tutorial
- `agent_train` - Trained an agent
- `simulation_run` - Ran a simulation
- `community_share` - Shared to community
- `help_provided` - Helped another user
- `achievement_unlock` - Unlocked achievement
- `streak_bonus` - Streak milestone bonus

**Response:**

```typescript
{
  success: boolean;
  xpAwarded: number;
  multipliers: Array<{
    type: string;
    value: number;
    description: string;
  }>;
  newLevel?: number;
  levelUp: boolean;
  totalXP: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/xp \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user_abc123",
    "type": "puzzle_solve",
    "amount": 50,
    "source": "neural_networks",
    "metadata": {
      "puzzleId": "puzzle_456",
      "difficulty": 0.7,
      "timeTaken": 45000
    }
  }'
```

---

### POST /progress

Update progress on achievements and challenges.

**Request Body:**

```typescript
{
  userId: string;
  achievementId?: string;
  challengeId?: string;
  objectiveType?: string;
  amount: number;
}
```

**Response:**

```typescript
{
  achievementsUnlocked: Array<{
    id: string;
    name: string;
    description: string;
    xpReward: number;
    icon: string;
  }>;
  badgesEarned: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    rarity: string;
  }>;
  challengesCompleted: Array<{
    id: string;
    name: string;
    xpReward: number;
    grainReward: number;
  }>;
  levelUp: boolean;
  newLevel?: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/progress \
  -H "Authorization: Bearer <token>" \
  -H "Content-Type: application/json" \
  -d '{
    "userId": "user_abc123",
    "achievementId": "puzzle_master",
    "amount": 1
  }'
```

---

### POST /activity

Record activity for streak tracking.

**Request Body:**

```typescript
{
  minutes?: number;  // Activity minutes (default: 5)
}
```

**Response:**

```typescript
{
  streakMaintained: boolean;
  currentStreak: number;
  isNewDay: boolean;
  milestoneReached?: {
    title: string;
    description: string;
    days: number;
    bonusXP: number;
  } | null;
  streakBonus: number;
}
```

**Example:**

```bash
curl -X POST https://api.superinstance.ai/activity \
  -H "Authorization: Bearer <token>" \
  -H "X-User-ID: user_abc123" \
  -H "Content-Type: application/json" \
  -d '{"minutes": 30}'
```

---

### GET /streak

Get user's current streak information.

**Response:**

```typescript
{
  currentStreak: number;
  longestStreak: number;
  lastActivity: string;
  nextMilestone: {
    days: number;
    bonusXP: number;
  };
  streakHistory: Array<{
    date: string;
    activityMinutes: number;
    maintained: boolean;
  }>;
}
```

---

### POST /streak/claim

Claim a streak milestone bonus.

**Request Body:**

```typescript
{
  userId: string;
  days: number;
}
```

**Response:**

```typescript
{
  success: boolean;
  bonusXP: number;
  newStreak: number;
}
```

**Streak Milestones:**

| Days | Bonus XP | Title |
|------|----------|-------|
| 7 | 100 | Week Warrior |
| 14 | 250 | Two Week Titan |
| 30 | 500 | Monthly Master |
| 60 | 1000 | Double Diamond |
| 100 | 2000 | Century Club |
| 365 | 10000 | Year Legend |

---

### GET /achievements

Get all available achievements.

**Query Parameters:**
- `filter` - Filter: `all`, `unlocked`, `locked`, `in_progress`

**Response:**

```typescript
{
  achievements: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    category: string;
    xpReward: number;
    objectives: Array<{
      type: string;
      target: number;
      current: number;
    }>;
    unlocked: boolean;
    unlockedAt?: string;
    progress: number;  // 0-1
  }>;
}
```

---

### GET /achievements/progress

Get user's achievement progress.

**Response:**

```typescript
{
  userId: string;
  totalAchievements: number;
  unlockedCount: number;
  inProgressCount: number;
  achievements: Record<string, {
    unlocked: boolean;
    progress: number;
    target: number;
    unlockedAt?: string;
  }>;
}
```

---

### GET /badges

Get all available badges.

**Response:**

```typescript
{
  badges: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    rarity: 'common' | 'rare' | 'epic' | 'legendary';
    category: string;
    requirement: string;
  }>;
}
```

---

### GET /badges/collection

Get user's badge collection.

**Response:**

```typescript
{
  userId: string;
  totalBadges: number;
  badges: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    rarity: string;
    earnedAt: string;
  }>;
}
```

---

### GET /leaderboard

Get leaderboard rankings.

**Query Parameters:**
- `type` - `global`, `friends`, `category`
- `timeframe` - `all-time`, `weekly`, `daily`
- `category` - Category-specific leaderboard
- `limit` - Results per page (default: 100)
- `offset` - Pagination offset

**Response:**

```typescript
{
  leaderboard: {
    id: string;
    name: string;
    description: string;
    type: string;
    timeframe: string;
    entries: Array<{
      rank: number;
      userId: string;
      username: string;
      avatar?: string;
      score: number;
      level: number;
    }>;
    updatedAt: string;
    totalParticipants: number;
  };
}
```

**Example:**

```bash
curl "https://api.superinstance.ai/leaderboard?type=global&timeframe=weekly&limit=10" \
  -H "Authorization: Bearer <token>" \
  -H "X-User-ID: user_abc123"
```

---

### GET /leaderboard/friends

Get friends leaderboard.

**Query Parameters:**
- `timeframe` - `weekly`, `all-time`

**Response:**

```typescript
{
  leaderboard: {
    entries: Array<{
      rank: number;
      userId: string;
      username: string;
      score: number;
      isYou: boolean;
    }>;
  };
}
```

---

### GET /challenges

Get available challenges.

**Query Parameters:**
- `type` - `daily`, `weekly`, `special`
- `active` - `true` for active only
- `includeProgress` - Include user progress

**Response:**

```typescript
{
  challenges: Array<{
    id: string;
    name: string;
    description: string;
    type: 'daily' | 'weekly' | 'special';
    category: string;
    objectives: Array<{
      type: string;
      description: string;
      target: number;
    }>;
    rewards: {
      xp: number;
      grain: number;
      badges?: string[];
    };
    active: boolean;
    startsAt: string;
    endsAt: string;
  }>;
  progress?: Array<{
    challengeId: string;
    progress: Record<string, number>;
    completed: boolean;
  }>;
}
```

---

### POST /challenges/start

Start participating in a challenge.

**Request Body:**

```typescript
{
  challengeId: string;
}
```

**Response:**

```typescript
{
  success: boolean;
  error?: string;
}
```

---

### GET /rewards/shop

Get available rewards in the shop.

**Response:**

```typescript
{
  shopItems: Array<{
    id: string;
    name: string;
    description: string;
    icon: string;
    cost: number;  // In grains
    category: string;
    limited: boolean;
    stock?: number;
  }>;
}
```

---

### GET /rewards/balance

Get user's reward balance.

**Response:**

```typescript
{
  userId: string;
  grainBalance: number;
  grainEarned: number;
  grainSpent: number;
  purchaseHistory: Array<{
    itemId: string;
    itemName: string;
    cost: number;
    purchasedAt: string;
  }>;
}
```

---

### POST /rewards/redeem

Redeem a reward from the shop.

**Request Body:**

```typescript
{
  rewardId: string;
}
```

**Response:**

```typescript
{
  success: boolean;
  reward?: {
    id: string;
    name: string;
    description: string;
  };
  error?: string;
  newBalance?: number;
}
```

---

### GET /notifications

Get user's notifications.

**Query Parameters:**
- `unread` - `true` for unread only

**Response:**

```typescript
{
  notifications: Array<{
    id: string;
    type: string;
    title: string;
    message: string;
    icon: string;
    priority: 'low' | 'normal' | 'high';
    read: boolean;
    metadata?: Record<string, unknown>;
    createdAt: string;
  }>;
}
```

---

### PUT /notifications/read

Mark notifications as read.

**Request Body:**

```typescript
{
  notificationIds?: string[];  // Specific IDs, or all if omitted
}
```

**Response:**

```typescript
{
  success: boolean;
}
```

---

### POST /event

Process a gamification event (bulk event handler).

**Request Body:**

```typescript
{
  eventType: 'activity' | 'progress';
  userId: string;
  data: Record<string, unknown>;
}
```

**Response:**

```typescript
{
  success: boolean;
}
```

---

## Data Models

### UserGamificationProfile

```typescript
interface UserGamificationProfile {
  userId: string;
  username: string;
  level: number;
  totalXP: number;
  currentLevelXP: number;
  nextLevelXP: number;
  streak: StreakInfo;
  achievements: AchievementProgress;
  badges: Badge[];
  challenges: ChallengeProgress[];
  rewards: RewardBalance;
  stats: UserStats;
  lastActiveAt: string;
  createdAt: string;
}
```

### UserStats

```typescript
interface UserStats {
  totalSessions: number;
  totalSessionMinutes: number;
  puzzlesCompleted: number;
  puzzlesCreated: number;
  tutorialsCompleted: number;
  agentsTrained: number;
  simulationsRun: number;
  communityContributions: number;
  helpReceived: number;
  helpProvided: number;
  perfectScores: number;
}
```

### Achievement

```typescript
interface Achievement {
  id: string;
  name: string;
  description: string;
  icon: string;
  category: string;
  xpReward: number;
  objectives: Array<{
    type: string;
    description: string;
    target: number;
    current: number;
  }>;
  unlocked: boolean;
  unlockedAt?: string;
}
```

### Badge

```typescript
interface Badge {
  id: string;
  name: string;
  description: string;
  icon: string;
  rarity: 'common' | 'rare' | 'epic' | 'legendary';
  category: string;
  requirement: string;
  earnedAt?: string;
}
```

### Challenge

```typescript
interface Challenge {
  id: string;
  name: string;
  description: string;
  type: 'daily' | 'weekly' | 'special';
  category: string;
  objectives: Array<{
    type: string;
    description: string;
    target: number;
  }>;
  rewards: {
    xp: number;
    grain: number;
    badges?: string[];
  };
  active: boolean;
  startsAt: string;
  endsAt: string;
}
```

---

## Leveling System

### XP Requirements by Level

Levels use an exponential curve:

```
XP required for level N = base * (multiplier ^ (N - 1))
```

- Base: 100 XP
- Multiplier: 1.5

| Level | Total XP | XP to Next |
|-------|----------|------------|
| 1 | 0 | 100 |
| 2 | 100 | 150 |
| 3 | 250 | 225 |
| 4 | 475 | 338 |
| 5 | 813 | 506 |
| 10 | ~5,800 | ~1,700 |
| 20 | ~330,000 | ~100,000 |
| 50 | ~2.5B | ~750M |

---

## Multipliers

XP can be multiplied by various factors:

| Source | Multiplier | Duration |
|--------|------------|----------|
| Daily Login | 1.5x | 1 hour |
| Streak Bonus | 2x | 30 minutes |
| Premium | 1.5x | Always |
| Event | 3x | Event duration |
| First Time | 2x | One-time per activity |

Multipliers stack additively: `1.5 + 0.5 = 2.0x`

---

## Scheduled Events

The gamification worker runs scheduled tasks:

| Cron | Task |
|------|------|
| `0 0 * * *` | Refresh daily challenges |
| `0 0 * * 1` | Refresh weekly challenges |
| `0 * * * *` | Create leaderboard snapshots |
| `0 3 * * *` | Cleanup expired data |

---

## See Also

- [Session Worker](./session.md) - Session XP rewards
- [Bazaar Marketplace](./bazaar-marketplace.md) - Grain transactions
- [Memory Worker](./memory.md) - Achievement context

---

*Last updated: 2026-01-11*
