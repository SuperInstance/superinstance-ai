# Migrating to LangGraph Workflows

**Version:** 1.0.0
**Last Updated:** 2026-01-11
**Target Audience:** Backend developers, AI engineers

## Overview

This guide helps you migrate from custom orchestration patterns to **LangGraph** workflows. LangGraph provides a structured, declarative way to define multi-agent workflows with built-in state management, error handling, and visualization.

### Why LangGraph?

- **Declarative Workflow Definition**: Define workflows as graphs with nodes and edges
- **Built-in State Management**: Automatic state propagation between nodes
- **Visual Debugging**: Built-in Mermaid diagram generation
- **Type Safety**: Full TypeScript support with strict typing
- **Hot Reload**: Modify workflows without restarting
- **Parallel Execution**: Built-in support for parallel node execution
- **Conditional Routing**: Declarative conditional edges
- **Persistence**: Optional checkpointing for long-running workflows

### What's Changing

| Before | After |
|--------|-------|
| Custom orchestrator classes | LangGraph `StateGraph` |
| Manual state passing | Automatic state propagation |
| Callback-based routing | Conditional edges |
| Custom logging | Built-in tracing |
| Manual error handling | Retry policies and error handlers |

---

## Before/After: Code Examples

### Example 1: Simple Sequential Workflow

**Before (Custom Orchestrator):**

```typescript
// Old approach: manual orchestration
interface SessionState {
  phase: 'exploration' | 'learning' | 'practice';
  studentId: string;
  progress: number;
}

class SessionOrchestrator {
  async runSession(state: SessionState): Promise<SessionState> {
    // Manual state management
    let currentState = state;

    // Sequential execution
    currentState = await this.initializePhase(currentState);
    currentState = await this.runContent(currentState);
    currentState = await this.assessProgress(currentState);

    return currentState;
  }

  private async initializePhase(state: SessionState): Promise<SessionState> {
    // Custom logic
    return { ...state, phase: 'learning' };
  }

  private async runContent(state: SessionState): Promise<SessionState> {
    // Custom logic
    return { ...state, progress: state.progress + 10 };
  }

  private async assessProgress(state: SessionState): Promise<SessionState> {
    // Custom logic
    return state;
  }
}
```

**After (LangGraph):**

```typescript
// New approach: declarative workflow
import { StateGraph } from '@langchain/langgraph';

interface SessionState {
  phase: 'exploration' | 'learning' | 'practice';
  studentId: string;
  progress: number;
}

// Define nodes
const initializePhase = async (state: SessionState): Promise<Partial<SessionState>> => {
  return { phase: 'learning' };
};

const runContent = async (state: SessionState): Promise<Partial<SessionState>> => {
  return { progress: state.progress + 10 };
};

const assessProgress = async (state: SessionState): Promise<Partial<SessionState>> => {
  return {};
};

// Create workflow
const workflow = new StateGraph<SessionState>({
  channels: {
    phase: { value: null, default: 'exploration' },
    studentId: { value: null },
    progress: { value: null, default: 0 },
  },
})
  .addNode('initialize', initializePhase)
  .addNode('content', runContent)
  .addNode('assess', assessProgress)
  .addEdge('__start__', 'initialize')
  .addEdge('initialize', 'content')
  .addEdge('content', 'assess')
  .addEdge('assess', '__end__')
  .compile();
```

### Example 2: Conditional Routing

**Before (Custom Orchestrator):**

```typescript
class SessionOrchestrator {
  async runSession(state: SessionState): Promise<SessionState> {
    let currentState = await this.initializePhase(state);

    // Manual conditional routing
    if (currentState.progress >= 80) {
      currentState = await this.assessAndComplete(currentState);
    } else if (currentState.progress >= 50) {
      currentState = await this.runPractice(currentState);
    } else {
      currentState = await this.continueLearning(currentState);
    }

    return currentState;
  }
}
```

**After (LangGraph):**

