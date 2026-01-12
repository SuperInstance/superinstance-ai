# StudyLoG.AI - Progression System Design Document

**Document Version**: 1.0
**Date**: 2026-01-11
**Status**: Design Phase
**Author**: Game Design Lead

---

## Executive Summary

This document defines the world-class progression system for StudyLoG.AI, synthesizing best practices from roguelites (Hades, Dead Cells, Slay the Spire), live service games (Destiny 2, Warframe), idle games (Cookie Clicker, Adventure Capitalist), and mobile hits (Brawl Stars, Genshin Impact).

The progression system is built on **four pillars**:

1. **Immediate Feedback Loops** - Seconds to minutes (token collection, puzzle solves)
2. **Session Progression** - Minutes to hours (level completion, skill unlocks)
3. **Meta-Progression** - Hours to days (permanent upgrades, account levels)
4. **Identity Progression** - Weeks to months (mastery titles, social standing)

### Core Design Philosophy

> "Progress should be visible, valuable, and shareable at every timescale."

---

## Table of Contents

1. [Progression Patterns Research](#progression-patterns-research)
2. [Progression Psychology](#progression-psychology)
3. [Stage-Specific Progression](#stage-specific-progression)
4. [Meta-Progression System](#meta-progression-system)
5. [Achievement & Badge System](#achievement--badge-system)
6. [Social Progression](#social-progression)
7. [Pacing Formulas & Curves](#pacing-formulas--curves)
8. [Implementation Priorities](#implementation-priorities)

---

## 1. Progression Patterns Research

### 1.1 Roguelite Analysis

#### Hades (Supergiant Games)

**Meta-Progression: Darkness & Gemstones**
| Currency | Source | Purpose | Pacing |
|----------|--------|---------|--------|
| **Darkness** | Escape attempts | Mirror of Night talents | Linear (1-2 runs per unlock) |
| **Gemstones** | Room completion | House renovations | Sparse (cosmetic/utility) |
| **Titan Blood** | Boss kills | Weapon aspects | Very rare (meaningful choices) |
| **Ambrosia** | Bond maxing | Companion unlocks | Relationship-based |

**Key Insights:**
- Multiple currency tiers create different progression speeds
- "Run-failing" still rewards players (Darkness on death)
- Permanent unlocks are paced to create anticipation
- Cosmetic rewards (House Contractor) satisfy completionists

#### Dead Cells (Motion Twin)

**Cells System**
| Cell Type | Source | Retention | Purpose |
|-----------|--------|-----------|---------|
| **Single Cells** | Any kill | No spending | Immediate accumulation |
| **2-5 Cells** | Difficulty setting | Lost on failure | Risk/reward mechanic |
| **Permanent Cells** | Banked between runs | Always kept | Long-term progression |

**Key Insights:**
- Difficulty gating (2BC, 3BC, etc.) creates natural milestones
- "Banking" cells ensures progress even on failed runs
- Recurring unlocks (new weapons, mutations) maintain novelty
- Daily Leaderboard gives competitive players a reason to return

#### Slay the Spire (Mega Crit)

**Progression Layers:**
1. **Run-based**: Relics, potions, cards (ephemeral)
2. **Character-based**: Unlock colors, unlock characters (medium-term)
3. **Meta**: Daily climbs, Ascension levels (long-term)

**Key Insights:**
- Ascension system (20 levels) provides endless challenge
- Character unlocks offer variety and replayability
- "The Spire" itself teaches through progression (floor by floor)

---

### 1.2 Live Service Analysis

#### Destiny 2 (Bungie)

**Power Level Progression:**
| Activity | Power Cap | Source | Time Investment |
|----------|-----------|--------|-----------------|
| **Soft Cap** | 1500 | Any activity | 4-6 hours |
| **Powerful Cap** | 1550 | Powerful rewards | 10-15 hours |
| **Pinnacle Cap** | 1560 | Pinnacle rewards | 20-30 hours |

**Key Insights:**
- Multiple progression gates (Soft → Powerful → Pinnacle)
- Weekly reset creates appointment gaming
- "The Pursuit" (chasing rolls) maintains engagement
- Seasonal artifacts provide catch-up mechanics

#### Warframe (Digital Extremes)

**Mastery Rank System:**
- Affinity earned from weapons, frames, companions
- MR locks content (weapons, missions, trades)
- "Forma" allows rebuilding for continued progression

**Key Insights:**
- Content gating through mastery, not just level
- "Polarization" (reset for power) is beloved by players
- Multiple progression paths (weapons, frames, focus, operator)
- Nightwave creates weekly/daily routines

---

### 1.3 Idle Game Analysis

#### Cookie Clicker (Orteil)

**Prestige System:**
1. Accumulate cookies during play
2. Reset (prestige) for Heavenly Chips
3. Heavenly Chips multiply all production
4. Each prestige is faster than the last

**Key Insights:**
- Reset-as-mechanic creates fresh motivation
- Permanent multipliers make each run feel faster
- "Prestige" is a compounding growth system
- Visible calculation of "what I'd get if I reset now"

#### Adventure Capitalist (Kongregate)

**Manager System:**
- Automates businesses (clicker → idle)
- Unlocks are exponential in cost
- Progress is always happening, even offline

**Key Insights:**
- Automation reward = "I earned this" feeling
- Offline progress creates surprise on return
- Exponential costs create natural "walls" to strategize around

---

### 1.4 Mobile Game Analysis

#### Brawl Stars (Supercell)

**Progression Systems:**
| System | Reward | Trigger | Purpose |
|--------|--------|---------|---------|
| **Brawl Pass** | Skins, boxes, credits | Tier-based | Seasonal engagement |
| **Trophies** | League placement | Match outcome | Competitive progression |
| **Starr Road** | Unlock order | Currency | Long-term goals |
| **Power Points** | Upgrade brawlers | Drop/seasonal | Power gating |

**Key Insights:**
- Free/Premium pass coexistence (FOMO for free, value for paid)
- League reset creates periodic "fresh starts"
- Starr Road shows ALL options upfront (transparency)

#### Genshin Impact (miHoYo)

**Resin System:**
- 160 Resin cap (regenerates 1 per 8 minutes)
- Required for bosses, domains, ley lines
- Creates natural session limits

**Key Insights:**
- Energy system prevents "burning through content"
- Condensed Resin allows strategic storage
- Battle Pass has "Sojourner's Battle Pass" (free) and "Gnostic Hymn" (paid)
- Exploration % creates completionist goals

---

## 2. Progression Psychology

### 2.1 Timescale Framework

| Timescale | Duration | Player Question | Example |
|-----------|----------|-----------------|---------|
| **Micro** | 5-30 seconds | "Did I do it?" | Token collected, puzzle piece placed |
| **Short** | 1-5 minutes | "Am I making progress?" | Sub-section complete, small reward |
| **Medium** | 5-30 minutes | "What's next?" | Level complete, skill learned |
| **Long** | 1-3 hours | "Why come back?" | Stage complete, major unlock |
| **Meta** | 1+ sessions | "What's the point?" | Account level, badge earned |
| **Identity** | Weeks/months | "Who am I?" | Mastery title, social standing |

**StudyLoG.AI must deliver value at ALL timescales.**

### 2.2 Visible vs. Hidden Progression

**Visible Progression (Explicit)**
- XP bars filling
- Level numbers increasing
- Badges popping
- Currency counters
- Unlock animations

**Hidden Progression (Implicit)**
- Concept mastery (measured by quiz performance)
- Problem-solving patterns
- Agent behavior improvement
- Memory consolidation

**Key Principle:** Make implicit progress explicit through visualization.

| Implicit Progress | Explicit Visualization |
|-------------------|------------------------|
| "I understand attention better" | Attention Map Badge Earned! |
| "My agent is learning" | Agent Growth Chart + XP burst |
| "I solved this faster" | Speed Run Star (1-3 stars) |
| "I remember this concept" | Memory Retention Percentage |

### 2.3 The "Near-Miss" Effect

Near-misses (almost achieving a goal) are MORE motivating than easy wins.

**Implementation:**
- Progress bars that hit 90% but not 100%
- "1 more token to unlock!" messaging
- Time-based challenges with 1-second failures
- Score thresholds displayed before completion

**Caution:** Overuse feels manipulative. Balance with genuine achievement.

### 2.4 Dopamine Curve Design

```
Dopamine Level
  ^
  |           /\       /\       /\       /\
  |          /  \     /  \     /  \     /  \
  |         /    \___/    \___/    \___/    \___
  |   ____/                                       \___
  |  /
  | /
  |/
  +-------------------------------------------> Time
     Micro Short Medium  Long    Meta    Identity
```

**Pacing:**
1. **Frequent micro-rewards** (every 5-30s) maintain engagement
2. **Building tension** between rewards creates anticipation
3. **Variable reward timing** prevents habituation
4. **Major milestones** are spaced for meaningful celebration

### 2.5 FOMO vs. FOM

| Phenomenon | Definition | StudyLoG.AI Approach |
|------------|------------|---------------------|
| **FOMO** (Fear Of Missing Out) | Anxiety about missing limited-time content | **Minimize** - No limited-time educational content |
| **FOM** (Fear Of Mediocrity) | Desire to not fall behind peers | **Leverage** - Show class/friends progress (opt-in) |
| **FOGO** (Fear Of Getting Out) | Anxiety about leaving safe areas | **Use for good** - Safe challenge zones |

**Ethical Stance:**
- Never gate educational content behind time limits
- Social comparison should be opt-in and positive
- Competition should be self-improvement focused, not dominance

---

## 3. Stage-Specific Progression

### 3.1 Cognitive Mill

**Stage Theme:** "Understanding How AI Thinks"

**Core Loop:**
```
Explore Concept → Visualize Mechanism → Test Understanding → Earn Badge → Unlock Next
```

#### Progression Tiers

| Tier | Name | Concept Focus | Unlock Requirement | Time to Complete |
|------|------|---------------|-------------------|------------------|
| **1** | Token Apprentice | What are tokens? | Onboarding complete | 10-15 min |
| **2** | Attention Explorer | How models attend | Complete 3 attention puzzles | 20-30 min |
| **3** | Layer Journeyer | Deep learning layers | Pass layer quiz (>80%) | 30-45 min |
| **4** | Network Architect | Full architecture | Build working network | 45-60 min |
| **5** | Millwright | System mastery | All concepts + teaching | 2+ hours |

#### Micro-Progression (Per Puzzle)

| Element | Reward | Trigger | Visual Feedback |
|---------|--------|---------|-----------------|
| **Token Collected** | +5 XP | Each correct token placed | Particle burst, sound |
| **Connection Made** | +10 XP | Valid connection established | Line glow, counter increment |
| **Puzzle Piece** | Progress | Sub-section complete | Section bar fills |
| **Hint Used** | -20% XP bonus | Player requests hint | Diminished badge glow |

#### Milestone System

**Example: Attention Mechanism Module**
| Progress | Milestone | Reward | "Aha Moment" Trigger |
|----------|-----------|--------|---------------------|
| 0% | Module Start | Intro animation | "How does AI know what's important?" |
| 25% | First Pattern | "Pattern Spotter" badge | Visual: Attention lights up key words |
| 50% | Interactive Sandbox | Sandbox unlock | Player controls attention themselves |
| 75% | Complex Example | "Complex Thinker" badge | Multi-head attention visualization |
| 100% | Module Complete | Attention Master badge + 100 XP | "Now YOU understand attention!" |

#### Cross-Engine Quality Scaling

| Engine | Visualization | Badge Variant |
|--------|---------------|---------------|
| **MicroVerse** (2D) | Pixel art tokens flowing | Pixel Art Badge |
| **Luanti** (Voxel) | 3D voxel tokens in channels | Voxel Badge |
| **OpenRTS** (Cinematic) | Full particle flow with shaders | RTX Badge |

Players collect all variants for "Polyglot" meta-achievement.

---

### 3.2 Electronics Playground

**Stage Theme:** "From Wires to AI Chips"

**Progression System: Puzzle Skill Trees**

#### Skill Tree Structure

```
                    [ASIC Design]
                         |
           [Logic Gates]--[Microcontrollers]--[FPGA]
            |              |
     [Basic Circuits]--[Arduino Code]
            |
    [Components]
```

#### Unlock Pattern (Incredible Machine Style)

| World | Puzzles | Core Concepts | Unlock Requirement |
|-------|---------|---------------|-------------------|
| **1. Circuit Basics** | 1-10 | Wires, batteries, LEDs | Complete Tutorial |
| **2. Sensors** | 11-20 | Photoresistors, thermistors | World 1 Complete + 3 Stars |
| **3. Logic Gates** | 21-30 | AND, OR, XOR, NOT | World 2 Complete |
| **4. Flip-Flops** | 31-40 | Memory, state | World 3 Complete + Logic Quiz |
| **5. Arduino Sim** | 41-50 | C++ to hardware | Flip-Flop Master Badge |
| **6. AI Hardware** | 51-60 | Perceptrons, neural chips | All Previous + AI Interest |

#### Star Rating System

Each puzzle awards 1-3 stars:

| Stars | Criteria | Reward |
|-------|----------|--------|
| **1 Star** | Complete puzzle | Basic completion, unlock next |
| **2 Stars** | Complete within 2x par time | +50% XP |
| **3 Stars** | Complete within par time + <3 resets | +100% XP + "Speedster" badge progress |

#### "Aha Moment" Design

For Electronics Playground, aha moments are triggered by:

1. **Discovery Moment** - First time a component works as intended
2. **Insight Moment** - Realizing the relationship between concepts (e.g., "flip-flops ARE memory!")
3. **Mastery Moment** - Solving a puzzle elegantly (minimal components)
4. **Creation Moment** - Building an original circuit in sandbox mode

Each moment gets:
- Visual confetti/burst
- Badge progress notification
- Concept unlocked in "My Knowledge" map

---

### 3.3 Intelligence Ranch

**Stage Theme:** "Train and Breed AI Agents"

**Progression: Agent Growth + Player Skill Trees**

#### Agent Progression (The "Pet" System)

Each agent has parallel progression:

| Attribute | Description | Level Cap | Per-Level Bonus |
|-----------|-------------|-----------|-----------------|
| **Intelligence** | Problem-solving speed | 20 | +5% decision speed |
| **Creativity** | Novelty of solutions | 20 | +10% exploration rate |
| **Social** | Cooperation with other agents | 20 | +1 cooperative action |
| **Endurance** | Tasks before rest needed | 20 | +10% work duration |
| **Special** | Unique trait (breed-specific) | 10 | Varies by breed |

**Leveling Formula:**
```
XP to Level N = BaseXP × (GrowthFactor)^(N-1)

Where:
- BaseXP = 100 (first level)
- GrowthFactor = 1.5 (moderate exponential)
```

#### Breeding System (Meta-Progression)

Breeding combines agent traits:

```
Offspring Trait = (Parent1 + Parent2) / 2 ± Mutation

Mutation Chance = 5% + (BreederSkill × 0.5%)
Trait Range = Parent Average ± (10% + MutationBonus)
```

**Ranch Tiers:**
| Tier | Max Agents | Breeding Slots | Special Features | Unlock |
|------|------------|----------------|------------------|--------|
| **Starter Ranch** | 3 | 1 | Basic training | Default |
| **Circuit Ranch** | 10 | 3 | Advanced training | Complete Mill Tier 2 |
| **Quantum Ranch** | 25 | 5 | Trait incubation | Complete Mill Tier 4 |
| **Infinite Ranch** | 100 | 10 | Genetic engineering | Ranch Master Badge |

#### Player Skill Trees (Parallel to Agents)

Players progress their own ranching skills:

| Skill Branch | Abilities | Unlock Pattern |
|--------------|-----------|----------------|
| **Trainer** | Faster XP, better routines | Train 10 agents |
| **Breeder** | Better mutations, more slots | Breed 5 successful pairs |
| **Architect** | Ranch expansions, decorations | Reach Ranch Tier 2 |
| **Researcher** | New species, trait discovery | Discover 3 unique traits |

---

### 3.4 Sitka Sound

**Stage Theme:** "Multi-Agent Coordination & Emergence"

**Progression: Species Unlocks + Ecosystem Mastery**

#### Species Progression

Each species unlocks in sequence, demonstrating principles:

| Species | Count | Complexity | Teaches | Unlock Requirement |
|---------|-------|------------|---------|-------------------|
| **Zooplankton** | 100 | Individual | Random walk, simple behavior | Start |
| **Krill** | 50 | Basic flocking | Alignment, cohesion | Zooplankton stable (5 min) |
| **Herring** | 25 | Flocking | Boids algorithm | Krill swarm achieved |
| **Sea Lions** | 5 | Predation | Hunter behavior | Herring school sustained |
| **Whales** | 1 | Coordination | Lunge feeding, ecosystem role | Complete food web |

#### Observation Badges

Players earn badges by observing behaviors:

| Badge | Requirement | Learning Outcome |
|-------|-------------|------------------|
| **Flock Watcher** | Observe 10 coordinated turns | Understand emergence |
| **Wave Rider** | Spot 3 wave formations | See pattern propagation |
| **Feeding Frenzy** | Document a hunting event | Predator-prey dynamics |
| **Balance Keeper** | Maintain ecosystem for 1 hour | System stability principles |

#### Simulation Progression

Players can "graduate" to managing complexity:

| Challenge | Agents | Goal | Reward |
|-----------|--------|------|--------|
| **Stable Pond** | 100 | All survive 10 min | Pond Master Badge |
| **Migration** | 500 | Guide across map | Navigator Badge |
| **Invasion** | 1,000 | Introduce species successfully | Ecologist Badge |
| **Cascade** | 5,000 | Observe butterfly effect | Chaos Theorist Badge |

---

### 3.5 Digital Twins

**Stage Theme:** "Long-term Mastery & Hardware Deployment"

**Progression: Certification Paths**

#### Certification Tiers

| Certification | Focus | Time Investment | Prerequisites | Real-World Analog |
|---------------|-------|-----------------|---------------|-------------------|
| **Apprentice** | Basic deployment | 10 hours | All previous stages | Junior Dev |
| **Practitioner** | Production systems | 50 hours | Apprentice + 5 deployments | Mid-Level Dev |
| **Expert** | Complex systems | 200 hours | Practitioner + portfolio | Senior Dev |
| **Master** | Architecture & teaching | 500+ hours | Expert + mentorship | Principal/Staff |

#### Project-Based Progression

Each certification requires completed projects:

| Level | Projects | Review Criteria | Badge |
|-------|----------|-----------------|-------|
| **Apprentice** | 3 small | Working, documented | Bronze Twin |
| **Practitioner** | 2 medium | Optimized, tested | Silver Twin |
| **Expert** | 1 complex | Scalable, monitored | Gold Twin |
| **Master** | 1 system + teaching | Shared, extensible | Platinum Twin |

#### Hardware Progression

For RTX AI PC users:

| Hardware Tier | Max Agents | Inference Speed | Progression Bonus |
|---------------|------------|-----------------|-------------------|
| **Cloud Only** | 50 | Variable | None |
| **RTX 3060** | 500 | ~50ms | +20% training speed |
| **RTX 3080** | 2,000 | ~20ms | +50% training speed |
| **RTX 4090** | 10,000 | ~5ms | +100% training speed + "Early Access" features |

**Note:** Cloud-only players aren't gated from content, just from local-only features.

---

## 4. Meta-Progression System

### 4.1 Account Levels (The "Millwright" Ranks)

**Global progression across all StudyLoG.AI stages:**

| Rank | Total XP Required | Title | Unlock Benefit |
|------|-------------------|-------|----------------|
| **1** | 0 | Novice Millwright | Basic access |
| **2** | 500 | Apprentice Millwright | Custom avatar colors |
| **3** | 1,500 | Journeyman Millwright | Sandbox mode unlock |
| **4** | 4,000 | Skilled Millwright | Share creations |
| **5** | 10,000 | Expert Millwright | Rate community content |
| **6** | 25,000 | Master Millwright | Mentor badge program |
| **7** | 50,000 | Grandmaster Millwright | Creator tools |
| **8** | 100,000 | Legendary Millwright | Exclusive badge designs |
| **9** | 250,000 | Mythic Millwright | Shape future content |
| **10** | 500,000 | Ascended Millwright | Hall of Fame |

**XP Formula:**
```
BaseXP = (ActivityTimeMinutes × 10) + (DifficultyModifier × 50)

Where DifficultyModifier:
- Tutorial: 0.5x
- Normal: 1.0x
- Challenging: 2.0x
- Expert: 3.0x
```

### 4.2 Knowledge Graph (The "Cognitive Map")

Players build a visual map of connected concepts:

```
        [Neural Networks]
              |
      +-------+-------+
      |       |       |
 [Tokens] [Layers] [Attention]
      |       |       |
   [Text]  [Math]  [Vision]
```

**Progression:**
- Concepts unlock as nodes
- Connections appear when relationships are understood
- Node size = mastery depth
- Color = category (Logic, Memory, Learning, etc.)

**"Aha Moments"** are triggered when:
- A cluster of nodes completes (e.g., all "Attention" related)
- A connection between distant nodes is made (cross-domain insight)
- A node reaches "Expert" status (100+ interactions)

### 4.3 Permanent Upgrades (The "Mill Upgrades")

Similar to Hades' Mirror of Night, players unlock permanent boosts:

| Upgrade | Max Ranks | Cost Per Rank | Effect | Unlock Requirement |
|---------|-----------|---------------|--------|-------------------|
| **Quick Learner** | 5 | 500 Knowledge | +5% XP gain | Reach Rank 2 |
| **Deep Thinker** | 3 | 1,000 Knowledge | -10% hint penalty | Complete Mill Tier 3 |
| **Pattern Spotter** | 5 | 750 Knowledge | +10% puzzle detection | 50 puzzles solved |
| **Agent Whisperer** | 3 | 1,500 Knowledge | Agents learn 20% faster | Ranch Tier 2 |
| **Ecosystem Sage** | 5 | 1,000 Knowledge | +2 species slots | Sitka complete |

**Knowledge** is a meta-currency earned by:
- Completing stages (+100 base)
- Earning badges (+50-200)
- Speed runs (+50)
- No-hint completion (+100)
- Teaching others (+300)

### 4.4 Prestige System (The "New Mill+")

After completing all stages, players can "prestige":

**Prestige Benefits:**
1. **Millwright Token**: Permanent +10% all future XP
2. **Golden Tools**: Cosmetic badge variants
3. **Challenge Modes**: New difficulty options
4. **Mentor Status**: Can guide new players

**Prestige Formula:**
```
Tokens Earned = floor(TotalXP / 10,000) + (Badges / 10)

Prestige Bonus = 1 + (Tokens × 0.10)
```

**Prestige Requirements:**
- All 5 stages completed
- Minimum 50 badges earned
- One "Master" tier badge

---

## 5. Achievement & Badge System

### 5.1 Badge Categories

#### Completion Badges
| Badge | Requirement | Rarity |
|-------|-------------|--------|
| **First Token** | Complete first puzzle | Common |
| **Mill Novice** | Complete Cognitive Mill | Common |
| **Circuit Builder** | Build 10 working circuits | Uncommon |
| **Ranch Hand** | Train first agent to level 10 | Common |
| **Sound Scholar** | Document 5 species behaviors | Uncommon |
| **Digital Twin** | Deploy first project | Rare |

#### Mastery Badges
| Badge | Requirement | Rarity |
|-------|-------------|--------|
| **Attention Master** | Complete all attention puzzles with 3 stars | Rare |
| **Logic Gate Wizard** | Solve 50 logic puzzles | Epic |
| **Agent Breeder** | Breed agent with 4 max traits | Epic |
| **Ecosystem Keeper** | Maintain stability for 24 hours | Epic |
| **Hardware Pioneer** | Deploy to RTX system | Legendary |

#### Speed Badges
| Badge | Requirement | Rarity |
|-------|-------------|--------|
| **Speedster** | Complete puzzle <50% of par time | Uncommon |
| **Flash Learner** | Complete stage <50% of average time | Rare |
| **Instant Insight** | Solve puzzle on first try | Epic |
| **Velocity Master** | All stages <25% average time | Legendary |

#### Social Badges
| Badge | Requirement | Rarity |
|-------|-------------|--------|
| **Helper** | Answer 10 community questions | Common |
| **Teacher** | Create 1 tutorial | Uncommon |
| **Mentor** | Guide 5 players to completion | Rare |
| **Community Leader** | 100 helpful contributions | Epic |
| **Legend** | 1,000+ reputation points | Legendary |

#### Secret Badges
| Badge | Hint | Actual Requirement |
|-------|------|-------------------|
| **Easter Egg Hunter** | "Look everywhere..." | Find 10 hidden Easter eggs |
| **Broken Mill** | "What if it all goes wrong?" | Trigger every error state |
| **Silent Partner** | "Sometimes words aren't needed" | Complete stage with sound off |
| **Night Owl** | "The best work happens at night" | Play for 1 hour between 2-4 AM |

### 5.2 Badge Display System

**Player Profile:**
```
┌─────────────────────────────────────┐
│  [Avatar]  JORDAN K.                │
│  Rank 5: Expert Millwright          │
│  ┌─────────────────────────────┐    │
│  │ 🔥🔥🔥⚫⚫  (3/5)           │    │
│  │ Active Streak: 12 days       │    │
│  └─────────────────────────────┘    │
│                                      │
│  Featured Badges:                    │
│  [Attention Master] [Speedster]      │
│  [Helper] [Night Owl]                │
│                                      │
│  Total Badges: 47/250                │
│  Rare+: 12                            │
└─────────────────────────────────────┘
```

### 5.3 Badge Rewards

| Badge Tier | XP Bonus | Cosmetic | Functional |
|------------|----------|----------|------------|
| **Common** | +10 XP | Basic icon | None |
| **Uncommon** | +25 XP | Animated icon | Profile border |
| **Rare** | +50 XP | 3D badge | Title unlock |
| **Epic** | +100 XP | Particle effect | Emote unlock |
| **Legendary** | +200 XP | Full costume | Special access |

---

## 6. Social Progression

### 6.1 Leaderboard Philosophy

**StudyLoG.AI Leaderboards are NOT about dominance.**

| Leaderboard Type | Focus | Timeframe | Competition |
|------------------|-------|-----------|-------------|
| **Daily Puzzle** | Speed solving | Daily | Global |
| **Weekly Challenge** | Creative solutions | Weekly | Friends-only |
| **Mastery** | Total badges earned | All-time | Personal best focus |
| **Helper** | Community contributions | Monthly | Collaborative |

**Anti-Toxicity Measures:**
- No "negative" leaderboards (no "worst" lists)
- Focus on improvement, not absolute ranking
- Anonymous options for sensitive learners
- Report systems with human review

### 6.2 Cooperative Progression

**Study Groups:**
- Form groups of 3-5 learners
- Shared challenges with group rewards
- "Study Together" mode: see friends' progress in real-time
- Group badges for collective achievements

**Mentorship System:**
- Experts can "adopt" novices
- Both parties earn mentorship XP
- Mentor badge progression based on mentee success
- "Lineage" tracking: who taught whom

### 6.3 Showcasing Achievement

**Shareable Milestones:**
```
┌───────────────────────────────────┐
│  🎉 Jordan just earned:           │
│                                   │
│     ⭐ ATTENTION MASTER ⭐         │
│     Completed all Attention       │
│     puzzles with 3 stars!         │
│                                   │
│     [Play Challenge]              │
│  StudyLoG.AI - Learn AI by doing  │
└───────────────────────────────────┘
```

**Portfolios:**
- Players can export "learning portfolios"
- Show concepts mastered, projects built
- Verified by StudyLoG.AI (credible for education/jobs)
- Privacy controls for sharing

### 6.4 FOM (Fear Of Mediocrity) Design

**Positive Social Pressure:**
- "Your friends are learning..." (opt-in only)
- Class/group progress dashboards
- "Average completion time" vs. your time (private by default)
- Gentle nudges: "You haven't visited in 7 days! Here's what's new..."

**Never:**
- Time-limited educational content
- Exclusive content for paying users
- Public shaming for slow progress
- Manipulative "only X spots left!"

---

## 7. Pacing Formulas & Curves

### 7.1 XP Curve Design

**Core Formula (Diminishing Returns):**
```
XP_Needed_For_Level_N = Base × (1.5)^(N-1)

Where Base = 100 XP for Level 1

Example:
Level 1: 100 XP
Level 2: 150 XP
Level 3: 225 XP
Level 4: 338 XP
Level 5: 506 XP
Level 10: 3,844 XP
Level 20: 442,860 XP
```

**First-Run Acceleration:**
```
Effective_XP_Gain = Base_XP × Acceleration_Multiplier

Where Acceleration_Multiplier:
- First completion: 2.0x (double!)
- Second completion: 1.5x
- Third completion: 1.2x
- Fourth+: 1.0x (normal)
```

This encourages exploration and completion over grinding.

### 7.2 Difficulty Curve

**The "Flow Channel" Approach:**

```
Challenge
  ^
  |        Comfort  Zone       Growth  Zone     Anxiety  Zone
  |           │              │            │            │
  |           ▼              ▼            ▼            ▼
  |      ┌─────────┐   ┌────────────┐   ┌───────────────┐
  |      │ Tutorial │───│ Concepts   │───│ Mastery      │
  |      └─────────┘   └────────────┘   └───────────────┘
  |
  +-----------------------------------------------------> Skill
       Beginner    Intermediate      Expert       Master
```

**Dynamic Adjustment:**
- If player succeeds 3x in a row: Increase difficulty
- If player fails 2x in a row: Offer easier variant
- Always keep player in "Growth Zone"

### 7.3 Reward Spacing

**Optimal Reward Intervals:**

| Interval | Duration | Reward Type | Example |
|----------|----------|-------------|---------|
| **Immediate** | 5-30s | Micro-reward | Token pop, +5 XP |
| **Short** | 1-5 min | Small reward | Puzzle complete, +50 XP |
| **Medium** | 5-30 min | Medium reward | Level complete, badge |
| **Long** | 30-60 min | Large reward | Stage complete, major unlock |
| **Session** | 1-2 hrs | Meta reward | Rank up, new area |
| **Milestone** | Multiple sessions | Major reward | Prestige, certification |

**Dopamine Curve Tuning:**
```
Reward anticipation = Distance × Value / Difficulty

Keep anticipation time: 30s - 5 minutes (sweet spot)
```

### 7.4 Star Rating Formulas

**Puzzle Completion Stars:**

```
Base Stars = 1 (for completion)

Speed Bonus:
  if time <= par_time: +1 star

Efficiency Bonus:
  if actions <= optimal_actions: +1 star

Maximum: 3 stars
```

**Overall Stage Stars:**
```
Stage Stars = Sum of Puzzle Stars / Total Puzzles

Round to nearest half-star:
★, ★½, ★★, ★★½, ★★★
```

### 7.5 Progression Velocity

**Target Times:**

| Content Type | Target Completion | 25th Percentile | 75th Percentile |
|--------------|-------------------|-----------------|-----------------|
| **Micro Puzzle** | 2 min | 1 min | 4 min |
| **Full Puzzle** | 10 min | 5 min | 20 min |
| **Concept Module** | 45 min | 25 min | 90 min |
| **Stage** | 3 hours | 2 hours | 6 hours |
| **Full Game** | 30 hours | 15 hours | 60 hours |

**Pacing Checks:**
- If >75% of players complete faster than target: Content is too easy
- If <25% complete: Content is too hard or not engaging

---

## 8. Implementation Priorities

### 8.1 Phase 1: Core Loop (MVP)

**Priority: CRITICAL**

| Feature | Description | Effort | Impact |
|---------|-------------|--------|--------|
| **XP System** | Base XP earning and tracking | 2 days | Foundation |
| **Level Progression** | Account levels 1-5 | 1 day | Motivation |
| **Basic Badges** | 10 completion badges | 2 days | Achievement |
| **Progress Visualization** | XP bars, level displays | 1 day | Feedback |
| **Save System** | Persist progress | 2 days | Retention |

**Total: ~8 days**

### 8.2 Phase 2: Stage Systems

**Priority: HIGH**

| Feature | Description | Effort | Impact |
|---------|-------------|--------|--------|
| **Cognitive Mill Progression** | Token collection, puzzles | 5 days | Core content |
| **Star Rating** | 1-3 star per puzzle | 2 days | Replayability |
| **Knowledge Graph** | Visual concept map | 3 days | Learning visualization |
| **Stage Unlocks** | Gate content appropriately | 2 days | Pacing |

**Total: ~12 days**

### 8.3 Phase 3: Social & Meta

**Priority: MEDIUM**

| Feature | Description | Effort | Impact |
|---------|-------------|--------|--------|
| **Leaderboards** | Daily puzzle, friends | 3 days | Competition |
| **Badge Display** | Profile showcasing | 2 days | Social proof |
| **Share System** | Export achievements | 2 days | Virality |
| **Meta Upgrades** | Permanent boosts | 3 days | Long-term retention |

**Total: ~10 days**

### 8.4 Phase 4: Advanced Features

**Priority: NICE-TO-HAVE**

| Feature | Description | Effort | Impact |
|---------|-------------|--------|--------|
| **Prestige System** | Reset for bonuses | 5 days | Endgame |
| **Mentorship** | Guide other players | 5 days | Community |
| **Secret Badges** | Easter eggs | 3 days | Delight |
| **Co-op Mode** | Study groups | 7 days | Social |

**Total: ~20 days**

### 8.5 Data Tracking Requirements

**Must Track from Day 1:**

| Event | Parameters | Purpose |
|-------|------------|---------|
| `xp_earned` | amount, source, activity | Balance tuning |
| `level_up` | from_level, to_level, time_to_level | Pacing validation |
| `badge_earned` | badge_id, time_taken | Achievement analysis |
| `puzzle_complete` | puzzle_id, attempts, time, stars | Difficulty calibration |
| `hint_used` | puzzle_id, hint_type | Learning assessment |
| `stage_complete` | stage_id, total_time, stars | Content pacing |
| `session_start` | timestamp, last_session | Retention analysis |
| `session_end` | duration, activities_completed | Engagement metrics |

---

## 9. Design Principles Summary

### The StudyLoG.AI Progression Manifesto

1. **Progress is Always Visible**
   - Every action has feedback
   - Every milestone is celebrated
   - Every state is displayable

2. **Failure is Progress**
   - Learning from mistakes is rewarded
   - "Near misses" are acknowledged
   - No punishment for experimentation

3. **Multiple Paths to Mastery**
   - Speed isn't the only metric
   - Creativity is rewarded
   - Different playstyles have different achievements

4. **Social is Optional**
   - Solo players get full experience
   - Social features are opt-in
   - Competition is friendly, not toxic

5. **Content is Never Gated**
   - No educational content behind paywalls
   - No time-limited learning materials
   - Progress is never lost

6. **The Journey Matters**
   - Process, not just outcome
   - Understanding, not just completion
   - Growth, not just points

---

## Appendix: Progression Quick Reference

### Badge Rarity Distribution

| Rarity | % of Total Badges | Example |
|--------|-------------------|---------|
| **Common** | 40% | First Token, Novice |
| **Uncommon** | 30% | Puzzle Solver, Explorer |
| **Rare** | 20% | Speedster, Master |
| **Epic** | 8% | Legendary Breeder, Ecosystem Sage |
| **Legendary** | 2% | Ascended Millwright, Hall of Fame |

### Time-to-First-Reward Targets

| Timescale | Reward Type | Target |
|-----------|-------------|--------|
| **10 seconds** | Visual feedback | Token pop |
| **30 seconds** | Micro XP | +5-10 XP |
| **2 minutes** | Progress milestone | Section complete |
| **10 minutes** | Badge progress | Notification |
| **30 minutes** | Unlock | New content/puzzle |
| **1 hour** | Level up | Rank increase |
| **3 hours** | Stage complete | Major badge |
| **10 hours** | Meta progression | Account tier |

### Key Metrics to Monitor

| Metric | Target | Alert If |
|--------|--------|----------|
| **Day 1 Retention** | >50% | <40% |
| **Time to First Badge** | <15 min | >30 min |
| **Hint Usage Rate** | 20-30% | >50% (too hard) or <10% (too easy) |
| **3-Star Rate** | 30% | <15% (frustrating) or >50% (too easy) |
| **Session Length** | 20-40 min | <10 min (bored) or >60 min (addiction risk) |
| **Completion Rate** | >70% per stage | <50% (drop-off point) |

---

**Document Control**

| Version | Date | Author | Changes |
|---------|------|--------|---------|
| 1.0 | 2026-01-11 | Game Design Lead | Initial progression system design |

**Next Review:** After alpha testing (target Q2 2026)

---

*StudyLoG.AI - Learn AI by building it.*
*"Every layer is a mill. Every learner is a millwright. Every badge is a milestone."*
