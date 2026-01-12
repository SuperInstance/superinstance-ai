# SuperInstance.AI - Hierarchical Generation Research
## Spelunky-Style Procedural Generation for StudyLoG.AI

**Document Version**: 1.0
**Date**: 2026-01-11
**Research Focus**: Hierarchical, constraint-based generation with guaranteed solvability

---

## Executive Summary

Spelunky is widely cited as the gold standard for procedural level design because it solved the "Oatmeal Problem"—where procedurally generated content is unique but feels blandly the same. This research analyzes Spelunky's hierarchical generation approach and provides specific recommendations for implementing it across StudyLoG.AI's stages.

### Key Insight from Research

> "The killer secret of Spelunky is **Guaranteed Solvability + Hand-Crafted Chunks**. By making the high-level path mandatory and the low-level rooms pre-designed, the developer maintains control over the 'fun' while letting the computer handle the 'variety'."

---

## The Spelunky Algorithm (Deconstructed)

### Layer 1: The 4x4 Macro-Grid (The Floor Plan)

```
┌───┬───┬───┬───┐
│ S │ . │ . │ . │  S = Start Room
├───┼───┼───┼───┤  . = Potential Room
│ . │ . │ . │ . │  E = Exit Room
├───┼───┼───┼───┤  X = Mandatory Path Room
│ . │ X │ X │ . │
├───┼───┼───┼───┤
│ . │ . │ . │ E │
└───┴───┴───┴───┘
```

**Algorithm:**
1. Create 4x4 grid of room slots (16 total)
2. Pick random Start in top row
3. Pick random Exit in bottom row
4. Carve path using Meander Algorithm: move left, right, or down
5. Every room on path gets a "Type" based on required exits

**Critical Path Guarantee:** The path is mandatory, so solvability is 100% guaranteed by design.

### Layer 2: Template-Based Room Generation

Instead of placing individual blocks, each 10x8 room is selected from a library of hand-authored templates.

**Room Template Format:**
```javascript
{
  id: "pit_room_01",
  type: "bottom_exit",
  difficulty: 2,
  tiles: [
    // Fixed tiles (always spawn)
    { x: 0, y: 7, type: "solid", probability: 1.0 },
    // Probabilistic tiles (variety)
    { x: 5, y: 3, type: "spike", probability: 0.5 },
    { x: 6, y: 3, type: "spike", probability: 0.5 }
  ]
}
```

**Designer Intent:** Each template is a pre-designed mini-challenge (pit room, ladder room, trap room).

### Layer 3: Rule-Based Obstacle Placement

```javascript
// Context-Aware Placement
if (hasEmptySpaceBelowCeiling(2, 2) && roomDifficulty >= 2) {
  placeEntity("GiantSpider", 2, 2);
}

// Density Control
if (countEntitiesOfType("Bat") < MAX_BATS_PER_LEVEL) {
  placeEntity("Bat", randomFloorTile());
}
```

### Layer 4: Loot Distribution via Adjacency Logic

```
Corner Scoring:
┌─────────────────┐
│ 1 │ 2 │ 2 │ 1 │
├───┼───┼───┼───┤
│ 2 │ 3 │ 3 │ 2 │  ← Higher score = more treasure
├───┼───┼───┼───┤
│ 2 │ 3 │ 3 │ 2 │
├───┼───┼───┼───┤
│ 1 │ 2 │ 2 │ 1 │
└───┴───┴───┴───┘
```

**Insight:** Players naturally check corners. Rewarding exploration with better loot in corners feels "right" without explicit communication.

---

## Application to StudyLoG.AI Stages

### Stage 1: Cognitive Mill

**Challenge:** Visualize neural network processing as traversable spaces.

**Macro Grid Adaptation:**
```
┌────────┬────────┬────────┬────────┐
│ Input  │ Embed  │ ...    │ Output │
├────────┼────────┼────────┼────────┤
│ Layer 0│ Layer 1│ Layer 2│ Layer 3│  ← Neural layers as "floors"
├────────┼────────┼────────┼────────┤
│ Attn 1 │ Attn 2 │ Attn 3 │ Attn 4 │  ← Attention heads as rooms
├────────┼────────┼────────┼────────┤
│ FFN 1  │ FFN 2  │ FFN 3  │ ...    │  ← Feed-forward as sub-rooms
└────────┴────────┴────────┴────────┘
```

**Room Templates:**
- `token_chamber`: Room filled with floating tokens (collect X to proceed)
- `attention_gate`: Token bridge that only appears when attention is high
- `neural_path`: Pathfinding puzzle through neuron connections
- `softmax_room`: Probabilistic door selection (teaches softmax)

**Guaranteed Solvability:**
- Start at Input layer
- Path always exists to Output layer
- Token count needed to exit is pre-calculated

### Stage 2: Electronics Playground

**Challenge:** Circuit puzzles with guaranteed solvability.

**Macro Grid:** Circuit Board Layout
```
┌──────┬──────┬──────┬──────┐
│ Power│ ...  │ ...  │ Load │  ← Power to load mandatory
├──────┼──────┼──────┼──────┤
│ ...  │ Gate │ Gate │ ...  │  ← Logic gates on path
├──────┼──────┼──────┼──────┤
│ ...  │ ...  │ Sensor│ ... │  ← Optional sensors
├──────┼──────┼──────┼──────┤
│ ...  │ ...  │ ...  │ ...  │
└──────┴──────┴──────┴──────┘
```