```typescript
// Define condition function
const shouldAdvance = (state: SessionState): string => {
  if (state.progress >= 80) return 'complete';
  if (state.progress >= 50) return 'practice';
  return 'learning';
};

const workflow = new StateGraph<SessionState>({ /* ... */ })
  .addNode('initialize', initializePhase)
  .addNode('learning', runContent)
  .addNode('practice', runPractice)
  .addNode('complete', assessAndComplete)
  .addEdge('__start__', 'initialize')
  .addConditionalEdges(
    'initialize',
    shouldAdvance,
    {
      learning: 'learning',
      practice: 'practice',
      complete: 'complete',
    }
  )
  .compile();
```

### Example 3: Multi-Agent Coordination

**Before (Custom Orchestrator):**

```typescript
class MultiAgentOrchestrator {
  async coordinateAgents(task: Task): Promise<Result> {
    // Manual agent coordination
    const whaleResult = await this.whaleAgent.analyze(task);

    if (whaleResult.complexity > 0.7) {
      // Fleet coordination
      const captains = await this.spawnCaptains(3);
      const results = await Promise.all(
        captains.map(c => c.execute(task))
      );
      return this.aggregateResults(results);
    } else {
      // Direct execution
      return await this.captainAgent.execute(task);
    }
  }
}
```

**After (LangGraph):**

```typescript
import { StateGraph } from '@langchain/langgraph';

interface MultiAgentState {
  task: Task;
  complexity: number;
  whaleAnalysis?: Analysis;
  captainResults?: Result[];
  finalResult?: Result;
}

// Nodes
const whaleAnalyze = async (state: MultiAgentState) => {
  const analysis = await whaleAgent.analyze(state.task);
  return { whaleAnalysis: analysis, complexity: analysis.complexity };
};

const fleetDispatch = async (state: MultiAgentState) => {
  const results = await Promise.all([
    captainAgent.execute(state.task, 'research'),
    captainAgent.execute(state.task, 'build'),
    captainAgent.execute(state.task, 'test'),
  ]);
  return { captainResults: results };
};

const directExecution = async (state: MultiAgentState) => {
  const result = await captainAgent.execute(state.task);
  return { finalResult: result };
};

const aggregateResults = async (state: MultiAgentState) => {
  const aggregated = aggregate(state.captainResults!);
  return { finalResult: aggregated };
};

// Condition
const checkComplexity = (state: MultiAgentState): string => {
  return state.complexity > 0.7 ? 'fleet' : 'direct';
};

// Workflow
const multiAgentWorkflow = new StateGraph<MultiAgentState>({ /* ... */ })
  .addNode('whale', whaleAnalyze)
  .addNode('fleet', fleetDispatch)
  .addNode('direct', directExecution)
  .addNode('aggregate', aggregateResults)
  .addEdge('__start__', 'whale')
  .addConditionalEdges('whale', checkComplexity, {
    fleet: 'fleet',
    direct: 'direct',
  })
  .addEdge('fleet', 'aggregate')
  .addEdge('direct', '__end__')
  .addEdge('aggregate', '__end__')
  .compile();
```

---

## Step-by-Step Migration

### Step 1: Install Dependencies

```bash
# Install LangGraph and LangChain
pnpm add @langchain/langgraph @langchain/core

# Install optional dependencies
pnpm add @langchain/anthropic @langchain/openai
```

### Step 2: Identify Workflows to Migrate

Look for patterns like:
- Classes with `orchestrate`, `coordinate`, `execute` methods
- Sequential async operations with state passing
- Conditional routing based on state
- Parallel agent execution

### Step 3: Define State Interface

```typescript
// Define your workflow state
interface MyWorkflowState {
  // Input fields
  input: string;
  userId: string;

  // Intermediate state
  analysis?: Analysis;
  results?: Result[];

  // Output fields
  output?: string;
  confidence?: number;
}
```

### Step 4: Extract Nodes

Convert each orchestration step into a node function:

```typescript
// Each node receives state and returns partial state update
const myNode = async (state: MyWorkflowState): Promise<Partial<MyWorkflowState>> => {
  // Process state
  const result = await someOperation(state);

  // Return partial state update
  return {
    analysis: result,
  };
};
```

