# SuperInstance.AI - Word2World Pipeline Research
## LLM-Based Procedural Generation for 2026

**Document Version**: 1.0
**Date**: 2026-01-11
**Research Focus**: Natural language to structured level generation

---

## Executive Summary

The most advanced procedural generation systems in 2026 utilize "Word2World" pipelines. Instead of manual sliders, developers use Large Language Models (LLMs) to map natural language prompts directly into symbolic grid structures and entity placements.

### Key Insight from Research

> "Prompt Literacy is becoming the modern equivalent of wireframing. The ability to describe a desired level in natural language and have an AI generate playable content is the frontier of procedural generation."

---

## The Word2World Concept

### Traditional Procedural Generation

```
Developer UI:
┌─────────────────────────────────────┐
│ Enemy Density:   [=====●===] 50%   │
│ Treasure Amount: [==●=======] 20%   │
│ Difficulty:      [=======●===] 70%  │
│ Biome:          [Forest ▼]          │
│ Generate Button                     │
└─────────────────────────────────────┘

Output: Level with those parameters
```

### Word2World Generation

```
Developer Prompt:
"A spooky abandoned lab with flickering lights,
lots of corners to check, and a boss
fight at the end with an AI that went rogue."

Output: Full level with:
- Lighting: Flickering neon, dark corners
- Layout: Lab rooms with nooks (loot in corners!)
- Enemy placement: Rogue AI robots
- Boss: AI core with dialogue
- Lore: Emails about what happened
```

---

## The Pipeline Architecture

```
┌─────────────────┐
│  Natural Language│
│     Prompt       │
└────────┬─────────┘
         │
         ▼
┌─────────────────────────────────────┐
│    LLM Semantic Extraction          │
│  (Claude, GPT-4, or Local Model)    │
├─────────────────────────────────────┤
│ • Identify mood/theme               │
│ • Extract level type                │
│ • Parse named entities              │
│ • Detect difficulty cues            │
│ • Extract structural requirements   │
└────────┬─────────────────────────────┘
         │
         ▼ JSON Schema
┌─────────────────────────────────────┐
│    Structured Level Data            │
│  (Validated & Type-Safe)            │
├─────────────────────────────────────┤
│ {                                   │
│   biome: "abandoned_lab",           │
│   mood: "spooky",                   │
│   lighting: "flickering_neon",      │
│   layout: "corner_heavy",           │
│   boss: {                           │
│     type: "rogue_ai",               │
│     personality: "erratic"          │
│   },                                │
│   constraints: {                    │
│     difficulty: 0.7,                │
│     lootDensity: 0.3                │
│   }                                │
│ }                                   │
└────────┬─────────────────────────────┘
         │
         ▼
┌─────────────────────────────────────┐
│    Game Engine Integration          │
│  (Godot / Custom Engine)            │
├─────────────────────────────────────┤
│ • Spawn entities from data          │
│ • Apply theme/mood                  │
│ • Generate level geometry            │
│ • Validate solvability              │
└─────────────────────────────────────┘
```

---

## Prompt Templates for StudyLoG.AI Stages

### Stage 1: Cognitive Mill

```
System Prompt:
"""
You are a level designer for Cognitive Mill, an educational game about AI.
Generate level data that teaches players how neural networks work.

Available Room Types:
- token_chamber: Room with floating tokens (collect to learn)
- attention_gate: Bridge that appears when attention is high
- neural_path: Pathfinding through neuron connections
- softmax_room: Probabilistic door selection

Available Moods:
- mysterious: Dark, glowing, wonder
- frantic: Fast-paced, urgent
- analytical: Clean, mathematical
"""

User Prompt Template:
"""
Create a {difficulty} level about {concept}.
The mood should be {mood}.
Include {special_feature}.
"""

Example Prompt:
"""
Create a medium difficulty level about attention mechanisms.
The mood should be mysterious.
Include a puzzle where players must direct attention to open paths.
"""
```

**JSON Output Schema:**
```json
{
  "$schema": "./cognitive-mill-level.schema.json",
  "type": "object",
  "properties": {
    "levelId": { "type": "string" },
    "concept": { "type": "string", "enum": ["attention", "tokens", "layers", "softmax"] },
    "difficulty": { "type": "number", "minimum": 0, "maximum": 1 },
    "mood": { "type": "string", "enum": ["mysterious", "frantic", "analytical"] },
    "rooms": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "type": { "$ref": "#/definitions/roomType" },
          "position": { "type": "array", "items": { "type": "number" } },
          "parameters": { "type": "object" }
        }
      }
    }
  }
}
```

### Stage 2: Electronics Playground

```
System Prompt:
"""
You are a level designer for Electronics Playground, a game about circuits.
Generate puzzle data that teaches electronics concepts.

Available Components:
- power: Battery, solar panel, generator
- logic: AND, OR, XOR, flip-flop, 555 timer
- sensor: Photoresistor, thermistor, pressure sensor
- load: LED, motor, buzzer, relay

Circuit Concepts:
- Series/parallel circuits
- Voltage dividers
- Logic gates
- Timing circuits (RC circuits)
- Transistors as switches
"""

User Prompt:
"""
Create a {difficulty} puzzle about {concept}.
The puzzle should feel {description}.
Target time to solve: {minutes} minutes.
"""
```

