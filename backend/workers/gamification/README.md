# Gamification System Worker

Achievements, badges, leaderboards, XP, streaks, challenges, and rewards for StudyLoG.AI engagement.

## Overview

The Gamification System Worker provides comprehensive engagement tracking and rewards for the StudyLoG.AI platform. It manages user progression through multiple interconnected systems:

- **Achievements**: Unlockable milestones across different categories
- **Badges**: Collectible badges for showcasing accomplishments
- **Leaderboards**: Competitive rankings across multiple timeframes
- **XP & Leveling**: Experience-based progression with level rewards
- **Streaks**: Daily activity tracking with milestone bonuses
- **Challenges**: Daily, weekly, and seasonal challenges
- **Rewards**: Shop system with currency (Copper/Grains) and redemptions

## Architecture

```
gamification/
├── index.ts              # Main worker entry point
├── types.ts              # TypeScript type definitions
├── achievement-system.ts # Achievement definitions and tracking
├── badge-system.ts       # Badge collection and display
├── leaderboard.ts        # Competitive rankings
├── leveling.ts           # XP and level calculations
├── streak-tracker.ts     # Daily streak tracking
├── reward-issuer.ts      # Reward shop and issuance
├── challenge-system.ts   # Daily/weekly challenges
├── package.json          # Dependencies
├── wrangler.toml         # Cloudflare Worker config
└── tsconfig.json         # TypeScript config
```

## API Endpoints

### Profile Management

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/profile` | Get user's gamification profile |

### XP & Progression

| Method | Endpoint | Description |
|--------|----------|-------------|
| POST | `/xp` | Award XP to a user |
| POST | `/progress` | Update achievement/challenge progress |
| POST | `/activity` | Record activity for streaks |

### Achievements

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/achievements` | Get all achievements |
| GET | `/achievements/progress` | Get user's achievement progress |

### Badges

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/badges` | Get all badges |
| GET | `/badges/collection` | Get user's badge collection |

### Leaderboards

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/leaderboard` | Get global leaderboard |
| GET | `/leaderboard/friends` | Get friends leaderboard |

### Challenges

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/challenges` | Get available challenges |
| POST | `/challenges/start` | Start a challenge |

### Rewards

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/rewards/shop` | Get reward shop items |
| GET | `/rewards/balance` | Get user's currency balance |
| POST | `/rewards/redeem` | Redeem a reward |

### Streaks

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/streak` | Get user's streak info |
| POST | `/streak/claim` | Claim streak milestone bonus |

### Notifications

| Method | Endpoint | Description |
|--------|----------|-------------|
| GET | `/notifications` | Get user notifications |
| PUT | `/notifications/read` | Mark notifications as read |

## Achievement Categories

- **Cognitive Mill**: Tutorial and learning milestones
- **Intelligence Ranch**: Agent training achievements
- **Sitka Sound**: Multi-agent simulation achievements
- **Social**: Community and helper achievements
- **Creator**: Content creation achievements
- **Explorer**: Puzzle and exploration achievements
- **Mastery**: Perfection and level achievements

## Badge Tiers

| Tier | Color | Points |
|------|-------|--------|
| Common | Gray | 10 |
| Rare | Blue | 25 |
| Epic | Purple | 50 |
| Legendary | Gold | 100 |
| Mythic | Rainbow | 500 |

## Challenge Types

- **Daily**: Refresh every day at midnight UTC
- **Weekly**: Refresh every Monday at midnight UTC
- **Seasonal**: 90-day challenges with major rewards

## Currencies

- **Copper**: Basic currency earned through activities
- **Grains**: Premium currency for special purchases

## Deployment

```bash
# Install dependencies
npm install

# Development server
npm run dev

# Deploy to Cloudflare
npm run deploy

# Type check
npm run typecheck
```

## Configuration

Set up your Cloudflare resources:

```bash
# Create KV namespace
wrangler kv:namespace create GAMIFICATION_KV
wrangler kv:namespace create GAMIFICATION_KV --preview

# Create D1 database
wrangler d1 create studylog_gamification
```

Update `wrangler.toml` with the returned IDs.

## Scheduled Tasks

The worker runs scheduled tasks via cron triggers:

- `0 0 * * *` - Refresh daily challenges
- `0 0 * * 1` - Refresh weekly challenges
- `0 * * * *` - Create leaderboard snapshots
- `0 3 * * *` - Cleanup old data

## Integration with StudyLoG.AI

This worker integrates with:

- **Cognitive Mill**: Tracks tutorial completions and learning time
- **Intelligence Ranch**: Tracks agent training and skill unlocks
- **Sitka Sound**: Tracks simulation runs and complexity
- **Bazaar**: Tracks content creation and community engagement

## Cross-Product Compatibility

The gamification system is designed to work across multiple products:

- StudyLoG.AI (education)
- DMLoG.AI (TTRPG)
- Future products

User progress and achievements can transfer between products.