### Step 5: Build the Graph

```typescript
import { StateGraph } from '@langchain/langgraph';

const workflow = new StateGraph<MyWorkflowState>({
  channels: {
    input: { value: null },
    userId: { value: null },
    analysis: { value: null, default: undefined },
    results: { value: null, default: () => [] },
    output: { value: null, default: undefined },
    confidence: { value: null, default: undefined },
  },
})
  .addNode('node1', node1)
  .addNode('node2', node2)
  .addNode('node3', node3)
  .addEdge('__start__', 'node1')
  .addEdge('node1', 'node2')
  .addEdge('node2', 'node3')
  .addEdge('node3', '__end__')
  .compile();
```

### Step 6: Add Conditional Routing (If Needed)

```typescript
const routingCondition = (state: MyWorkflowState): string => {
  if (state.confidence! > 0.8) return 'highConfidence';
  if (state.confidence! > 0.5) return 'mediumConfidence';
  return 'lowConfidence';
};

workflow.addConditionalEdges(
  'node2',
  routingCondition,
  {
    highConfidence: 'node3a',
    mediumConfidence: 'node3b',
    lowConfidence: 'node3c',
  }
);
```

### Step 7: Replace Old Orchestrator

```typescript
// Old
const orchestrator = new CustomOrchestrator();
const result = await orchestrator.run(state);

// New
const app = workflow.compile();
const result = await app.invoke(state);
```

---

## Breaking Changes

### 1. State Immutability

**Before:** Mutable state passed between steps
```typescript
let state = initialState;
state = await step1(state);
state.step2Value = 'new value'; // Direct mutation
```

**After:** Immutable state with partial updates
```typescript
const result = await app.invoke(initialState);
// State is immutable - nodes return partial updates
```

### 2. Error Handling

**Before:** Manual try-catch in each step
```typescript
try {
  return await riskyOperation();
} catch (error) {
  logger.error(error);
  return fallbackValue;
}
```

**After:** Built-in retry and error handling
```typescript
const nodeWithRetry = async (state: MyState) => {
  return {
    value: await retry(
      () => riskyOperation(),
      { maxRetries: 3, backoff: 1000 }
    )
  };
};
```

### 3. Parallel Execution

**Before:** Manual Promise.all coordination
```typescript
const results = await Promise.all([
  agent1.execute(task),
  agent2.execute(task),
  agent3.execute(task),
]);
```

**After:** Use Send for parallel execution
```typescript
import { Send } from '@langchain/langgraph';

const parallelNode = async (state: MyState) => {
  return new Promise((resolve) => {
    const items = state.items.map(item =>
      new Send('processItem', { item })
    );
    resolve({ items });
  });
};
```

---

## Best Practices

### 1. Keep Nodes Focused

Each node should do one thing well:

```typescript
// Good: Single responsibility
const analyzeInput = async (state: MyState) => {
  const analysis = await analyzer.analyze(state.input);
  return { analysis };
};

// Avoid: Multiple concerns
const doEverything = async (state: MyState) => {
  const analysis = await analyzer.analyze(state.input);
  const result = await processor.process(analysis);
  const saved = await saver.save(result);
  return { analysis, result, saved };
};
```

### 2. Use Type Guards for Conditions

```typescript
// Define condition type
type NextNode = 'process' | 'fallback' | 'retry';

// Type-safe condition function
const determineNext = (state: MyState): NextNode => {
  if (state.errorCount > 3) return 'fallback';
  if (state.needsRetry) return 'retry';
  return 'process';
};
```

### 3. Leverage Checkpointing for Long Workflows

```typescript
import { MemorySaver } from '@langchain/langgraph';

const memory = new MemorySaver();
const app = workflow.compile({
  checkpointer: memory,
  interruptBefore: ['humanReview'], // Pause for human input
});

// Resume from checkpoint
const result = await app.invoke(
  initialState,
  { configurable: { threadId: 'session-123' } }
);
```

### 4. Use Named Tuples for Complex State

