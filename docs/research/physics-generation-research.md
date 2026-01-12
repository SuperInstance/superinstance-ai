# SuperInstance.AI - Physics-Based Generation Research
## Captain Contraption & The Incredible Machine Analysis

**Document Version**: 1.0
**Date**: 2026-01-11
**Research Focus**: Non-deterministic physics puzzles with managed chaos

---

## Executive Summary

Captain Contraption's Chocolate Factory implements procedural-like behavior by abandoning deterministic simulation in favor of **unbounded physics simulation**. This creates "managed chaos" where the same machine might fail on the second run due to slight pileups or items landing at different angles.

### Key Insight from Research

> "The 'killer' secret of physics puzzles is **Predictable Components + Chaotic Interactions**. Individual parts must have highly specific behaviors, but their interactions can be gloriously unpredictable."

---

## The Captain Contraption Model

### 1. Non-Deterministic Physics Engine

```javascript
// Standard Factory Game (Deterministic)
function simulateConveyorBelt(input) {
  // Same input ALWAYS produces same output
  return input.map(item => ({
    ...item,
    x: item.x + 1,
    y: item.y,
    rotation: item.rotation  // Predictable
  }));
}

// Captain Contraption (Non-Deterministic)
function simulateConveyorBelt(input) {
  return input.map(item => physicsEngine.update(item));
  // Floating point variations cause chaos:
  // - Item might shift slightly
  // - Stack might tip
  // - Timing might be off
}
```

**Why This Works:**
- Players feel smart when they account for chaos
- Failures feel like learning opportunities
- Success is more satisfying (beating the chaos)

### 2. Level Modifiers as Procedural Parameters

Instead of generating entirely new levels, Captain Contraption varies global physics parameters:

| Modifier | Effect | Player Adaptation |
|----------|--------|-------------------|
| Moon Gravity | Low gravity, floaty | Wider arcs, less bounce needed |
| High Gravity | Heavy, fast falling | More power, shorter setup |
| Low Friction | Slidy, icy | Braking needed, angled shots |
| High Friction | Sticky, slow | More power required |
| Component Restriction | Only certain tools available | Creative problem solving |

**Insight:** One hand-crafted level can become 10+ unique experiences through modifiers.

### 3. The Backwards Generation Strategy

For procedural puzzle generation, work backwards from the goal:

```
Step 1: Define End State
        "Pop the balloon"

Step 2: Identify Core Triggers
        Balloon pops when: sharp object touches it
        Need: knife, arrow, or shattering glass

Step 3: Chain Triggers
        Glass shatters when: heavy object hits it
        Heavy object: bowling ball, anvil, safe
        Heavy object falls when: released from height

Step 4: Place Obstacles
        Block direct path between trigger and target
        Force player to use intermediate components

Step 5: Place Available Tools
        Ensure solvable with given components
        Leave room for creativity
```

---

## Games to Study

### 1. The Incredible Machine (1992)

**Philosophy:** Predictable reactions, chaos emerges from interactions

| Component | Behavior | Player Use |
|-----------|----------|------------|
| Cat | Always runs toward cheese | Trigger for timed events |
| Candle | Burns rope slowly | Delay mechanism |
| Conveyor | Moves items predictably | Transport |
| Laser | Reflects off mirrors | Triggers |
| Gun | Fires once when triggered | Remote trigger |

**Key Pattern:** Every component does ONE thing reliably.

### 2. Captain Contraption's Chocolate Factory

**Philosophy:** Managed chaos through physics

| Feature | Description |
|---------|-------------|
| Non-deterministic physics | Same machine ≠ same result every time |
| Chaos Buffet | Tools that encourage experimentation (cannons, gravity modifiers) |
| Component Modifiers | Environmental parameters change gameplay |
| Developer/Consumer Parity | Same tool for dev and players |

### 3. Poly Bridge

**Philosophy:** Engineering challenges with physics validation

| Feature | Description |
|---------|-------------|
| Stress simulation | Bridge breaks under load |
| Budget constraint | Limited materials |
| Hydraulic controls | Player-controlled bridge movement |

### 4. Besiege

**Philosophy:** Sandbox destruction

| Feature | Description |
|---------|-------------|
| Building blocks | Create any machine |
| Physics simulation | Realistic destruction |
| Goal-based | Destroy structure, transport item |

### 5. World of Goo

**Philosophy:** Physics construction with tension

| Feature | Description |
|---------|-------------|
| Spring physics | Goo balls stretch and snap |
| Structure building | Build upward against gravity |
| Tension visualization | See stress points |

---

## Application to StudyLoG.AI

### Stage 2: Electronics Playground

**Challenge:** Circuit puzzles that teach electronics concepts.

**Physics-Based Approach:**

