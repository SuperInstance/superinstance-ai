/**
 * LangGraph Workflow Performance Benchmarks
 *
 * Benchmarks for the LangGraph workflow orchestration engine.
 * Target: <100ms for simple workflows.
 *
 * Performance Goals:
 * - Simple workflow execution: < 100ms
 * - Node execution: < 50ms per node
 * - State persistence: < 20ms
 * - Multi-agent coordination: < 150ms for 5 agents
 * - Router evaluation: < 5ms
 */

import { bench, describe } from 'vitest';
import type { BenchmarkResult } from '../common.js';

// ============================================================================
// TYPES
// ============================================================================

type WorkflowStatus = 'pending' | 'running' | 'paused' | 'completed' | 'failed';
type NodeType = 'agent' | 'router' | 'parallel' | 'subgraph' | 'escalation' | 'human_input' | 'memory' | 'outcome' | 'transform';
type AgentType = 'zooplankton' | 'herring' | 'deckhand' | 'captain' | 'whale' | 'fleet' | 'dog';
type DecisionSource = 'bot' | 'brain' | 'human';

interface WorkflowNode {
  id: string;
  type: NodeType;
  name: string;
  agentType?: AgentType;
  decisionSource?: DecisionSource;
  config?: Record<string, unknown>;
  next?: NodeEdge | NodeEdge[];
}

interface NodeEdge {
  to: string;
  condition?: string;
  label?: string;
}

interface WorkflowState {
  input: Record<string, unknown>;
  outputs: Record<string, unknown>;
  agentResponses: Record<string, AgentResponse>;
  memoryOperations: MemoryOperation[];
  escalationDecisions: EscalationDecision[];
  custom: Record<string, unknown>;
}

interface AgentResponse {
  agentType: AgentType;
  source: DecisionSource;
  data: unknown;
  confidence: number;
  executionTimeMs: number;
  tokenUsage?: { prompt: number; completion: number; total: number };
  costEstimate: number;
}

interface MemoryOperation {
  type: 'store' | 'retrieve' | 'update' | 'delete';
  tier: 'working' | 'episodic' | 'semantic' | 'procedural' | 'reflection' | 'identity';
  key?: string;
  data?: unknown;
}

interface EscalationDecision {
  decisionId: string;
  source: DecisionSource;
  reason?: string;
  confidenceRequired: number;
  timeBudgetMs?: number;
}

interface ExecutionStep {
  step: number;
  nodeId: string;
  nodeType: NodeType;
  timestamp: number;
  durationMs: number;
  inputState?: Record<string, unknown>;
  outputState?: Record<string, unknown>;
  success: boolean;
}

interface WorkflowExecution {
  id: string;
  workflowId: string;
  studentId: string;
  status: WorkflowStatus;
  currentNodeId?: string;
  completedNodes: string[];
  state: WorkflowState;
  history: ExecutionStep[];
  startedAt: number;
  completedAt?: number;
  progress: number;
}

// ============================================================================
// MOCK LANGGRAPH ENGINE
// ============================================================================

/**
 * Simulated node execution latency based on node type
 */
const NODE_LATENCY: Record<NodeType, number> = {
  agent: 30, // ms
  router: 2, // ms
  parallel: 35, // ms (overhead)
  subgraph: 50, // ms
  escalation: 5, // ms
  human_input: 1, // ms (just marking as paused)
  memory: 10, // ms
  outcome: 5, // ms
  transform: 8, // ms
};

/**
 * Simulated agent execution latency based on agent type
 */
const AGENT_LATENCY: Record<AgentType, number> = {
  zooplankton: 5, // Token-level processing is fast
  herring: 40, // Vector swarm operations
  deckhand: 15, // SLM + LoRA is relatively fast
  captain: 35, // Director agent
  whale: 80, // Orchestrator is slower
  fleet: 120, // A2A network is slowest
  dog: 20, // LoRA adapter
};