```typescript
// Define complex state structures
interface AgentState {
  agents: {
    whale: WhaleAgentState;
    captains: CaptainAgentState[];
    deckhands: DeckhandAgentState[];
  };
  coordination: {
    phase: 'planning' | 'execution' | 'aggregation';
    activeAgents: number;
  };
}
```

### 5. Add Metadata for Visualization

```typescript
const workflow = new StateGraph<MyState>({
  channels: { /* ... */ },
})
  .addNode('analyze', analyzeNode, {
    // Metadata for visualization
    tags: ['whale', 'analysis'],
    metadata: {
      cost: 0.01,
      estimatedDuration: 1000,
    },
  })
  .compile();
```

---

## Troubleshooting

### Issue: "State is not being updated"

**Problem:** Node returns complete state instead of partial update

**Solution:** Only return the fields you're updating
```typescript
// Wrong
return state; // Returns entire state

// Correct
return { updatedField: newValue }; // Returns partial update
```

### Issue: "Conditional edge not working"

**Problem:** Condition function returns wrong key

**Solution:** Ensure condition returns exact keys from routing object
```typescript
// Wrong - mismatched keys
const condition = (state) => state.value > 5 ? 'high' : 'low';
workflow.addConditionalEdges('node', condition, {
  HIGH: 'nextNode',  // Should be 'high'
  LOW: 'nextNode',   // Should be 'low'
});

// Correct
const condition = (state) => state.value > 5 ? 'high' : 'low';
workflow.addConditionalEdges('node', condition, {
  high: 'nextNode',
  low: 'nextNode',
});
```

### Issue: "Type errors with state"

**Problem:** TypeScript doesn't infer state types correctly

**Solution:** Explicitly define state channels with types
```typescript
const workflow = new StateGraph<MyState>({
  channels: {
    input: { value: null },
    output: {
      value: null,
      // Explicit reducer for arrays
      reducer: (current, incoming) => [...(current || []), ...(incoming || [])]
    },
  },
});
```

### Issue: "Workflow runs forever"

**Problem:** Cycle in graph without terminal condition

**Solution:** Add terminal edge or condition
```typescript
// Add explicit end
workflow.addEdge('finalNode', '__end__');

// Or add condition that can end
const continueOrEnd = (state) => state.done ? '__end__' : 'continue';
```

---

## Migration Checklist

### Pre-Migration

- [ ] Audit existing orchestrators and workflows
- [ ] Identify state structures
- [ ] Map custom patterns to LangGraph concepts
- [ ] Install LangGraph dependencies

### Migration

- [ ] Define state interfaces for each workflow
- [ ] Extract node functions from orchestrators
- [ ] Create StateGraph definitions
- [ ] Add conditional routing
- [ ] Configure error handling
- [ ] Add checkpointing if needed

### Post-Migration

- [ ] Test each workflow in isolation
- [ ] Verify state propagation
- [ ] Check error handling
- [ ] Generate Mermaid diagrams for documentation
- [ ] Update integration tests
- [ ] Remove old orchestrator code

---

## Estimated Migration Effort

| Workflow Complexity | Estimated Time | Lines of Code Change |
|---------------------|----------------|----------------------|
| Simple sequential (2-3 steps) | 1-2 hours | ~50 LOC |
| Sequential with conditions (3-5 steps) | 2-4 hours | ~100 LOC |
| Multi-agent parallel (5+ steps) | 4-8 hours | ~200 LOC |
| Complex nested workflows | 1-2 days | ~500 LOC |

---

## Resources

- [LangGraph Documentation](https://langchain-ai.github.io/langgraph/)
- [LangGraph TypeScript Examples](https://github.com/langchain-ai/langgraph/tree/main/examples)
- [SuperInstance Workflow Examples](/backend/workers/langgraph/src/common-workflows.ts)
- [Workflow DB Schema](/backend/workers/langgraph/src/workflow-db.ts)

---

*Document Version: 1.0.0*
*For: SuperInstance.AI Project*
*Related: AGENT_ORCHESTRATION_PLAN.md, FLECS_INTEGRATION.md*