### Stage 3: Intelligence Ranch

```
System Prompt:
"""
You are a designer for Intelligence Ranch, where players train AI agents.
Generate agent definitions and training scenarios.

Agent Personality Traits (Big Five):
- Openness: Curiosity, creativity
- Conscientiousness: Discipline, focus
- Extraversion: Social energy, dominance
- Agreeableness: Cooperation, empathy
- Neuroticism: Anxiety, emotional reactivity

Training Activities:
- Obstacle course (physical skill)
- Social interaction (friendship/rivalry)
- Puzzle solving (cognitive skill)
- Competition (rank advancement)
"""
```

---

## Implementation Recommendations

### Cost Optimization (LLM Calls Are Expensive)

| Strategy | Cost Reduction | Implementation |
|----------|----------------|----------------|
| Caching | 90%+ | Cache prompt→output pairs |
| Smaller Models | 80% | Use Haiku for simple prompts |
| Local Models | 100% | Llama 3.2 for generation |
| Hybrid | 50% | LLM for ideas, template for data |
| Batch Generation | 30% | Generate 10 levels at once |

**Recommended Stack:**
```
Development:
  Claude Opus → High quality, fast iteration

Production:
  Cache First (90% hit rate)
  ├─ Cache Hit: Return cached level
  └─ Cache Miss:
     ├─ Simple: Llama 3.2 3B (local, free)
     ├─ Medium: Claude Haiku (cheap)
     └─ Complex: Claude Sonnet (quality)
```

### Prompt Engineering Guidelines

1. **Be Specific**: "A spooky abandoned lab" > "A scary place"
2. **Include Constraints**: "3 rooms max, 2 enemy types"
3. **Reference Examples**: "Like the tutorial level but harder"
4. **Request Validation**: "Then verify the level is solvable"

### Self-Validation Loop

```typescript
interface GeneratedLevel {
  data: LevelData;
  validation?: ValidationResult;
}

async function generateWithValidation(prompt: string): Promise<GeneratedLevel> {
  // Step 1: Generate level
  const data = await callLLM(prompt, LEVEL_SCHEMA);

  // Step 2: Validate solvability
  const validation = await validateLevel(data);

  if (!validation.solvable) {
    // Step 3: Fix issues
    const fixPrompt = `
      The level has issues: ${validation.issues.join(', ')}.
      Fix these issues while keeping the original design intent.
    `;
    return generateWithValidation(fixPrompt);
  }

  return { data, validation };
}

async function validateLevel(level: LevelData): Promise<ValidationResult> {
  // 1. Check all required components present
  // 2. Run AI agent simulation
  // 3. Verify solution exists
  // 4. Check difficulty is appropriate

  const agent = new PlaytestAgent();
  const result = await agent.playtest(level);

  return {
    solvable: result.completed,
    difficulty: result.attempts,
    timeToSolve: result.timeMs,
    issues: result.criticalFailures
  };
}
```

---

## JSON Schemas

### Cognitive Mill Level Schema

```json
{
  "$schema": "http://json-schema.org/draft-07/schema#",
  "title": "CognitiveMillLevel",
  "type": "object",
  "required": ["levelId", "concept", "rooms", "start", "exit"],
  "properties": {
    "levelId": { "type": "string", "format": "uuid" },
    "concept": {
      "type": "string",
      "enum": ["attention", "tokens", "layers", "softmax", "embedding"]
    },
    "difficulty": { "type": "number", "minimum": 0, "maximum": 1, "default": 0.5 },
    "mood": {
      "type": "string",
      "enum": ["mysterious", "frantic", "analytical", "whimsical"]
    },
    "rooms": {
      "type": "array",
      "items": {
        "type": "object",
        "properties": {
          "id": { "type": "string" },
          "type": { "type": "string", "enum": ["token_chamber", "attention_gate", "neural_path", "softmax_room"] },
          "gridX": { "type": "integer", "minimum": 0 },
          "gridY": { "type": "integer", "minimum": 0 },
          "parameters": {
            "type": "object",
            "properties": {
              "tokenCount": { "type": "integer" },
              "attentionThreshold": { "type": "number" },
              "gateOpenTime": { "type": "number" }
            }
          }
        }
      }
    },
    "start": { "type": "string" },
    "exit": { "type": "string" }
  }
}
```

---

## MVP Roadmap

| Phase | Feature | Model | Timeline |
|-------|---------|-------|----------|
| 1 | Manual JSON schema | - | Week 1 |
| 2 | Single prompt → single room | Claude Sonnet | Week 2 |
| 3 | Validation with AI agent | Claude Haiku | Week 3 |
| 4 | Multi-room generation | Claude Sonnet | Week 4 |
| 5 | Caching layer | - | Week 5 |
| 6 | Local model fallback | Llama 3.2 | Week 6 |

---

## References

- Anthropic Claude API
- OpenAI GPT-4 API
- Llama 3.2 (Local)
- JSON Schema for validation
- Prompt Engineering Guide