/**
 * Mock persistence layer
 */
class MockWorkflowDB {
  private executions = new Map<string, WorkflowExecution>();
  private steps = new Map<string, ExecutionStep[]>();

  async saveExecution(execution: WorkflowExecution): Promise<void> {
    // Simulate DB write latency
    await this.delay(5 + Math.random() * 10);
    this.executions.set(execution.id, { ...execution });
  }

  async getExecution(id: string): Promise<WorkflowExecution | null> {
    await this.delay(2 + Math.random() * 5);
    return this.executions.get(id) ? { ...this.executions.get(id)! } : null;
  }

  async saveStep(executionId: string, step: ExecutionStep): Promise<void> {
    await this.delay(3 + Math.random() * 7);
    if (!this.steps.has(executionId)) {
      this.steps.set(executionId, []);
    }
    this.steps.get(executionId)!.push({ ...step });
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

/**
 * Mock LangGraph Engine for benchmarking
 */
class MockLangGraphEngine {
  private db = new MockWorkflowDB();
  private executionCount = 0;

  async executeWorkflow(
    workflow: MockWorkflow,
    studentId: string,
    input: Record<string, unknown>
  ): Promise<WorkflowExecution> {
    const executionId = `wf_${Date.now()}_${++this.executionCount}`;
    const startedAt = Date.now();

    const execution: WorkflowExecution = {
      id: executionId,
      workflowId: workflow.id,
      studentId,
      status: 'running',
      currentNodeId: workflow.startNodeId,
      completedNodes: [],
      state: {
        input,
        outputs: {},
        agentResponses: {},
        memoryOperations: [],
        escalationDecisions: [],
        custom: {},
      },
      history: [],
      startedAt,
      progress: 0,
    };

    await this.db.saveExecution(execution);

    let currentNodeId = workflow.startNodeId;
    const maxSteps = 100;
    let steps = 0;

    while (currentNodeId && steps < maxSteps) {
      const node = workflow.nodes.find(n => n.id === currentNodeId);
      if (!node) break;

      if (node.type === 'human_input') {
        execution.status = 'paused';
        await this.db.saveExecution(execution);
        break;
      }

      const result = await this.executeNode(execution, node);
      execution.state = result.state;
      execution.completedNodes.push(node.id);

      const step: ExecutionStep = {
        step: steps + 1,
        nodeId: node.id,
        nodeType: node.type,
        timestamp: Date.now(),
        durationMs: result.durationMs,
        inputState: execution.state.input,
        outputState: result.output,
        success: true,
      };

      execution.history.push(step);
      await this.db.saveStep(executionId, step);

      currentNodeId = this.getNextNode(node, execution.state);
      execution.progress = execution.completedNodes.length / workflow.nodes.length;

      if (steps % 5 === 0) {
        await this.db.saveExecution(execution);
      }

      steps++;
    }

    execution.status = execution.status === 'paused' ? 'paused' : 'completed';
    execution.completedAt = Date.now();
    execution.progress = 1;

    await this.db.saveExecution(execution);

    return execution;
  }

  private async executeNode(
    execution: WorkflowExecution,
    node: WorkflowNode
  ): Promise<{ state: WorkflowState; output: Record<string, unknown>; durationMs: number }> {
    const startTime = performance.now();

    // Simulate node execution
    let latency = NODE_LATENCY[node.type];

    if (node.type === 'agent' && node.agentType) {
      latency = AGENT_LATENCY[node.agentType];
    }

    if (node.type === 'parallel') {
      const parallelNodes = node.config?.nodes as string[] | undefined;
      if (parallelNodes) {
        // Parallel execution takes the max of parallel nodes
        latency = Math.max(...parallelNodes.map(() => NODE_LATENCY.agent));
      }
    }

    await this.delay(latency);

    const output: Record<string, unknown> = {
      nodeId: node.id,
      timestamp: Date.now(),
    };

    if (node.type === 'agent') {
      execution.state.agentResponses[node.id] = {
        agentType: node.agentType || 'captain',
        source: node.decisionSource || 'brain',
        data: output,
        confidence: 0.8 + Math.random() * 0.2,
        executionTimeMs: latency,
        tokenUsage: { prompt: 100, completion: 50, total: 150 },
        costEstimate: 0.001,
      };
    }

    execution.state.outputs[node.id] = output;

    return {
      state: execution.state,
      output,
      durationMs: performance.now() - startTime,
    };
  }

  private getNextNode(
    node: WorkflowNode,
    state: WorkflowState
  ): string | undefined {
    if (!node.next) return undefined;

    if (!Array.isArray(node.next)) {
      const condition = node.next.condition;
      if (!condition || this.evaluateCondition(condition, state)) {
        return node.next.to;
      }
      return undefined;
    }

    for (const edge of node.next) {
      const condition = edge.condition;
      if (!condition || this.evaluateCondition(condition, state)) {
        return edge.to;
      }
    }

    return undefined;
  }

  private evaluateCondition(condition: string, state: WorkflowState): boolean {
    if (condition.includes('outputs.')) {
      const key = condition.replace('outputs.', '').replace('== true', '').trim();
      return Boolean(state.outputs[key]);
    }
    if (condition.includes('input.')) {
      const key = condition.replace('input.', '').replace('== true', '').trim();
      return Boolean(state.input[key]);
    }
    return condition === 'true' || condition === '';
  }

  private delay(ms: number): Promise<void> {
    return new Promise(resolve => setTimeout(resolve, ms));
  }
}

interface MockWorkflow {
  id: string;
  name: string;
  nodes: WorkflowNode[];
  startNodeId: string;
}

// ============================================================================
// WORKFLOW TEMPLATES
// ============================================================================

function createSimpleWorkflow(): MockWorkflow {
  const startNode: WorkflowNode = {
    id: 'start',
    type: 'agent',
    name: 'Start Agent',
    agentType: 'captain',
    next: { to: 'end' },
  };

  const endNode: WorkflowNode = {
    id: 'end',
    type: 'outcome',
    name: 'Outcome',
  };

  return {
    id: 'simple-workflow',
    name: 'Simple Workflow',
    nodes: [startNode, endNode],
    startNodeId: 'start',
  };
}

function createLinearWorkflow(nodeCount: number): MockWorkflow {
  const nodes: WorkflowNode[] = [];

  for (let i = 0; i < nodeCount; i++) {
    const node: WorkflowNode = {
      id: `node_${i}`,
      type: 'agent',
      name: `Agent Node ${i}`,
      agentType: 'captain',
      next: i < nodeCount - 1 ? { to: `node_${i + 1}` } : undefined,
    };
    nodes.push(node);
  }

  return {
    id: 'linear-workflow',
    name: 'Linear Workflow',
    nodes,
    startNodeId: 'node_0',
  };
}

function createBranchingWorkflow(): MockWorkflow {
  const startNode: WorkflowNode = {
    id: 'start',
    type: 'router',
    name: 'Router',
    config: { condition: 'input.branch == true' },
    next: [
      { to: 'branch_a', condition: 'input.branch == "a"' },
      { to: 'branch_b', condition: 'input.branch == "b"' },
      { to: 'branch_default' },
    ],
  };

  const branchA: WorkflowNode = {
    id: 'branch_a',
    type: 'agent',
    name: 'Branch A',
    agentType: 'deckhand',
    next: { to: 'end' },
  };

  const branchB: WorkflowNode = {
    id: 'branch_b',
    type: 'agent',
    name: 'Branch B',
    agentType: 'herring',
    next: { to: 'end' },
  };

  const branchDefault: WorkflowNode = {
    id: 'branch_default',
    type: 'agent',
    name: 'Branch Default',
    agentType: 'captain',
    next: { to: 'end' },
  };

  const endNode: WorkflowNode = {
    id: 'end',
    type: 'outcome',
    name: 'Outcome',
  };

  return {
    id: 'branching-workflow',
    name: 'Branching Workflow',
    nodes: [startNode, branchA, branchB, branchDefault, endNode],
    startNodeId: 'start',
  };
}

function createParallelWorkflow(): MockWorkflow {
  const startNode: WorkflowNode = {
    id: 'start',
    type: 'parallel',
    name: 'Parallel Execution',
    config: { nodes: ['parallel_1', 'parallel_2', 'parallel_3'] },
    next: { to: 'aggregate' },
  };

  const parallel1: WorkflowNode = {
    id: 'parallel_1',
    type: 'agent',
    name: 'Parallel Agent 1',
    agentType: 'deckhand',
  };

  const parallel2: WorkflowNode = {
    id: 'parallel_2',
    type: 'agent',
    name: 'Parallel Agent 2',
    agentType: 'deckhand',
  };

  const parallel3: WorkflowNode = {
    id: 'parallel_3',
    type: 'agent',
    name: 'Parallel Agent 3',
    agentType: 'deckhand',
  };

  const aggregateNode: WorkflowNode = {
    id: 'aggregate',
    type: 'transform',
    name: 'Aggregate Results',
    config: { transform: 'aggregate' },
    next: { to: 'end' },
  };

  const endNode: WorkflowNode = {
    id: 'end',
    type: 'outcome',
    name: 'Outcome',
  };

  return {
    id: 'parallel-workflow',
    name: 'Parallel Workflow',
    nodes: [startNode, parallel1, parallel2, parallel3, aggregateNode, endNode],
    startNodeId: 'start',
  };
}

function createMultiAgentWorkflow(agentCount: number): MockWorkflow {
  const nodes: WorkflowNode[] = [];
  const agentTypes: AgentType[] = ['zooplankton', 'herring', 'deckhand', 'captain', 'whale', 'fleet', 'dog'];

  for (let i = 0; i < agentCount; i++) {
    const node: WorkflowNode = {
      id: `agent_${i}`,
      type: 'agent',
      name: `Agent ${i}`,
      agentType: agentTypes[i % agentTypes.length],
      next: i < agentCount - 1 ? { to: `agent_${i + 1}` } : undefined,
    };
    nodes.push(node);
  }

  return {
    id: 'multi-agent-workflow',
    name: 'Multi-Agent Workflow',
    nodes,
    startNodeId: 'agent_0',
  };
}

function createComplexWorkflow(): MockWorkflow {
  // A workflow with various node types
  const nodes: WorkflowNode[] = [
    {
      id: 'escalation_check',
      type: 'escalation',
      name: 'Escalation Check',
      decisionSource: 'brain',
      next: { to: 'agent_captain' },
    },
    {
      id: 'agent_captain',
      type: 'agent',
      name: 'Captain Agent',
      agentType: 'captain',
      next: { to: 'memory_store' },
    },
    {
      id: 'memory_store',
      type: 'memory',
      name: 'Store Memory',
      config: { operation: 'store', tier: 'episodic' },
      next: { to: 'router' },
    },
    {
      id: 'router',
      type: 'router',
      name: 'Decision Router',
      config: { condition: 'outputs.confidence > 0.8' },
      next: [
        { to: 'agent_whale', condition: 'outputs.confidence > 0.8' },
        { to: 'agent_fleet' },
      ],
    },
    {
      id: 'agent_whale',
      type: 'agent',
      name: 'Whale Orchestrator',
      agentType: 'whale',
      next: { to: 'outcome' },
    },
    {
      id: 'agent_fleet',
      type: 'parallel',
      name: 'Fleet Coordination',
      config: { nodes: ['fleet_1', 'fleet_2'] },
      next: { to: 'outcome' },
    },
    {
      id: 'fleet_1',
      type: 'agent',
      name: 'Fleet Agent 1',
      agentType: 'herring',
    },
    {
      id: 'fleet_2',
      type: 'agent',
      name: 'Fleet Agent 2',
      agentType: 'herring',
    },
    {
      id: 'outcome',
      type: 'outcome',
      name: 'Outcome',
      config: { success: true },
    },
  ];

  return {
    id: 'complex-workflow',
    name: 'Complex Workflow',
    nodes,
    startNodeId: 'escalation_check',
  };
}

// ============================================================================
// BENCHMARKS
// ============================================================================

const engine = new MockLangGraphEngine();

export const LANGGRAPH_TARGETS = {
  simpleWorkflow: 100, // ms
  nodeExecution: 50, // ms
  statePersistence: 20, // ms
  multiAgentCoordination: 150, // ms for 5 agents
  routerEvaluation: 5, // ms
  complexWorkflow: 200, // ms
} as const;

describe('LangGraph - Simple Workflows', () => {
  const simpleWorkflow = createSimpleWorkflow();

  bench('Simple workflow (2 nodes)', async () => {
    await engine.executeWorkflow(simpleWorkflow, 'student_1', { test: true });
  });
});

describe('LangGraph - Linear Workflows', () => {
  bench('Linear workflow (5 nodes)', async () => {
    const workflow = createLinearWorkflow(5);
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });

  bench('Linear workflow (10 nodes)', async () => {
    const workflow = createLinearWorkflow(10);
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });
});

describe('LangGraph - Router Performance', () => {
  const branchingWorkflow = createBranchingWorkflow();

  bench('Router node evaluation', async () => {
    await engine.executeWorkflow(branchingWorkflow, 'student_1', { branch: 'a' });
  });

  bench('Router with default branch', async () => {
    await engine.executeWorkflow(branchingWorkflow, 'student_1', { branch: 'other' });
  });
});

describe('LangGraph - Parallel Execution', () => {
  const parallelWorkflow = createParallelWorkflow();

  bench('Parallel workflow (3 agents)', async () => {
    await engine.executeWorkflow(parallelWorkflow, 'student_1', { test: true });
  });
});

describe('LangGraph - Multi-Agent Coordination', () => {
  bench('Multi-agent (3 agents)', async () => {
    const workflow = createMultiAgentWorkflow(3);
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });

  bench('Multi-agent (5 agents) - Target scale', async () => {
    const workflow = createMultiAgentWorkflow(5);
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });

  bench('Multi-agent (10 agents)', async () => {
    const workflow = createMultiAgentWorkflow(10);
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });
});

describe('LangGraph - Complex Workflow', () => {
  const complexWorkflow = createComplexWorkflow();

  bench('Complex workflow (escalation + router + parallel)', async () => {
    await engine.executeWorkflow(complexWorkflow, 'student_1', { confidence: 0.9 });
  });
});

describe('LangGraph - Node Type Performance', () => {
  bench('Agent node (Captain)', async () => {
    const workflow: MockWorkflow = {
      id: 'agent-test',
      name: 'Agent Test',
      nodes: [{
        id: 'agent',
        type: 'agent',
        name: 'Captain Agent',
        agentType: 'captain',
        next: { to: 'end' },
      }, {
        id: 'end',
        type: 'outcome',
        name: 'Outcome',
      }],
      startNodeId: 'agent',
    };
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });

  bench('Agent node (Whale - orchestrator)', async () => {
    const workflow: MockWorkflow = {
      id: 'agent-test',
      name: 'Agent Test',
      nodes: [{
        id: 'agent',
        type: 'agent',
        name: 'Whale Agent',
        agentType: 'whale',
        next: { to: 'end' },
      }, {
        id: 'end',
        type: 'outcome',
        name: 'Outcome',
      }],
      startNodeId: 'agent',
    };
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });

  bench('Agent node (Fleet - A2A network)', async () => {
    const workflow: MockWorkflow = {
      id: 'agent-test',
      name: 'Agent Test',
      nodes: [{
        id: 'agent',
        type: 'agent',
        name: 'Fleet Agent',
        agentType: 'fleet',
        next: { to: 'end' },
      }, {
        id: 'end',
        type: 'outcome',
        name: 'Outcome',
      }],
      startNodeId: 'agent',
    };
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });

  bench('Escalation node', async () => {
    const workflow: MockWorkflow = {
      id: 'escalation-test',
      name: 'Escalation Test',
      nodes: [{
        id: 'escalation',
        type: 'escalation',
        name: 'Escalation Check',
        decisionSource: 'brain',
        next: { to: 'end' },
      }, {
        id: 'end',
        type: 'outcome',
        name: 'Outcome',
      }],
      startNodeId: 'escalation',
    };
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });

  bench('Memory node', async () => {
    const workflow: MockWorkflow = {
      id: 'memory-test',
      name: 'Memory Test',
      nodes: [{
        id: 'memory',
        type: 'memory',
        name: 'Store Memory',
        config: { operation: 'store', tier: 'episodic' },
        next: { to: 'end' },
      }, {
        id: 'end',
        type: 'outcome',
        name: 'Outcome',
      }],
      startNodeId: 'memory',
    };
    await engine.executeWorkflow(workflow, 'student_1', { test: true });
  });
});

describe('LangGraph - State Persistence', () => {
  bench('State save to database', async () => {
    const db = new MockWorkflowDB();
    const execution: WorkflowExecution = {
      id: 'test_exec',
      workflowId: 'test_wf',
      studentId: 'student_1',
      status: 'running',
      currentNodeId: 'node_1',
      completedNodes: [],
      state: {
        input: { test: true },
        outputs: {},
        agentResponses: {},
        memoryOperations: [],
        escalationDecisions: [],
        custom: {},
      },
      history: [],
      startedAt: Date.now(),
      progress: 0,
    };
    await db.saveExecution(execution);
  });

  bench('State retrieval from database', async () => {
    const db = new MockWorkflowDB();
    await db.getExecution('test_exec');
  });
});

// ============================================================================
// ANALYSIS FUNCTIONS
// ============================================================================

export function getLangGraphTargets() {
  return LANGGRAPH_TARGETS;
}

export function analyzeLangGraphResults(results: BenchmarkResult[]): {
  passed: string[];
  failed: string[];
  recommendations: string[];
} {
  const passed: string[] = [];
  const failed: string[] = [];
  const recommendations: string[] = [];

  for (const result of results) {
    let target = Infinity;

    if (result.name.includes('Simple workflow')) {
      target = LANGGRAPH_TARGETS.simpleWorkflow;
    } else if (result.name.includes('Router node')) {
      target = LANGGRAPH_TARGETS.routerEvaluation;
    } else if (result.name.includes('Multi-agent (5 agents)')) {
      target = LANGGRAPH_TARGETS.multiAgentCoordination;
    } else if (result.name.includes('Complex workflow')) {
      target = LANGGRAPH_TARGETS.complexWorkflow;
    } else if (result.name.includes('Agent node (Captain)')) {
      target = LANGGRAPH_TARGETS.nodeExecution;
    } else if (result.name.includes('State save') || result.name.includes('State retrieval')) {
      target = LANGGRAPH_TARGETS.statePersistence;
    }

    if (target !== Infinity) {
      if (result.mean <= target) {
        passed.push(result.name);
      } else {
        failed.push(result.name);
        const ratio = (result.mean / target).toFixed(1);
        recommendations.push(`${result.name} is ${ratio}x slower than target (${result.mean.toFixed(1)}ms vs ${target}ms)`);
      }
    }
  }

  return { passed, failed, recommendations };
}