**Room Templates:**
- `power_source`: Battery, solar panel, generator
- `logic_gate`: AND, OR, XOR, flip-flop puzzles
- `sensor_room`: Photoresistor, thermistor puzzles
- `load_room`: LED, motor, buzzer to activate

**Backwards Generation:**
1. Define end state: "Motor must spin clockwise"
2. Work backward: What's needed? (H-bridge → signals → power)
3. Place obstacles: Broken components, missing wires
4. Place components: Ensure solution exists with available parts

### Stage 3: Intelligence Ranch

**Challenge:** Agent training grounds with progression.

**Macro Grid:** Ranch Zones
```
┌──────┬──────┬──────┬──────┐
│ Hatch│ Train│ Breed│ ...  │  ← Agent lifecycle zones
├──────┼──────┼──────┼──────┤
│ Skill│ Skill│ Skill│ ...  │  ← Training areas
├──────┼──────┼──────┼──────┤
│ Test │ Test │ Test │ ...  │  ← Skill validation
├──────┼──────┼──────┼──────┤
│ ...  │ ...  │ ...  │ ...  │
└──────┴──────┴──────┴──────┘
```

**Room Templates:**
- `training_course`: Obstacle course for specific skill
- `breeding_pen`: Mate selection based on traits
- `skill_lab`: Skill teaching mini-game
- `competition_arena`: Agent vs agent challenges

### Stage 4: Sitka Sound

**Challenge:** Ecosystem simulation with spatial zones.

**Macro Grid:** Biome/Depth Zones
```
┌────────┬────────┬────────┬────────┐
│ Surface│ ...    │ ...    │ Deep   │  ← Depth gradient
├────────┼────────┼────────┼────────┤
│ Plankton│ ... │ ...  │ ...   │  ← Food source zones
├────────┼────────┼────────┼────────┤
│ School │ School│ ...  │ ...   │  ← Fish migration paths
├────────┼────────┼────────┼────────┤
│ Predator│ ... │ ...  │ ...   │  ← Hunter zones
└────────┴────────┴────────┴────────┘
```

---

## Implementation Recommendations

### Data Structures

```typescript
// Macro Grid
interface MacroGrid {
  width: number;
  height: number;
  rooms: RoomSlot[][];
  path: Coordinate[];  // Critical path guaranteed
}

// Room Template
interface RoomTemplate {
  id: string;
  type: RoomType;
  difficulty: number;
  requiredExits: Direction[];
  tiles: TemplateTile[];
  entities: TemplateEntity[];
}

// Tile with probability
interface TemplateTile {
  x: number;
  y: number;
  type: string;
  probability: number;  // 0-1, for variety
}

// Rule for entity placement
interface PlacementRule {
  condition: (grid: MacroGrid, room: Room) => boolean;
  action: (grid: MacroGrid, room: Room) => void;
  maxPerLevel?: number;
}
```

### Solvability Verification

```typescript
function verifySolvability(grid: MacroGrid): boolean {
  // 1. Check critical path exists
  if (!hasPath(grid, grid.start, grid.exit)) {
    return false;
  }

  // 2. Simulate AI agent playthrough
  const result = simulatePlaythrough(grid);
  if (!result.completed) {
    return false;
  }

  // 3. Check all required tokens collectible
  if (!allTokensReachable(grid)) {
    return false;
  }

  return true;
}
```

### Generation Pipeline

```typescript
async function generateLevel(seed: string): Promise<Level> {
  const rng = seededRNG(seed);

  // Layer 1: Macro grid
  const grid = generateMacroGrid(rng);

  // Layer 2: Room templates
  for (const room of grid.rooms) {
    room.template = selectTemplate(room.type, rng);
  }

  // Layer 3: Entity placement
  for (const room of grid.rooms) {
    for (const rule of placementRules) {
      if (rule.condition(grid, room)) {
        rule.action(grid, room);
      }
    }
  }

  // Layer 4: Loot distribution
  placeLootByAdjacency(grid, rng);

  // Verify solvability
  if (!verifySolvability(grid)) {
    // Regenerate with new seed
    return generateLevel(seed + '_retry');
  }

  return new Level(grid);
}
```

---

## Priority Implementation Order

| Priority | Feature | Complexity | Impact |
|----------|---------|------------|--------|
| 1 | Macro Grid Generator | Medium | High |
| 2 | Room Template System | Medium | High |
| 3 | Solvability Verification | High | Critical |
| 4 | Context-Aware Placement | Medium | Medium |
| 5 | Adjacency Loot System | Low | Medium |
| 6 | Template Editor (Tool) | Medium | High (dev) |

---

## Further Research Needed

1. **Meander Algorithm Variants:** Current algorithm is simple; research more sophisticated path carving
2. **Room Template Library:** Need 50+ templates per stage for variety
3. **Difficulty Scaling:** How to adjust macro grid for difficulty levels?
4. **Secret Room Placement:** Off-path rewards for exploration
5. **Multi-Exit Solutions:** Multiple valid paths through level

---

## References

- Spelunky (original) - Derek Yu
- Spelunky 2 - BlitWorks / Mossmouth
- "Spelunky's Procedural Generation" - GDC talk
- "Game Design Deep Dive: Spelunky" - Gamasutra
