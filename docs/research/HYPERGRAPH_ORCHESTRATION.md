# Hypergraph Orchestration for SLM Swarms

**Research Document**
**Created:** 2026-01-11
**Status:** Research Complete
**Version:** 1.0

---

## Abstract

This document researches and defines hypergraph orchestration architectures for Small Language Model (SLM) swarms. Hypergraphs enable N-to-N connections (unlike DAG's 1-to-1 edges), allowing multiple agents to collectively process tasks and achieve intelligence rivaling large models. This research covers consensus mechanisms, path optimization algorithms, and swarm patterns for cost-effective, low-latency collective intelligence.

---

## Table of Contents

1. [Executive Summary](#executive-summary)
2. [Hypergraph vs DAG Comparison](#hypergraph-vs-dag-comparison)
3. [Consensus Algorithms](#consensus-algorithms)
4. [Path Optimization](#path-optimization)
5. [SLM Swarm Patterns](#slm-swarm-patterns)
6. [Code Examples](#code-examples)
7. [Implementation Roadmap](#implementation-roadmap)
8. [References](#references)

---

## Executive Summary

### Key Findings

1. **Hypergraph Superiority for Collective Intelligence**: Hypergraphs (N-to-N hyperedges) naturally model multi-agent collaboration, unlike DAGs limited to pairwise connections.

2. **Consensus Diversity**: No single consensus algorithm dominates; the optimal choice depends on task type, latency requirements, and cost constraints.

3. **Path Optimization is Multi-Objective**: Minimizing cost and latency while maximizing quality requires Pareto-optimal solutions, not single-objective algorithms.

4. **SLM Swarm Viability**: Research shows swarms of 5-10 specialized SLMs (1B-3B parameters) can match or exceed single large model (70B+) performance on many tasks.

### Existing Implementation Status

| Component | Status | Location |
|-----------|--------|----------|
| **Type Definitions** | Complete | `/backend/workers/slm-swarm/src/types.ts` |
| **Hypergraph Types** | Complete | `/backend/workers/slm-swarm/src/hypergraph/types.ts` |
| **Consensus Types** | Complete | `/backend/workers/slm-swarm/src/consensus/types.ts` |
| **Majority Voting** | Complete | `/backend/workers/slm-swarm/src/consensus/strategies/MajorityVoting.ts` |
| **Path Optimizer Types** | Complete | `/backend/workers/slm-swarm/src/optimizer/types.ts` |
| **Consensus Strategies** | Partial | Weighted, Quadratic, Debate pending |
| **Path Algorithms** | Partial | Dijkstra, A*, Pareto pending |

---

## Hypergraph vs DAG Comparison

### Fundamental Difference

```
DAG (Directed Acyclic Graph):          Hypergraph:
+-------+     +-------+                +-------+
| Node 1| --> | Node 2|                | Agent |
+-------+     +-------+                +-------+
                                          |
                                          | (N-to-N hyperedge)
                                          v
                                    +---------------+
                                    |  Consensus   |
                                    +---------------+
                                          ^
                                          |
                                    +---------------+
                                    | Agent | Agent |
                                    +-------+-------+
```

### Architectural Comparison

| Aspect | DAG | Hypergraph |
|--------|-----|------------|
| **Edge Type** | Binary (1 source -> 1 target) | Hyperedge (N sources -> M targets) |
| **Parallelism** | Limited (fork-join only) | Native (any node can trigger any set) |
| **Feedback** | Requires backward edges | Natural (hyperedges can reference any nodes) |
| **Collective Processing** | Sequential aggregation | Direct N-way consensus |
| **Expressiveness** | Workflow/pipeline | Swarm/orchestration |

### Why Hypergraphs for SLM Swarms?

1. **Natural Consensus Modeling**: A consensus node can aggregate from N agents simultaneously
2. **Dynamic Routing**: Agents can route to multiple downstream nodes based on capability
3. **Emergent Behavior**: Feedback loops enable adaptive swarm behavior
4. **Efficient Representation**: One hyperedge replaces multiple DAG edges

### Formal Definition

A **hypergraph** H = (V, E) consists of:
- **V**: Set of vertices (agents, consensus nodes, I/O)
- **E**: Set of hyperedges, where each e in E is a subset of V

Unlike graphs where edges connect pairs, hyperedges connect arbitrary subsets.

### Hypergraph Structure for SLM Swarms

```typescript
// From: backend/workers/slm-swarm/src/hypergraph/types.ts

interface Hypergraph {
  id: GraphId;
  name: string;
  nodes: Map<NodeId, HyperNode>;      // All agents and consensus nodes
  edges: Map<EdgeId, Hyperedge>;      // N-to-N connections
  entryNodes: NodeId[];               // Input points
  exitNodes: NodeId[];                // Output points
}

interface Hyperedge {
  id: EdgeId;
  sources: NodeId[];                  // Multiple source nodes
  targets: NodeId[];                  // Multiple target nodes
  type: EdgeType;                     // sequential, parallel, broadcast, aggregate
  weight: number;                     // For routing/cost
  estimatedLatency?: number;
  estimatedCost?: number;
  reliability?: number;
}
```

---

## Consensus Algorithms

### Overview

Consensus mechanisms aggregate individual SLM responses into a single, high-quality output. Different algorithms excel at different tasks:

| Algorithm | Best For | Complexity | Latency |
|-----------|----------|------------|---------|
| **Majority Voting** | Multiple-choice, classification | O(n) | Low |
| **Weighted Voting** | Heterogeneous agents | O(n) | Low |
| **Quadratic Voting** | Expressive preferences, preventing dominance | O(n) | Low |
| **Confidence-Weighted** | When models self-assess | O(n) | Low |
| **Debate** | Complex reasoning | O(n x rounds) | High |
| **Cascading** | Hierarchical refinement | O(n log n) | Medium |

### 1. Majority Voting

The simplest and most robust consensus mechanism.

```typescript
/**
 * Majority Voting Consensus
 *
 * Each agent casts one vote. The choice with most votes wins.
 * Ties are broken by configurable methods.
 */
class MajorityVoting {
  async aggregate(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    // 1. Extract and normalize choices
    const choices = this.extractChoices(responses);

    // 2. Count votes per choice
    const tallies = this.countVotes(choices);

    // 3. Find winner
    const sorted = [...tallies].sort((a, b) => b.voteCount - a.voteCount);
    const winner = sorted[0];

    // 4. Handle ties
    if (sorted[1]?.voteCount === winner.voteCount) {
      winner = this.breakTie(sorted.filter(t => t.voteCount === winner.voteCount));
    }

    // 5. Calculate confidence (agreement ratio)
    const confidence = winner.voteCount / responses.length;

    return {
      content: winner.content,
      choice: winner.choice,
      confidence,
      agreementCount: winner.voteCount,
      totalResponses: responses.length,
      tallies,
      strategy: 'majority-voting'
    };
  }
}
```

**Advantages**:
- Simple, transparent, hard to game
- Works well with 5+ agents
- Fast (O(n) complexity)

**Disadvantages**:
- Doesn't account for agent quality
- 50% can be wrong on difficult tasks
- No mechanism for intensity of preference

### 2. Weighted Voting

Accounts for varying agent capabilities using historical performance.

```typescript
/**
 * Weighted Voting Consensus
 *
 * Votes are weighted by agent historical accuracy and reliability.
 */
class WeightedVoting {
  async aggregate(
    responses: SLMResponse[],
    modelQualities: ModelQuality[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    const tallies = new Map<string, number>();

    for (const response of responses) {
      const choice = this.extractChoice(response);
      const quality = modelQualities.find(q => q.model === response.model);
      const weight = quality?.accuracy ?? 0.5;

      tallies.set(choice, (tallies.get(choice) ?? 0) + weight);
    }

    // Find highest-weighted choice
    let bestChoice = '';
    let bestWeight = 0;
    for (const [choice, weight] of tallies) {
      if (weight > bestWeight) {
        bestChoice = choice;
        bestWeight = weight;
      }
    }

    return {
      content: responses.find(r => this.extractChoice(r) === bestChoice)?.content ?? bestChoice,
      choice: bestChoice,
      confidence: bestWeight / responses.length,
      strategy: 'weighted-voting',
      tallies: this.formatTallies(tallies)
    };
  }
}
```

**Weight Calculation**:

```typescript
interface ModelQuality {
  model: string;
  accuracy: number;        // Historical accuracy (0-1)
  reliability: number;     // Success rate (0-1)
  latencyScore: number;    // Normalized latency (0-1)
  domainScores?: Record<string, number>;
}

// Adaptive weight update
function updateWeight(
  currentWeight: number,
  wasCorrect: boolean,
  confidence: number,
  learningRate: number = 0.1
): number {
  const adjustment = wasCorrect ? 1 : -1;
  return currentWeight + learningRate * adjustment * confidence;
}
```

### 3. Quadratic Voting

Prevents "whale dominance" where high-weight agents always decide.

```typescript
/**
 * Quadratic Voting Consensus
 *
 * Cost of votes grows quadratically: cost = votes^2
 * Enables expression of preference intensity while preventing dominance.
 *
 * Based on: QOC DAO research (arXiv:2511.08641, 2025)
 */
class QuadraticVoting {
  /**
   * Calculate voting cost (quadratic)
   */
  private voteCost(votes: number): number {
    return votes * votes;
  }

  /**
   * Calculate votes from budget
   */
  private votesFromBudget(budget: number): number {
    return Math.sqrt(budget);
  }

  async aggregate(
    responses: SLMResponse[],
    budget: Record<string, number>,  // Per-agent voting budget
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    const tallies = new Map<string, number>();

    for (const response of responses) {
      const choice = this.extractChoice(response);
      const agentBudget = budget[response.model] ?? 100;

      // Agent allocates votes based on confidence
      const votes = this.votesFromBudget(agentBudget * response.confidence);
      const cost = this.voteCost(votes);

      tallies.set(choice, (tallies.get(choice) ?? 0) + votes);
    }

    // Winner is choice with most quadratic-weighted votes
    const sorted = [...tallies.entries()].sort((a, b) => b[1] - a[1]);
    const winner = sorted[0];

    return {
      content: responses.find(r => this.extractChoice(r) === winner[0])?.content ?? winner[0],
      choice: winner[0],
      confidence: winner[1] / responses.reduce((s, [, v]) => s + v, 0),
      strategy: 'quadratic-voting',
      tallies: this.formatTallies(tallies)
    };
  }
}
```

**Quadratic Voting Properties**:

| Votes Cast | Cumulative Cost |
|------------|-----------------|
| 1 | 1 |
| 2 | 4 |
| 3 | 9 |
| 4 | 16 |
| 5 | 25 |

This forces agents to budget votes carefully across choices.

### 4. Confidence-Weighted Aggregation

Uses model self-assessed confidence to weight contributions.

```typescript
/**
 * Confidence-Weighted Consensus
 *
 * Each response is weighted by its self-reported confidence.
 * Higher confidence responses contribute more to the final output.
 */
class ConfidenceWeighted {
  async aggregate(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    let weightedSum = '';
    let totalWeight = 0;
    const weights: number[] = [];

    for (const response of responses) {
      const confidence = response.confidence ?? 0.5;
      const weight = Math.pow(confidence, 2);  // Square to emphasize high confidence
      weights.push(weight);
      totalWeight += weight;
    }

    // For text responses: blend by confidence
    // For structured responses: select highest confidence
    if (options.responseType === 'text') {
      weightedSum = this.blendText(responses, weights);
    } else {
      const bestResponse = responses.reduce((a, b) =>
        (a.confidence ?? 0) > (b.confidence ?? 0) ? a : b
      );
      weightedSum = bestResponse.content;
    }

    return {
      content: weightedSum,
      confidence: Math.max(...weights),
      agreementCount: responses.filter(r => (r.confidence ?? 0) > 0.7).length,
      totalResponses: responses.length,
      strategy: 'confidence-weighted'
    };
  }
}
```

### 5. Multi-Agent Debate

Agents iteratively refine answers through structured debate.

```typescript
/**
 * Multi-Agent Debate Consensus
 *
 * Based on research: "Multi-Agent Debate for LLM Judges" (arXiv:2510.12697, 2025)
 * and "Mixture-of-Agents" (OpenReview 2024)
 *
 * Agents propose answers, critique each other, and refine over multiple rounds.
 */
class DebateConsensus {
  async aggregate(
    agents: SLMAgent[],
    prompt: string,
    maxRounds: number = 3,
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    let currentAnswers = await this.getInitialAnswers(agents, prompt);
    const history: DebateRound[] = [];

    for (let round = 0; round < maxRounds; round++) {
      // Generate critiques
      const critiques = await this.generateCritiques(agents, currentAnswers, history);

      // Agents update their answers based on critiques
      const newAnswers = await this.refineAnswers(agents, currentAnswers, critiques);

      // Check for convergence
      if (this.hasConverged(currentAnswers, newAnswers)) {
        break;
      }

      history.push({ answers: currentAnswers, critiques });
      currentAnswers = newAnswers;
    }

    // Final vote among refined answers
    return this.finalVoting(currentAnswers);
  }

  private async generateCritiques(
    agents: SLMAgent[],
    answers: AgentAnswer[],
    history: DebateRound[]
  ): Promise<Critique[]> {
    const critiques: Critique[] = [];

    for (let i = 0; i < answers.length; i++) {
      for (let j = 0; j < answers.length; j++) {
        if (i !== j) {
          // Agent i critiques Agent j's answer
          const critique = await agents[i].generate({
            prompt: `Critique this answer: ${answers[j].content}`,
            systemPrompt: 'You are reviewing a peer response. Identify flaws and suggest improvements.'
          });
          critiques.push({
            critic: agents[i].id,
            target: agents[j].id,
            content: critique.content
          });
        }
      }
    }

    return critiques;
  }

  private hasConverged(old: AgentAnswer[], new: AgentAnswer[]): boolean {
    // Check if answers are sufficiently similar
    const similarities = old.map((o, i) =>
      this.similarity(o.content, new[i].content)
    );
    return similarities.every(s => s > 0.9);
  }
}
```

**Debate Patterns**:

| Pattern | Description | Rounds | Use Case |
|---------|-------------|--------|----------|
| **Round Table** | All agents see all answers | 2-3 | General reasoning |
| **Adversarial** | Pro/con agents debate | 3-5 | Binary decisions |
| **Cascading** | Answers flow through agents | log(n) | Refinement tasks |
| **Tournament** | Bracket-style elimination | log2(n) | Speed-critical |

### 6. Consensus Selection Guide

```typescript
/**
 * Select optimal consensus strategy based on task characteristics
 */
function selectConsensusStrategy(
  taskType: string,
  agentCount: number,
  latencyBudget: number,
  costBudget: number
): ConsensusType {
  // Low latency requirement
  if (latencyBudget < 1000) {
    if (taskType === 'classification') {
      return ConsensusType.MAJORITY;
    }
    return ConsensusType.CONFIDENCE_THRESHOLD;
  }

  // Complex reasoning task
  if (taskType === 'reasoning' || taskType === 'analysis') {
    if (agentCount >= 5 && latencyBudget > 5000) {
      return ConsensusType.DEBATE;
    }
    return ConsensusType.WEIGHTED;
  }

  // Many agents, need to prevent dominance
  if (agentCount > 10) {
    return ConsensusType.QUADRATIC;
  }

  // Default: weighted voting
  return ConsensusType.WEIGHTED;
}
```

---

## Path Optimization

### Problem Statement

Given a hypergraph with N agents, M consensus nodes, and weighted edges, find paths that:
1. Minimize total latency
2. Minimize total cost
3. Maximize output quality
4. Satisfy reliability constraints

This is a **multi-objective optimization problem**.

### Cost Model

```typescript
/**
 * Cost factors for hyperedge traversal
 */
interface CostFactors {
  monetary: number;    // USD per operation
  latency: number;     // Milliseconds
  quality: number;     // 0-1 score
  reliability: number; // 0-1 success probability
  computeIntensity: number; // 0-1
  memory: number;      // MB
  availability: number; // 0-1
}

/**
 * Weighted cost calculation
 */
function calculateWeightedCost(
  factors: CostFactors,
  weights: OptimizationWeights
): number {
  return (
    factors.monetary * weights.cost * 1000 +      // Cost to comparable scale
    factors.latency * weights.latency +
    (1 - factors.quality) * weights.quality * 1000 + // Invert: maximize quality
    (1 - factors.reliability) * weights.reliability * 1000 // Invert: maximize reliability
  );
}
```

### 1. Dijkstra's Algorithm (Single Objective)

For when optimizing for a single metric (usually latency).

```typescript
/**
 * Dijkstra's algorithm for hypergraph shortest path
 *
 * Based on: "Dynamic Shortest Path Algorithms for Hypergraphs" (arXiv:1202.0082)
 */
function dijkstraHypergraph(
  graph: Hypergraph,
  start: NodeId,
  goal: NodeId,
  costFunction: (edge: Hyperedge) => number
): HypergraphPath | null {
  const dist = new Map<NodeId, number>();
  const prev = new Map<NodeId, { edge: Hyperedge; node: NodeId }>();
  const visited = new Set<NodeId>();

  // Initialize
  for (const node of graph.nodes.keys()) {
    dist.set(node, Infinity);
  }
  dist.set(start, 0);

  // Priority queue
  const pq = new PriorityQueue<NodeId>((a, b) => dist.get(a)! - dist.get(b)!);
  pq.enqueue(start);

  while (!pq.isEmpty()) {
    const current = pq.dequeue()!;
    if (current === goal) break;
    if (visited.has(current)) continue;
    visited.add(current);

    // Find outgoing hyperedges
    const outgoingEdges = getOutgoingEdges(graph, current);

    for (const edge of outgoingEdges) {
      const edgeCost = costFunction(edge);

      for (const target of edge.targets) {
        if (visited.has(target)) continue;

        const alt = dist.get(current)! + edgeCost;
        if (alt < dist.get(target)!) {
          dist.set(target, alt);
          prev.set(target, { edge, node: current });
          pq.enqueue(target);
        }
      }
    }
  }

  // Reconstruct path
  if (dist.get(goal) === Infinity) return null;

  return reconstructPath(prev, start, goal);
}
```

### 2. A* Search (Heuristic-Guided)

Faster than Dijkstra when a good heuristic is available.

```typescript
/**
 * A* search for hypergraphs
 *
 * Uses heuristic to guide search toward goal.
 */
function aStarHypergraph(
  graph: Hypergraph,
  start: NodeId,
  goal: NodeId,
  costFunction: (edge: Hyperedge) => number,
  heuristic: (node: NodeId) => number
): HypergraphPath | null {
  const gScore = new Map<NodeId, number>();  // Cost from start
  const fScore = new Map<NodeId, number>();  // Estimated total cost
  const cameFrom = new Map<NodeId, { edge: Hyperedge; node: NodeId }>();
  const openSet = new PriorityQueue<NodeId>((a, b) => fScore.get(a)! - fScore.get(b)!);
  const closedSet = new Set<NodeId>();

  // Initialize
  for (const node of graph.nodes.keys()) {
    gScore.set(node, Infinity);
    fScore.set(node, Infinity);
  }
  gScore.set(start, 0);
  fScore.set(start, heuristic(start));

  openSet.enqueue(start);

  while (!openSet.isEmpty()) {
    const current = openSet.dequeue()!;

    if (current === goal) {
      return reconstructPath(cameFrom, start, goal);
    }

    closedSet.add(current);

    for (const edge of getOutgoingEdges(graph, current)) {
      for (const neighbor of edge.targets) {
        if (closedSet.has(neighbor)) continue;

        const tentativeG = gScore.get(current)! + costFunction(edge);

        if (tentativeG < gScore.get(neighbor)!) {
          cameFrom.set(neighbor, { edge, node: current });
          gScore.set(neighbor, tentativeG);
          fScore.set(neighbor, tentativeG + heuristic(neighbor));

          if (!openSet.contains(neighbor)) {
            openSet.enqueue(neighbor);
          }
        }
      }
    }
  }

  return null;  // No path found
}

/**
 * Heuristic function examples
 */
const heuristics = {
  // Euclidean distance (if nodes have spatial coordinates)
  euclidean: (node: NodeId, goal: NodeId, positions: Map<NodeId, [number, number]>): number => {
    const [x1, y1] = positions.get(node) ?? [0, 0];
    const [x2, y2] = positions.get(goal) ?? [0, 0];
    return Math.sqrt((x2 - x1) ** 2 + (y2 - y1) ** 2);
  },

  // Minimum edge cost (optimistic estimate)
  minEdgeCost: (graph: Hypergraph): ((node: NodeId) => number) => {
    const minCost = Math.min(...[...graph.edges.values()].map(e => e.weight));
    return () => minCost;
  },

  // Hop count
  hopCount: () => 1
};
```

### 3. Multi-Objective Pareto Optimization

Find all non-dominated solutions (no single solution is better in all objectives).

```typescript
/**
 * Pareto-optimal path finding
 *
 * Returns the Pareto frontier: all solutions where no other solution
 * is better in all objectives.
 */
interface ParetoSolution extends HypergraphPath {
  isNonDominated: boolean;
  dominates: string[];    // Which solutions this dominates
  dominatedBy: string[];  // Which solutions dominate this
}

function findParetoFrontier(
  graph: Hypergraph,
  start: NodeId,
  goals: Set<NodeId>,
  objectives: OptimizationWeights
): ParetoFrontier {
  // 1. Find all viable paths (using modified Yen's K-shortest paths)
  const allPaths = kShortestPaths(graph, start, goals, 100);

  // 2. Calculate objective values for each path
  const evaluated = allPaths.map(path => ({
    path,
    objectives: {
      cost: path.totalCost,
      latency: path.totalLatency,
      quality: path.quality,
      reliability: path.reliability
    },
    fitness: calculateFitness(path, objectives)
  }));

  // 3. Find non-dominated solutions
  const frontier: ParetoSolution[] = [];

  for (let i = 0; i < evaluated.length; i++) {
    const solution = evaluated[i];
    const dominated: string[] = [];
    const dominates: string[] = [];
    let isNonDominated = true;

    for (let j = 0; j < evaluated.length; j++) {
      if (i === j) continue;

      const comparison = compareObjectives(solution.objectives, evaluated[j].objectives);

      if (comparison === 'dominated') {
        isNonDominated = false;
        dominated.push(evaluated[j].path.id);
      } else if (comparison === 'dominates') {
        dominates.push(evaluated[j].path.id);
      }
    }

    if (isNonDominated || dominates.length > 0) {
      frontier.push({
        ...solution.path,
        isNonDominated,
        dominates,
        dominatedBy: dominated
      });
    }
  }

  return {
    frontier,
    totalSolutions: allPaths.length,
    computationTime: Date.now()
  };
}

/**
 * Compare two multi-objective solutions
 */
function compareObjectives(
  a: { cost: number; latency: number; quality: number; reliability: number },
  b: { cost: number; latency: number; quality: number; reliability: number }
): 'dominates' | 'dominated' | 'equal' | 'incomparable' {
  let better = 0;
  let worse = 0;

  // Lower cost is better
  if (a.cost < b.cost) better++; else if (a.cost > b.cost) worse++;

  // Lower latency is better
  if (a.latency < b.latency) better++; else if (a.latency > b.latency) worse++;

  // Higher quality is better
  if (a.quality > b.quality) better++; else if (a.quality < b.quality) worse++;

  // Higher reliability is better
  if (a.reliability > b.reliability) better++; else if (a.reliability < b.reliability) worse++;

  if (better > 0 && worse === 0) return 'dominates';
  if (worse > 0 && better === 0) return 'dominated';
  if (better === 0 && worse === 0) return 'equal';
  return 'incomparable';
}
```

### 4. Ant Colony Optimization (ACO)

Bio-inspired path finding using pheromone trails. Excellent for dynamic graphs.

```typescript
/**
 * Ant Colony Optimization for hypergraph path finding
 *
 * Based on swarm intelligence research:
 * - "Swarm Intelligence" (University of Oslo, 2023)
 * - "A contradiction-centered model for emergence" (Nature Sci Rep, 2025)
 */
class ACOPathfinder {
  private pheromones: Map<string, number> = new Map();
  private readonly evaporationRate = 0.1;
  private readonly alpha = 1;  // Pheromone importance
  private readonly beta = 2;   // Heuristic importance

  async findPath(
    graph: Hypergraph,
    start: NodeId,
    goal: NodeId,
    iterations: number = 100,
    antCount: number = 20
  ): Promise<HypergraphPath | null> {
    let bestPath: HypergraphPath | null = null;

    for (let iter = 0; iter < iterations; iter++) {
      const paths: HypergraphPath[] = [];

      // Each ant constructs a path
      for (let ant = 0; ant < antCount; ant++) {
        const path = this.constructPath(graph, start, goal);
        if (path) {
          paths.push(path);
          if (!bestPath || path.fitness > bestPath.fitness) {
            bestPath = path;
          }
        }
      }

      // Update pheromones
      this.evaporatePheromones();
      for (const path of paths) {
        this.depositPheromones(path);
      }
    }

    return bestPath;
  }

  private constructPath(
    graph: Hypergraph,
    start: NodeId,
    goal: NodeId
  ): HypergraphPath | null {
    const visited = new Set<NodeId>([start]);
    const current = start;
    const edges: Hyperedge[] = [];
    const nodes: NodeId[] = [start];

    while (current !== goal) {
      const outgoing = getOutgoingEdges(graph, current)
        .filter(e => !e.targets.every(t => visited.has(t)));

      if (outgoing.length === 0) {
        return null;  // Dead end
      }

      // Select next edge based on pheromone + heuristic
      const edge = this.selectEdge(outgoing, current, visited);

      for (const target of edge.targets) {
        if (!visited.has(target)) {
          visited.add(target);
          nodes.push(target);
        }
      }
      edges.push(edge);

      // Move to first unvisited target
      const nextUnvisited = edge.targets.find(t => !visited.has(t) || t === goal);
      if (!nextUnvisited) break;

      current = nextUnvisited;
    }

    return this.buildPath(nodes, edges);
  }

  private selectEdge(
    edges: Hyperedge[],
    current: NodeId,
    visited: Set<NodeId>
  ): Hyperedge {
    const probabilities = edges.map(edge => {
      const pheromone = this.pheromones.get(edge.id) ?? 0.1;
      const heuristic = 1 / (edge.weight || 1);

      // Only consider unvisited targets
      const unvisitedTargets = edge.targets.filter(t => !visited.has(t));
      const availabilityFactor = unvisitedTargets.length / edge.targets.length;

      const score = Math.pow(pheromone, this.alpha) *
                    Math.pow(heuristic * availabilityFactor, this.beta);
      return { edge, score };
    });

    const totalScore = probabilities.reduce((s, p) => s + p.score, 0);

    // Roulette wheel selection
    let random = Math.random() * totalScore;
    for (const { edge, score } of probabilities) {
      random -= score;
      if (random <= 0) return edge;
    }

    return probabilities[0].edge;
  }

  private evaporatePheromones(): void {
    for (const [key, value] of this.pheromones) {
      this.pheromones.set(key, value * (1 - this.evaporationRate));
    }
  }

  private depositPheromones(path: HypergraphPath): void {
    const deposit = 1 / path.totalCost;  // Better paths deposit more

    for (const edge of path.edges) {
      const current = this.pheromones.get(edge) ?? 0;
      this.pheromones.set(edge, current + deposit);
    }
  }
}
```

### 5. Path Selection Strategy

```typescript
/**
 * Select optimal path based on constraints
 */
function selectOptimalPath(
  frontier: ParetoFrontier,
  constraints: OptimizationConstraints
): HypergraphPath | null {
  // Filter by hard constraints
  const viable = frontier.frontier.filter(path => {
    if (constraints.maxLatency && path.totalLatency > constraints.maxLatency) {
      return false;
    }
    if (constraints.maxCost && path.totalCost > constraints.maxCost) {
      return false;
    }
    if (constraints.minQuality && path.quality < constraints.minQuality) {
      return false;
    }
    if (constraints.minReliability && path.reliability < constraints.minReliability) {
      return false;
    }
    return true;
  });

  if (viable.length === 0) return null;
  if (viable.length === 1) return viable[0];

  // Select by weighted preference
  return viable.reduce((best, current) =>
    current.fitness > best.fitness ? current : best
  );
}

/**
 * Adaptive weight adjustment based on query patterns
 */
function adaptWeights(
  currentWeights: OptimizationWeights,
  recentQueries: QueryHistory[],
  learningRate: number = 0.1
): OptimizationWeights {
  // Analyze recent performance
  const avgLatencySlip = recentQueries.filter(q => q.exceededLatency).length / recentQueries.length;
  const avgCostSlip = recentQueries.filter(q => q.exceededCost).length / recentQueries.length;
  const qualityIssues = recentQueries.filter(q => q.lowQuality).length / recentQueries.length;

  return {
    cost: Math.min(1, Math.max(0, currentWeights.cost + learningRate * avgCostSlip)),
    latency: Math.min(1, Math.max(0, currentWeights.latency + learningRate * avgLatencySlip)),
    quality: Math.min(1, Math.max(0, currentWeights.quality + learningRate * qualityIssues)),
    reliability: currentWeights.reliability  // Keep stable
  };
}
```

---

## SLM Swarm Patterns

### 1. Specialized Agent Pattern

Different SLMs specialize in different capabilities.

```typescript
/**
 * Specialized agents for different capabilities
 */
const specializedSwarm: SwarmConfig = {
  id: 'specialized-coding-swarm',
  name: 'Specialized Coding Swarm',
  agentIds: [
    'phi-3-code-generator',    // 3.8B, code generation
    'llama-3.2-code-reviewer', // 3B, code review
    'gemma-2-test-writer',     // 2B, test generation
    'qwen-2.5-doc-writer',     // 1.5B, documentation
    'stablelm-2-explainer'     // 1.6B, explanation
  ],
  consensus: {
    type: ConsensusType.WEIGHTED,
    minAgreementRatio: 0.6,
    adaptiveWeights: true
  },
  optimization: {
    cost: 0.3,
    latency: 0.3,
    quality: 0.25,
    reliability: 0.15
  }
};
```

### 2. Hierarchical Pattern

Three-tier hierarchy: fast SLMs filter, medium refine, large validates.

```typescript
/**
 * Hierarchical swarm pattern
 */
const hierarchicalSwarm: Hypergraph = {
  id: 'hierarchical-swarm',
  name: 'Hierarchical Processing',
  nodes: new Map([
    ['input', { id: 'input', type: 'input', label: 'Input', active: true }],
    ['fast-tier', { id: 'fast-tier', type: 'agent', label: 'Fast Filter (1B)', active: true }],
    ['medium-tier', { id: 'medium-tier', type: 'agent', label: 'Refiner (3B)', active: true }],
    ['slow-tier', { id: 'slow-tier', type: 'agent', label: 'Validator (9B)', active: true }],
    ['output', { id: 'output', type: 'output', label: 'Output', active: true }]
  ]),
  edges: new Map([
    ['e1', {
      id: 'e1',
      sources: ['input'],
      targets: ['fast-tier'],
      type: 'sequential',
      weight: 1
    }],
    ['e2', {
      id: 'e2',
      sources: ['fast-tier'],
      targets: ['medium-tier'],
      type: 'conditional',
      condition: 'confidence > 0.7',
      weight: 5
    }],
    ['e3', {
      id: 'e3',
      sources: ['medium-tier'],
      targets: ['slow-tier'],
      type: 'conditional',
      condition: 'confidence > 0.8',
      weight: 10
    }],
    ['e4', {
      id: 'e4',
      sources: ['fast-tier', 'medium-tier', 'slow-tier'],
      targets: ['output'],
      type: 'aggregate',
      weight: 1
    }]
  ]),
  entryNodes: ['input'],
  exitNodes: ['output']
};
```

### 3. Mixture-of-Agents Pattern

Based on "Mixture-of-Agents" research (OpenReview 2024).

```typescript
/**
 * Mixture-of-Agents pattern
 *
 * Multiple agents process in layers, with each layer refining the previous.
 */
class MixtureOfAgents {
  private layers: SLMAgent[][];

  constructor(layers: SLMAgent[][]) {
    this.layers = layers;
  }

  async process(prompt: string): Promise<string> {
    let currentPrompt = prompt;

    for (let i = 0; i < this.layers.length; i++) {
      const layer = this.layers[i];

      // All agents in this layer process in parallel
      const responses = await Promise.all(
        layer.map(agent => agent.generate({ prompt: currentPrompt }))
      );

      // Aggregate responses for next layer
      if (i < this.layers.length - 1) {
        currentPrompt = this.synthesize(responses);
      } else {
        // Final layer: return best response
        return this.selectBest(responses);
      }
    }

    return currentPrompt;
  }

  private synthesize(responses: SLMResponse[]): string {
    // Combine responses into synthesis prompt
    return `Previous responses:\n${responses.map((r, i) =>
      `${i + 1}. ${r.content}`
    ).join('\n\n')}\n\nSynthesize the best answer from these.`;
  }

  private selectBest(responses: SLMResponse[]): string {
    // Select by confidence or quality
    return responses.reduce((best, current) =>
      (current.confidence ?? 0) > (best.confidence ?? 0) ? current : best
    ).content;
  }
}
```

### 4. Round-Table Pattern

All agents see each other's outputs and vote.

```typescript
/**
 * Round-table consensus pattern
 *
 * Based on: "Round-Table Conference" (ACL 2024)
 */
class RoundTableConsensus {
  async reachConsensus(
    agents: SLMAgent[],
    prompt: string,
    rounds: number = 2
  ): Promise<ConsensusResult> {
    const answers: Map<string, string> = new Map();

    for (let round = 0; round < rounds; round++) {
      // Get all current answers
      const currentAnswers = await Promise.all(
        agents.map(agent => agent.generate({
          prompt: round === 0 ? prompt : this.buildPrompt(prompt, answers)
        }))
      );

      // Store answers
      for (const answer of currentAnswers) {
        answers.set(answer.agentId, answer.content);
      }

      // Check for convergence
      if (this.hasConvergence(answers)) {
        break;
      }
    }

    return this.finalVote(answers);
  }

  private buildPrompt(original: string, answers: Map<string, string>): string {
    let prompt = `${original}\n\nPeers' responses:\n`;
    for (const [agent, answer] of answers) {
      prompt += `- ${agent}: ${answer}\n`;
    }
    prompt += '\nConsidering these responses, provide your answer. You may change your mind if convinced.';
    return prompt;
  }
}
```

### 5. Adaptive Swarm Pattern

Dynamically selects agents based on task requirements.

```typescript
/**
 * Adaptive swarm that selects agents based on task
 */
class AdaptiveSwarm {
  private agents: SLMAgent[];
  private capabilityMatrix: Map<string, Map<SLMCapability, number>>;

  async selectAgents(
    task: string,
    requiredCapabilities: SLMCapability[],
    constraints: OptimizationConstraints
  ): Promise<SLMAgent[]> {
    // Score agents by capability match
    const scored = this.agents.map(agent => {
      let capabilityScore = 0;
      for (const cap of requiredCapabilities) {
        capabilityScore += this.capabilityMatrix.get(agent.id)?.get(cap) ?? 0;
      }

      // Apply optimization weights
      const costScore = 1 - (agent.costPerMillionTokens / 10);  // Normalize
      const latencyScore = 1 - (agent.avgLatency / 5000);       // Normalize

      const totalScore =
        capabilityScore * 0.5 +
        costScore * constraints.costWeight +
        latencyScore * constraints.latencyWeight;

      return { agent, score: totalScore };
    });

    // Sort by score and select top k
    scored.sort((a, b) => b.score - a.score);
    return scored.slice(0, constraints.maxAgents ?? 5).map(s => s.agent);
  }
}
```

---

## Code Examples

### Example 1: Complete Swarm Query

```typescript
/**
 * Query an SLM swarm with hypergraph orchestration
 */
async function querySwarm(
  swarm: SwarmConfig,
  query: string,
  options: {
    consensus?: Partial<ConsensusConfig>;
    optimization?: Partial<OptimizationWeights>;
  } = {}
): Promise<SwarmResponse> {
  const startTime = performance.now();

  // 1. Select agents for this query
  const agents = await selectAgents(swarm, query);

  // 2. Build execution hypergraph
  const graph = buildExecutionGraph(swarm, agents, query);

  // 3. Optimize path through hypergraph
  const optimizer = new HypergraphOptimizer();
  const path = await optimizer.findOptimalPath(graph, {
    startNode: graph.entryNodes[0],
    targetNodes: new Set(graph.exitNodes),
    weights: { ...swarm.optimization, ...options.optimization },
    constraints: options.consensus ? {
      maxLatency: options.consensus.roundTimeout,
      minQuality: options.consensus.minConfidence
    } : undefined
  });

  if (!path) {
    throw new Error('No viable path through hypergraph');
  }

  // 4. Execute along optimized path
  const responses = await executePath(graph, path, query);

  // 5. Aggregate with consensus
  const consensus = new ConsensusEngine({
    ...swarm.consensus,
    ...options.consensus
  });

  const result = await consensus.aggregate(responses);

  // 6. Return swarm response
  return {
    queryId: generateId(),
    swarmId: swarm.id,
    consensus: result,
    responses,
    totalLatency: performance.now() - startTime,
    totalCost: calculateTotalCost(responses),
    timestamp: Date.now(),
    success: result.confidence > (swarm.consensus.minAgreementRatio ?? 0.5)
  };
}
```

### Example 2: Hypergraph Execution

```typescript
/**
 * Execute a query through a hypergraph
 */
async function executeHypergraph(
  graph: Hypergraph,
  query: string,
  path: HypergraphPath
): Promise<Map<NodeId, unknown>> {
  const results = new Map<NodeId, unknown>();
  const agentResults = new Map<NodeId, SLMResponse>();
  const context: Record<string, unknown> = { query };

  // Execute along the path
  for (let i = 0; i < path.nodes.length; i++) {
    const nodeId = path.nodes[i];
    const node = graph.nodes.get(nodeId);

    if (!node || !node.active) continue;

    switch (node.type) {
      case 'input':
        context[nodeId] = query;
        break;

      case 'agent':
        // Execute the agent
        const agent = node.agent;
        if (agent) {
          const response = await agent.generate({
            prompt: query,
            context: context
          });
          agentResults.set(nodeId, response);
          context[nodeId] = response.content;
        }
        break;

      case 'consensus':
        // Aggregate results from incoming edges
        const incomingEdges = getIncomingEdges(graph, nodeId);
        const sourceNodes = incomingEdges.flatMap(e => e.sources);

        const responsesToAggregate = sourceNodes
          .map(id => agentResults.get(id))
          .filter((r): r is SLMResponse => r !== undefined);

        if (responsesToAggregate.length > 0) {
          const consensus = await computeConsensus(responsesToAggregate);
          context[nodeId] = consensus.content;
          results.set(nodeId, consensus);
        }
        break;

      case 'transform':
        // Apply transformation function
        const transform = node.data?.transform;
        if (typeof transform === 'function') {
          context[nodeId] = transform(context);
        }
        break;

      case 'output':
        results.set(nodeId, context[nodeId]);
        break;
    }
  }

  return results;
}
```

### Example 3: Adaptive Consensus

```typescript
/**
 * Adaptive consensus that selects strategy based on responses
 */
class AdaptiveConsensus {
  async aggregate(
    responses: SLMResponse[],
    options: ConsensusOptions = {}
  ): Promise<ConsensusResult> {
    // Analyze response characteristics
    const characteristics = this.analyzeResponses(responses);

    // Select appropriate strategy
    let strategy: ConsensusStrategy;

    if (characteristics.agreementRatio > 0.9) {
      // High agreement: simple majority
      strategy = 'majority-voting';
    } else if (characteristics.diversity > 0.7) {
      // High diversity: need debate
      strategy = 'debate';
    } else if (characteristics.hasConfidenceScores) {
      // Use confidence if available
      strategy = 'confidence-weighted';
    } else if (characteristics.heterogeneous) {
      // Different quality models: weighted
      strategy = 'weighted-voting';
    } else {
      strategy = 'majority-voting';
    }

    // Execute selected strategy
    const engine = new ConsensusEngine({ defaultStrategy: strategy });
    return await engine.aggregate(responses, { ...options, strategy });
  }

  private analyzeResponses(responses: SLMResponse[]): ResponseCharacteristics {
    const uniqueAnswers = new Set(responses.map(r => r.content.toLowerCase()));
    const agreementRatio = 1 - (uniqueAnswers.size / responses.length);
    const hasConfidenceScores = responses.some(r => r.confidence !== undefined);

    return {
      agreementRatio,
      diversity: 1 - agreementRatio,
      hasConfidenceScores,
      heterogeneous: new Set(responses.map(r => r.model)).size > 2
    };
  }
}
```

### Example 4: Cost-Optimized Routing

```typescript
/**
 * Cost-optimized routing with latency guarantees
 */
class CostOptimizedRouter {
  async findRoute(
    graph: Hypergraph,
    start: NodeId,
    goal: NodeId,
    maxLatency: number,
    targetQuality: number
  ): Promise<HypergraphPath | null> {
    // Binary search for minimum cost within latency budget
    let lowCost = 0;
    let highCost = Infinity;
    let bestPath: HypergraphPath | null = null;

    // Find any viable path first
    const initialPath = await this.findAnyPath(graph, start, goal, {
      maxLatency,
      minQuality: targetQuality
    });

    if (!initialPath) return null;

    highCost = initialPath.totalCost;

    // Binary search for optimal cost
    for (let iter = 0; iter < 20; iter++) {
      const midCost = (lowCost + highCost) / 2;

      const path = await this.findPathUnderCost(graph, start, goal, {
        maxCost: midCost,
        maxLatency,
        minQuality: targetQuality
      });

      if (path) {
        bestPath = path;
        highCost = path.totalCost;
      } else {
        lowCost = midCost;
      }
    }

    return bestPath;
  }

  private async findPathUnderCost(
    graph: Hypergraph,
    start: NodeId,
    goal: NodeId,
    constraints: OptimizationConstraints
  ): Promise<HypergraphPath | null> {
    // Modified Dijkstra with cost pruning
    const dist = new Map<NodeId, number>();
    const costDist = new Map<NodeId, number>();
    const prev = new Map<NodeId, { edge: Hyperedge; node: NodeId }>();
    const visited = new Set<NodeId>();

    for (const node of graph.nodes.keys()) {
      dist.set(node, Infinity);
      costDist.set(node, Infinity);
    }
    dist.set(start, 0);
    costDist.set(start, 0);

    const pq = new PriorityQueue<NodeId>((a, b) => dist.get(a)! - dist.get(b)!);
    pq.enqueue(start);

    while (!pq.isEmpty()) {
      const current = pq.dequeue()!;

      if (current === goal) break;
      if (visited.has(current)) continue;

      // Prune if already over budget
      if (constraints.maxCost && costDist.get(current)! > constraints.maxCost) {
        continue;
      }

      visited.add(current);

      for (const edge of getOutgoingEdges(graph, current)) {
        const edgeCost = edge.estimatedCost ?? 0;
        const edgeLatency = edge.estimatedLatency ?? 0;
        const newCost = costDist.get(current)! + edgeCost;
        const newLatency = dist.get(current)! + edgeLatency;

        // Check constraints
        if (constraints.maxCost && newCost > constraints.maxCost) continue;
        if (constraints.maxLatency && newLatency > constraints.maxLatency) continue;

        for (const target of edge.targets) {
          if (newLatency < dist.get(target)!) {
            dist.set(target, newLatency);
            costDist.set(target, newCost);
            prev.set(target, { edge, node: current });
            pq.enqueue(target);
          }
        }
      }
    }

    return costDist.get(goal)! <= (constraints.maxCost ?? Infinity)
      ? reconstructPath(prev, start, goal)
      : null;
  }
}
```

---

## Implementation Roadmap

### Phase 1: Core Infrastructure (Current: 60% Complete)

| Component | Status | Remaining |
|-----------|--------|-----------|
| Type Definitions | Complete | - |
| Hypergraph Types | Complete | - |
| Consensus Types | Complete | - |
| Optimizer Types | Complete | - |
| Majority Voting | Complete | - |

### Phase 2: Consensus Strategies (Priority: High)

| Strategy | Estimate | Dependencies |
|----------|----------|--------------|
| Weighted Voting | 2 days | Type definitions |
| Quadratic Voting | 2 days | Weighted voting |
| Confidence-Weighted | 1 day | Type definitions |
| Debate Consensus | 5 days | Multi-round support |
| Cascading Consensus | 3 days | Hierarchical graphs |

### Phase 3: Path Optimization (Priority: High)

| Algorithm | Estimate | Dependencies |
|-----------|----------|--------------|
| Dijkstra Implementation | 2 days | Hypergraph types |
| A* Implementation | 2 days | Dijkstra |
| ACO Implementation | 4 days | Pheromone system |
| Pareto Frontier | 3 days | Multi-objective |
| Adaptive Weights | 3 days | Query history |

### Phase 4: Swarm Orchestration (Priority: Medium)

| Component | Estimate | Dependencies |
|-----------|----------|--------------|
| Swarm Scheduler | 3 days | Path optimization |
| Agent Selector | 2 days | Capability matrix |
| Result Aggregator | 2 days | Consensus strategies |
| Health Monitor | 2 days | Agent registry |

### Phase 5: Performance & Reliability (Priority: Medium)

| Component | Estimate | Dependencies |
|-----------|----------|--------------|
| Caching Layer | 3 days | Path optimizer |
| Load Balancing | 3 days | Swarm scheduler |
| Failure Recovery | 4 days | Health monitor |
| Metrics & Telemetry | 2 days | All components |

### Phase 6: Integration (Priority: Low)

| Component | Estimate | Dependencies |
|-----------|----------|--------------|
| Theia IDE Integration | 5 days | All core components |
| Godot Bridge | 3 days | IDE integration |
| Voice Pipeline | 3 days | STT/TTS workers |

---

## References

### Hypergraph Research

1. **Recent Advances in Hypergraph Neural Networks** (arXiv:2503.07959, March 2025)
   - Comprehensive survey of HGNN architectures
   - Categorizes into five types including HGCNs
   - https://arxiv.org/html/2503.07959

2. **Dynamic Shortest Path Algorithms for Hypergraphs** (J. Gao, 2012) - 85 citations
   - Algorithms for finding and maintaining shortest hyperpaths
   - Handles dynamic weight and topological changes
   - https://arxiv.org/pdf/1202.0082

3. **Hypergraph Neural Networks for Coalition Formation** (Algorithms journal, 2025)
   - Complex relationships beyond pairwise connections
   - Collective intelligence applications
   - https://www.mdpi.com/1999-4893/18/11/724

4. **Vision HGNN** (ICCV 2023)
   - Image representation beyond simple node graphs
   - Higher-order interactions in vision
   - https://openaccess.thefvf.org/content/ICCV2023/

### Consensus & Voting Research

5. **QOC DAO - AI Driven Quadratic Voting** (arXiv:2511.08641, 2025)
   - Quadratic voting in DAO contexts
   - Cost grows quadratically to prevent dominance
   - https://arxiv.org/pdf/2511.08641

6. **Mixture-of-Agents** (OpenReview, June 2024) - 263 citations
   - Leveraging collective strengths of multiple LLMs
   - Heterogeneous agents approach
   - https://openreview.net/forum?id=h0ZfDIrj7T

7. **Multi-Agent Debate for LLM Judges** (arXiv:2510.12697, October 2025)
   - Collaborative reasoning framework
   - Iterative judgment refinement
   - https://arxiv.org/html/2510.12697v1

8. **Round-Table Conference (RECONCILE)** (ACL 2024) - 226 citations
   - Multiple discussion rounds between agents
   - Mutual persuasion mechanism
   - https://aclanthology.org/2024.acl-long.381.pdf

9. **Proof of Swarm (PoSw)** (arXiv:2212.14050, 2022)
   - Distributed consensus for ensemble learning
   - Inspired by particle swarm optimization
   - https://arxiv.org/abs/2212.14050

10. **Linear Quadratic Optimal Consensus** (Q. Wang, 2021) - 59 citations
    - Distributed model predictive control
    - Discrete-time multi-agent systems
    - https://app.cafeprozhe.com/storage/files/project/vDLh5Q2g4it27GXHtBSbLC00X47jLGwCndsozQtV.pdf

11. **Consensus and Cooperation in Networked Multi-Agent Systems** (R. Olfati-Saber, 2007) - 12,118 citations
    - Foundational theoretical framework
    - Highly influential survey
    - https://mcrotk.github.io/courses/references/olfati-saber-pieee.pdf

### Swarm Intelligence Research

12. **Swarm Intelligence** (University of Oslo, 2023)
    - Ant Colony Optimization (ACO) fundamentals
    - Particle Swarm Optimization (PSO)
    - Self-organization principles
    - https://www.uio.no/studier/emner/matnat/its/TEK5010/h23/forelesningspresentasjoner/tek5010_mas_2023_lecture_3_swarmintelligence.pdf

13. **Swarm Intelligence Survey** (ScienceDirect, 2025) - 55 citations
    - Model classification in swarm intelligence
    - ACO pheromone-based path optimization
    - https://www.sciencedirect.com/science/article/pii/S1000936124000931

14. **Contradiction-Centered Emergence Model** (Nature Scientific Reports, 2025)
    - Emergence in ACO and PSO algorithms
    - Theoretical framework for swarm behavior
    - https://www.nature.com/articles/s41598-025-26021-0

15. **Emergent Behavior in Evolutionary Swarms** (ACM Digital Library, 2024)
    - Collaborative abilities in swarm optimization
    - Machine learning applications
    - https://dl.acm.org/doi/10.1145/3638529.3653992

### MoE & Routing Research

16. **Remoe: Efficient MoE Inference** (arXiv:2512.18674, December 2025)
    - 57% cost reduction, 47% latency reduction
    - State-of-the-art MoE optimization
    - https://arxiv.org/html/2512.18674v1

17. **Ada-K Routing** (OpenReview, 2025) - 10 citations
    - Dynamic top-k adjustment
    - Enhanced inference efficiency
    - https://openreview.net/forum?id=9CqkpQExe2

18. **MoE-Inference-Bench** (ACM Digital Library, 2024)
    - Performance evaluation framework
    - Low latency and energy efficiency
    - https://dl.acm.org/doi/full/10.1145/3731599.3767706

19. **Awesome-Efficient-MoE** (GitHub, 2025)
    - Curated efficient MoE research
    - Expert choice routing methods
    - https://github.com/pprp/Awesome-Efficient-MoE

---

## Appendix: Quick Reference

### Consensus Algorithm Selection Matrix

| Scenario | Recommended Algorithm | Rationale |
|----------|----------------------|-----------|
| Multiple choice, 5+ agents | Majority Voting | Simple, robust |
| Heterogeneous agent quality | Weighted Voting | Accounts for skill differences |
| Risk of agent dominance | Quadratic Voting | Prevents whale dominance |
| Models provide confidence | Confidence-Weighted | Uses self-assessment |
| Complex reasoning | Debate | Iterative refinement |
| Time-critical | Cascading | Hierarchical filtering |
| Budget-constrained | Adaptive | Dynamic optimization |

### Path Algorithm Selection Matrix

| Scenario | Recommended Algorithm | Rationale |
|----------|----------------------|-----------|
| Single metric optimization | Dijkstra | Guaranteed optimal |
| Good heuristic available | A* | Faster than Dijkstra |
| Dynamic graph | ACO | Adapts to changes |
| Multiple objectives | Pareto | Non-dominated solutions |
| Cost-sensitive | Binary Search | Minimize cost under constraints |

### SLM Agent Recommendations

| Task | Recommended Models | Parameter Range |
|------|-------------------|-----------------|
| Code generation | Phi-3-mini, Llama-3.2-3B | 3-4B |
| Code review | Gemma-2-2B, Qwen-2.5-1.5B | 1.5-2B |
| Summarization | StableLM-2-1.6B, TinyLlama | 1-2B |
| Classification | Qwen-2.5-0.5B, Gemma-2-2B | 0.5-2B |
| Reasoning | Phi-3-mini-128k, Llama-3.2-3B | 3-4B |

---

**Document End**

*This research document enables SLM swarms to achieve collective intelligence rivaling large models through hypergraph orchestration, sophisticated consensus mechanisms, and optimized path selection.*