```typescript
// Component with predictable physics
interface ElectronicComponent {
  type: 'resistor' | 'capacitor' | 'transistor' | 'led';
  properties: {
    resistance?: number;      // Ohms
    capacitance?: number;     // Farads
    threshold?: number;       // Volts
  };
  state: {
    voltage: number;          // Current voltage
    current: number;          // Current flow
    charge?: number;          // For capacitors
  };
}

// Simulation step
function simulateComponent(c: ElectronicComponent, dt: number): ElectronicComponent {
  switch (c.type) {
    case 'resistor':
      // V = IR, so I = V/R
      c.state.current = c.state.voltage / c.properties.resistance;
      break;

    case 'capacitor':
      // Charge builds up over time
      const chargingCurrent = (c.state.voltage - c.state.charge / c.properties.capacitance) / 1000;
      c.state.charge += chargingCurrent * dt;
      c.state.current = chargingCurrent;
      break;

    case 'transistor':
      // Switch on/off based on gate voltage
      if (c.state.voltage > c.properties.threshold) {
        c.state.current = c.state.voltage / 10;  // Conducting
      } else {
        c.state.current = 0;  // Not conducting
      }
      break;
  }
  return c;
}
```

### Backwards Generation for Circuits

```
Step 1: Define Goal
        "Make LED blink at 1 Hz"

Step 2: Identify Required Circuit
        LED needs: Oscillator (555 timer)
        Oscillator needs: Resistor, capacitor
        Power source: Battery

Step 3: Create Partial Circuit
        Place LED
        Place 555 timer socket
        Place battery

Step 4: Place Obstacles
        Missing resistor (must calculate correct value)
        Capacitor value not marked (must measure/observe)
        Wires not color-coded (must trace)

Step 5: Add Tools
        Multimeter (measure voltage, resistance)
        Oscilloscope (see waveform)
        Component tray (select correct values)
```

### Procedural Modifiers for Electronics

| Modifier | Effect | Learning Goal |
|----------|--------|---------------|
| High Voltage | Components heat up, fail | Safety, power limits |
| Low Temperature | Batteries drain faster | Energy efficiency |
| Analog Mode | No digital chips | Discrete components |
| Broken Components | Some components defective | Debugging skills |
| Signal Noise | Random interference | Filtering, noise tolerance |

---

## Implementation Recommendations

### Circuit Simulation Engine

```typescript
class CircuitSimulation {
  private components: Map<string, ElectronicComponent> = new Map();
  private connections: Connection[] = [];

  addComponent(id: string, component: ElectronicComponent): void {
    this.components.set(id, component);
  }

  connect(from: string, to: string): void {
    this.connections.push({ from, to });
  }

  simulate(dt: number): void {
    // 1. Calculate voltages at each node (nodal analysis)
    const nodeVoltages = this.calculateNodeVoltages();

    // 2. Update each component based on its inputs
    for (const [id, component] of this.components) {
      const inputVoltage = nodeVoltages.get(id) ?? 0;
      component.state.voltage = inputVoltage;
      simulateComponent(component, dt);
    }
  }

  private calculateNodeVoltages(): Map<string, number> {
    // Simplified nodal analysis
    // Real implementation would use sparse matrix solver
    const voltages = new Map<string, number>();

    for (const connection of this.connections) {
      // Propagate voltage through connections
      // Handle resistors, diodes, etc.
    }

    return voltages;
  }
}
```

### Backwards Puzzle Generator

```typescript
interface Puzzle {
  goal: PuzzleGoal;
  initialComponents: ComponentPlacement[];
  obstacles: Obstacle[];
  availableTools: Tool[];
}

function generatePuzzle(goal: PuzzleGoal): Puzzle {
  // Step 1: Identify solution circuit
  const solution = buildSolutionCircuit(goal);

  // Step 2: Place components in partial state
  const initial = partialAssembly(solution);

  // Step 3: Add obstacles
  const obstacles = generateObstacles(solution);

  // Step 4: Select tools
  const tools = selectTools(goal);

  return { goal, initialComponents: initial, obstacles, availableTools: tools };
}
```

### Hybrid Hand-Crafted + Procedural

```typescript
// Hand-crafted puzzle template
interface PuzzleTemplate {
  name: string;
  layout: ComponentLayout;  // Fixed positions
  variables: PuzzleVariable[];  // Procedurally varied
}

interface PuzzleVariable {
  componentId: string;
  property: string;
  range: [number, number];  // Random within range
}

// Generate puzzle from template
function instantiateTemplate(template: PuzzleTemplate, seed: string): Puzzle {
  const rng = seededRNG(seed);

  for (const variable of template.variables) {
    const value = rng.float(variable.range[0], variable.range[1]);
    setComponentProperty(variable.componentId, variable.property, value);
  }

  return template as Puzzle;
}
```

---

## Priority Implementation Order

| Priority | Feature | Complexity | Impact |
|----------|---------|------------|--------|
| 1 | Basic circuit simulation | High | Critical |
| 2 | Backwards puzzle generator | Medium | High |
| 3 | Component template system | Low | High |
| 4 | Environmental modifiers | Low | Medium |
| 5 | Sandbox mode | Medium | High |
| 6 | Player puzzle sharing | Medium | Medium |

---

## Design Principles

1. **Predictable Components, Chaotic Interactions**: Each component does one thing reliably
2. **Backwards Generation**: Start with goal, derive requirements
3. **Hybrid Approach**: Hand-crafted layout + procedural values
4. **Teach Through Failure**: Let experiments fail, then explain why
5. **Modifier-Based Variation**: Change parameters, not entire puzzles

---

## References

- The Incredible Machine (1992) - Dynamix
- Captain Contraption's Chocolate Factory - Pill Bug Interactive
- Poly Bridge - Dry Cactus
- Besiege - Spiderling Studios
- World of Goo - 2D Boy
